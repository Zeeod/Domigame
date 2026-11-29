/**
 * Room option "scores hidden": the scores are not sent to anyone during the game, then shown at the end.
 */
import { describe, it, expect } from 'vitest';
import { GameRoomV2 } from '../../server/GameRoomV2.js';
import { StateSerializerV2 } from '../../server/StateSerializerV2.js';

const noop = () => undefined;
const io: any = { to: () => ({ emit: noop }), emit: noop, sockets: { sockets: new Map() } };
const KINGDOM = ['cellar', 'village', 'smithy', 'market', 'militia', 'workshop', 'festival', 'laboratory', 'chapel', 'remodel'];

function setup(hide: boolean) {
    const room = new GameRoomV2(io, 'hidden_' + Math.random(), { kingdomCards: KINGDOM, sheltersMode: 'never', landscapeInstructions: [], turnTimeoutMs: 0 } as any);
    room.addPlayer({ id: 's1', join: noop, emit: noop } as any, 'A', '#fff', 'p1');
    room.addPlayer({ id: 's2', join: noop, emit: noop } as any, 'B', '#fff', 'p2');
    room.updateSetup('s1', { hideScores: hide });
    room.players.forEach(p => (p.isReady = true));
    room.startGame(KINGDOM);
    const t = (room as any).turnTimer; if (t) clearTimeout(t);
    return room;
}

describe('Scores cachés pendant la partie', () => {
    it('les scores ne sont envoyés à personne quand l\'hôte les cache', () => {
        const room = setup(true);
        const view = StateSerializerV2.serialize(room.gameState, 'p1');
        expect(view.public.hideScores).toBe(true);
        expect(view.public.players.every(p => p.score === null)).toBe(true);
    });

    it('ils réapparaissent à la fin de la partie', () => {
        const room = setup(true);
        const ended = { ...room.gameState, isGameOver: true } as any;
        const view = StateSerializerV2.serialize(ended, 'p2');
        expect(view.public.hideScores).toBe(false);
        expect(view.public.players.every(p => typeof p.score === 'number')).toBe(true);
    });

    it('par défaut, les scores sont visibles', () => {
        const room = setup(false);
        const view = StateSerializerV2.serialize(room.gameState, 'p1');
        expect(view.public.players.every(p => p.score === 3)).toBe(true);
    });
});
