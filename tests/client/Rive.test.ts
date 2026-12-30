import { describe, expect, it } from 'vitest';
import '../../shared/cards';
import { CardRegistry } from '../../shared/cards';
import { EXPANSION_IDS, getCardExpansion } from '../../shared/cards/expansions';
import { SURPRISES } from '../../client/surprises/carnet';
import { ORNES } from '../../client/flore/ornes';
import { bunting } from '../../client/flore/Drapeaux';
import { vine, vineSvg } from '../../client/flore/vine';
import { SCENES } from '../../client/fx/scenes';
import { Village } from '../../client/village/engine';
import { MONUMENT } from '../../client/village/monuments';
import { FOLK, levelFor, MONUMENTS, STONES } from '../../client/village/rive';
import { castIds, castOf } from '../../client/village/casting';
import { builds } from '../../client/village/lots';
import { placeIds, placeOf } from '../../client/village/places';
import { isThing, knows } from '../../client/village/cast';
import { MEETINGS, type Meeting } from '../../client/village/rencontres';

const COMMON = ['copper', 'silver', 'gold', 'platinum', 'estate', 'duchy', 'province', 'colony', 'curse', 'hovel', 'necropolis', 'overgrown_estate'];
const list = Object.values(CardRegistry.getAll() as any) as any[];
const all = (Array.isArray(CardRegistry.getAll()) ? CardRegistry.getAll() : list.length ? list : [...(CardRegistry.getAll() as any).values()]) as any[];
const of = (e: string) => all.filter(c => getCardExpansion(c) === e && !COMMON.includes(c.id)).map(c => c.id);

