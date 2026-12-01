/** Those who watch see the hands only when the host chose so. */
import { describe, it, expect } from 'vitest';
import { GameRoomV2 } from '../../server/GameRoomV2.js';

const noop = () => undefined;

describe('Spectators', () => {
    it('see no hand unless the host allows it', () => {
        const sent: Record<string, any> = {};
        const io: any = { to: (id: string) => ({ emit: (e: string, d: any) => { if (e === 'game_state') sent[id] = d; } }), emit: noop, sockets: { sockets: new Map() } };
        const r: any = new GameRoomV2(io, 'SPECTATE01', { turnTimeoutMs: 0 } as any);
        r.addPlayer({ id: 's1', join: noop, emit: noop }, 'Tom', '#fff', 'p_tom');
        r.addPlayer({ id: 's2', join: noop, emit: noop }, 'Max', '#fff', 'p_max');
        r.players.forEach((p: any) => { p.isReady = true; });
        r.startGame();
        r.addPlayer({ id: 's3', join: noop, emit: noop }, 'Curieux', '#fff', 'p_cur');
        const host = r.players.find((p: any) => p.isHost).socketId;

        r.configureSpectator('s3', { followId: 'p_tom', revealAll: true });
        expect(sent.s3.spectatorData).toBeUndefined();
        expect(sent.s3.private?.hand ?? []).toEqual([]);

        r.updateSetup(host, { spectatorsSeeHands: true });
        r.configureSpectator('s3', { revealAll: true });
        expect(sent.s3.spectatorData.length).toBe(2);
    });
});
