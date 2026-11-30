/**
 * useSocket - React hook for Socket.IO connection
 */

import { noteError } from '../utils/bugReport';
import { useEffect, useState, useCallback, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { SerializedState, PublicGameState, PrivatePlayerState } from '../../shared/types';
import { getPreferences, onPreferencesChange } from '../utils/preferences';
import { safeStorage } from '../utils/safeStorage';

// ============================================================================
// Types
// ============================================================================

export type ProsperitySetupMode = 'always' | 'never' | 'random';

export interface RoomState {
    id: string;
    players: {
        id: string; // This is now the playerToken (persistent)
        name: string;
        color: string;
        isHost: boolean;
        isReady: boolean;
        isConnected: boolean;
        isBot?: boolean;
        botType?: 'random' | 'greedy';
        isSpectator?: boolean;
        spectatorFollowId?: string;
        spectatorRevealAll?: boolean;
    }[];
    isStarted: boolean;
    canStart: boolean;
    kingdomCards?: (string | null)[];
    prosperityMode: ProsperitySetupMode;
    sheltersMode: ProsperitySetupMode;
    enabledExpansions?: string[];
    landscapeInstructions?: string[];
    turnTimeoutMs?: number;
    hideScores?: boolean;
    /** Listed on the home page */
    isPublic?: boolean;
    bannedCards?: string[];
    setupOverrides?: any;
    activeRewindRequest?: {
        requesterId: string;
        targetLogId: string;
        targetLogEntry?: { message: string };
        votes: Record<string, boolean>;
        /** Players who must agree (connected humans) */
        voterIds?: string[];
    } | null;
}

// GameState is identical to SerializedState received from server
export interface GameState extends SerializedState { }

export interface SavedGameConfig {
    id: string;
    roomId: string;
    playerNames: string[];
    kingdom: (string | null)[];
    turnNumber: number;
    updatedAt: string;
}

export interface ChatMessage {
    id: string;
    playerId: string;
    name: string;
    color: string;
    text: string;
    timestamp: number;
    /** Written by the game: someone lost the connection, came back, left */
    system?: 'away' | 'back' | 'info';
}

export interface UseSocketReturn {
    // Connection
    isConnected: boolean;
    isReconnecting: boolean;
    playerId: string | null;
    isHost: boolean;

    // Room state
    roomState: RoomState | null;
    isInRoom: boolean;

    // Game state
    gameState: GameState | null;
    isGameStarted: boolean;

    // Saved Games
    savedGames: SavedGameConfig[];

    // Error
    error: string | null;
    clearError: () => void;

    // Actions
    joinRoom: (roomId: string, playerName: string, color: string) => void;
    leaveRoom: (reason?: 'disconnect' | 'leave' | 'surrender') => void;
    toggleReady: () => void;
    startGame: (kingdomCards?: (string | null)[] | null) => void;
    sendAction: (action: any) => void;
    addBot: (botType: 'random' | 'greedy') => void;
    removeBot: (botId: string) => void;
    changeColor: (color: string) => void;
    changeKingdom: (cards: (string | null)[] | null) => void;
    changeSetup: (options: {
        prosperityMode?: ProsperitySetupMode,
        sheltersMode?: ProsperitySetupMode,
        enabledExpansions?: string[],
        landscapeInstructions?: string[],
        turnTimeoutMs?: number,
        hideScores?: boolean,
        isPublic?: boolean,
        bannedCards?: string[],
        setupOverrides?: any
    }) => void;
    requestRewind: (targetLogId: string) => void;
    chatMessages: ChatMessage[];
    sendChat: (text: string) => void;
    reportBug: (data: { comment: string; client: unknown }) => Promise<{ success: boolean; error?: string }>;
    voteRewind: (approved: boolean) => void;
    forceEndGame: () => void;
    returnToLobby: () => void;
    listSavedGames: () => void;
    resumeGame: (gameId: string) => void;
    configureSpectator: (options: { followId?: string, revealAll?: boolean }) => void;
    /** Rooms listed on the home page (friends can join in one click) */
    publicRooms: PublicRoom[];
    refreshRooms: () => void;
}

export interface PublicRoom {
    id: string;
    players: { name: string; color: string; isBot: boolean; isHost: boolean; isConnected: boolean }[];
    isStarted: boolean;
    turn?: number;
}

// ============================================================================
// Hook
// ============================================================================

const DEFAULT_SERVER_URL = import.meta.env.VITE_SERVER_URL || '';
const DEFAULT_SOCKET_PATH = import.meta.env.VITE_SOCKET_PATH || '/socket.io/';

export function useSocket(serverUrl: string = DEFAULT_SERVER_URL): UseSocketReturn {
    const socketRef = useRef<Socket | null>(null);
    const isLeavingRef = useRef(false); // Track when client is leaving to ignore incoming events
    const [isConnected, setIsConnected] = useState(false);
    const [playerId, setPlayerId] = useState<string | null>(() => {
        if (typeof window !== 'undefined') {
            return safeStorage.get('dominion_player_token');
        }
        return null;
    });
    const [isHost, setIsHost] = useState(false);
    const [roomState, setRoomState] = useState<RoomState | null>(null);
    const [gameState, setGameState] = useState<GameState | null>(null);
    const [savedGames, setSavedGames] = useState<SavedGameConfig[]>([]);
    const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
    const [publicRooms, setPublicRooms] = useState<PublicRoom[]>([]);
    const [error, setError] = useState<string | null>(null);

    // Connect on mount
    useEffect(() => {
        const socket = io(serverUrl, {
            path: DEFAULT_SOCKET_PATH,
            transports: ['websocket'],
            autoConnect: true
        });

        socketRef.current = socket;
        // Development build only: window.__debugGive('village') puts a card in your hand
        // (the server also refuses it unless started with DOMINION_DEBUG=1)
        if ((import.meta as any).env?.DEV) {
            (window as any).__debugGive = (cardId: string) => socket.emit('debug_give_card', { cardId });
            (window as any).__debugLoad = (json: string) => socket.emit('debug_load_state', { json });
            (window as any).__debugPile = (cardId: string, count: number) => socket.emit('debug_set_pile', { cardId, count });
        }

        socket.on('room_list', (rooms: PublicRoom[]) => setPublicRooms(Array.isArray(rooms) ? rooms : []));

        let connectedBefore = false;
        socket.on('connect', () => {
            console.log('[Socket] Connected');
            setIsConnected(true);
            // After a network cut or a server restart, ask for our room again: the server puts us
            // back in the game, or (room gone) opens a new room where the saved game can be resumed
            const savedRoomId = sessionStorage.getItem('dominion_current_room');
            const savedName = sessionStorage.getItem('dominion_player_name');
            const token = safeStorage.get('dominion_player_token');
            if (connectedBefore && savedRoomId && savedName && token) {
                console.log('[Socket] Reconnected: rejoining room', savedRoomId);
                socket.emit('join_room', { roomId: savedRoomId, playerName: savedName, color: sessionStorage.getItem('dominion_player_color') || '#fff', playerToken: token });
            }
            connectedBefore = true;
        });

        socket.on('disconnect', () => {
            console.log('[Socket] Disconnected');
            setIsConnected(false);
        });

        const sendPreferences = () => socket.emit('set_preferences', { autoForcedChoices: getPreferences().autoForcedChoices });
        const stopPrefs = onPreferencesChange(sendPreferences);

        socket.on('joined', (data: { roomId: string; playerId: string; isHost: boolean }) => {
            sendPreferences();
            console.log('[Socket] Joined room:', data);
            setPlayerId(data.playerId); // This is now the persistent token
            setIsHost(data.isHost);
        });

        // Handle reconnection success specifically if needed, or just rely on 'joined'
        socket.on('reconnect_success', (data: { roomId: string; playerId: string; isHost: boolean }) => {
            sendPreferences();
            console.log('[Socket] Reconnected successfully:', data);
            setPlayerId(data.playerId);
            setIsHost(data.isHost);
        });

        socket.on('join_error', (data: { error: string }) => {
            setError(data.error);
        });

        socket.on('saved_games_list', (data: { games: SavedGameConfig[] }) => {
            setSavedGames(data.games);
        });

        socket.on('chat_history', (messages: ChatMessage[]) => {
            setChatMessages(Array.isArray(messages) ? messages : []);
        });

        socket.on('chat_message', (msg: ChatMessage) => {
            setChatMessages(prev => prev.some(m => m.id === msg.id) ? prev : [...prev, msg].slice(-200));
        });

        socket.on('room_state', (state: RoomState) => {
            // Ignore room_state events if we're in the process of leaving
            if (isLeavingRef.current) {
                console.log('[Socket] Ignoring room_state - client is leaving');
                return;
            }
            setRoomState(state);
            // Back in the lobby (rematch): forget the finished game, so it never flashes when the next one starts
            if (!state.isStarted) setGameState(null);
        });

        socket.on('game_state', (state: SerializedState) => {
            // Ignore game_state events if we're in the process of leaving
            if (isLeavingRef.current) {
                console.log('[Socket] Ignoring game_state - client is leaving');
                return;
            }
            setGameState(state);
        });

        socket.on('game_started', () => {
            console.log('[Socket] Game started');
        });

        socket.on('action_error', (data: { error: string }) => {
            console.log('[Socket] Action error:', data.error);
            noteError(`refus : ${data.error}`);
            setError(data.error);
        });

        socket.on('room_closed', (data: { reason: string }) => {
            console.log('[Socket] Room closed:', data.reason);
            setRoomState(null);
        setChatMessages([]);
            setGameState(null);
            setIsHost(false);
            sessionStorage.removeItem('dominion_current_room');
            setError('L\'hôte a quitté la partie. Retour au lobby.');
        });

        socket.on('game_force_ended', () => {
            console.log('[Socket] Game force ended by host');
            // Force full reset to ensure redirection to main screen
            setRoomState(null);
            setGameState(null);
            setIsHost(false);
            sessionStorage.removeItem('dominion_current_room');
            setError('L\'hôte a mis fin à la partie.');
        });

        return () => {
            stopPrefs();
            socket.disconnect();
        };
    }, [serverUrl]);

    // Auto-clear error after 2 seconds
    useEffect(() => {
        if (error) {
            const timer = setTimeout(() => {
                setError(null);
            }, 2000);
            return () => clearTimeout(timer);
        }
    }, [error]);



    // Helper to get/create persistent token
    const getOrCreatePlayerToken = useCallback(() => {
        let token = safeStorage.get('dominion_player_token');
        if (!token) {
            token = `p_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            safeStorage.set('dominion_player_token', token);
        }
        return token;
    }, []);

    // Actions
    const joinRoom = useCallback((roomId: string, playerName: string, color: string) => {
        const token = getOrCreatePlayerToken();

        // Clear leaving flag to allow receiving events
        isLeavingRef.current = false;

        // Persist session
        sessionStorage.setItem('dominion_current_room', roomId);
        sessionStorage.setItem('dominion_player_name', playerName);
        sessionStorage.setItem('dominion_player_color', color);

        socketRef.current?.emit('join_room', {
            roomId,
            playerName,
            color,
            playerToken: token // Send persistent token
        });

        // Diagnostic: log join intent
    }, [getOrCreatePlayerToken]);

    // Auto-rejoin on connect/mount
    useEffect(() => {
        const savedRoomId = sessionStorage.getItem('dominion_current_room');
        const savedName = sessionStorage.getItem('dominion_player_name');
        const savedColor = sessionStorage.getItem('dominion_player_color');

        if (savedRoomId && savedName && isConnected && !roomState) {
            console.log('[Socket] Auto-rejoining room:', savedRoomId);
            joinRoom(savedRoomId, savedName, savedColor || '#fff');
        }
    }, [isConnected, joinRoom, roomState]);

    const leaveRoom = useCallback((reason?: 'disconnect' | 'leave' | 'surrender') => {
        // Set leaving flag BEFORE emitting to prevent race condition
        isLeavingRef.current = true;

        socketRef.current?.emit('leave_room', { reason });

        // Clear session on explicit leave
        if (reason !== 'disconnect') {
            sessionStorage.removeItem('dominion_current_room');
        }

        setRoomState(null);
        setGameState(null);
        setPlayerId(null);
        setIsHost(false);
    }, []);

    const toggleReady = useCallback(() => {
        socketRef.current?.emit('toggle_ready');
    }, []);

    const startGame = useCallback((kingdomCards?: (string | null)[] | null) => {
        socketRef.current?.emit('start_game', { kingdomCards });
    }, []);

    const sendAction = useCallback((action: any) => {

        // DEBUG: Check for circular references before emitting
        try {
            JSON.stringify(action);
        } catch (e) {
            console.error('[Socket] CRITICAL: Attempting to send CIRCULAR action!', e);
            console.error('Payload keys:', Object.keys(action));
            if (action.payload) console.error('Inner payload keys:', Object.keys(action.payload));
            return; // Prevent crash
        }

        socketRef.current?.emit('game_action', action);
    }, []);

    const addBot = useCallback((botType: 'random' | 'greedy') => {
        socketRef.current?.emit('add_bot', { botType });
    }, []);

    const removeBot = useCallback((botId: string) => {
        socketRef.current?.emit('remove_bot', { botId });
    }, []);

    const changeColor = useCallback((color: string) => {
        socketRef.current?.emit('change_color', { color });
    }, []);

    const changeKingdom = useCallback((cards: (string | null)[] | null) => {
        socketRef.current?.emit('change_kingdom', { kingdomCards: cards });
    }, []);

    const changeSetup = useCallback((options: {
        prosperityMode?: ProsperitySetupMode,
        sheltersMode?: ProsperitySetupMode,
        enabledExpansions?: string[],
        landscapeInstructions?: string[],
        turnTimeoutMs?: number,
        hideScores?: boolean,
        isPublic?: boolean,
        bannedCards?: string[],
        setupOverrides?: any
    }) => {
        socketRef.current?.emit('change_setup', options);
    }, []);

    const sendChat = useCallback((text: string) => {
        const t = text.trim();
        if (t) socketRef.current?.emit('chat_send', { text: t });
    }, []);

    const reportBug = useCallback((data: { comment: string; client: unknown }) => new Promise<{ success: boolean; error?: string }>(resolve => {
        const socket = socketRef.current;
        if (!socket?.connected) { resolve({ success: false, error: 'Pas de connexion au serveur.' }); return; }
        socket.timeout(8000).emit('report_bug', data, (err: Error | null, r?: { success: boolean; error?: string }) =>
            resolve(err ? { success: false, error: 'Le serveur ne répond pas.' } : r ?? { success: false }));
    }), []);

    const requestRewind = useCallback((targetLogId: string) => {
        socketRef.current?.emit('request_rewind', { targetLogId });
    }, []);

    const voteRewind = useCallback((approved: boolean) => {
        socketRef.current?.emit('vote_rewind', { approved });
    }, []);

    const forceEndGame = useCallback(() => {
        socketRef.current?.emit('host_force_end_game');
    }, []);

    // After the end of a game: everyone goes back to this room's lobby (rematch)
    const returnToLobby = useCallback(() => {
        socketRef.current?.emit('return_to_lobby');
    }, []);

    const listSavedGames = useCallback(() => {
        const token = safeStorage.get('dominion_player_token');
        socketRef.current?.emit('list_saved_games', { playerToken: token });
    }, []);

    const resumeGame = useCallback((gameId: string) => {
        socketRef.current?.emit('resume_game', { gameId });
    }, []);

    const configureSpectator = useCallback((options: { followId?: string, revealAll?: boolean }) => {
        socketRef.current?.emit('spectator_config', options);
    }, []);

    const refreshRooms = useCallback(() => {
        socketRef.current?.emit('list_rooms');
    }, []);

    const clearError = useCallback(() => {
        setError(null);
    }, []);

    return {
        isConnected,
        isReconnecting: !isConnected && !!sessionStorage.getItem('dominion_current_room'),
        playerId,
        isHost,
        roomState,
        isInRoom: roomState !== null,
        gameState,
        isGameStarted: roomState?.isStarted ?? false,
        savedGames,
        error,
        clearError,
        joinRoom,
        leaveRoom,
        toggleReady,
        startGame,
        sendAction,
        addBot,
        removeBot,
        changeColor,
        changeKingdom,
        changeSetup,
        requestRewind,
        voteRewind,
        chatMessages,
        sendChat,
        reportBug,
        forceEndGame,
        returnToLobby,
        listSavedGames,
        resumeGame,
        configureSpectator,
        publicRooms,
        refreshRooms
    };
}