describe('L’autre rive', () => {
    it('chaque extension a des cartes, son monument, et il grandit', () => {
        for (const e of EXPANSION_IDS) {
            const ids = of(e), v = new Village(1);
            expect(ids.length, e).toBeGreaterThan(0);
            expect(MONUMENTS[e].name && MONUMENT[e].draw, e).toBeTruthy();
            v.cards({ [ids[0]]: 1 });
            expect(v.far.marks.map(m => [m.of, m.level]), e).toEqual([[e, 1]]);
            // Someone, or a place: never both
            expect([...v.far.folk.map(f => f.card), ...v.lots.map(o => o.card)]).toEqual([ids[0]]);
            v.cards({ [ids[0]]: 7 });
            expect(v.far.marks[0].level).toBe(3);
        }
        expect([1, 2, 3, 6, 7].map(levelFor)).toEqual([1, 1, 2, 2, 3]);
    });
    it('toutes les extensions à la fois : jamais deux monuments au même endroit, personne hors du dessin', () => {
        const v = new Village(2), owned: Record<string, number> = { copper: 7, estate: 3 };
        for (const e of EXPANSION_IDS) of(e).slice(0, 5).forEach(id => { owned[id] = 1; });
        v.cards(owned);
        expect(new Set(v.far.marks.map(m => `${m.x} ${m.y}`)).size).toBe(v.far.marks.length);
        expect(v.far.marks.length).toBe(10);
        for (let i = 0; i < 3000; i++) v.step(0.1);
        for (const f of v.far.folk) { expect(f.x).toBeGreaterThan(0); expect(f.x).toBeLessThan(480); expect(f.y).toBeGreaterThan(60); expect(f.y).toBeLessThan(240); }
    });
    it('un monument donne de temps en temps, chez soi seulement ; la page rouverte et la visite le retrouvent', () => {
        const v = new Village(3);
        v.cards({ [of('seaside')[0]]: 1 });
        for (let i = 0; i < 400; i++) v.step(0.1);
        const m = v.far.marks[0], before = v.stock.food;
        expect(v.touchFar(m.x, m.y - 40, false).got).toBeUndefined();
        expect(v.touchFar(m.x, m.y - 40, true).got).toEqual({ of: 'food', n: 2 });
        expect(v.stock.food).toBeGreaterThan(before);
        expect(v.touchFar(m.x, m.y - 40, true).got).toBeUndefined();
        const again = new Village(3, v.shot()), seen = new Village(9);
        seen.follow(v.shot());
        for (const o of [again, seen]) expect(o.far.marks.map(x => x.of)).toEqual(['seaside']);
    });
    it('ses deux surprises se trouvent', () => {
        const v = new Village(4);
        const tap = (x: number, y: number, n: number) => { let e; for (let i = 0; i < n; i++) e = v.touchFar(x, y, true).egg ?? e; return e; };
        expect(tap(...STONES, 3)).toBe('fees');
        expect(tap(40, 160, 4)).toBe('sirene');
        expect(Object.keys(SURPRISES.village)).toEqual(expect.arrayContaining(['fees', 'sirene']));
    });
});
describe('Les personnages des cartes', () => {
    it('chaque ligne de la distribution est une vraie carte, et se dessine', () => {
        const ids = new Set(all.map(c => c.id));
        expect(castIds().filter(id => !ids.has(id))).toEqual([]);
        expect(castIds().filter(id => !knows(castOf(id)!))).toEqual([]);
        expect(castOf('bandit')).toMatchObject({ hat: 'hood', hand: 'sword' });
    });
    it('chaque carte qu’on peut avoir a son personnage ou son lieu, jamais les deux', () => {
        const ids = new Set(all.map(c => c.id)), deck = ['ACTION', 'TREASURE', 'VICTORY', 'NIGHT', 'ATTACK', 'REACTION', 'DURATION', 'RUINS', 'SHELTER', 'HEIRLOOM', 'CASTLE', 'KNIGHT'];
        expect(placeIds().filter(id => !ids.has(id) || castOf(id) || !builds(placeOf(id)!) || (placeOf(id)!.sign !== '-' && !isThing(placeOf(id)!.sign) && placeOf(id)!.sign !== 'crown'))).toEqual([]);
        const owned = all.filter(c => !COMMON.includes(c.id) && (c.types ?? []).some((t: string) => deck.includes(String(t).toUpperCase())));
        expect(owned.length).toBeGreaterThan(400);
        expect(owned.filter(c => !castOf(c.id) && !placeOf(c.id)).map(c => c.id)).toEqual([]);
    });
    it('les lieux se bâtissent sans se marcher dessus, laissent leur terrain aux maisons, et se retrouvent au même endroit', () => {
        const v = new Village(8), ids = placeIds().filter(id => ['base', 'dark_ages', 'seaside'].includes(getCardExpansion(all.find(c => c.id === id)) as string) && !COMMON.includes(id) && id !== 'library');
        v.cards({ library: 1 });
        expect(v.lots.map(o => o.card)).toEqual(['library']);
        expect(v.far.folk).toEqual([]);
        expect(v.lotAt(v.lots[0].x, v.lots[0].y - 10)?.card).toBe('library');
        const spots = () => v.lots.map(o => `${o.card} ${o.x} ${o.y}`);
        for (let i = 0; i < 13; i++) {
            const was = spots();
            v.stock = { food: 99, wood: 99, stone: 99, iron: 99 };
            v.build('house'); v.cards({ [ids[i]]: 1 });
            expect(spots().slice(0, was.length)).toEqual(was);
            const at = [...v.b.map(b => `${b.x} ${b.y}`), ...v.lots.map(o => `${o.x} ${o.y}`)];
            expect(new Set(at).size).toBe(at.length);
        }
        expect(v.houses).toBeGreaterThanOrEqual(5);
        expect(v.lots.length + v.far.lots.length).toBeGreaterThan(12);
        const again = new Village(8, JSON.parse(JSON.stringify(v.shot()))), seen = new Village(9);
        seen.follow(v.shot());
        for (const o of [again, seen]) { expect(o.lots.map(l => `${l.card} ${l.x} ${l.y}`)).toEqual(spots()); expect(o.far.lots.map(l => l.card)).toEqual(v.far.lots.map(l => l.card)); }
    });
    it('une carte gagnée traverse le village, puis passe le pont', () => {
        const v = new Village(5);
        v.cards({ bandit: 1 });
        expect(v.visitors.map(f => f.card)).toEqual(['bandit']);
        for (let i = 0; i < 100; i++) v.step(0.1);
        const f = v.visitors[0];
        expect(f.x).toBeGreaterThan(60);
        expect(v.visitorAt(f.x, f.y - 8)).toBe(f);
        for (let i = 0; i < 1200 && v.visitors.length; i++) v.step(0.1);
        expect(v.visitors).toEqual([]);
        // The page opened again: already there, on the other bank
        expect(new Village(5, v.shot()).far.folk.map(o => [o.card, o.here])).toEqual([['bandit', undefined]]);
    });
    it('le village plein, la dernière carte gagnée arrive quand même', () => {
        const v = new Village(6), ids = castIds();
        v.cards(Object.fromEntries(ids.slice(0, 40).map(id => [id, 1])));
        v.cards({ [ids[41]]: 1 });
        expect(v.far.folk.length).toBe(FOLK);
        expect(v.far.folk.some(f => f.card === ids[41])).toBe(true);
    });
    it('chaque rencontre arrive toute seule, avec des cartes qui existent', () => {
        const ids = new Set(all.map(c => c.id));
        for (const k of Object.keys(MEETINGS) as Meeting[]) {
            const { a, b } = MEETINGS[k];
            expect([...a, ...b].filter(id => !ids.has(id)), k).toEqual([]);
            const v = new Village(7), one = [...a][0], two = [...b].find(id => id !== one)!;
            v.cards({ [one]: 1, [two]: 1 });
            let seen = false, ended = false;
            for (let i = 0; i < 4000 && !ended; i++) { v.step(0.1); if (v.far.scene?.k === k && v.far.scene.on > 1.5) seen = true; else if (seen && !v.far.scene) ended = true; }
            expect([k, seen, ended]).toEqual([k, true, true]);
            expect(Object.keys(SURPRISES.village)).toContain(k);
        }
    });
});
describe('Les ornements', () => {
    it('chaque lieu a les siens, tous différents, avec de quoi trouver les surprises', () => {
        const drawn = Object.keys(SCENES).map(s => {
            const orne = ORNES[s as keyof typeof ORNES];
            const flags = bunting(0, 300, 10, 0, orne);
            const svg = vineSvg(vine([[0, 0], [200, 10], [400, 0]], { seed: 3, roses: [[0.5, 10]], orne }));
            expect(svg, s).toContain('rose');
            expect(svg + flags, s).not.toMatch(/NaN|undefined/);
            return svg;
        });
        expect(new Set(drawn).size).toBe(12);
    });
});
