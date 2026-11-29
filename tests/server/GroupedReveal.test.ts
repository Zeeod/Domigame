/**
 * An attack that makes each other player reveal cards (Cardinal): one group per player.
 * The attacker sees every group, each player only their own; same in the log.
 */
import { describe, it, expect } from 'vitest';
import { produce } from 'immer';
import { GameRoomV2 } from '../../server/GameRoomV2.js';
import { StateSerializerV2 } from '../../server/StateSerializerV2.js';
import { EffectUtils } from '../../shared/engine/EffectUtils.js';
import { createCardInstance } from '../../shared/engine/CardInstance.js';

const noop = () => undefined;
const io: any = { to: () => ({ emit: noop }), emit: noop, sockets: { sockets: new Map() } };
const KINGDOM = ['cellar', 'village', 'smithy', 'market', 'militia', 'workshop', 'festival', 'laboratory', 'chapel', 'remodel'];

function setup() {
    const room = new GameRoomV2(io, 'reveal_' + Math.random(), { kingdomCards: KINGDOM, sheltersMode: 'never', landscapeInstructions: [], turnTimeoutMs: 0 } as any);
    ['A', 'B', 'C'].forEach((n, i) => room.addPlayer({ id: 's' + i, join: noop, emit: noop } as any, n, '#fff', 'p' + i));
    room.players.forEach(p => (p.isReady = true));
    room.startGame(KINGDOM);
    const t = (room as any).turnTimer; if (t) clearTimeout(t);
    return room;
}

describe('Cartes dévoilées par plusieurs joueurs (attaque)', () => {
    it('l\'attaquant voit tout, chaque victime seulement ses cartes', () => {
        const room = setup();
        const gs = room.gameState;
        const attacker = gs.players[gs.currentPlayerIndex];
        const [v1, v2] = gs.players.filter(p => p.id !== attacker.id);
        room.gameState = produce(gs, d => {
            const a = d.players.find(p => p.id === attacker.id)!;
            EffectUtils.revealToAttacker(d as any, d.players.find(p => p.id === v1.id)! as any, a as any, [createCardInstance('gold'), createCardInstance('village')], 'Cardinal : cartes dévoilées');
            EffectUtils.revealToAttacker(d as any, d.players.find(p => p.id === v2.id)! as any, a as any, [createCardInstance('smithy'), createCardInstance('copper')], 'Cardinal : cartes dévoilées');
        });

        const forAttacker = StateSerializerV2.serialize(room.gameState, attacker.id).public as any;
        expect(forAttacker.revealedCards.groups.map((g: any) => g.playerId)).toEqual([v1.id, v2.id]);

        const forV1 = StateSerializerV2.serialize(room.gameState, v1.id).public as any;
        expect(forV1.revealedCards.groups.map((g: any) => g.playerId)).toEqual([v1.id]);

        // Log: names for the attacker and the player concerned, not for the other victim
        const text = (view: any) => view.logs.map((l: any) => l.message).join('\n');
        expect(text(forAttacker)).toMatch(/Or, Village/);
        expect(text(forAttacker)).toMatch(/Forgeron, Cuivre/);
        expect(text(forV1)).toMatch(/Or, Village/);
        expect(text(forV1)).not.toMatch(/Forgeron, Cuivre/);
        expect(text(forV1)).toMatch(new RegExp(`${v2.name} dévoile 2 cartes\.`));
    });
});
