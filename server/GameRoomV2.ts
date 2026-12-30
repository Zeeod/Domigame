/**
 * GameRoomV2 - Manages a single game room with the new engine
 * 
 * Owns the canonical GameState
 * Validates all actions
 * Broadcasts serialized state
 */

import { Server, Socket } from 'socket.io';
import {
    GameState,
    createGameState
} from '../shared/engine/GameState.js';
import { produce } from 'immer';
import { GameStateView } from '../shared/engine/GameStateView.js';
import {
    createPlayerState
} from '../shared/engine/PlayerState.js';
import { createCardInstance, createCardInstances } from '../shared/engine/CardInstance.js';
import { ALL_BOONS, ALL_HEXES } from '../shared/cards/nocturne/index.js';
import { CardRegistry } from '../shared/cards/index.js';
import { GameAction } from '../shared/types/GameAction.js';
import { RulesValidator } from '../shared/engine/RulesValidator.js';
import { ActionResolver } from '../shared/engine/ActionResolver.js';
import { StateSerializerV2 } from './StateSerializerV2.js';
import { journal } from './ConnectionJournal.js';
import { writeBugReport } from './BugReports.js';
import { BotInterface, BotType, createBot } from '../shared/bot/index.js';
import { GameLogger, getLogger } from '../shared/engine/GameLogger.js';
import { GameInvariants } from '../shared/engine/GameInvariants.js';
import { TurnMachine } from '../shared/engine/TurnMachine.js';
import { PhaseEngine } from '../shared/engine/PhaseEngine.js';
import { SupplyGenerator } from '../shared/engine/SupplyGenerator.js';
import { VictoryChecker } from '../shared/engine/VictoryChecker.js';
import { GameLogStore } from '../shared/engine/GameLogStore.js';
import { Logger } from '../shared/engine/Logger.js';
import { HISTORICAL_PERSONAS } from '../shared/data/historicalPersonas.js';
import { applyKingdomRules, applyKingdomSetup } from '../shared/engine/KingdomRules.js';
import { actingPlayerFor } from '../shared/engine/Possession.js';
import { longTurnPace, readingTime, seenOf, type Seen } from '../shared/rythme.js';
import { autoPayload, forcedPayload } from '../shared/bot/AutoDecision.js';
import { database } from './Database.js';
import { ExploitWatcher } from './Exploits.js';
import { BotTalk } from './BotTalk.js';
import { Blasons } from './Blasons.js';
import { Challenge } from './Challenge.js';
import type { Blason } from '../shared/blason.js';
import { Stats } from './Stats.js';
import { Souvenirs, kingdomOf } from './Souvenirs.js';
import { reactionById } from '../shared/reactions.js';
import { VOTE_MS, type VotedVoice } from '../shared/voiceVote.js';
import { VoiceVote } from './VoiceVote.js';
import { cleanVillage, GIFTS, RAID_EVERY, RAID_LOOT, RAID_PEACE, RAID_START, RESOURCES, type Gift, type RaidAnswer, type VillageShot } from '../shared/village.js';

// ============================================================================
// Room Types
// ============================================================================

export interface SetupOverrides {
    /** The Kingdom these settings belong to */
    forCards: string[];
    bane?: string;
    druidBoons?: string[];
    riverboatCard?: string;
    approachingArmyPile?: string;
    traitTargets?: Record<string, string>;
    mouseCard?: string;
}

export interface RoomPlayer {
    id: string;
    socketId: string;
    name: string;
    color: string;
    isHost: boolean;
    isReady: boolean;
    isConnected: boolean;
    isBot: boolean;
    botType?: BotType;
    isSpectator?: boolean;
    spectatorFollowId?: string;
    spectatorRevealAll?: boolean;
    hasSurrendered?: boolean;
    /** Chosen by the player; the others get one from their name (shared/blason.ts) */
    blason?: Blason;
    /** When the player lost their connection (cleared when they come back) */
    disconnectedAt?: number;
}

interface RewindRequest {
    requesterId: string;
    targetLogId: string;
    /** The log line clicked: the game goes back to just before the move that wrote it */
    targetMessage: string;
    votes: Record<string, boolean>; // playerId -> approved
    startedAt: number;
}

export interface RoomConfig {
    minPlayers: number;
    maxPlayers: number;
    kingdomCards?: string[] | (string | null)[];
    prosperityMode: 'always' | 'never' | 'random';
    sheltersMode: 'always' | 'never' | 'random';
    enabledExpansions?: string[];
    landscapeInstructions?: string[];
    turnTimeoutMs?: number; // 0 for disabled
    /** Scores hidden until the end of the game (suspense) */
    hideScores?: boolean;
    /** The villages to look after beside the game; false: a serious game, without them */
    village?: boolean;
    /** Listed on the home page so friends can join in one click (default: yes) */
    isPublic?: boolean;
    /** May the people watching see the players' hands? (hidden by default: a player could be told) */
    spectatorsSeeHands?: boolean;
    /** Cards and landscapes never drawn at random (host's choice) */
    bannedCards?: string[];
    /** Setup fixed by a recommended Kingdom; used only if the game starts with exactly these cards */
    setupOverrides?: SetupOverrides | null;
    /** Delay before a disconnected player's decisions and turns are played automatically (default 30s) */
    disconnectGraceMs?: number;
}

// ============================================================================
// Events
// ============================================================================

export const GameEvents = {
    // Server -> Client
    ROOM_STATE: 'room_state',
    GAME_STATE: 'game_state',
    GAME_STARTED: 'game_started',
    PLAYER_JOINED: 'player_joined',
    PLAYER_LEFT: 'player_left',
    ACTION_ERROR: 'action_error',
    ROOM_CLOSED: 'room_closed',
    GAME_FORCE_ENDED: 'game_force_ended',

    // Client -> Server
    JOIN_ROOM: 'join_room',
    LEAVE_ROOM: 'leave_room',
    TOGGLE_READY: 'toggle_ready',
    START_GAME: 'start_game',
    GAME_ACTION: 'game_action',
    ADD_BOT: 'add_bot',
    REMOVE_BOT: 'remove_bot',
    CHANGE_COLOR: 'change_color',
    CHANGE_KINGDOM: 'change_kingdom',
    CHANGE_SETUP: 'change_setup',
    REQUEST_REWIND: 'request_rewind',
    VOTE_REWIND: 'vote_rewind',
    UNDO_ACTION: 'undo_action',
    GET_LOGS: 'get_logs',
    HOST_FORCE_END_GAME: 'host_force_end_game',
    LIST_SAVED_GAMES: 'list_saved_games',
    RESUME_GAME: 'resume_game',
    RETURN_TO_LOBBY: 'return_to_lobby',
    SAVED_GAMES_LIST: 'saved_games_list',
    SPECTATOR_CONFIG: 'spectator_config',
    // Chat (both directions)
    CHAT_SEND: 'chat_send',
    CHAT_MESSAGE: 'chat_message',
    REACTION: 'reaction',
    EXPLOIT: 'exploit',
    CHAT_HISTORY: 'chat_history',
    SET_PREFERENCES: 'set_preferences',
} as const;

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

// ============================================================================
// Room Types
// ============================================================================
const DEFAULT_CONFIG: RoomConfig = {
    minPlayers: 2,
    maxPlayers: 5,
    kingdomCards: [
        'village', 'smithy', 'market', 'laboratory', 'festival',
        'witch', 'militia', 'moat', 'cellar', 'workshop'
    ],
    prosperityMode: 'never',
    sheltersMode: 'random',
    landscapeInstructions: ['random:any', 'random:any', 'empty', 'empty'],
    turnTimeoutMs: 0 // no timer unless the host sets one in the lobby
};

const COLOR_PALETTE = [
    '#e74c3c', '#2ecc71', '#3498db', '#f1c40f', // Row 1
    '#9b59b6', '#e67e22', '#1abc9c', '#e91e63', // Row 2
    '#badc58', '#7ed6df', '#be2edd', '#c49a6c', // Row 3 (Lime, Cyan, Magenta, Tan)
    '#7f9fd1', '#bdc3c7', '#ecf0f1', '#ff9f9f'  // Row 4
];

export class GameRoomV2 {
    public id: string;
    public players: RoomPlayer[] = []; // Legacy wrapper for room logic
    public gameState: GameState;
    public isStarted: boolean = false;
    public config: RoomConfig;
    public kingdomCards: (string | null)[] | null = null; // Current selection in lobby
    public lastAllDisconnectedAt: number | null = null;
    public activeRewindRequest: RewindRequest | null = null;
    public turnEndTime: number | null = null;
    public previousState: GameState | null = null;

    private io: Server;
    private socketToPlayer: Map<string, string> = new Map(); // SocketId -> PlayerId (Token)
    private turnTimer: NodeJS.Timeout | null = null;
    private logger: GameLogger;

    constructor(io: Server, id: string, config: Partial<RoomConfig> = {}) {
        this.io = io;
        this.id = id;

        // If no kingdom cards provided, generate randomized balanced set
        if (!config.kingdomCards) {
            config.kingdomCards = SupplyGenerator.generate({ seed: id });
        }

        this.config = { ...DEFAULT_CONFIG, ...config };

        // Initialize enabledExpansions if not provided
        if (!this.config.enabledExpansions) {
            // Default to ALL expansions enabled
            this.config.enabledExpansions = [
                'base', 'intrigue', 'seaside', 'prosperity', 'dark_ages', 'hinterlands',
                'cornucopia', 'guilds', 'adventures', 'empires', 'alchemy', 'nocturne',
                'renaissance', 'menagerie', 'allies', 'plunder', 'rising_sun', 'promos'
            ];
        }

        this.gameState = createGameState(id);
        this.logger = getLogger(id); // Use structured logger
    }

    resumeGame(stateJson: string, kingdomCards: string[]): boolean {
        try {
            const parsedState = JSON.parse(stateJson) as GameState;
            this.gameState = parsedState;
            this.config.kingdomCards = kingdomCards;
            this.isStarted = true;

            // Seats of the saved game: bots get a fresh brain, absent friends a seat they can come back to
            const seated = new Set(parsedState.players.map(p => p.id));
            for (const p of parsedState.players) {
                const existing = this.players.find(rp => rp.id === p.id);
                if (existing) { existing.isSpectator = false; continue; }
                const isBot = !!(p as any).isBot || p.id.startsWith('bot_');
                this.players.push({
                    id: p.id, socketId: '', name: p.name, color: (p as any).color || '#888',
                    isHost: false, isReady: true, isConnected: isBot, isBot,
                    ...(isBot ? { botType: 'greedy' as BotType } : { disconnectedAt: Date.now() }),
                });
                if (isBot) this.bots.set(p.id, createBot('greedy'));
            }
            // People in the room who were not in that game watch it
            this.players.forEach(rp => { if (!seated.has(rp.id)) rp.isSpectator = true; });
            // The log lines of the saved game
            GameLogStore.init(parsedState.id);
            (parsedState.history || []).forEach(l => GameLogStore.addLog(parsedState.id, l));
            this.checkpoints = [];
            this.previousState = null;
            this.logger.info('GAME', `Game ${this.id} resumed from DB state`);

            // Broadcast state to all players currently in the room
            this.onStateChanged();
            return true;
        } catch (e) {
            this.logger.error('GAME', `Failed to parse game state JSON: ${e}`);
            return false;
        }
    }


    /** Active bot instances for this room */
    protected bots: Map<string, BotInterface> = new Map();

