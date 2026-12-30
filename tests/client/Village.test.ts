import { describe, expect, it } from 'vitest';
import { cleanVillage, MAX_CASTLE, MAX_PEOPLE } from '../../shared/village';
import { PROJECTS } from '../../client/village/catalog';
import { DECO_SPOTS, SHORE, Village } from '../../client/village/engine';
import { MEETINGS } from '../../client/village/rencontres';
import { SURPRISES } from '../../client/surprises/carnet';
import '../../shared/cards';

const live = (v: Village, seconds: number) => { for (let i = 0; i < seconds * 10; i++) v.step(0.1); };

describe('Le village', () => {
    it('chacun rapporte ce que son travail donne', () => {
        const v = new Village(1);
        expect(v.men.length).toBe(3);
        const before = { ...v.stock };
        live(v, 150);
        for (const r of ['food', 'wood', 'stone'] as const) expect(v.stock[r]).toBeGreaterThan(before[r] + 1);
        expect(v.stock.iron).toBe(before.iron);
    });
    it('on bâtit la forge soi-même, puis elle change la pierre en fer', () => {
        const v = new Village(2);
        expect(v.closed('forge')).toMatch(/bâtir une forge/);
        expect(v.build('forge')).toBe(false);
        v.stock = { food: 5, wood: 9, stone: 9, iron: 0 };
        expect(v.build('forge')).toBe(true);
        expect(v.stock).toEqual({ food: 5, wood: 5, stone: 5, iron: 0 });
        v.send(v.men[0], 'build');
        live(v, 70);
        expect(v.ready('forge')).toBe(true);
        v.men.forEach(m => v.send(m, 'forge'));
        live(v, 90);
        expect(v.stock.iron).toBeGreaterThan(1);
        expect(v.stock.stone).toBeGreaterThanOrEqual(0);
    });
    it('tout peut être bâti, sans jamais bloquer personne ni dépasser les limites', () => {
        const v = new Village(3);
        for (let turn = 0; turn < 40; turn++) {
            v.stock = { food: 99, wood: 99, stone: 99, iron: 99 };
            (Object.keys(PROJECTS) as (keyof typeof PROJECTS)[]).forEach(k => v.build(k));
            v.men.forEach((m, i) => { if (i % 3 === 0) v.send(m, 'build'); });
            live(v, 12);
        }
        expect(Object.keys(PROJECTS).every(k => v.full(k as any))).toBe(true);
        expect(v.men.length).toBe(MAX_PEOPLE);
        expect(v.find('castle')!.l).toBe(MAX_CASTLE);
        expect(v.deco.length).toBe(Object.keys(DECO_SPOTS).length);
        for (const job of ['field', 'wood', 'stone', 'fish', 'forge'] as const) {
            v.men.forEach(m => v.send(m, job));
            live(v, 45);
            for (const m of v.men) { expect(Number.isFinite(m.x + m.y)).toBe(true); expect(m.x).toBeLessThanOrEqual(SHORE); }
            expect(v.men.some(m => m.st === 'work' || m.load || m.path.length)).toBe(true);
        }
    });
    it('les cartes donnent des coups de pouce, une seule fois chacune', () => {
        const v = new Village(4);
        v.cards({ copper: 7, estate: 3, smithy: 1, province: 2 });
        expect(v.fields.length).toBe(4);
        expect(v.find('forge')).toBeTruthy();
        expect(v.find('castle')!.l).toBe(3);
        const s = JSON.stringify(v.stock);
        v.cards({ copper: 7, estate: 2, smithy: 1, province: 2 });
        v.cards({ copper: 7, estate: 3, smithy: 1, province: 2 });
        expect(JSON.stringify(v.stock)).toBe(s);
        expect(v.fields.length).toBe(4);
    });
    it('se garde, se rouvre et se suit de loin', () => {
        const v = new Village(5);
        v.stock = { food: 50, wood: 50, stone: 50, iron: 50 };
        v.build('house'); v.build('castle'); v.build('fountain'); v.build('mill');
        live(v, 5);
        const shot = JSON.parse(JSON.stringify(v.shot()));
        expect(cleanVillage(shot)).toEqual(shot);
        expect(new Village(5, shot).shot()).toEqual(shot);
        const seen = new Village(9, new Village(5).shot());
        seen.follow(shot);
        expect(seen.shot()).toMatchObject({ b: expect.arrayContaining(shot.b), deco: shot.deco, stock: shot.stock });
        expect(seen.b.length).toBe(shot.b.length);
    });
    it('un village abîmé ou truqué est nettoyé', () => {
        expect(cleanVillage(null)).toBeNull();
        expect(cleanVillage({ b: 'x' })).toBeNull();
        const c = cleanVillage({ b: [['castle', 99, 5], ['castle', 1, 1], ['fusee', 1, 1], ...Array(39).fill(['house', 1, 1])], jobs: Array(99).fill('voleur'), deco: ['statue', 'statue', 1], fields: 1e9, stock: { food: -4, wood: NaN, stone: 1e9 }, owned: { copper: 7, '<b>': 2 } })!;
        expect(c.b.filter(b => b[0] === 'castle')).toEqual([['castle', 6, 1]]);
        expect(c.b.filter(b => b[0] === 'house').length).toBe(12);
        expect(c).toMatchObject({ fields: 6, deco: ['statue'], stock: { food: 0, wood: 0, stone: 999, iron: 0 }, owned: { copper: 7 } });
        expect(c.jobs).toEqual(Array(16).fill('rest'));
    });
    it('un cadeau arrive, le messager repart ; un cochon mange un champ', () => {
        const v = new Village(6);
        v.men.forEach(m => v.send(m, 'rest'));
        const wood = v.stock.wood;
        v.receive('Alice', 'wood');
        live(v, 60);
        expect(v.stock.wood).toBe(wood + 2);
        expect(v.men.length).toBe(3);
        v.fields[0].g = 1;
        v.receive('Alice', 'pig');
        live(v, 8);
        expect(v.fields[0].g).toBeLessThan(0.2);
    });
    it('chaque surprise du carnet peut être trouvée', () => {
        const v = new Village(7), got = new Set<string>(), tap = (x: number, y: number, n: number) => { for (let i = 0; i < n; i++) { const e = v.touch(x, y); if (e) got.add(e); v.step(0.1); } };
        v.stock = { food: 99, wood: 99, stone: 99, iron: 99 };
        v.build('fountain'); v.build('mill'); v.find('mill')!.p = 1;
        for (let i = 0; i < 3; i++) { const e = v.touch(v.hens[0].x, v.hens[0].y - 4); if (e) got.add(e); }
        v.day = 0.43; tap(240, 9, 3);
        tap(424, 130, 3); tap(109, 178, 2); tap(464, 200, 5); tap(240, 105, 3); tap(104, 80, 3); tap(330, 200, 6);
        v.day = 0.95; tap(240, 60, 3);
        got.add(v.put(v.men[0], 462, 200)!); got.add(v.put(v.men[1], 240, 80)!);
        expect([...got].sort()).toEqual(Object.keys(SURPRISES.village).filter(k => !(k in MEETINGS) && k !== 'fees' && k !== 'sirene' /* the other bank: Rive.test.ts */).sort());
        live(v, 40);
        expect(v.men[0].x).toBeLessThan(SHORE);
    });
});
