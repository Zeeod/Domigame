/** Kingdom overview: every card a player may meet in the game is listed. */
import { describe, it, expect } from 'vitest';
import { GameRoomV2 } from '../../server/GameRoomV2.js';
import { StateSerializerV2 } from '../../server/StateSerializerV2.js';
import { CardRegistry } from '../../shared/cards/index.js';
import { KingdomHelper, cardsOfPile } from '../../client/utils/KingdomHelper.js';

const noop = () => undefined;
const io: any = { to: () => ({ emit: noop }), emit: noop, sockets: { sockets: new Map() } };
const FILL = ['village', 'smithy', 'market', 'moat', 'cellar', 'workshop', 'remodel', 'laboratory', 'festival', 'chapel'];

function game(kingdom: string[], landscapes: string[] = []) {
    const room = new GameRoomV2(io, 'ov_' + kingdom[0] + landscapes.join(''), { landscapeInstructions: landscapes, sheltersMode: 'never' } as any);
    for (let i = 1; i <= 3; i++) room.addPlayer({ id: 's' + i, join: noop, emit: noop } as any, 'A' + i, '#fff', 't' + i);
    room.players.forEach(p => (p.isReady = true));
    room.startGame(kingdom);
    return room.gameState;
}
const withFill = (id: string) => [id, ...FILL.filter(f => f !== id)].slice(0, 10);
const view = (s: any) => StateSerializerV2.serialize(s, 't1').public as any;
const listed = (s: any) => KingdomHelper.getAllGameCards(view(s)).flatMap(g => g.cards.map(e => e.card.id));
const group = (s: any, title: RegExp) => KingdomHelper.getAllGameCards(view(s)).find(g => title.test(g.title))?.cards.map(e => e.card.id) ?? [];

describe('Fiche du royaume', () => {
    it('montre chaque Château, du dessus au dessous, et les Victoires et Trésors du royaume', () => {
        const s = game(['castles_pile', 'gardens', 'hoard', ...FILL.slice(0, 7)]);
        expect(group(s, /Château/)).toEqual(['humble_castle', 'crumbling_castle', 'small_castle', 'haunted_castle', 'opulent_castle', 'sprawling_castle', 'grand_castle', 'kings_castle']);
        expect(group(s, /^Réserve/)).toEqual(expect.arrayContaining(['gardens', 'hoard', 'village']));
    });

    it('montre les cartes des autres piles mixtes, les bienfaits, les évolutions…', () => {
        expect(cardsOfPile('knights').length).toBe(10);
        expect(cardsOfPile('encampment_plunder_pile').map(e => [e.card.id, e.copies])).toEqual([['encampment', 5], ['plunder', 5]]);
        expect(listed(game(withFill('page')))).toEqual(expect.arrayContaining(['treasure_hunter', 'warrior', 'hero', 'champion']));
        expect(listed(game(withFill('druid')))).toEqual(expect.arrayContaining(['the_earths_gift', 'the_winds_gift', 'will_o_wisp']));
        expect(listed(game(withFill('fool')))).toEqual(expect.arrayContaining(['lost_in_the_woods', 'lucky_coin']));
        expect(listed(game(withFill('necromancer')))).toContain('zombie_mason');
        expect(listed(game(withFill('border_guard')))).toEqual(expect.arrayContaining(['horn', 'lantern']));
        const bm = game(withFill('black_market'));
        expect(listed(bm)).toEqual(expect.arrayContaining(bm.blackMarketDeck!.map((c: any) => c.id)));
    });

    it('n’oublie aucune carte, pour tous les royaumes et paysages', () => {
        const missing: string[] = [];
        const landscapes = CardRegistry.getLandscapeCandidates().map((c: any) => c.id);
        for (const id of [...CardRegistry.getKingdomCandidates(), ...landscapes]) {
            const s: any = landscapes.includes(id) ? game(FILL, [id]) : game(withFill(id));
            const got = new Set(listed(s));
            const piles = [...Object.keys(s.supply), ...Object.keys(s.nonSupply)];
            const need = new Set<string>([...piles.filter(p => !CardRegistry.get(p)?.mixedPile), ...s.landscapes]);
            for (const z of [s.supply, s.nonSupply]) for (const p of Object.values(z) as any[]) (p.cards || []).forEach((c: any) => need.add(c.id));
            for (const p of s.players) [...p.hand, ...p.deck].forEach((c: any) => need.add(c.id));
            s.trash.forEach((c: any) => need.add(c.id));
            for (const p of piles) CardRegistry.getRelatedCardIds(p).forEach(r => need.add(r));
            for (const n of need) if (!got.has(n)) missing.push(`${id} : ${n}`);
        }
        expect(missing).toEqual([]);
    }, 120000);
});

describe('Voyageurs', () => {
    it('Page et Paysan : 5 cartes de chaque évolution, hors Réserve', () => {
        const s: any = game(['page', 'peasant', ...FILL.slice(0, 8)]);
        for (const id of ['treasure_hunter', 'warrior', 'hero', 'champion', 'soldier', 'fugitive', 'disciple', 'teacher']) {
            expect(s.nonSupply[id]?.count, id).toBe(5);
            expect(s.supply[id]).toBeUndefined();
        }
    });
});