    /**
     * Add a bot player to the room
     */
    addBot(botType: BotType = 'greedy'): RoomPlayer | null {
        if (this.players.length >= this.config.maxPlayers) return null;
        if (this.isStarted) return null;

        const bot = createBot(botType);
        const botId = `bot_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

        // Pick a unique historical name
        const usedNames = new Set(this.players.map(p => p.name));

        // Safety check in case import fails or is empty
        let personas = HISTORICAL_PERSONAS;
        if (!personas || !Array.isArray(personas) || personas.length === 0) {
            this.logger.warn('ROOM', 'HISTORICAL_PERSONAS not loaded or empty! Using fallback list.');
            personas = [
                { name: "Charlemagne", description: "Empereur d'Occident", era: "Moyen Âge", years: "742-814" },
                { name: "Jeanne d'Arc", description: "Héroïne de France", era: "Moyen Âge", years: "1412-1431" },
                { name: "Louis XIV", description: "Roi Soleil", era: "Temps Modernes", years: "1638-1715" },
                { name: "Napoléon", description: "Empereur des Français", era: "XIXe siècle", years: "1769-1821" },
                { name: "Vercingétorix", description: "Chef Gaulois", era: "Antiquité", years: "v. 80-46 av. J.-C." },
                { name: "Clovis", description: "Roi des Francs", era: "Moyen Âge", years: "v. 466-511" }
            ];
        }

        const availablePersonas = personas.filter(p => !usedNames.has(p.name));

        let botName: string;
        if (availablePersonas.length > 0) {
            const persona = availablePersonas[Math.floor(Math.random() * availablePersonas.length)];
            botName = persona.name;
        } else {
            // Fallback if all names taken or list missing
            botName = `Bot ${Math.floor(Math.random() * 1000)}`;
        }

        const color = this.assignUniqueColor();

        const player: RoomPlayer = {
            id: botId,
            socketId: '', // Bots have no socket
            name: botName,
            color,
            isHost: false,
            isReady: true, // Bots are always ready
            isConnected: true,
            isBot: true,
            botType
        };

        // Random insertion
        const insertIndex = Math.floor(Math.random() * (this.players.length + 1));
        this.players.splice(insertIndex, 0, player);

        this.bots.set(botId, bot);
        this.broadcastRoomState();

        this.logger.info('ROOM', `Bot added: ${player.name} (${botType})`);
        return player;
    }

    /**
     * Remove a bot player from the room
     */
    removeBot(botId: string): boolean {
        if (this.isStarted) return false;

        const botIndex = this.players.findIndex(p => p.id === botId && p.isBot);
        if (botIndex === -1) return false;

        const bot = this.players[botIndex];
        this.players.splice(botIndex, 1);
        this.bots.delete(botId);
        this.broadcastRoomState();
        this.logger.info('ROOM', `Bot removed: ${bot.name}`);
        return true;
    }

    // ========================================================================
    // Player Management
    // ========================================================================

    addPlayer(socket: Socket, name: string, _color: string, playerToken: string): RoomPlayer | null {
        try {
            // 1. Check if this is a reconnection
            const existingRoomPlayer = this.players.find(p => p.id === playerToken);
            if (existingRoomPlayer) {
                return this.reconnectPlayer(socket, playerToken);
            }

            // 2. New Player Logic
            const isSpectator = this.isStarted;
            if (this.players.length >= this.config.maxPlayers && !isSpectator) {
                return null;
            }

            const isHost = this.players.length === 0;
            const player: RoomPlayer = {
                id: playerToken,
                socketId: socket.id,
                name: isSpectator ? `${name} (Spectator)` : name,
                color: this.assignUniqueColor(),
                isHost,
                isReady: isSpectator ? true : false,
                isConnected: true,
                isBot: false,
                isSpectator
            };
            try { player.blason = new Blasons(database.getDb()).of(playerToken); } catch { /* the one of their name */ }

            if (isSpectator) {
                this.players.push(player);
            } else {
                const insertIndex = Math.floor(Math.random() * (this.players.length + 1));
                this.players.splice(insertIndex, 0, player);
            }

            this.socketToPlayer.set(socket.id, playerToken);
            socket.join(this.id);
            socket.emit?.(GameEvents.CHAT_HISTORY, this.chat);

            this.broadcastRoomState();
            console.log('ADD_PLAYER: Post-broadcastRoomState');

            this.io.to(this.id).emit(GameEvents.PLAYER_JOINED, { playerId: playerToken, name: player.name });
            console.log('ADD_PLAYER: Post-PLAYER_JOINED emit');

            if (isSpectator && this.gameState) {
                const serialized = StateSerializerV2.serialize(this.gameState, playerToken, this.turnEndTime);
                socket.emit(GameEvents.GAME_STATE, serialized);
            }

            console.log('ADD_PLAYER: About to call logger.info');
            this.logger.info('ROOM', `Player joined: ${player.name} (${playerToken}) [${isSpectator ? 'SPECTATOR' : 'PLAYER'}]`);
            console.log('ADD_PLAYER: After logger.info');
            return player;
        } catch (err) {
            console.error('FATAL ERROR IN addPlayer:', err);
            throw err;
        }
    }

    removePlayer(socketId: string, reason: 'disconnect' | 'leave' | 'surrender' = 'disconnect'): void {
        const playerId = this.socketToPlayer.get(socketId);
        if (!playerId) return;

        // Remove socket from the room to stop receiving broadcasts
        const socket = this.io.sockets.sockets.get(socketId);
        if (socket && (reason === 'leave' || reason === 'surrender')) {
            socket.leave(this.id);
        }

        if (this.isStarted) {
            // Mark as disconnected, don't remove hard
            const player = this.players.find(p => p.id === playerId);
            if (player) {
                // RACE CONDITION FIX: Only mark as disconnected if this is their CURRENT socket.
                // If they have already reconnected (new socketId), ignore this disconnect for state purposes.
                if (player.socketId !== socketId) {
                    this.logger.info('ROOM', `Ignored disconnect for ${player.name} (Socket mismatch: old=${socketId}, new=${player.socketId})`);

                    // cleanup old mapping just in case
                    this.socketToPlayer.delete(socketId);
                    return;
                }

                player.isConnected = false;
                if (reason === 'disconnect') this.announceAway(player);
                else if (!player.isHost) {
                    this.postSystem('away', player.isSpectator ? `${player.name} ne regarde plus la partie`
                        : `${player.name} a quitté la partie : le jeu joue à sa place`, player);
                }
                if (reason === 'surrender' || reason === 'leave') {
                    player.hasSurrendered = true;
                }
                this.logger.info('ROOM', `Player ${reason}: ${player.name}`);

                // CLOSED ROOM IF HOST LEAVES
                if (player.isHost && reason !== 'disconnect') {
                    this.logger.info('ROOM', `Host left the room. Closing room ${this.id}...`);
                    this.io.to(this.id).emit(GameEvents.ROOM_CLOSED, { reason: 'host_left' });
                    // Mark as empty for manager cleanup
                    this.players = [];
                    return;
                }

                // The game goes on without them: after a grace period (time to refresh the page) their
                // decisions are answered and their turns passed automatically; at once if they left.
                player.disconnectedAt = Date.now();
                // A pending "go back" request: dropped if its author left, otherwise no longer waits for them
                if (this.activeRewindRequest) {
                    if (this.activeRewindRequest.requesterId === player.id) {
                        this.activeRewindRequest = null;
                        this.broadcastRoomState();
                    } else {
                        this.checkRewindConsensus();
                    }
                }
                if (this.gameState) {
                    if (reason === 'disconnect') {
                        this.logger.info('GAME', `${player.name} disconnected. Autopilot in ${this.graceMs() / 1000}s if not back.`);
                        const since = player.disconnectedAt;
                        setTimeout(() => {
                            if (player.disconnectedAt === since && !player.isSpectator && this.isStarted && this.isAutoPiloted(player)) {
                                this.postSystem('info', `Le jeu joue à la place de ${player.name} en attendant son retour`, player);
                            }
                            this.scheduleBotTurnIfNeeded();
                        }, this.graceMs() + 50);
                    } else {
                        this.scheduleBotTurnIfNeeded();
                    }
                }
            }
        } else {
            // Pre-game: Handle graceful refresh vs explicit leave
            const player = this.players.find(p => p.id === playerId);

            if (reason === 'leave' || reason === 'surrender') {
                // Explicit leave: Remove immediately
                this.players = this.players.filter(p => p.id !== playerId);
                this.socketToPlayer.delete(socketId);
                if (player) this.postSystem('away', `${player.name} a quitté la salle`, player);

                // Reassign host if needed
                if (this.players.length > 0 && !this.players.some(p => p.isHost)) {
                    this.players[0].isHost = true;
                }
                this.logger.info('ROOM', `Player left (pre-game): ${playerId}`);
            } else {
                // Disconnect (Refresh?): Mark disconnected, wait briefly before removing
                if (player) {
                    player.isConnected = false;
                    this.announceAway(player);
                }

                this.logger.info('ROOM', `Player disconnected (pre-game, waiting): ${playerId}`);

                setTimeout(() => {
                    const p = this.players.find(p => p.id === playerId);
                    // If still disconnected after 10s, remove
                    if (p && !p.isConnected) {
                        if (p.isHost) {
                            this.logger.info('ROOM', `Host timeout. Closing room ${this.id}...`);
                            this.io.to(this.id).emit(GameEvents.ROOM_CLOSED, { reason: 'host_timeout' });
                            this.players = [];
                            return;
                        }

                        this.players = this.players.filter(x => x.id !== playerId);
                        this.socketToPlayer.delete(socketId); // Might be stale, but ok

                        // Reassign host
                        if (this.players.length > 0 && !this.players.some(x => x.isHost)) {
                            this.players[0].isHost = true;
                        }

                        this.broadcastRoomState();
                        this.io.to(this.id).emit(GameEvents.PLAYER_LEFT, { playerId });
                        this.logger.info('ROOM', `Player removed after timeout: ${playerId}`);
                    }
                }, 60000); // 60 seconds grace period for refresh

                // Return early so we don't broadcast PLAYER_LEFT yet
                // But we DO want to broadcast room state to show "Offline"? 
                // Currently UI doesn't show offline in lobby.
                // Let's broadcast state so isConnected=false updates UI (maybe gray out?)
            }
        }

        this.broadcastRoomState();
        if (reason === 'leave' || reason === 'surrender') {
            this.io.to(this.id).emit(GameEvents.PLAYER_LEFT, { playerId });
        }

        // Track abandonment
        const hasConnectedHuman = this.players.some(p => p.isConnected && !p.isBot);
        if (!hasConnectedHuman && !this.lastAllDisconnectedAt) {
            this.lastAllDisconnectedAt = Date.now();
            this.logger.info('ROOM', `Room ${this.id} marked as potentially abandoned (no connected humans)`);
        } else if (hasConnectedHuman) {
            this.lastAllDisconnectedAt = null;
        }
    }

    private graceMs(): number {
        return this.config.disconnectGraceMs ?? 30000;
    }

    /**
     * A human player whose decisions and turns are played automatically: they left / surrendered,
     * or have been disconnected longer than the grace period. Only while someone is still playing
     * (if every human is gone, the game waits for them).
     */
    private isAutoPiloted(p?: RoomPlayer): boolean {
        if (!p || p.isBot) return false;
        const away = p.hasSurrendered || (!p.isConnected && p.disconnectedAt !== undefined && Date.now() - p.disconnectedAt >= this.graceMs());
        if (!away) return false;
        return this.players.some(x => !x.isBot && !x.isSpectator && x.isConnected && !x.hasSurrendered);
    }

    private autopilotBots = new Map<string, BotInterface>();

    /**
     * Answer the pending decision for `deciderId` (seat `seatId`): the bot's answer if it is valid,
     * otherwise the most neutral one (minimum cards / first option). Returns false if nothing worked.
     */
    private autoAnswerDecision(deciderId: string, seatId: string, bot?: BotInterface): boolean {
        const d = this.gameState?.pendingDecision;
        if (!d) return false;
        const answers: GameAction[] = [];
        try {
            const b = bot ?? this.autopilotBots.get(deciderId) ?? createBot('greedy');
            if (!bot) this.autopilotBots.set(deciderId, b);
            const a = b.resolveChoice ? b.resolveChoice(this.gameState, seatId) : b.chooseAction(this.gameState, seatId);
            if (a) answers.push(a);
        } catch (e) {
            this.logger.error('AUTO_DECISION', `Bot answer failed: ${e}`);
        }
        answers.push({ type: 'CHOOSE', choiceId: d.id, payload: autoPayload(this.gameState, 'first') } as any);
        for (const a of answers) if (this.handleActionByPlayerId(deciderId, a)) return true;
        this.logger.error('AUTO_DECISION', `No valid automatic answer for decision ${d.type}/${(d as any).context?.specialAction ?? '-'}`);
        return false;
    }

    reconnectPlayer(socket: Socket, playerId: string): RoomPlayer | null {
        const player = this.players.find(p => p.id === playerId);
        if (!player) return null;

        player.socketId = socket.id;
        player.isConnected = true;
        if (this.announcedAway.delete(player.id)) this.postSystem('back', `${player.name} est de retour`, player);
        player.disconnectedAt = undefined; // back in control (unless they surrendered)
        this.socketToPlayer.set(socket.id, playerId);
        socket.join(this.id);
        socket.emit?.(GameEvents.CHAT_HISTORY, this.chat);

        this.lastAllDisconnectedAt = null; // Resume activity

        this.broadcastRoomState();

        // Send current game state to reconnected player
        if (this.gameState) {
            const serialized = StateSerializerV2.serialize(this.gameState, playerId, this.turnEndTime);
            socket.emit(GameEvents.GAME_STATE, serialized);
        }

        this.logger.info('ROOM', `Player reconnected: ${player.name}`);
        return player;
    }

    private resetTurnTimer(): void {
        if (this.turnTimer) {
            clearTimeout(this.turnTimer);
            this.turnTimer = null;
        }

        if (!this.gameState || this.gameState.isGameOver || this.gameState.phase === 'PREGAME') {
            this.turnEndTime = null;
            return;
        }

        const timeout = this.config.turnTimeoutMs || 0;
        if (timeout <= 0) {
            this.turnEndTime = null;
            return;
        }

        // Determine if timer should run (only for active HUMAN players)
        const currentPlayer = this.gameState.players[this.gameState.currentPlayerIndex];
        const deciderId = this.gameState.pendingDecision?.playerId;
        const activeId = deciderId || currentPlayer.id;

        const roomPlayer = this.players.find(p => p.id === activeId);

        if (roomPlayer && !roomPlayer.isBot && roomPlayer.isConnected) {
            this.turnEndTime = Date.now() + timeout;
            this.turnTimer = setTimeout(() => this.handleTurnTimeout(), timeout);
        } else {
            this.turnEndTime = null;
        }
    }

    private handleTurnTimeout(): void {
        if (!this.gameState || this.gameState.isGameOver) return;

        const currentPlayer = this.gameState.players[this.gameState.currentPlayerIndex];
        const deciderId = this.gameState.pendingDecision?.playerId;
        const activeId = deciderId || currentPlayer.id;

        this.logger.info('GAME', `Turn Timeout for player ${activeId}. Forcing end of phase/choice.`);

        if (this.gameState.pendingDecision) {
            // Answer it for them, whatever its kind (cards, options, Supply…)
            this.autoAnswerDecision(actingPlayerFor(this.gameState, activeId), activeId);
        } else {
            // Force end phase
            this.handleActionByPlayerId(activeId, { type: 'END_PHASE' });
        }
    }

    /**
     * Helper to bypass socketId requirement for internal actions
     */
    private handleActionByPlayerId(playerId: string, action: GameAction): boolean {
        const entry = this.recordAction(playerId, action, true);
        try {
            const ok = this.handleActionByPlayerIdUnsafe(playerId, action);
            if (entry) entry.ok = ok;
            return ok;
        } catch (e: any) {
            if (entry) entry.error = String(e?.stack || e);
            this.logger.error('AUTO_ACTION_CRASH', `${action?.type}: ${e?.stack || e}`);
            return false;
        }
    }

    private handleActionByPlayerIdUnsafe(playerId: string, action: GameAction): boolean {
        // Same checks as a player's action
        const validation = RulesValidator.validate(this.gameState, playerId, action);
        if (!validation.valid) {
            this.logger.warn('AUTO_ACTION', `Refused ${action.type} for ${playerId}: ${validation.error}`);
            return false;
        }
        const before = this.gameState;
        const logsBefore = GameLogStore.getLogs(before.id).length;
        const result = ActionResolver.resolve(this.gameState, playerId, action);
        if (result.success) {
            this.addCheckpoint(before, logsBefore);
            this.gameState = produce(result.state, draft => {
                // Recalculate scores safely within produce
                const currentScores = VictoryChecker.getCurrentScores(draft as any as GameState);
                draft.players.forEach(p => {
                    const s = currentScores.find(cs => cs.playerId === p.id);
                    if (s) p.score = s.score;
                });
            });

            this.onStateChanged();
            return true;
        }
        this.logger.warn('AUTO_ACTION', `Failed ${action.type} for ${playerId}: ${result.error}`);
        return false;
    }

    private actionsSinceLastSave: number = 0;
    private lastSaveTime: number = 0;

    /**
     * Development only (server started with DOMINION_DEBUG=1): put a card in a player's hand to try a
     * mechanic quickly. Never available on a normal server.
     */
    public debugGiveCard(socketId: string, cardId: string): { success: boolean; error?: string } {
        if (process.env.DOMINION_DEBUG !== '1') return { success: false, error: 'Debug disabled' };
        const playerId = this.getPlayerIdBySocket(socketId);
        if (!playerId || !this.isStarted) return { success: false, error: 'No game' };
        if (!CardRegistry.get(cardId)) return { success: false, error: 'Unknown card ' + cardId };
        this.gameState = produce(this.gameState, draft => {
            const player = draft.players.find(pl => pl.id === playerId);
            if (player) player.hand.push({ id: cardId, instanceId: `debug_${cardId}_${Date.now()}_${Math.floor(Math.random() * 1e6)}` } as any);
        });
        this.onStateChanged();
        return { success: true };
    }

    /** Development only (DOMINION_DEBUG=1): shows the state of a bug report (joueur1 = me, joueur2… = the others). */
    public debugLoadState(socketId: string, json: string): { success: boolean; error?: string } {
        if (process.env.DOMINION_DEBUG !== '1') return { success: false, error: 'Debug disabled' };
        const me = this.getPlayerIdBySocket(socketId);
        if (!me || !this.isStarted) return { success: false, error: 'No game' };
        const ids = [me, ...this.gameState.players.map(p => p.id).filter(id => id !== me)];
        const text = json.replace(/joueur(\d+)/g, (all, n) => ids[Number(n) - 1] ?? all);
        this.gameState = { ...this.gameState, ...JSON.parse(text) };
        this.onStateChanged();
        return { success: true };
    }

    /** Development only (DOMINION_DEBUG=1): change how many cards a Supply pile has (to reach the end of a game). */
    public debugSetPile(socketId: string, cardId: string, count: number): { success: boolean; error?: string } {
        if (process.env.DOMINION_DEBUG !== '1') return { success: false, error: 'Debug disabled' };
        if (!this.getPlayerIdBySocket(socketId) || !this.isStarted) return { success: false, error: 'No game' };
        if (!this.gameState.supply[cardId]) return { success: false, error: 'No pile ' + cardId };
        this.gameState = produce(this.gameState, draft => {
            const pile = draft.supply[cardId] as any;
            const n = Math.max(0, Math.floor(count));
            pile.count = n;
            if (Array.isArray(pile.cards)) pile.cards = pile.cards.slice(0, n);
        });
        this.onStateChanged();
        return { success: true };
    }

    private onStateChanged(): void {
        this.resetTurnTimer();
        this.broadcastRoomState();
        this.broadcastGameState();
        this.readChange();
        this.scheduleBotTurnIfNeeded();
        this.autoSaveIfNeeded();
        // The game is over: results kept once (and the save no longer offered to be resumed)
        if (this.isStarted && this.gameState?.phase === 'GAME_OVER') this.recordGameResults();
    }

    private recordedGameId?: string;

    private autoSaveIfNeeded(): void {
        // A finished game is marked completed: saving it again would list it back as "in progress"
        if (!this.gameState || !this.isStarted || this.gameState.phase === 'GAME_OVER') return;
        this.actionsSinceLastSave++;
        const now = Date.now();
        const timeSinceLastSave = now - this.lastSaveTime;

        // Save every 5 actions or every 10 seconds, whichever comes first
        if (this.actionsSinceLastSave >= 5 || timeSinceLastSave >= 10000) {
            this.saveGameToDb();
        }
    }

    /** Saves the game being played, if there is one */
    saveNow(): void {
        if (this.gameState && this.isStarted && this.gameState.phase !== 'GAME_OVER') this.saveGameToDb();
    }

    private saveGameToDb(): void {
        if (!this.gameState) return;
        try {
            const kingdom = (this.config.kingdomCards || []).filter((c): c is string => c !== null);
            const playerNames = this.players.filter(p => !p.isSpectator).map(p => p.name);
            const turnNumber = this.gameState.turnNumber || 0;
            database.saveGame(
                this.gameState.id,
                this.id,
                JSON.stringify(this.gameState),
                kingdom,
                playerNames,
                turnNumber,
                this.gameState.players.filter(p => !(p as any).isBot).map(p => p.id)
            );
            this.actionsSinceLastSave = 0;
            this.lastSaveTime = Date.now();
        } catch (e) {
            this.logger.warn('DB', `Failed to save game: ${e}`);
        }
    }

    private recordGameResults(): void {
        if (!this.gameState || this.recordedGameId === this.gameState.id) return;
        this.recordedGameId = this.gameState.id;
        try {
            const scores = VictoryChecker.getCurrentScores(this.gameState)
                .sort((a, b) => b.score - a.score);
            const kingdom = (this.config.kingdomCards || []).filter((c): c is string => c !== null);
            scores.forEach((s, i) => {
                const roomPlayer = this.players.find(p => p.id === s.playerId);
                database.recordGameResult(
                    this.gameState!.id,
                    s.playerId,
                    roomPlayer?.name || s.playerId,
                    s.score,
                    i + 1,
                    kingdom
                );
            });
            database.markGameCompleted(this.gameState.id);
            const started = Number(String(this.gameState.id).match(/_(\d{12,})$/)?.[1]);
            // A game taken up again another day has no meaningful length
            const minutes = started ? Math.round((Date.now() - started) / 60000) : 0;
            new Stats(database.getDb()).complete(this.gameState, minutes > 0 && minutes < 360 ? minutes : null);
            if (this.gameState.challenge) new Challenge(database.getDb()).record(this.gameState);
            journal.game({
                salle: this.id,
                debut: started ? new Date(started).toISOString() : null,
                fin: new Date().toISOString(),
                arretee: this.gameState.phase !== 'GAME_OVER',
                tours: Math.max(0, ...this.gameState.players.map(p => p.turnNumber || 0)),
                joueurs: scores.map(s => {
                    const p = this.players.find(x => x.id === s.playerId) ?? this.gameState!.players.find(x => x.id === s.playerId);
                    return { nom: p?.name || '?', pv: s.score, bot: !!(p as any)?.isBot };
                })
            });
        } catch (e) {
            this.logger.warn('DB', `Failed to record game results: ${e}`);
        }
    }

    getPlayerBySocket(socketId: string): RoomPlayer | null {
        const playerId = this.getPlayerIdBySocket(socketId);
        return this.players.find(p => p.id === playerId) ?? null;
    }

    configureSpectator(socketId: string, options: { followId?: string, revealAll?: boolean }): void {
        const player = this.getPlayerBySocket(socketId);
        if (!player || !player.isSpectator) return;

        if (options.followId !== undefined) {
            player.spectatorFollowId = options.followId;
        }
        if (options.revealAll !== undefined) {
            player.spectatorRevealAll = options.revealAll;
        }

        this.logger.info('ROOM', `Spectator ${player.name} config updated: Follow=${player.spectatorFollowId}, RevealAll=${player.spectatorRevealAll}`);

        // Re-broadcast state only to this spectator so they see the new perspective immediately
        if (this.gameState) {
            this.broadcastGameState(); // Actually simpler to just broadcast to all, or we could optimize
        }
    }

    private getPlayerIdBySocket(socketId: string): string | undefined {
        return this.socketToPlayer.get(socketId);
    }

    // ========================================================================
    // Game Lifecycle
    // ========================================================================

    toggleReady(socketId: string): void {
        const player = this.getPlayerBySocket(socketId);
        if (!player) return; // Allow toggling ready even if started? No, implies start check.

        // If game IS started, maybe ready toggling is disabled or used for re-sync?
        // Assuming PREGAME only.
        if (this.isStarted && this.gameState.phase !== 'PREGAME') return;

        player.isReady = !player.isReady;
        this.broadcastRoomState();

        // Check if all ready -> Actually start the game logic (Shuffle & Draw)
        // Only if currently in PREGAME (which meant "Waiting for Ready" in this new flow)
        if (this.isStarted && this.gameState.phase === 'PREGAME' && this.canStartGameLogic()) {
            this.initializeRealGameStart();
        }
    }

    private canStartGameLogic(): boolean {
        return this.players.every(p => p.isBot || p.isReady);
    }

    private initializeRealGameStart(): void {
        this.logger.info('GAME', 'All players ready. Initializing standardized game start.');

        // Delegate initialization to the Engine (centralized logic)
        ActionResolver.startGame(this.gameState);

        this.onStateChanged();
    }



    changePlayerColor(socketId: string, color: string): void {
        const player = this.getPlayerBySocket(socketId);
        if (!player || !/^#[0-9a-f]{3,6}$/i.test(String(color))) return;

        // Check for conflicts
        const conflictingPlayer = this.players.find(p => p.id !== player.id && p.color === color);

        if (conflictingPlayer) {
            if (conflictingPlayer.isBot) {
                // If it's a bot, move the bot to a new color
                const newBotColor = this.assignUniqueColor([player.id, conflictingPlayer.id]);
                if (newBotColor) {
                    conflictingPlayer.color = newBotColor;
                    this.logger.info('ROOM', `Bot ${conflictingPlayer.name} moved to color ${newBotColor} due to conflict`);
                } else {
                    this.logger.warn('ROOM', `Cannot swap bot color: no colors available`);
                    return;
                }
            } else {
                // If it's a human, deny the change (first come, first served)
                this.logger.warn('ROOM', `Player ${player.name} tried to take occupied color ${color}`);
                return;
            }
        }

        player.color = color;
        this.broadcastRoomState();
        this.logger.info('ROOM', `Player ${player.name} changed color to ${color}`);
    }

    /**
     * Assigns a random available color from the palette.
     * @param exclusionIds Optional IDs of players whose colors should not be considered available (typically the player switching to this color)
     */
    private assignUniqueColor(exclusionIds: string[] = []): string {
        const usedColors = new Set(this.players.filter(p => !exclusionIds.includes(p.id)).map(p => p.color));
        const availableColors = COLOR_PALETTE.filter(c => !usedColors.has(c));

        if (availableColors.length === 0) {
            // Fallback: Pick a random color if somehow all 16 are taken (unlikely with max 5 players)
            return COLOR_PALETTE[Math.floor(Math.random() * COLOR_PALETTE.length)];
        }

        return availableColors[Math.floor(Math.random() * availableColors.length)];
    }

    canStart(): boolean {
        return (
            this.players.length >= this.config.minPlayers &&
            this.players.every(p => p.isHost || p.isReady)
        );
    }

    /** The challenge of the week: its Kingdom, against one bot, the player first. Started again from the end of a former try too */
    startChallenge(): void {
        const human = this.players.find(p => !p.isBot && !p.isSpectator);
        if (this.isStarted || !human) return;
        const challenge = new Challenge(database.getDb());
        const week = challenge.week(), { cards, landscapes } = challenge.kingdom(week);
        for (const b of this.players.filter(p => p.isBot)) this.bots.delete(b.id);
        this.players = this.players.filter(p => !p.isBot);
        human.isHost = true;
        Object.assign(this.config, {
            isPublic: false, prosperityMode: 'never', sheltersMode: 'never', bannedCards: [], hideScores: false, turnTimeoutMs: 0,
            landscapeInstructions: landscapes.length ? landscapes : ['empty'], setupOverrides: null,
        });
        this.kingdomCards = [...cards];
        this.addBot('greedy');
        this.players.sort((a, b) => Number(a.isBot) - Number(b.isBot));
        this.startGame(null, week);
    }

    public startGame(kingdomCards?: (string | null)[] | null, challenge?: string): void {
        let finalSelection = kingdomCards || this.kingdomCards;

        this.logger.info('GAME', 'Starting game initialization...');

        if (this.isStarted) {
            this.logger.warn('GAME_START_FAILED', 'Game already started');
            return;
        }
        this.villages.clear(); this.raids.clear(); this.raidTimes.clear(); this.peace.clear(); this.villagesSince = 0;

        // Apply custom kingdom if provided (even if partial)
        if (finalSelection && Array.isArray(finalSelection)) {
            // Filter out nulls and empty strings to get the "forced" cards
            const forcedCards = finalSelection.filter((id): id is string => !!id && id !== '');

            if (forcedCards.length === 10) {
                this.config.kingdomCards = forcedCards;
                this.logger.info('GAME_CONFIG', 'Applying full custom kingdom cards', { kingdomCards: forcedCards });
            } else {
                // Partial selection: use generator to fill the rest
                const completedKingdom = SupplyGenerator.generate({
                    forceCards: forcedCards,
                    excludeCards: this.config.bannedCards,
                    count: 10,
                    prosperityMode: this.config.prosperityMode,
                    enabledExpansions: this.config.enabledExpansions
                });
                this.config.kingdomCards = completedKingdom;
                this.logger.info('GAME_CONFIG', 'Completed partial kingdom cards randomly', {
                    original: forcedCards,
                    final: completedKingdom
                });
            }
        } else if (finalSelection) {
            this.logger.warn('GAME_CONFIG_INVALID', 'Invalid custom kingdom cards format, using default/random', { kingdomCards: finalSelection });
        } else {
            // Random Mode (No manual selection): Regenerate based on CURRENT configuration
            // This ensures we respect the latest enabledExpansions/prosperityMode
            this.config.kingdomCards = SupplyGenerator.generate({
                count: 10,
                excludeCards: this.config.bannedCards,
                prosperityMode: this.config.prosperityMode,
                enabledExpansions: this.config.enabledExpansions
            });
            this.logger.info('GAME_CONFIG', 'Generated fresh random kingdom based on current filters');
        }

        this.logger.info('GAME', `Attempting to start game. Players: ${this.players.length}, Ready: ${this.players.filter(p => p.isReady).length}, Min: ${this.config.minPlayers}`);

        if (!this.canStart()) {
            this.logger.warn('GAME', 'Start failed: canStart() returned false');
            return;
        }

        this.isStarted = true;
        this.gameState = this.createInitialGameState();
        if (this.config.hideScores) this.gameState = produce(this.gameState, d => { d.hideScores = true; });
        if (challenge) this.gameState = produce(this.gameState, d => { d.challenge = challenge; });

        // Calculate initial scores (Estates) using produce to avoid mutating frozen state
        const initialScores = VictoryChecker.getCurrentScores(this.gameState);
        this.gameState = produce(this.gameState, draft => {
            draft.players.forEach(p => {
                const s = initialScores.find(cs => cs.playerId === p.id);
                if (s) p.score = s.score;
            });
        });

        // Delegate initialization to the Engine (centralized logic)
        ActionResolver.startGame(this.gameState);

        this.onStateChanged();

        this.logger.info('GAME', 'Game started');

        // Check if first player is a bot
        this.scheduleBotTurnIfNeeded();


    }

    public createInitialGameState(overrideKingdom?: string[]): GameState {
        const state = createGameState(`game_${this.id}_${Date.now()}`);

        const kingdomCardIds = overrideKingdom || (this.config.kingdomCards ?? []).filter((id): id is string => id !== null);
        // Setup fixed by a recommended Kingdom, if the game starts with that Kingdom
        const ov = this.config.setupOverrides;
        const fixed = ov && ov.forCards.length === kingdomCardIds.length && ov.forCards.every(c => kingdomCardIds.includes(c)) ? ov : null;
        if (fixed?.approachingArmyPile && !kingdomCardIds.includes(fixed.approachingArmyPile)) {
            kingdomCardIds.push(fixed.approachingArmyPile);
            (state as any).approachingArmyPile = fixed.approachingArmyPile;
        }
        if (fixed?.riverboatCard) (state as any).riverboatCard = fixed.riverboatCard;
        if (fixed?.mouseCard) (state.landscapeState as any).way_of_the_mouse = { state: { cardId: fixed.mouseCard }, tokens: {} };
        state.kingdomCards = kingdomCardIds;
        applyKingdomRules(state);
        const useShelters = SupplyGenerator.shouldUseShelters(kingdomCardIds, this.config.sheltersMode);
        const heirlooms = SupplyGenerator.getRequiredHeirlooms(kingdomCardIds);

        state.players = this.players.map(p => {
            const playerState = createPlayerState(p.id, p.name, p.color);
            playerState.isHost = p.isHost;
            playerState.isBot = p.isBot;
            playerState.isReady = p.isBot ? true : false;

            let startingHand: any[] = [];
            if (useShelters) {
                startingHand = [
                    ...createCardInstances('copper', 7),
                    createCardInstance('hovel'),
                    createCardInstance('necropolis'),
                    createCardInstance('overgrown_estate')
                ];
            } else {
                startingHand = [
                    ...createCardInstances('copper', 7),
                    ...createCardInstances('estate', 3)
                ];
            }

            // Apply Heirlooms: replace one copper per heirloom
            for (const heirloomId of heirlooms) {
                const copperIdx = startingHand.findIndex(c => c.id === 'copper');
                if (copperIdx !== -1) {
                    startingHand.splice(copperIdx, 1);
                    startingHand.push(createCardInstance(heirloomId));
                    this.logger.info('GAME', `Replaced starting Copper with Heirloom: ${heirloomId} for player ${p.name}`);
                }
            }

            playerState.hand = startingHand;
            playerState.deck = [];
            playerState.discardPile = [];

            return playerState;
        });

        const numPlayers = this.players.length;
        const victoryCount = numPlayers <= 2 ? 8 : (numPlayers >= 5 ? 15 : 12);
        const curseCount = (numPlayers - 1) * 10;

        state.supply = {
            copper: { cardId: 'copper', count: 60 - (numPlayers * 7), cards: [] },
            silver: { cardId: 'silver', count: 40, cards: [] },
            gold: { cardId: 'gold', count: 30, cards: [] },
            estate: { cardId: 'estate', count: victoryCount, cards: [] },
            duchy: { cardId: 'duchy', count: victoryCount, cards: [] },
            province: { cardId: 'province', count: victoryCount, cards: [] },
            curse: { cardId: 'curse', count: curseCount, cards: [] },
        };

        // Young Witch: Add Bane card to supply
        if (kingdomCardIds.includes('young_witch')) {
            const baneId = (fixed?.bane && !kingdomCardIds.includes(fixed.bane) ? fixed.bane : null)
                ?? SupplyGenerator.pickBaneCard(kingdomCardIds, { seed: this.id, excludeCards: this.config.bannedCards });
            if (baneId) {
                this.logger.info('GAME', `Young Witch setup: Bane card is ${baneId}`);
                state.supply[baneId] = { cardId: baneId, count: 10, cards: [] };
                // Store in landscapeState for effect reference if needed, or just let card logic handle it
                state.landscapeState['young_witch_bane'] = { state: { baneId }, tokens: {} };
            }
        }

        for (const cardId of kingdomCardIds) {
            if (!cardId) continue;
            const def = CardRegistry.get(cardId);
            if (def?.mixedPile) {
                const baseCards = [...def.mixedPile.cards];
                state.supply[cardId] = {
                    cardId,
                    count: baseCards.length,
                    isMixed: true,
                    cards: baseCards.map(id => createCardInstance(id))
                };

                if (def.mixedPile.type === 'SHUFFLED' && state.supply[cardId].cards) {
                    const stack = state.supply[cardId].cards!;
                    for (let i = stack.length - 1; i > 0; i--) {
                        const j = Math.floor(Math.random() * (i + 1));
                        [stack[i], stack[j]] = [stack[j], stack[i]];
                    }
                }
            } else {
                // Victory Kingdom piles use as many cards as the basic Victory piles
                const count = def?.types.includes('VICTORY') ? victoryCount : 10;
                state.supply[cardId] = { cardId, count, cards: [] };
            }
        }

        // Initialize Nocturne Boons and Hexes
        // Check if there are any cards requiring Boons or Hexes
        let needsBoons = kingdomCardIds.some(id => {
            const def = CardRegistry.get(id);
            if (!def) return false;
            // E.g. Druid, Pixie, Idol, etc. (Check effects for RECEIVE_BOON, or 'FATE' type)
            return def.types.includes('FATE') || def.effects?.some(e => e.type === 'RECEIVE_BOON') || def.nightEffects?.some(e => e.type === 'RECEIVE_BOON');
        });

        let needsHexes = kingdomCardIds.some(id => {
            const def = CardRegistry.get(id);
            if (!def) return false;
            return def.types.includes('DOOM') || def.effects?.some(e => e.type === 'RECEIVE_HEX') || def.nightEffects?.some(e => e.type === 'RECEIVE_HEX');
        });

        if (needsBoons) {
            state.boonDeck = [...ALL_BOONS].map(b => b.id);
            // Shuffle
            for (let i = state.boonDeck.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [state.boonDeck[i], state.boonDeck[j]] = [state.boonDeck[j], state.boonDeck[i]];
            }
        }

        if (needsHexes) {
            state.hexDeck = [...ALL_HEXES].map(h => h.id);
            // Shuffle
            for (let i = state.hexDeck.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [state.hexDeck[i], state.hexDeck[j]] = [state.hexDeck[j], state.hexDeck[i]];
            }
        }

        // Druid Setup: Set aside 3 Boons
        if (kingdomCardIds.includes('druid') && needsBoons) {
            const wantedBoons = (fixed?.druidBoons || []).filter(b => state.boonDeck.includes(b));
            const setAsideBoons = wantedBoons.length === 3
                ? wantedBoons.map(b => state.boonDeck.splice(state.boonDeck.indexOf(b), 1)[0])
                : state.boonDeck.splice(0, 3);
            this.logger.info('GAME', `Druid setup: Set aside boons are ${setAsideBoons.join(', ')}`);
            state.landscapeState['druid_boons'] = { state: { boons: setAsideBoons }, tokens: {} };
        }

        // Initialize nonSupply for extra piles (Spoils, Madman, Mercenary)
        // NOTE: Ruins are now in SUPPLY as they count for game end
        state.nonSupply = {};
        const extraPiles = SupplyGenerator.getRequiredExtraPiles(kingdomCardIds);

        // Calculate Landscapes (Events, Landmarks)
        state.landscapes = SupplyGenerator.getLandscapes({
            excludeCards: this.config.bannedCards,
            enabledExpansions: this.config.enabledExpansions,
            landscapeInstructions: this.config.landscapeInstructions,
            kingdomCardIds: kingdomCardIds,
            seed: this.id // Use room ID as seed base
        });
        console.log(`[GameRoom] Selected Landscapes: ${state.landscapes.join(', ')}`);

        for (const pileId of extraPiles) SupplyGenerator.addExtraPile(state, pileId);

        // Ferryman, Joust, Baker…
        applyKingdomSetup(state);

        // Add Platinum and Colony if needed
        const addPC = SupplyGenerator.shouldAddProsperity(kingdomCardIds, this.config.prosperityMode, this.id);

        if (addPC) {
            state.supply['platinum'] = { cardId: 'platinum', count: 12, cards: [] };
            state.supply['colony'] = { cardId: 'colony', count: victoryCount, cards: [] };
        }

        // Alchemy: Potion
        if (SupplyGenerator.needsPotion(kingdomCardIds)) {
            state.supply['potion'] = { cardId: 'potion', count: 16, cards: [] };
        }

        // Promo — Black Market: its own deck of one copy each of 25 Kingdom cards not in the Supply
        if (state.supply['black_market']) {
            state.blackMarketDeck = SupplyGenerator.buildBlackMarketDeck(Object.keys(state.supply), 25)
                .map(id => createCardInstance(id));
            state.blackMarketRevealed = [];
            // A Traveller in that deck needs its piles too
            for (const pileId of SupplyGenerator.getRequiredExtraPiles(state.blackMarketDeck.map(c => c.id))) {
                if (pileId !== 'ruins') SupplyGenerator.addExtraPile(state, pileId);
            }
        }

        // PREGAME: Waiting for "I am Ready"
        state.phase = 'PREGAME';
        state.turnNumber = 0;
        // Initialize external logs
        GameLogStore.init(state.id);


        for (const playerState of state.players) {
            const roomPlayer = this.players.find(p => p.id === playerState.id);
            if (roomPlayer?.isSpectator) continue;

            // Calculate actual hand composition
            const counts: Record<string, number> = {};
            for (const card of playerState.hand) {
                counts[card.id] = (counts[card.id] || 0) + 1;
            }

            // Sort logic: Copper/Money first, then Heirlooms/Shelters, then Victory
            const sortedIds = Object.keys(counts).sort((a, b) => {
                const priority = (id: string) => {
                    if (id === 'copper') return 1;
                    if (id === 'silver') return 2;
                    if (id === 'gold') return 3;
                    if (id === 'potion') return 4;
                    // Heirlooms (usually Treasures/Actions)
                    if (id === 'estate') return 90;
                    if (id === 'hovel') return 91;
                    if (id === 'necropolis') return 92;
                    if (id === 'overgrown_estate') return 93;
                    return 50; // Everything else (Heirlooms etc)
                };
                return priority(a) - priority(b);
            });

            const parts = sortedIds.map(id => {
                const count = counts[id];
                const def = CardRegistry.get(id);
                const name = def?.name ?? id;
                // Basic French pluralization: add 's' if not ending in s/x/z
                const suffix = (count > 1 && !/[sxz]$/i.test(name)) ? 's' : '';
                return `${count} ${name}${suffix}`;
            });

            let cardsStr = "";
            if (parts.length === 0) cardsStr = "aucune carte";
            else if (parts.length === 1) cardsStr = parts[0];
            else {
                const last = parts.pop();
                cardsStr = `${parts.join(', ')} et ${last}`;
            }

            GameLogStore.addLog(state.id, {
                id: `log_init_pregame_${playerState.id}`,
                timestamp: Date.now(),
                type: 'TEXT',
                message: `${playerState.name} commence avec ${cardsStr}.`,
                playerId: playerState.id
            });
        }

        // Plunder: Assign Traits to piles
        SupplyGenerator.assignTraits(state, { seed: this.id, traitTargets: fixed?.traitTargets });

        return state;
    }

    // ========================================================================
    // Action Processing
    // ========================================================================

    /**
     * Handle a game action from a client
     */
    handleAction(socketId: string, action: GameAction): { success: boolean; error?: string } {
        // One bad action (malformed payload, engine bug) must never take the whole server down
        const entry = this.recordAction(this.getPlayerIdBySocket(socketId), action);
        try {
            const result = this.handleActionUnsafe(socketId, action);
            if (entry) { entry.ok = result.success; entry.error = result.error; }
            return result;
        } catch (e: any) {
            if (entry) entry.error = String(e?.stack || e);
            this.logger.error('ACTION_CRASH', `${action?.type}: ${e?.stack || e}`);
            return { success: false, error: 'Action impossible (erreur interne)' };
        }
    }

    private handleActionUnsafe(socketId: string, action: GameAction): { success: boolean; error?: string } {
        const playerId = this.getPlayerIdBySocket(socketId);
        if (!playerId) {
            return { success: false, error: 'Player not found in room' };
        }

        if (!this.gameState) {
            return { success: false, error: 'Game not started' };
        }

        const player = this.gameState.players.find(p => p.id === playerId);
        if (!player) {
            return { success: false, error: 'Player state not found' };
        }


        // Handle UI-only actions (Selection updates)
        if (action.type === 'UPDATE_SELECTION') {
            player.currentSelection = action.selectedIds || [];
            this.broadcastGameState(); // Broadcast to sync selection
            return { success: true };
        }

        const validation = RulesValidator.validate(this.gameState, playerId, action);
        if (!validation.valid) {
            this.logger.warn('ACTION_INVALID', validation.error || 'Unknown validation error', { playerId: playerId, action });
            return { success: false, error: validation.error };
        }

        // Check invariants before action state change (dev only)
        GameInvariants.check(this.gameState, 'Pre-Action');

        // Resolve
        const previousState = this.gameState;
        const logsBefore = GameLogStore.getLogs(this.gameState.id).length;
        const result = ActionResolver.resolve(this.gameState, playerId, action);
        if (!result.success) {
            this.logger.error('ACTION_FAILED', result.error || 'Unknown resolution error', { playerId: playerId, action });
            return { success: false, error: result.error };
        }

        // Store for Undo, and as a point the players can go back to
        this.previousState = previousState;
        this.addCheckpoint(previousState, logsBefore);



        // Update state
        this.gameState = result.state;

        // Recalculate scores using produce to avoid mutating frozen state
        const currentScores = VictoryChecker.getCurrentScores(this.gameState);
        this.gameState = produce(this.gameState, draft => {
            draft.players.forEach(p => {
                const s = currentScores.find(cs => cs.playerId === p.id);
                if (s) p.score = s.score;
            });
        });

        // Check invariants after action state change (dev only)
        GameInvariants.check(this.gameState, 'Post-Action');

        // Broadcast & Timer (onStateChanged also plays for bots and absent players)
        this.broadcastRoomState();
        this.onStateChanged();

        return { success: true };
    }
    // ========================================================================
    // Rewind / Undo
    // ========================================================================

    /**
     * States before each move (shared with later states by Immer, so cheap to keep) and how many
     * log lines existed then. Going back to a log line restores the state before the move that wrote it.
     */
    private checkpoints: { logCount: number; state: GameState }[] = [];
    private static readonly MAX_CHECKPOINTS = 600;

    private addCheckpoint(state: GameState, logCount: number): void {
        if (!state || state.phase === 'PREGAME') return;
        this.checkpoints.push({ logCount, state });
        if (this.checkpoints.length > GameRoomV2.MAX_CHECKPOINTS) this.checkpoints.shift();
    }

    /** Index of the checkpoint to restore to undo the move that wrote this log line (-1: too old or unknown) */
    private checkpointForLog(targetLogId: string): number {
        if (!this.gameState) return -1;
        const logIdx = GameLogStore.getLogs(this.gameState.id).findIndex(l => l.id === targetLogId);
        if (logIdx === -1) return -1;
        for (let i = this.checkpoints.length - 1; i >= 0; i--) {
            if (this.checkpoints[i].logCount <= logIdx) return i;
        }
        return -1;
    }

    /** Players whose agreement is needed: connected humans (bots and absent players agree) */
    private rewindVoters(): RoomPlayer[] {
        return this.players.filter(p => !p.isBot && !p.isSpectator && p.isConnected && !this.isAutoPiloted(p));
    }

    hide(): void { this.config.isPublic = false; }

    /** What the home page shows about this room (undefined when it is hidden or empty) */
    publicSummary(): { id: string; players: { name: string; color: string; isBot: boolean; isHost: boolean; isConnected: boolean }[]; isStarted: boolean; turn?: number } | undefined {
        if (this.config.isPublic === false) return undefined;
        const players = this.players.filter(p => !p.isSpectator);
        if (!players.some(p => !p.isBot && p.isConnected)) return undefined;
        if (this.gameState?.isGameOver) return undefined;
        return {
            id: this.id,
            players: players.map(p => ({ name: p.name, color: p.color, isBot: !!p.isBot, isHost: !!p.isHost, isConnected: !!p.isConnected })),
            isStarted: this.isStarted,
            turn: this.isStarted ? this.gameState?.turnNumber : undefined,
        };
    }

    handleRewindRequest(socketId: string, targetLogId: string): { success: boolean; error?: string } {
        const playerId = this.getPlayerIdBySocket(socketId);
        if (!playerId || !this.isStarted || !this.gameState) return { success: false, error: "Retour en arrière impossible." };
        if (this.gameState.isGameOver) return { success: false, error: "La partie est terminée." };
        if (this.gameState.challenge) return { success: false, error: "Pas de retour en arrière pendant le défi de la semaine." };
        if (this.activeRewindRequest) return { success: false, error: "Une demande de retour en arrière est déjà en cours." };
        if (this.players.find(p => p.id === playerId)?.isSpectator) return { success: false, error: "Les spectateurs ne peuvent pas revenir en arrière." };

        const target = GameLogStore.getLogs(this.gameState.id).find(l => l.id === targetLogId);
        if (!target) return { success: false, error: "Ligne du journal introuvable." };
        if (this.checkpointForLog(targetLogId) === -1) return { success: false, error: "Ce coup est trop ancien pour revenir avant." };

        this.activeRewindRequest = {
            requesterId: playerId,
            targetLogId,
            targetMessage: target.message || (target.payload as any)?.text || '',
            votes: { [playerId]: true },
            startedAt: Date.now()
        };
        this.logger.info('GAME', `Rewind requested by ${playerId} to before ${targetLogId}`);
        this.checkRewindConsensus();
        return { success: true };
    }

    handleRewindVote(socketId: string, approved: boolean): void {
        const playerId = this.getPlayerIdBySocket(socketId);
        if (!playerId || !this.activeRewindRequest) return;
        this.activeRewindRequest.votes[playerId] = approved;
        this.logger.info('GAME', `Rewind vote from ${playerId}: ${approved}`);
        if (!approved) {
            // Refused, or cancelled by the player who asked
            this.activeRewindRequest = null;
            this.broadcastRoomState();
            return;
        }
        this.checkRewindConsensus();
    }

    private checkRewindConsensus(): void {
        const req = this.activeRewindRequest;
        if (!req) return;
        if (this.rewindVoters().every(p => req.votes[p.id] === true)) {
            this.activeRewindRequest = null;
            this.executeRewind(req.targetLogId, req.requesterId);
        } else {
            this.broadcastRoomState();
        }
    }

    /** Back to just before the move that wrote this log line. */
    private executeRewind(targetLogId: string, requesterId?: string): boolean {
        const cpIdx = this.checkpointForLog(targetLogId);
        if (cpIdx === -1) {
            this.logger.error('GAME', `Rewind failed: no state before ${targetLogId}`);
            this.broadcastRoomState();
            return false;
        }
        const target = GameLogStore.getLogs(this.gameState.id).find(l => l.id === targetLogId);
        const cp = this.checkpoints[cpIdx];
        GameLogStore.truncateLogs(this.gameState.id, cp.logCount);
        this.checkpoints = this.checkpoints.slice(0, cpIdx);
        this.previousState = null;
        this.forcedTried.clear();
        const who = this.players.find(p => p.id === requesterId)?.name;
        const what = target?.message || (target?.payload as any)?.text || '';
        this.gameState = produce(cp.state, draft => {
            Logger.system(draft as any, `⏪ Retour en arrière${who ? ` demandé par ${who}` : ''}, avant : ${what}`);
        });
        this.logger.info('GAME', `Rewind executed to before ${targetLogId}`);
        this.onStateChanged();
        return true;
    }

    // ========================================================================
    // Chat
    // ========================================================================

    /** Last messages of the room (sent to players who join or come back) */
    // ------------------------------------------------------------------------
    // Bug reports
    // ------------------------------------------------------------------------

    /** The last actions, accepted or refused, with the state before each one (shared by Immer, cheap to keep) */
    private recentActions: { at: number; playerId?: string; auto: boolean; action: any; ok: boolean; error?: string; before: GameState | null }[] = [];
    private bugReportTimes = new Map<string, number>();
    private static readonly RECENT_ACTIONS = 40;
    private static readonly RECENT_STATES = 6;

    private recordAction(playerId: string | undefined, action: any, auto = false) {
        if (!action || action.type === 'UPDATE_SELECTION' || !this.gameState) return undefined;
        const entry = { at: Date.now(), playerId, auto, action, ok: false, error: undefined as string | undefined, before: this.gameState };
        this.recentActions.push(entry);
        if (this.recentActions.length > GameRoomV2.RECENT_ACTIONS) this.recentActions.shift();
        return entry;
    }

    reportBug(socketId: string, data: any): { success: boolean; error?: string; file?: string } {
        const playerId = this.getPlayerIdBySocket(socketId);
        const player = this.players.find(p => p.id === playerId);
        if (!player) return { success: false, error: "Vous n'êtes pas dans cette salle." };
        const now = Date.now();
        if (now - (this.bugReportTimes.get(player.id) ?? 0) < 15000) {
            return { success: false, error: "Un signalement vient déjà d'être envoyé : attendez quelques secondes." };
        }
        const comment = String(data?.comment ?? '').trim().slice(0, 1500);
        let client: any = null; // what the player's screen knows (size, last errors): small, or left out
        try {
            const json = JSON.stringify(data?.client ?? null);
            client = json && json.length <= 20000 ? JSON.parse(json) : 'trop gros';
        } catch { client = null; }

        const last = this.recentActions;
        try {
            const file = writeBugReport({
                date: new Date(now).toISOString(),
                room: this.id,
                reporter: player.name,
                reporterId: player.id,
                spectator: !!player.isSpectator,
                comment,
                started: this.isStarted,
                players: this.players.map(p => ({ id: p.id, name: p.name, isBot: !!p.isBot, isSpectator: !!p.isSpectator, isConnected: p.isConnected })),
                config: this.config,
                client,
                actions: last.map((a, i) => i >= last.length - GameRoomV2.RECENT_STATES ? a : { ...a, before: undefined }),
                state: this.isStarted ? this.gameState : null,
                logs: this.isStarted && this.gameState ? GameLogStore.getLogs(this.gameState.id).slice(-300) : [],
            }, this.players.map(p => p.id));
            this.bugReportTimes.set(player.id, now);
            this.logger.info('BUG_REPORT', file);
            return { success: true, file };
        } catch (e: any) {
            this.logger.error('BUG_REPORT', String(e?.stack || e));
            return { success: false, error: "Le signalement n'a pas pu être enregistré." };
        }
    }

    private chat: ChatMessage[] = [];

    /** A line written by the game in the chat of the room */
    private postSystem(kind: NonNullable<ChatMessage['system']>, text: string, player?: RoomPlayer): void {
        const now = Date.now();
        const msg: ChatMessage = {
            id: `sys_${now}_${Math.random().toString(36).slice(2, 7)}`,
            playerId: player?.id ?? '', name: player?.name ?? '', color: player?.color ?? '#fff',
            text, timestamp: now, system: kind,
        };
        this.chat.push(msg);
        if (this.chat.length > GameRoomV2.CHAT_KEEP) this.chat.shift();
        this.io?.to(this.id).emit(GameEvents.CHAT_MESSAGE, msg);
    }

    /** Players announced as disconnected (a page refresh is too short to be announced) */
    private announcedAway = new Set<string>();

    private announceAway(player: RoomPlayer): void {
        setTimeout(() => {
            const p = this.players.find(x => x.id === player.id);
            if (!p || p.isConnected || p.hasSurrendered || this.announcedAway.has(p.id)) return;
            this.announcedAway.add(p.id);
            this.postSystem('away', `${p.name} s'est déconnecté(e)`, p);
        }, GameRoomV2.AWAY_NOTICE_MS);
    }
    private static readonly AWAY_NOTICE_MS = 2500;
    private reactionTimes = new Map<string, number[]>();
    private readonly exploits = new ExploitWatcher();
    private readonly talk = new BotTalk();

    /** A quick reaction (shared/reactions.ts), seen by everyone and not kept */
    react(socketId: string, id: unknown): { success: boolean; error?: string } {
        const player = this.players.find(p => p.id === this.getPlayerIdBySocket(socketId));
        const reaction = reactionById(id);
        if (!player || !reaction || player.isSpectator) return { success: false };
        // At most 3 in 6 seconds
        const now = Date.now();
        const recent = (this.reactionTimes.get(player.id) || []).filter(t => now - t < 6000);
        if (recent.length >= 3) return { success: false, error: 'Doucement : trop de réactions à la suite.' };
        recent.push(now);
        this.reactionTimes.set(player.id, recent);
        this.io?.to(this.id).emit(GameEvents.REACTION, { playerId: player.id, id: reaction.id });
        return { success: true };
    }

    /** The village of each player: kept for the page opened again and for the visits, never read by the game */
    private villages = new Map<string, VillageShot>();
    private giftTimes = new Map<string, number[]>();
    keepVillage(socketId: string, raw: unknown): void {
        if (this.config.village === false) return;
        const id = this.getPlayerIdBySocket(socketId), shot = cleanVillage(raw);
        if (id && shot && this.isStarted && this.players.find(p => p.id === id)?.isSpectator !== true && this.gameState.players.some(p => p.id === id)) { this.villages.set(id, shot); this.villagesSince ||= Date.now(); }
    }
    seeVillages(socketId: string): Record<string, VillageShot> | null {
        return this.getPlayerIdBySocket(socketId) ? Object.fromEntries(this.villages) : null;
    }
    /** A villain sent to a neighbour: rarely, never twice in a row to the same one, and the browser of the raided one tells how it ends */
    private raids = new Map<number, { by: string; to: string; card: string; at: number }>();
    private raidTimes = new Map<string, number>();
    private peace = new Map<string, number>();
    private villagesSince = 0;
    private raidCount = 0;
    raidVillage(socketId: string, to: unknown, card: unknown): RaidAnswer {
        const id = this.getPlayerIdBySocket(socketId), from = id ? this.players.find(p => p.id === id) : undefined, target = typeof to === 'string' ? this.players.find(p => p.id === to) : undefined, own = id ? this.villages.get(id) : undefined;
        if (!id || !from || !target || to === id || !own || typeof card !== 'string' || !Object.hasOwn(own.owned, card) || !(own.owned[card] > 0)) return { success: false, error: 'Ce raid ne peut pas partir.' };
        if (!this.villages.has(target.id) || !target.socketId) return { success: false, error: `${target.name} n’est pas là.` };
        const now = Date.now(), left = (since: number | undefined, seconds: number) => (since ? Math.max(0, Math.ceil(seconds - (now - since) / 1000)) : 0);
        const wait = Math.max(left(this.villagesSince, RAID_START), left(this.raidTimes.get(id), RAID_EVERY));
        if (wait) return { success: false, error: 'Vos méchants se reposent encore un peu.', wait };
        if (left(this.peace.get(target.id), RAID_PEACE)) return { success: false, error: `${target.name} vient d’être attaqué : laissez-lui un peu de répit.` };
        this.raidTimes.set(id, now); this.peace.set(target.id, now);
        const n = ++this.raidCount;
        this.raids.set(n, { by: id, to: target.id, card, at: now });
        this.io?.to(target.socketId).emit('village_raid', { id: n, from: from.name, card });
        return { success: true };
    }
    endRaid(socketId: string, n: unknown, raw: unknown): void {
        const id = this.getPlayerIdBySocket(socketId), raid = typeof n === 'number' ? this.raids.get(n) : undefined;
        if (!raid || raid.to !== id) return;
        this.raids.delete(n as number);
        const by = this.players.find(p => p.id === raid.by), l = raw as { of?: unknown; n?: unknown } | null;
        const loot = l && RESOURCES.includes(l.of as any) && typeof l.n === 'number' && l.n >= 1 ? { of: l.of, n: Math.min(RAID_LOOT, Math.floor(l.n)) } : null;
        if (by?.socketId) this.io?.to(by.socketId).emit('village_raid_over', { from: this.players.find(p => p.id === id)?.name ?? '', card: raid.card, loot });
    }
    giveToVillage(socketId: string, to: unknown, gift: unknown): { success: boolean; error?: string } {
        const id = this.getPlayerIdBySocket(socketId), from = id ? this.players.find(p => p.id === id) : undefined, target = typeof to === 'string' ? this.players.find(p => p.id === to) : undefined;
        if (!id || !from || !target || to === id || !GIFTS.includes(gift as Gift) || !this.villages.has(id)) return { success: false, error: 'Ce cadeau ne peut pas partir.' };
        if (!this.villages.has(target.id) || !target.socketId) return { success: false, error: `${target.name} n’est pas là pour le recevoir.` };
        // At most 4 in 20 seconds
        const now = Date.now(), recent = (this.giftTimes.get(id) || []).filter(t => now - t < 20000);
        if (recent.length >= 4) return { success: false, error: 'Doucement : vos messagers sont déjà en route.' };
        this.giftTimes.set(id, [...recent, now]);
        this.io?.to(target.socketId).emit('village_gift', { from: from.name, gift });
        return { success: true };
    }

    private voiceVote: VoiceVote | null = null;
    private voiceVoteTimer: NodeJS.Timeout | null = null;
    private voiceVotePassed: () => void = () => undefined;
    /** Already refused here: not asked again and again */
    private keptVoices = new Set<string>();

    /** passed: what to do when the players agree to remove this voice */
    askVoiceVote(socketId: string, voice: VotedVoice, passed: () => void): { success: boolean; error?: string } {
        const id = this.getPlayerIdBySocket(socketId), voters = this.rewindVoters().map(p => p.id);
        if (!id || !voters.includes(id)) return { success: false, error: 'Seuls les joueurs de la partie peuvent voter.' };
        if (voters.length < 2) return { success: false, error: 'Il faut être au moins deux joueurs pour voter.' };
        if (this.voiceVote) return { success: false, error: 'Un vote est déjà en cours.' };
        if (this.keptVoices.has(voice.id)) return { success: false, error: 'Vous avez déjà voté pour garder cette voix.' };
        this.voiceVote = new VoiceVote(voice, id, voters);
        this.voiceVotePassed = passed;
        this.waitForVoiceVote(() => { this.voiceVote?.close(); this.voiceVoteChanged(); }, VOTE_MS);
        this.broadcastRoomState();
        return { success: true };
    }
    answerVoiceVote(socketId: string, yes: boolean): void {
        const id = this.getPlayerIdBySocket(socketId), vote = this.voiceVote;
        if (!id || !vote || vote.result) return;
        // Whoever asked and changes their mind calls it off
        if (!yes && vote.view().requesterId === id) {
            this.endVoiceVote();
            return;
        }
        if (vote.answer(id, yes)) this.voiceVoteChanged();
    }
    private voiceVoteChanged(): void {
        const vote = this.voiceVote;
        if (!vote) return;
        if (vote.result) {
            if (vote.result === 'removed') this.voiceVotePassed();
            else this.keptVoices.add(vote.voice.id);
            // The result is read for a moment
            this.waitForVoiceVote(() => this.endVoiceVote(), 5000);
        }
        this.broadcastRoomState();
    }
    private endVoiceVote(): void {
        if (this.voiceVoteTimer) clearTimeout(this.voiceVoteTimer);
        this.voiceVoteTimer = null;
        this.voiceVote = null;
        this.broadcastRoomState();
    }
    private waitForVoiceVote(then: () => void, ms: number): void {
        if (this.voiceVoteTimer) clearTimeout(this.voiceVoteTimer);
        this.voiceVoteTimer = setTimeout(then, ms);
        this.voiceVoteTimer.unref?.();
    }

    /** Keeps the Kingdom of this game for all the friends */
    keepKingdom(socketId: string, name: unknown): { success: boolean; error?: string } {
        const player = this.players.find(p => p.id === this.getPlayerIdBySocket(socketId));
        if (!player || !this.gameState) return { success: false, error: "Vous n'êtes pas dans cette partie." };
        try {
            return new Souvenirs(database.getDb()).keep(player.id, player.name, name, kingdomOf(this.gameState));
        } catch (e) {
            this.logger.warn('DB', `Failed to keep a kingdom: ${e}`);
            return { success: false, error: 'Le royaume n’a pas pu être gardé.' };
        }
    }

    /** Tells everyone about the small feats just done */
    private announceExploits(): void {
        if (!this.gameState || !this.isStarted) return;
        try {
            for (const feat of this.exploits.observe(this.gameState)) {
                const player = this.players.find(p => p.id === feat.playerId);
                if (!player) continue;
                const first = !player.isBot && new Souvenirs(database.getDb()).done(player.id, player.name, feat.id);
                this.io?.to(this.id).emit(GameEvents.EXPLOIT, { ...feat, name: player.name, color: player.color, first, end: this.gameState.phase === 'GAME_OVER' });
            }
            const said = this.talk.observe(this.gameState);
            if (said) this.io?.to(this.id).emit(GameEvents.REACTION, said);
        } catch (e) {
            this.logger.warn('EXPLOITS', `${e}`);
        }
    }

    private chatTimes = new Map<string, number[]>();
    private static readonly CHAT_KEEP = 200;
    private static readonly CHAT_MAX_LENGTH = 300;

    postChat(socketId: string, text: unknown): { success: boolean; error?: string } {
        const playerId = this.getPlayerIdBySocket(socketId);
        const player = this.players.find(p => p.id === playerId);
        if (!player) return { success: false, error: "Vous n'êtes pas dans cette salle." };
        const clean = String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, GameRoomV2.CHAT_MAX_LENGTH);
        if (!clean) return { success: false };
        // At most 5 messages per 5 seconds per player
        const now = Date.now();
        const recent = (this.chatTimes.get(player.id) || []).filter(t => now - t < 5000);
        if (recent.length >= 5) return { success: false, error: 'Doucement : trop de messages à la suite.' };
        recent.push(now);
        this.chatTimes.set(player.id, recent);

        const msg: ChatMessage = {
            id: `chat_${now}_${Math.random().toString(36).slice(2, 7)}`,
            playerId: player.id,
            name: player.name,
            color: player.color,
            text: clean,
            timestamp: now,
        };
        this.chat.push(msg);
        if (this.chat.length > GameRoomV2.CHAT_KEEP) this.chat.shift();
        this.io?.to(this.id).emit(GameEvents.CHAT_MESSAGE, msg);
        return { success: true };
    }

    handleGetLogs(socketId: string, fromSequence: number): void {
        if (!this.gameState) return;
        const logs = GameLogStore.getLogs(this.gameState.id);

        // Filter logs starting from sequence
        const missingLogs = logs.filter(l => (l.sequenceNumber ?? -1) >= fromSequence);

        // Send directly to the requesting socket
        const socket = this.io.sockets.sockets.get(socketId);
        if (socket) {
            socket.emit('logs_update', { logs: missingLogs });
        }
    }

    protected processBotAction(botId: string, action: GameAction): void {
        if (!this.gameState) return;

        this.logger.logAction(botId, action);

        const validation = RulesValidator.validate(this.gameState, botId, action);
        if (!validation.valid) {
            this.logger.warn('BOT_INVALID_ACTION', validation.error || 'Unknown bot validation error', { botId, action });
            return;
        }

        const result = ActionResolver.resolve(this.gameState, botId, action);
        if (result.success) {
            this.gameState = result.state;

            // Recalculate scores using produce to avoid mutating frozen state
            const currentScores = VictoryChecker.getCurrentScores(this.gameState);
            this.gameState = produce(this.gameState, draft => {
                draft.players.forEach(p => {
                    const s = currentScores.find(cs => cs.playerId === p.id);
                    if (s) p.score = s.score;
                });
            });

            this.onStateChanged();
        } else {
            this.logger.error('BOT_ACTION_FAILED', result.error || 'Unknown bot resolution error', { botId, action });
        }
    }

    private botTimer: ReturnType<typeof setTimeout> | undefined;
    private lastSeen: Seen | null = null;
    /** How long the last change of the game takes to be seen, and the changes since the turn began */
    private toRead = 0;
    private steps = 0;

    /** Called at each change of the game: how long the others need to see it (shared/rythme.ts) */
    private readChange(): void {
        if (!this.gameState) return;
        const now = seenOf(this.gameState);
        this.steps = this.lastSeen?.turn === now.turn ? this.steps + 1 : 0;
        this.toRead = readingTime(this.lastSeen, now);
        this.lastSeen = now;
    }

    /** Pause before a bot moves: long after an attack or a Province, short when nothing was to be seen */
    private botDelay(atLeast = 0): number {
        return Math.max(atLeast, this.toRead * longTurnPace(this.steps)) * (0.9 + Math.random() * 0.2);
    }

    /**
     * Schedule the next move of a bot (one at a time)
     */
    protected scheduleBotTurnIfNeeded(): void {
        clearTimeout(this.botTimer);
        if (!this.gameState || this.gameState.isGameOver) return;

        // 1. A pending decision (reaction, discard…) for a bot, or for a player who is away
        if (this.gameState.pendingDecision) {
            const decisionId = this.gameState.pendingDecision.id;
            // The seat the decision is for, and who answers it (Possession: the controller)
            const seatId = this.gameState.pendingDecision.playerId;
            const deciderId = actingPlayerFor(this.gameState, seatId);
            const roomPlayer = this.players.find(p => p.id === deciderId);
            const bot = roomPlayer?.isBot ? this.bots.get(deciderId) : undefined;
            if (!bot && !this.isAutoPiloted(roomPlayer)) {
                this.answerForcedDecision(decisionId, deciderId);
                return; // otherwise wait for the player
            }

            const delay = this.botDelay(500);
            this.botTimer = setTimeout(() => {
                // Re-check: the decision may be answered, or the player back
                if (this.gameState?.pendingDecision?.id !== decisionId) return;
                if (!bot && !this.isAutoPiloted(this.players.find(p => p.id === deciderId))) return;
                if (!this.autoAnswerDecision(deciderId, seatId, bot)) {
                    this.logger.error('BOT_DECISION', `No valid answer for ${roomPlayer?.name}'s decision.`);
                }
            }, delay);
            return;
        }

        // 2. No pending decision: a bot's turn, or the turn of a player who is away (passed)
        const currentPlayer = this.gameState.players[this.gameState.currentPlayerIndex];
        if (!currentPlayer) return;

        const actorId = actingPlayerFor(this.gameState, currentPlayer.id);
        const roomPlayer = this.players.find(p => p.id === actorId);
        const bot = roomPlayer?.isBot ? this.bots.get(actorId) : undefined;
        if (!bot && !this.isAutoPiloted(roomPlayer)) return;

        const turn = this.gameState.turnNumber;
        const delay = this.botDelay();
        this.botTimer = setTimeout(() => {
            // Re-check game state in case it changed while waiting
            const currentPlayerAfterDelay = this.gameState.players[this.gameState.currentPlayerIndex];
            if (!currentPlayerAfterDelay || currentPlayerAfterDelay.id !== currentPlayer.id || this.gameState.turnNumber !== turn) return;
            if (this.gameState?.pendingDecision || this.gameState.isGameOver) return; // Wait if a decision popped up

            if (bot) {
                const action = bot.chooseAction(this.gameState, currentPlayer.id);
                if (action && this.handleActionByPlayerId(actorId, action)) return;
                this.logger.error('BOT_ACTION', `Bot ${bot.name} failed to act: ending its phase.`);
            } else if (!this.isAutoPiloted(this.players.find(p => p.id === actorId))) {
                return; // they came back
            }
            // A player who is away passes their turn: phases end one after another
            this.handleActionByPlayerId(actorId, { type: 'END_PHASE' });
        }, delay);
    }

    /** Players who turned off automatic answers to forced decisions (options) */
    private noAutoForced = new Set<string>();

    setPreferences(socketId: string, prefs: { autoForcedChoices?: boolean }): void {
        const playerId = this.getPlayerIdBySocket(socketId);
        if (!playerId || !prefs) return;
        if (prefs.autoForcedChoices === false) this.noAutoForced.add(playerId);
        else if (prefs.autoForcedChoices === true) {
            this.noAutoForced.delete(playerId);
            this.scheduleBotTurnIfNeeded(); // a forced decision may be waiting
        }
    }

    /** Decisions already tried automatically (a refused answer is not retried) */
    private forcedTried = new Set<string>();

    /**
     * A decision with a single possible answer is answered for the player after a short pause,
     * so they see it happen without having to click.
     */
    private answerForcedDecision(decisionId: string, deciderId: string): void {
        if (this.forcedTried.has(decisionId)) return;
        if (this.noAutoForced.has(deciderId)) return; // the player wants to answer everything
        let payload: any;
        try { payload = forcedPayload(this.gameState); } catch { payload = null; }
        if (!payload) return;
        this.forcedTried.add(decisionId);
        if (this.forcedTried.size > 500) this.forcedTried.clear();
        setTimeout(() => {
            if (this.gameState?.pendingDecision?.id !== decisionId) return; // already answered
            this.handleActionByPlayerId(deciderId, { type: 'CHOOSE', choiceId: decisionId, payload } as any);
        }, this.forcedDecisionDelayMs);
    }

    /** Pause before answering a forced decision (tests set it to 0) */
    forcedDecisionDelayMs = 450;

    changeKingdomCards(socketId: string, cards: (string | null)[] | null): void {
        const player = this.getPlayerBySocket(socketId);
        if (!player || !player.isHost || this.isStarted) return;

        if (cards === null) {
            // Server-side randomization for the "Remplir" button
            // We fill the gaps in the CURRENT selection while preserving manual positions
            const currentSelection = this.kingdomCards || Array(10).fill(null);
            const forcedCards = currentSelection.filter((id): id is string => !!id && id !== '');

            // Generate a full potential kingdom using the forced cards
            const generated = SupplyGenerator.generate({
                forceCards: forcedCards,
                excludeCards: this.config.bannedCards,
                count: 10,
                enabledExpansions: this.config.enabledExpansions
            });

            // Map the generated cards back into the EMPTY slots
            const freshCards = generated.filter(id => !forcedCards.includes(id));
            let freshIdx = 0;

            const newSelection = currentSelection.map(slot => {
                if (!slot || slot === '') {
                    return freshCards[freshIdx++] || null;
                }
                return slot;
            });

            this.kingdomCards = newSelection;
            this.logger.info('ROOM', `Host requested random kingdom fill`, {
                original: forcedCards,
                final: this.kingdomCards
            });
        } else {
            this.kingdomCards = cards;
            this.logger.info('ROOM', `Host updated kingdom selection`, { kingdomCards: cards });
        }

        this.broadcastRoomState();
    }

    updateSetup(socketId: string, options: {
        prosperityMode?: 'always' | 'never' | 'random',
        sheltersMode?: 'always' | 'never' | 'random',
        enabledExpansions?: string[],
        landscapeInstructions?: string[],
        turnTimeoutMs?: number,
        bannedCards?: string[],
        setupOverrides?: SetupOverrides | null,
        hideScores?: boolean,
        village?: boolean,
        isPublic?: boolean,
        spectatorsSeeHands?: boolean
    }): void {
        const player = this.getPlayerBySocket(socketId);
        if (!player || !player.isHost) return;

        if (options.prosperityMode) this.config.prosperityMode = options.prosperityMode;
        if (options.sheltersMode) this.config.sheltersMode = options.sheltersMode;
        if (options.enabledExpansions) this.config.enabledExpansions = options.enabledExpansions;
        // Allow empty array to mean "no instructions" or "clear instructions"
        if (options.landscapeInstructions !== undefined) {
            this.config.landscapeInstructions = options.landscapeInstructions;
        }
        if (Array.isArray(options.bannedCards)) {
            this.config.bannedCards = options.bannedCards.filter(id => typeof id === 'string' && !!CardRegistry.get(id)).slice(0, 500);
        }
        if (options.setupOverrides !== undefined) {
            const o = options.setupOverrides;
            this.config.setupOverrides = o && Array.isArray(o.forCards) ? o : null;
        }
        if (typeof options.hideScores === "boolean") this.config.hideScores = options.hideScores;
        if (typeof options.village === "boolean") this.config.village = options.village;
        if (typeof options.isPublic === "boolean") this.config.isPublic = options.isPublic;
        if (typeof options.spectatorsSeeHands === "boolean") this.config.spectatorsSeeHands = options.spectatorsSeeHands;
        if (typeof options.turnTimeoutMs === "number" && Number.isFinite(options.turnTimeoutMs)) {
            // 0 = no timer; otherwise between 30 s and 10 min
            const ms = Math.round(options.turnTimeoutMs);
            this.config.turnTimeoutMs = ms <= 0 ? 0 : Math.min(600000, Math.max(30000, ms));
        }

        this.broadcastRoomState();
        this.logger.info('ROOM', `Host updated setup: Prosperity=${this.config.prosperityMode}, Shelters=${this.config.sheltersMode}, Lands=${this.config.landscapeInstructions?.length}`);
    }

    // ========================================================================
    // Broadcasting
    // ========================================================================

    broadcastRoomState = (): void => {
        try {
            if (!this.io) return;

            const roomState = {
                id: this.id,
                players: this.players.map(p => ({
                    id: p.id,
                    name: p.name,
                    color: p.color,
                    isHost: p.isHost,
                    isReady: p.isReady,
                    isConnected: p.isConnected,
                    isBot: p.isBot,
                    isSpectator: p.isSpectator,
                    blason: p.blason
                })),
                isStarted: this.isStarted,
                canStart: this.canStart(),
                kingdomCards: this.kingdomCards || undefined,
                prosperityMode: this.config.prosperityMode,
                sheltersMode: this.config.sheltersMode,
                enabledExpansions: this.config.enabledExpansions,
                landscapeInstructions: this.config.landscapeInstructions,
                turnTimeoutMs: this.config.turnTimeoutMs || 0,
                hideScores: !!this.config.hideScores,
                village: this.config.village !== false,
                isPublic: this.config.isPublic !== false,
                spectatorsSeeHands: !!this.config.spectatorsSeeHands,
                bannedCards: this.config.bannedCards || [],
                setupOverrides: this.config.setupOverrides || null,
                activeRewindRequest: this.activeRewindRequest ? {
                    requesterId: this.activeRewindRequest.requesterId,
                    targetLogId: this.activeRewindRequest.targetLogId,
                    targetLogEntry: { message: this.activeRewindRequest.targetMessage },
                    votes: this.activeRewindRequest.votes,
                    voterIds: this.rewindVoters().map(p => p.id),
                } : null,
                voiceVote: this.voiceVote?.view() ?? null,
            };

            this.io.to(this.id).emit(GameEvents.ROOM_STATE, roomState);
        } catch (err: any) {
            console.error('ERROR in broadcastRoomState:', err.message);
        }
    }

    broadcastGameState(): void {
        if (!this.gameState) return;
        this.announceExploits();

        // Send personalized state to each player
        for (const player of this.players) {
            if (!player.isConnected) continue;

            try {
                // Determine whose perspective this player should see
                let targetSerializeId = player.id;
                if (player.isSpectator && player.spectatorFollowId && this.config.spectatorsSeeHands) {
                    targetSerializeId = player.spectatorFollowId;
                }

                // Apply Fog of War view before serialization
                const playerView = GameStateView.createPlayerView(this.gameState, targetSerializeId);

                // Defensive coding: catch serialization errors preventing server crash
                const serialized = StateSerializerV2.serialize(playerView, targetSerializeId);

                // If spectator has "Reveal All" enabled, inject all hands into the payload
                if (player.isSpectator && player.spectatorRevealAll && this.config.spectatorsSeeHands) {
                    // We must serialize the raw unmasked GameState cards, not the playerView (which has masked hands)
                    serialized.spectatorData = this.gameState.players.map(enginePlayer => ({
                        playerId: enginePlayer.id,
                        // @ts-ignore - access private method for serialization
                        hand: enginePlayer.hand.map(c => StateSerializerV2['serializeCard'](c)),
                        // @ts-ignore
                        limbo: enginePlayer.limbo.map(c => StateSerializerV2['serializeCard'](c))
                    }));
                }

                this.io.to(player.socketId).emit(GameEvents.GAME_STATE, serialized);
            } catch (err: any) {
                this.logger.error('SERIALIZATION_CRASH', `Failed to serialize/send state for ${player.name}`, err);
                console.error('CRITICAL SERIALIZATION ERROR:', err);
            }
        }
    }

    // State Management

    isEmpty(): boolean {
        // Room is truly empty if no players are registered (pre-game leave or explicit abandonment)
        return this.players.length === 0;
    }

    isAbandoned(timeoutMs: number): boolean {
        if (this.players.length === 0) return true;
        if (!this.lastAllDisconnectedAt) return false;
        return (Date.now() - this.lastAllDisconnectedAt) > timeoutMs;
    }

    /**
     * After the end of a game: back to this room's lobby (same players, same Kingdom) for a rematch.
     * Anyone at the table may ask; nothing happens while a game is still being played.
     */
    public returnToLobby(socketId: string): { success: boolean; error?: string } {
        if (!this.getPlayerIdBySocket(socketId)) return { success: false, error: 'Not in this room' };
        if (!this.isStarted) return { success: true }; // already back
        if (this.gameState?.phase !== 'GAME_OVER') return { success: false, error: 'La partie n\'est pas terminée' };
        if (this.turnTimer) { clearTimeout(this.turnTimer); this.turnTimer = null; }
        this.isStarted = false;
        for (const p of this.players) p.isReady = !!p.isBot;
        this.broadcastRoomState();
        if (this.gameState.challenge) this.startChallenge();
        return { success: true };
    }

    forceEndGame(): void {
        this.logger.info('GAME', 'HOST FORCE ENDED GAME');
        if (this.gameState) {
            this.recordGameResults();
        }
        this.isStarted = false;
        // Broadcast to all
        this.io.to(this.id).emit(GameEvents.GAME_FORCE_ENDED);
    }
}
