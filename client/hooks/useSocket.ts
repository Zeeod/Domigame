/**
 * useSocket - React hook for Socket.IO connection
 */

import { refreshVoices } from '../fx/voices';
import { MEMBER_CHANGED } from './useMember';
import { noteError } from '../utils/bugReport';
import { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import type { Gift, Loot, RaidAnswer, VillageShot } from '../../shared/village';
import { gifted, invaded, raidOver } from '../village/store';
import type { ReactionSeen } from '../components/Reactions';
import type { ExploitSeen } from '../components/Souvenirs';
import { io, Socket } from 'socket.io-client';
import { SerializedState, PublicGameState, PrivatePlayerState } from '../../shared/types';
import { getPreferences, onPreferencesChange } from '../utils/preferences';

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
        blason?: import('../../shared/blason').Blason;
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
    village?: boolean;
    /** Listed on the home page */
    isPublic?: boolean;
    spectatorsSeeHands?: boolean;
    bannedCards?: string[];
    setupOverrides?: any;
    voiceVote?: import('../../shared/voiceVote').VoiceVoteView | null;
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
    joinRoom: (roomId: string, back?: boolean) => void;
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
        village?: boolean,
        isPublic?: boolean,
        spectatorsSeeHands?: boolean,
        bannedCards?: string[],
        setupOverrides?: any
    }) => void;
    requestRewind: (targetLogId: string) => void;
    chatMessages: ChatMessage[];
    sendChat: (text: string) => void;
    /** Quick reactions, small feats, kept Kingdoms */
    lastReaction: ReactionSeen | null;
    react: (id: string) => void;
    exploits: ExploitSeen[];
    exploitShown: (key: number) => void;
    keepKingdom: (name: string) => Promise<{ success: boolean; error?: string }>;
    reportBug: (data: { comment: string; client: unknown }) => Promise<{ success: boolean; error?: string }>;
    reportImage: (data: { cardId: string; problem: string; comment: string }) => Promise<{ success: boolean; error?: string }>;
    voteRewind: (approved: boolean) => void;
    askVoiceVote: (id: string) => Promise<{ success: boolean; error?: string }>;
    answerVoiceVote: (yes: boolean) => void;
    /** The villages of the players (client/village) */
    villages: import('../village/store').VillageRoom;
    forceEndGame: () => void;
    returnToLobby: () => void;
    listSavedGames: () => void;
    resumeGame: (gameId: string) => void;
    configureSpectator: (options: { followId?: string, revealAll?: boolean }) => void;
    /** Rooms listed on the home page (friends can join in one click) */
    publicRooms: PublicRoom[];
    refreshRooms: () => void;
    createRoom: () => void;
    startChallenge: () => void;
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

