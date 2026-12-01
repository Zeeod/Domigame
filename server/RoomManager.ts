/**
 * RoomManager - Manages all game rooms
 */

import crypto from 'crypto';
import { Server } from 'socket.io';
import { GameRoomV2 } from './GameRoomV2.js';

const MAX_ROOMS = 60;

export class RoomManager {
    static isRoomId(id: string): boolean { return /^[A-Z0-9]{4,12}$/.test(id); }

    private io: Server;
    private rooms: Map<string, GameRoomV2> = new Map();

    constructor(io: Server) {
        this.io = io;
    }

    /**
     * Create a new room
     */
    createRoom(roomId?: string): GameRoomV2 | null {
        if (this.rooms.size >= MAX_ROOMS) return null;
        let id = roomId;

        if (!id) {
            // The id of a private room is what lets people in: it cannot be guessed
            const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
            do {
                id = '';
                for (let i = 0; i < 10; i++) id += chars.charAt(crypto.randomInt(chars.length));
            } while (this.rooms.has(id));
        }

        const room = new GameRoomV2(this.io, id);
        this.rooms.set(id, room);
        return room;
    }

    /**
     * Get a room by ID
     */
    getRoom(roomId: string): GameRoomV2 | undefined {
        return this.rooms.get(roomId);
    }

    /**
     * Delete a room
     */
    deleteRoom(roomId: string): void {
        this.rooms.delete(roomId);
    }

    /** The server is stopping: the games being played can be resumed afterwards */
    saveAll(): void {
        for (const room of this.rooms.values()) room.saveNow();
    }

    /**
     * Clean up empty rooms
     */
    cleanup(): void {
        const ABANDONED_TIMEOUT = 5 * 60 * 1000; // 5 minutes
        for (const [id, room] of this.rooms) {
            if (room.isEmpty() || room.isAbandoned(ABANDONED_TIMEOUT)) {
                this.rooms.delete(id);
                console.log(`[ROOM] Cleanup: Deleted ${room.isEmpty() ? 'empty' : 'abandoned'} room ${id}`);
            }
        }
    }

    /** Rooms shown on the home page (visible, with at least one connected player) */
    listPublicRooms() {
        return Array.from(this.rooms.values()).map(r => r.publicSummary()).filter(Boolean);
    }

    /**
     * Get all room IDs
     */
    getRoomIds(): string[] {
        return Array.from(this.rooms.keys());
    }
}
