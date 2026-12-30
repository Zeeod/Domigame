import { describe, expect, it } from 'vitest';
import '../../shared/cards';
import { DARK, villageDay } from '../../client/village/heure';
import { Village } from '../../client/village/engine';
import { RAID_WARN } from '../../shared/village';

const live = (v: Village, seconds: number) => { for (let i = 0; i < seconds * 10; i++) v.step(0.1); };
const home = (v: Village) => v.men.filter(m => m.st === 'home').length;

describe('La nuit du village', () => {
    it('elle revient souvent, courte, la même pour tous', () => {
        const hours = Array.from({ length: 600 }, (_, s) => villageDay(s * 1000)), dark = hours.filter(h => h > DARK).length;
        expect(Math.min(...hours)).toBeGreaterThanOrEqual(0);
        expect(Math.max(...hours)).toBeLessThanOrEqual(1);
        expect(dark / 600).toBeGreaterThan(0.2);
        expect(dark / 600).toBeLessThan(0.3);
        expect(hours.slice(0, 300)).toEqual(hours.slice(300));
    });
    it('les villageois rentrent, sauf celui à qui on donne un ordre ; au matin ils reprennent', () => {
        const v = new Village(1);
        v.day = 0.95; live(v, 50);
        expect(home(v)).toBe(3);
        const m = v.men[0];
        v.send(m, 'wood'); live(v, 40);
        expect([m.st === 'home', home(v)]).toEqual([false, 2]);
        const wood = v.stock.wood;
        v.day = 0.2; live(v, 60);
        expect(home(v)).toBe(0);
        expect(v.stock.wood).toBeGreaterThan(wood);
    });
    it('les méchants et la garde restent dehors, les autres rentrent', () => {
        const v = new Village(2);
        v.cards({ bandit: 1, baker: 1, militia: 1, princess: 1, witch: 1 });
        v.day = 0.3; live(v, 120);
        v.day = 0.95; live(v, 60);
        const out = v.far.folk.filter(f => !f.home).map(f => f.card).sort();
        expect(out).toEqual(['bandit', 'militia', 'witch']);
        v.day = 0.2; live(v, 30);
        expect(v.far.folk.some(f => f.home)).toBe(false);
    });
});
describe('Les raids', () => {
    it('seuls les méchants et les cartes Attaque peuvent partir', () => {
        const v = new Village(3);
        v.cards({ copper: 7, bandit: 1, baker: 1, militia: 1, library: 1, witch: 1, highwayman: 1 });
        expect(v.raiders().map(r => r.card).sort()).toEqual(['bandit', 'highwayman', 'militia', 'witch']);
        expect(new Village(3).raiders()).toEqual([]);
    });
    it('à l’abri, on ne perd rien ; sinon un peu de ce qu’on a le plus, et moins avec une garde', () => {
        const v = new Village(4);
        v.stock = { food: 3, wood: 20, stone: 1, iron: 0 };
        v.invade('bandit'); live(v, 10);
        expect(v.raider!.x).toBeGreaterThan(60);
        v.cards({ baker: 1, militia: 1 }); live(v, 0.5);
        v.hide(16); live(v, 8);
        expect(home(v)).toBe(3);
        expect(v.visitors.filter(f => !f.home).map(f => f.card)).toEqual(['militia']);
        expect(v.rob(true)).toBeNull();
        expect(v.stock.wood).toBe(20);
        live(v, 40);
        expect(v.visitors.some(f => f.home)).toBe(false);
        expect([v.raid, home(v)]).toEqual([undefined, 0]);
        v.stock.wood = 20; v.invade('bandit'); live(v, RAID_WARN); v.stock.wood = 20;
        // Guarded: half
        expect(v.rob(false)).toEqual({ of: 'wood', n: 2 });
        expect(v.stock.wood).toBe(18);
        const alone = new Village(5);
        alone.stock.wood = 20; alone.invade('bandit');
        expect(alone.rob(false)).toEqual({ of: 'wood', n: 4 });
        v.stock = { food: 1, wood: 0, stone: 0, iron: 0 }; v.invade('bandit');
        expect(v.rob(false)).toBeNull();
    });
});