/** enabled: the device is recognised (the server refuses the others). onRefused: it is not any more */
export function useSocket(enabled: boolean, onRefused: () => void, serverUrl: string = DEFAULT_SERVER_URL): UseSocketReturn {
    const socketRef = useRef<Socket | null>(null);
    const isLeavingRef = useRef(false); // Track when client is leaving to ignore incoming events
    const [isConnected, setIsConnected] = useState(false);
    const [playerId, setPlayerId] = useState<string | null>(null);
    const onRefusedRef = useRef(onRefused);
    onRefusedRef.current = onRefused;
    const [isHost, setIsHost] = useState(false);
    const [roomState, setRoomState] = useState<RoomState | null>(null);
    const [gameState, setGameState] = useState<GameState | null>(null);
    const [savedGames, setSavedGames] = useState<SavedGameConfig[]>([]);
    const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
    const [lastReaction, setLastReaction] = useState<ReactionSeen | null>(null);
    const [exploits, setExploits] = useState<ExploitSeen[]>([]);
    const seenKey = useRef(0);
    const [publicRooms, setPublicRooms] = useState<PublicRoom[]>([]);
    const [error, setError] = useState<string | null>(null);

    // Connect on mount
    useEffect(() => {
        if (!enabled) return;
        const socket = io(serverUrl, {
            path: DEFAULT_SOCKET_PATH,
            transports: ['websocket'],
            withCredentials: true,
            autoConnect: true
        });
        socket.on('village_gift', (g: { from: string; gift: Gift }) => gifted(g.from, g.gift));
        socket.on('village_raid', (r: { id: number; from: string; card: string }) => invaded(r.id, r.from, r.card));
        socket.on('village_raid_over', (r: { from: string; card: string; loot: Loot | null }) => raidOver(r.from, r.card, r.loot));
        socket.on('voices_changed', () => refreshVoices());
        socket.on('member_changed', () => window.dispatchEvent(new Event(MEMBER_CHANGED)));

        socket.on('connect_error', (e: Error) => {
            if (e.message === 'unauthorized') onRefusedRef.current();
            else if (e.message === 'too_many') setError('Le jeu est ouvert dans trop d’onglets.');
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
            if (connectedBefore && savedRoomId) {
                console.log('[Socket] Reconnected: rejoining room');
                socket.emit('join_room', { roomId: savedRoomId, back: true, hidden: sessionStorage.getItem('dominion_room_hidden') === '1' });
            }
            // A voice may have been recorded meanwhile
            if (connectedBefore) refreshVoices();
            connectedBefore = true;
        });

        socket.on('disconnect', reason => {
            console.log('[Socket] Disconnected');
            setIsConnected(false);
            // The server closed it: is this device still recognised?
            if (reason === 'io server disconnect') {
                sessionStorage.removeItem('dominion_current_room');
                setRoomState(null);
                setGameState(null);
                onRefusedRef.current();
            }
        });

        const sendPreferences = () => socket.emit('set_preferences', { autoForcedChoices: getPreferences().autoForcedChoices });
        const stopPrefs = onPreferencesChange(sendPreferences);

        socket.on('joined', (data: { roomId: string; playerId: string; isHost: boolean }) => {
            sendPreferences();
            sessionStorage.setItem('dominion_current_room', data.roomId);
            setPlayerId(data.playerId);
            setIsHost(data.isHost);
        });

        // Handle reconnection success specifically if needed, or just rely on 'joined'
        socket.on('reconnect_success', (data: { roomId: string; playerId: string; isHost: boolean }) => {
            sendPreferences();
            console.log('[Socket] Reconnected successfully:', data);
            setPlayerId(data.playerId);
            setIsHost(data.isHost);
        });

        socket.on('join_error', (data: { error: string; gone?: boolean }) => {
            sessionStorage.removeItem('dominion_current_room');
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

        socket.on('reaction', (r: { playerId: string; id?: string; text?: string }) => setLastReaction({ ...r, key: ++seenKey.current }));
        socket.on('exploit', (e: Omit<ExploitSeen, 'key'> & { end?: boolean }) => {
            // At the end of the game, they wait for the scores: they would tell who has won
            window.setTimeout(() => setExploits(list => [...list, { ...e, key: ++seenKey.current }].slice(-5)), e.end ? 8500 : 0);
        });

        socket.on('room_state', (state: RoomState) => {
            // Ignore room_state events if we're in the process of leaving
            if (isLeavingRef.current) {
                console.log('[Socket] Ignoring room_state - client is leaving');
                return;
            }
            setRoomState(state);
            sessionStorage.setItem('dominion_room_hidden', state.isPublic === false ? '1' : '0');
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
    }, [serverUrl, enabled]);

    // Auto-clear error after 2 seconds
    useEffect(() => {
        if (error) {
            const timer = setTimeout(() => {
                setError(null);
            }, 2000);
            return () => clearTimeout(timer);
        }
    }, [error]);



    // Actions
    const joinRoom = useCallback((roomId: string, back = false) => {
        // Clear leaving flag to allow receiving events
        isLeavingRef.current = false;
        socketRef.current?.emit('join_room', { roomId, ...(back ? { back, hidden: sessionStorage.getItem('dominion_room_hidden') === '1' } : {}) });
    }, []);

    const createRoom = useCallback(() => {
        isLeavingRef.current = false;
        socketRef.current?.emit('create_room');
    }, []);

    const startChallenge = useCallback(() => {
        isLeavingRef.current = false;
        socketRef.current?.emit('start_challenge');
    }, []);

    // Auto-rejoin on connect/mount
    useEffect(() => {
        const savedRoomId = sessionStorage.getItem('dominion_current_room');
        if (savedRoomId && isConnected && !roomState) joinRoom(savedRoomId, true);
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
        village?: boolean,
        hideScores?: boolean,
        isPublic?: boolean,
        spectatorsSeeHands?: boolean,
        bannedCards?: string[],
        setupOverrides?: any
    }) => {
        socketRef.current?.emit('change_setup', options);
    }, []);

    const sendChat = useCallback((text: string) => {
        const t = text.trim();
        if (t) socketRef.current?.emit('chat_send', { text: t });
    }, []);

    const react = useCallback((id: string) => { socketRef.current?.emit('react', { id }); }, []);
    const exploitShown = useCallback((key: number) => setExploits(list => list.filter(e => e.key !== key)), []);
    const keepKingdom = useCallback((name: string) => new Promise<{ success: boolean; error?: string }>(resolve => {
        const socket = socketRef.current;
        if (!socket?.connected) { resolve({ success: false, error: 'Pas de connexion au serveur.' }); return; }
        socket.timeout(8000).emit('keep_kingdom', { name }, (err: Error | null, r?: { success: boolean; error?: string }) =>
            resolve(err ? { success: false, error: 'Le serveur ne répond pas.' } : r ?? { success: false }));
    }), []);

    const reportBug = useCallback((data: { comment: string; client: unknown }) => new Promise<{ success: boolean; error?: string }>(resolve => {
        const socket = socketRef.current;
        if (!socket?.connected) { resolve({ success: false, error: 'Pas de connexion au serveur.' }); return; }
        socket.timeout(8000).emit('report_bug', data, (err: Error | null, r?: { success: boolean; error?: string }) =>
            resolve(err ? { success: false, error: 'Le serveur ne répond pas.' } : r ?? { success: false }));
    }), []);

    const reportImage = useCallback((data: { cardId: string; problem: string; comment: string }) => new Promise<{ success: boolean; error?: string }>(resolve => {
        const socket = socketRef.current;
        if (!socket?.connected) { resolve({ success: false, error: 'Pas de connexion au serveur.' }); return; }
        socket.timeout(8000).emit('report_image', data, (err: Error | null, r?: { success: boolean; error?: string }) =>
            resolve(err ? { success: false, error: 'Le serveur ne répond pas.' } : r ?? { success: false }));
    }), []);

    const requestRewind = useCallback((targetLogId: string) => {
        socketRef.current?.emit('request_rewind', { targetLogId });
    }, []);

    const askVoiceVote = useCallback((id: string) => new Promise<{ success: boolean; error?: string }>(resolve => {
        const socket = socketRef.current;
        if (!socket?.connected) { resolve({ success: false, error: 'Pas de connexion au serveur.' }); return; }
        socket.timeout(8000).emit('voice_vote_ask', { id }, (err: Error | null, r?: { success: boolean; error?: string }) => resolve(err ? { success: false, error: 'Le serveur ne répond pas.' } : r ?? { success: false }));
    }), []);
    const answerVoiceVote = useCallback((yes: boolean) => { socketRef.current?.emit('voice_vote', { yes }); }, []);

    const villages = useMemo(() => {
        const ask = <T,>(event: string, data?: unknown) => new Promise<T>((resolve, reject) => {
            const socket = socketRef.current;
            if (!socket?.connected) { reject(new Error('offline')); return; }
            socket.timeout(8000).emit(event, data ?? {}, (err: Error | null, r?: T | null) => (err || !r ? reject(err ?? new Error('empty')) : resolve(r)));
        });
        return {
            save: (v: VillageShot) => { socketRef.current?.emit('village_save', v); },
            look: () => ask<Record<string, VillageShot>>('village_look'),
            give: (to: string, gift: Gift) => ask<{ success: boolean; error?: string }>('village_gift', { to, gift }).catch(() => ({ success: false, error: 'Le serveur ne répond pas.' })),
            raid: (to: string, card: string) => ask<RaidAnswer>('village_raid', { to, card }).catch(() => ({ success: false, error: 'Le serveur ne répond pas.' })),
            raided: (id: number, loot: Loot | null) => { socketRef.current?.emit('village_raided', { id, loot }); },
        };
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
        socketRef.current?.emit('list_saved_games');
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
        isReconnecting: enabled && !isConnected && !!sessionStorage.getItem('dominion_current_room'),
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
        startChallenge,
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
        askVoiceVote,
        answerVoiceVote,
        villages,
        chatMessages,
        sendChat,
        lastReaction,
        react,
        exploits,
        exploitShown,
        keepKingdom,
        reportBug,
        reportImage,
        forceEndGame,
        returnToLobby,
        listSavedGames,
        resumeGame,
        configureSpectator,
        publicRooms,
        refreshRooms,
        createRoom
    };
}
