import { describe, expect, it } from 'vitest';
import { GameRoomV2 } from '../../server/GameRoomV2';
import { StateSerializerV2 } from '../../server/StateSerializerV2';
import { RulesValidator } from '../../shared/engine/RulesValidator';

function game() {
    const noop = () => undefined;
    const io: any = { to: () => ({ emit: noop }), emit: noop, sockets: { sockets: new Map() } };
    const kingdom = ['village', 'smithy', 'market', 'moat', 'cellar', 'chapel', 'workshop', 'militia', 'festival', 'laboratory'];
    const room = new GameRoomV2(io, 'buyable', { kingdomCards: kingdom } as any);
    for (const n of ['1', '2']) room.addPlayer({ id: 's' + n, join: noop, emit: noop } as any, 'J' + n, '#fff', 't' + n);
    room.players.forEach(p => (p.isReady = true));
    room.startGame(kingdom);
    const t = (room as any).turnTimer; if (t) clearTimeout(t);
    const s: any = JSON.parse(JSON.stringify(room.gameState));
    s.landscapes = ['museum', 'ride', 'way_of_the_ox'];
    s.phase = 'BUY'; s.pendingDecision = undefined;
    Object.assign(s.players[s.currentPlayerIndex], { coins: 4, buys: 1 });
    return s;
}

describe('Ce qui peut être acheté', () => {
    it('un Événement oui ; un Jalon ou une Voie jamais, ni une carte trop chère', () => {
        const s = game();
        const { buyable } = StateSerializerV2.serialize(s, s.players[0].id).public as any;
        expect(buyable).toContain('ride');
        expect(buyable).toContain('silver');
        for (const id of ['museum', 'way_of_the_ox', 'gold']) expect(buyable).not.toContain(id);
        const me = s.players[s.currentPlayerIndex].id;
        expect(RulesValidator.validate(s, me, { type: 'BUY_LANDSCAPE', landscapeId: 'museum' } as any).valid).toBe(false);
    });
    it("rien hors de la phase Achat, ni sans achat restant, ni un Événement avec une Dette", () => {
        const s = game();
        const me = s.players[s.currentPlayerIndex];
        const buyable = () => (StateSerializerV2.serialize(s, me.id).public as any).buyable as string[];
        me.debt = 2;
        expect(buyable()).not.toContain('ride');
        me.debt = 0; me.buys = 0;
        expect(buyable()).toEqual([]);
        me.buys = 1; s.phase = 'ACTION';
        expect(buyable()).toEqual([]);
    });
});
