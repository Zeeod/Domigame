/**
 * SocketHandler - Socket.IO event handlers using new engine
 */

import { Server, Socket } from 'socket.io';
import { RoomManager } from './RoomManager.js';
import { GameEvents } from './GameRoomV2.js';
import { GameAction } from '../shared/types/GameAction.js';
import { database } from './Database.js';
import { journal } from './ConnectionJournal.js';
import { writeImageReport } from './ImageReports.js';
import type { Member } from './Members.js';
import type { VotedVoice } from '../shared/voiceVote.js';

/** The voices recorded by the players (RecordedVoices), for the votes */
export interface VotableVoices { about: (id: unknown) => VotedVoice | null; /** For everybody, at once */ remove: (id: string) => void }

/** Messages a player can send: at once, then per second (a hurried click is far below) */
const BURST = 150, PER_SECOND = 40;
const MAX_SOCKETS = 10;

/**
 * identify: whose device this is (a cookie; see Members). Nothing the browser says about who it is is believed.
 * Returns what to do before the server stops: save every game being played.
 */
export function setupSocketHandlers(io: Server, identify: (socket: Socket) => Member | null, voices?: VotableVoices): () => void {
    const roomManager = new RoomManager(io);

    io.use((socket, next) => {
        const member = identify(socket);
        if (!member) { next(new Error('unauthorized')); return; }
        if ((io.sockets.adapter.rooms.get(`member:${member.id}`)?.size ?? 0) >= MAX_SOCKETS) { next(new Error('too_many')); return; }
        next();
    });

    io.on('connection', (socket: Socket) => {
        console.log(`[Socket] Connected: ${socket.id}`);
        const memberId = identify(socket)?.id;
        if (!memberId) { socket.disconnect(true); return; }
        socket.join(`member:${memberId}`);

        // A bad message must never stop the server, nor a flood of them slow it down
        let allowance = BURST, lastAt = Date.now();
        const on = (event: string, handler: (...args: any[]) => void) => socket.on(event, (...args: any[]) => {
            if (event !== 'disconnect') {
                const now = Date.now();
                allowance = Math.min(BURST, allowance + (now - lastAt) / 1000 * PER_SECOND);
                lastAt = now;
                if (allowance < 1) return;
                allowance--;
            }
            try { handler(...args); } catch (e) {
                console.error(`[Socket] ${event}:`, e);
                socket.emit(GameEvents.ACTION_ERROR, { error: 'Demande impossible.' });
            }
        });

        let currentRoomId: string | null = null;

        // ====================================================================
        // Room Events
        // ====================================================================

        /** The name is read again: it may have been changed since the connection */
        const me = () => identify(socket);

        const enter = (roomId: string): boolean => {
            const member = me();
            if (!member) { socket.disconnect(true); return false; }
            const room = roomManager.getRoom(roomId);
            if (!room) return false;

            // One room at a time
            if (currentRoomId && currentRoomId !== roomId) roomManager.getRoom(currentRoomId)?.removePlayer(socket.id, 'leave');

            const player = room.addPlayer(socket, member.name, '#fff', member.id);
            if (!player) {
                socket.emit('join_error', { error: 'Cette salle est pleine.' });
                return true;
            }
            currentRoomId = roomId;
            journal.enter(socket.id, member.id, { name: player.name, room: roomId, userAgent: socket.handshake?.headers?.['user-agent'], spectator: !!player.isSpectator });
            socket.emit('joined', { roomId, playerId: player.id, isHost: player.isHost });
            console.log(`[Socket] ${member.name} joined room ${roomId}`);
            return true;
        };

        on('create_room', () => {
            const room = roomManager.createRoom();
            if (!room) { socket.emit('join_error', { error: 'Il y a trop de salles ouvertes en ce moment.' }); return; }
            enter(room.id);
        });

        /** The challenge of the week: a room of its own, started at once */
        on('start_challenge', () => {
            const room = roomManager.createRoom();
            if (!room) { socket.emit('join_error', { error: 'Il y a trop de salles ouvertes en ce moment.' }); return; }
            room.hide();
            if (enter(room.id)) room.startChallenge();
        });

        /** back: after a network cut or a server restart. The room may be gone: it is opened again (the saved game is resumed there) */
        on(GameEvents.JOIN_ROOM, (data: { roomId: string; back?: boolean; hidden?: boolean }) => {
            const roomId = String(data?.roomId ?? '');
            if (!roomManager.getRoom(roomId) && data?.back && RoomManager.isRoomId(roomId)) {
                const room = roomManager.createRoom(roomId);
                if (room && data.hidden) room.hide();
            }
            if (!enter(roomId)) socket.emit('join_error', { error: 'Cette salle n\'existe plus.', gone: true });
        });

        on(GameEvents.LEAVE_ROOM, (data?: { reason?: 'disconnect' | 'leave' | 'surrender' }) => {
            journal.leave(socket.id);
            if (currentRoomId) {
                const room = roomManager.getRoom(currentRoomId);
                if (room) {
                    room.removePlayer(socket.id, data?.reason || 'leave');
                }
                currentRoomId = null;
            }
        });

        on(GameEvents.TOGGLE_READY, () => {
            if (!currentRoomId) return;
            const room = roomManager.getRoom(currentRoomId);
            if (room) {
                room.toggleReady(socket.id);
            }
        });

        on(GameEvents.START_GAME, (data: { kingdomCards?: string[] } = {}) => {
            if (!currentRoomId) return;
            const room = roomManager.getRoom(currentRoomId);
            if (!room) return;

            const player = room.getPlayerBySocket(socket.id);
            if (!player?.isHost) {
                socket.emit(GameEvents.ACTION_ERROR, { error: 'Only host can start game' });
                return;
            }

            if (!room.canStart()) {
                socket.emit(GameEvents.ACTION_ERROR, { error: 'Not all players ready' });
                return;
            }

            console.log(`[Socket] Host ${player.name} starting game with cards:`, data.kingdomCards);
            room.startGame(data.kingdomCards);
        });

        on(GameEvents.SET_PREFERENCES, (data: { autoForcedChoices?: boolean }) => {
            if (!currentRoomId) return;
            roomManager.getRoom(currentRoomId)?.setPreferences(socket.id, data);
        });

        on(GameEvents.CHAT_SEND, (data: { text: string }) => {
            if (!currentRoomId) return;
            const room = roomManager.getRoom(currentRoomId);
            if (!room) return;
            const result = room.postChat(socket.id, data?.text);
            if (!result.success && result.error) socket.emit(GameEvents.ACTION_ERROR, { error: result.error });
        });

        on('react', (data: { id: string }) => {
            const result = currentRoomId ? roomManager.getRoom(currentRoomId)?.react(socket.id, data?.id) : undefined;
            if (result?.error) socket.emit(GameEvents.ACTION_ERROR, { error: result.error });
        });

        // "Proposer de supprimer": the players of the room decide
        on('voice_vote_ask', (data: { id: string }, ack?: (r: { success: boolean; error?: string }) => void) => {
            const room = currentRoomId ? roomManager.getRoom(currentRoomId) : undefined, voice = voices?.about(data?.id);
            const r = !room ? { success: false, error: "Vous n'êtes pas dans une salle." }
                : !voice ? { success: false, error: 'Cette voix n’existe plus.' }
                : room.askVoiceVote(socket.id, voice, () => voices!.remove(voice.id));
            if (typeof ack === 'function') ack(r);
        });
        on('voice_vote', (data: { yes: boolean }) => {
            if (currentRoomId) roomManager.getRoom(currentRoomId)?.answerVoiceVote(socket.id, data?.yes === true);
        });

        // The villages, a pastime apart from the game (client/village)
        on('village_save', (data: unknown) => { if (currentRoomId) roomManager.getRoom(currentRoomId)?.keepVillage(socket.id, data); });
        on('village_look', (_data: unknown, ack?: (r: unknown) => void) => {
            if (typeof ack === 'function') ack((currentRoomId ? roomManager.getRoom(currentRoomId)?.seeVillages(socket.id) : undefined) ?? null);
        });
        on('village_raid', (data: { to: string; card: string }, ack?: (r: unknown) => void) => {
            const r = (currentRoomId ? roomManager.getRoom(currentRoomId)?.raidVillage(socket.id, data?.to, data?.card) : undefined)
                ?? { success: false, error: "Vous n'êtes pas dans une salle." };
            if (typeof ack === 'function') ack(r);
        });
        on('village_raided', (data: { id: number; loot: unknown }) => { if (currentRoomId) roomManager.getRoom(currentRoomId)?.endRaid(socket.id, data?.id, data?.loot); });
        on('village_gift', (data: { to: string; gift: string }, ack?: (r: { success: boolean; error?: string }) => void) => {
            const r = (currentRoomId ? roomManager.getRoom(currentRoomId)?.giveToVillage(socket.id, data?.to, data?.gift) : undefined)
                ?? { success: false, error: "Vous n'êtes pas dans une salle." };
            if (typeof ack === 'function') ack(r);
        });

        on('keep_kingdom', (data: { name: string }, ack?: (r: { success: boolean; error?: string }) => void) => {
            const r = (currentRoomId ? roomManager.getRoom(currentRoomId)?.keepKingdom(socket.id, data?.name) : undefined)
                ?? { success: false, error: "Vous n'êtes pas dans une salle." };
            if (typeof ack === 'function') ack(r);
        });

        // "Signaler un bug": saved in data/bug-reports, the answer says whether it worked
        on('report_bug', (data: any, ack?: (r: { success: boolean; error?: string }) => void) => {
            const room = currentRoomId ? roomManager.getRoom(currentRoomId) : undefined;
            const r = room ? room.reportBug(socket.id, data) : { success: false, error: "Vous n'êtes pas dans une salle." };
            if (r.success) journal.reported();
            if (typeof ack === 'function') ack({ success: r.success, error: r.error });
        });

        // "Signaler cette image": from any screen, in a game or not
        let lastImageReport = 0;
        on('report_image', (data: any, ack?: (r: { success: boolean; error?: string }) => void) => {
            const now = Date.now();
            const r = now - lastImageReport < 3000
                ? { success: false, error: 'Attendez quelques secondes entre deux signalements.' }
                : writeImageReport(data, me()?.name ?? '?');
            if (r.success) lastImageReport = now;
            if (typeof ack === 'function') ack(r);
        });

        on(GameEvents.CHANGE_COLOR, (data: { color: string }) => {
            if (!currentRoomId) return;
            const room = roomManager.getRoom(currentRoomId);
            if (room) {
                room.changePlayerColor(socket.id, data.color);
            }
        });

        on(GameEvents.CHANGE_KINGDOM, (data: { kingdomCards: (string | null)[] }) => {
            if (!currentRoomId) return;
            const room = roomManager.getRoom(currentRoomId);
            if (room) {
                room.changeKingdomCards(socket.id, data.kingdomCards);
            }
        });

        on(GameEvents.CHANGE_SETUP, (data: {
            prosperityMode?: 'always' | 'never' | 'random',
            sheltersMode?: 'always' | 'never' | 'random',
            enabledExpansions?: string[],
            landscapeInstructions?: string[],
            turnTimeoutMs?: number,
            hideScores?: boolean,
            village?: boolean,
            isPublic?: boolean,
            bannedCards?: string[],
            setupOverrides?: any
        }) => {
            if (!currentRoomId) return;
            const room = roomManager.getRoom(currentRoomId);
            if (room) {
                room.updateSetup(socket.id, data);
            }
        });

        // ====================================================================
        // Bot Management Events
        // ====================================================================

        on(GameEvents.ADD_BOT, (data: { botType: 'random' | 'greedy' }) => {
            if (!currentRoomId) return;
            const room = roomManager.getRoom(currentRoomId);
            if (!room) return;

            const player = room.getPlayerBySocket(socket.id);
            if (!player?.isHost) {
                socket.emit(GameEvents.ACTION_ERROR, { error: 'Only host can add bots' });
                return;
            }

            const bot = room.addBot(data.botType);
            if (!bot) {
                socket.emit(GameEvents.ACTION_ERROR, { error: 'Cannot add bot (room full or game started)' });
            }
        });

        on(GameEvents.REMOVE_BOT, (data: { botId: string }) => {
            if (!currentRoomId) return;
            const room = roomManager.getRoom(currentRoomId);
            if (!room) return;

            const player = room.getPlayerBySocket(socket.id);
            if (!player?.isHost) {
                socket.emit(GameEvents.ACTION_ERROR, { error: 'Only host can remove bots' });
                return;
            }

            const removed = room.removeBot(data.botId);
            if (!removed) {
                socket.emit(GameEvents.ACTION_ERROR, { error: 'Cannot remove bot (not found or game started)' });
            }
        });

        on(GameEvents.HOST_FORCE_END_GAME, () => {
            if (!currentRoomId) return;
            const room = roomManager.getRoom(currentRoomId);
            if (!room) return;

            const player = room.getPlayerBySocket(socket.id);
            if (!player?.isHost) {
                socket.emit(GameEvents.ACTION_ERROR, { error: 'Only host can force end game' });
                return;
            }

            console.log(`[Socket] Host ${player.name} is forcing game end`);
            room.forceEndGame();
            roomManager.deleteRoom(currentRoomId);
            console.log(`[Socket] Room ${currentRoomId} deleted by host force quit`);
        });

        // ====================================================================
        // Game Events
        // ====================================================================

        on(GameEvents.GAME_ACTION, (action: GameAction) => {
            if (!currentRoomId) {
                socket.emit(GameEvents.ACTION_ERROR, { error: 'Not in a room' });
                return;
            }

            const room = roomManager.getRoom(currentRoomId);
            if (!room) {
                socket.emit(GameEvents.ACTION_ERROR, { error: 'Room not found' });
                return;
            }

            const result = room.handleAction(socket.id, action);
            if (!result.success) {
                socket.emit(GameEvents.ACTION_ERROR, { error: result.error });
            }
        });

        // ====================================================================
        // Rewind Events
        // ====================================================================

        on(GameEvents.REQUEST_REWIND, (data: { targetLogId: string }) => {
            if (!currentRoomId) return;
            const room = roomManager.getRoom(currentRoomId);
            if (!room) return;

            const result = room.handleRewindRequest(socket.id, data.targetLogId);
            if (!result.success) {
                socket.emit(GameEvents.ACTION_ERROR, { error: result.error });
            }
        });

        on(GameEvents.VOTE_REWIND, (data: { approved: boolean }) => {
            if (!currentRoomId) return;
            const room = roomManager.getRoom(currentRoomId);
            if (room) {
                room.handleRewindVote(socket.id, data.approved);
            }
        });

        on(GameEvents.GET_LOGS, (data: { fromSequence: number }) => {
            if (!currentRoomId) return;
            const room = roomManager.getRoom(currentRoomId);
            if (room) {
                room.handleGetLogs(socket.id, data.fromSequence);
            }
        });

        on(GameEvents.SPECTATOR_CONFIG, (data: { followId?: string, revealAll?: boolean }) => {
            if (!currentRoomId) return;
            const room = roomManager.getRoom(currentRoomId);
            if (room) {
                room.configureSpectator(socket.id, data);
            }
        });

        // ====================================================================
        // Persistence & Profiles
        // ====================================================================

        on(GameEvents.LIST_SAVED_GAMES, () => {
            try {
                const savedGames = database.listSavedGames(memberId);
                socket.emit(GameEvents.SAVED_GAMES_LIST, {
                    games: savedGames.map(g => ({
                        id: g.id,
                        roomId: g.roomId,
                        playerNames: JSON.parse(g.playerNames),
                        kingdom: JSON.parse(g.kingdom),
                        turnNumber: g.turnNumber,
                        updatedAt: g.updatedAt,
                    }))
                });
            } catch (e) {
                socket.emit(GameEvents.ACTION_ERROR, { error: 'Failed to list saved games' });
            }
        });

        on(GameEvents.RESUME_GAME, (data: { gameId: string }) => {
            if (!currentRoomId) return;
            const room = roomManager.getRoom(currentRoomId);
            if (!room) return;

            const player = room.getPlayerBySocket(socket.id);
            if (!player?.isHost) {
                socket.emit(GameEvents.ACTION_ERROR, { error: 'Only host can resume games' });
                return;
            }

            try {
                const savedGame = database.loadGame(String(data?.gameId ?? ''));
                if (!savedGame || !database.isInSavedGame(savedGame.id, memberId)) {
                    socket.emit(GameEvents.ACTION_ERROR, { error: 'Game not found or not resumable' });
                    return;
                }

                // Assume kingdom is safely parseable, use try/catch just in case
                const kingdomCards = JSON.parse(savedGame.kingdom);

                const success = room.resumeGame(savedGame.stateJson, kingdomCards);
                if (success) {
                    // It works! The room is already notifying players via onStateChanged.
                    console.log(`[Socket] Host ${player.name} resumed game ${data.gameId}`);
                } else {
                    socket.emit(GameEvents.ACTION_ERROR, { error: 'Failed to resume game state' });
                }
            } catch (e) {
                socket.emit(GameEvents.ACTION_ERROR, { error: 'Error loading saved game' });
            }
        });

        // After the end of a game: back to the lobby of the same room (rematch)
        on(GameEvents.RETURN_TO_LOBBY, () => {
            const room = currentRoomId ? roomManager.getRoom(currentRoomId) : undefined;
            const result = room ? room.returnToLobby(socket.id) : { success: false, error: 'Not in a room' };
            if (!result.success) socket.emit(GameEvents.ACTION_ERROR, { error: result.error });
        });

        // Development only: GameRoomV2.debugGiveCard refuses unless DOMINION_DEBUG=1
        on('debug_give_card', (data: { cardId: string }) => {
            const room = currentRoomId ? roomManager.getRoom(currentRoomId) : undefined;
            const result = room ? room.debugGiveCard(socket.id, String(data?.cardId || '')) : { success: false, error: 'Not in a room' };
            if (!result.success) socket.emit(GameEvents.ACTION_ERROR, { error: result.error });
        });

        on('debug_load_state', (data: { json: string }) => {
            const room = currentRoomId ? roomManager.getRoom(currentRoomId) : undefined;
            const result = room ? room.debugLoadState(socket.id, String(data?.json || '')) : { success: false, error: 'Not in a room' };
            if (!result.success) socket.emit(GameEvents.ACTION_ERROR, { error: result.error });
        });

        on('debug_set_pile', (data: { cardId: string; count: number }) => {
            const room = currentRoomId ? roomManager.getRoom(currentRoomId) : undefined;
            const result = room ? room.debugSetPile(socket.id, String(data?.cardId || ''), Number(data?.count)) : { success: false, error: 'Not in a room' };
            if (!result.success) socket.emit(GameEvents.ACTION_ERROR, { error: result.error });
        });

        // Home page: the rooms friends can join
        on('list_rooms', () => {
            socket.emit('room_list', roomManager.listPublicRooms());
        });

        // ====================================================================
        // Disconnect
        // ====================================================================

        on('disconnect', () => {
            console.log(`[Socket] Disconnected: ${socket.id}`);
            journal.leave(socket.id);

            if (currentRoomId) {
                const room = roomManager.getRoom(currentRoomId);
                if (room) {
                    room.removePlayer(socket.id);

                    // Cleanup empty rooms
                    if (room.isEmpty()) {
                        roomManager.deleteRoom(currentRoomId);
                        console.log(`[Socket] Deleted empty room ${currentRoomId}`);
                    }
                }
            }
        });
    });

    // Periodic cleanup
    setInterval(() => {
        roomManager.cleanup();
    }, 60000);

    return () => roomManager.saveAll();
}
