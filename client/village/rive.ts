/**
 * The other bank of the river, across the bridge: what the cards of the player bring, whatever their expansion.
 * Each expansion raises its monument there, taller with more of its cards, and each card sends someone who lives there.
 * It follows from the cards alone (Village.owned): nothing more is kept or sent.
 */
import { CardRegistry } from '../../shared/cards';
import { EXPANSION_IDS, EXPANSION_LABELS, getCardExpansion, type ExpansionId } from '../../shared/cards/expansions';
import type { Resource } from '../../shared/village';
import { themeFor, type Theme } from '../fx/themes';
import { castOf } from './casting';
import { placeOf, type Lot } from './places';
import { MEETINGS, upAtNight, type Meeting } from './rencontres';

/** Its name, what it gives when it is touched, and the colours of its fireworks */
export const MONUMENTS: Record<ExpansionId, { name: string; gives: Resource; colours: string[] }> = {
    base: { name: 'Le vieux puits', gives: 'food', colours: ['#ecd06a', '#8fb65a'] },
    intrigue: { name: 'Le théâtre des masques', gives: 'wood', colours: ['#c94f6f', '#f3e3bf'] },
    seaside: { name: 'La caravelle', gives: 'food', colours: ['#8fd0ea', '#fff'] },
    alchemy: { name: 'Le laboratoire', gives: 'iron', colours: ['#7fe08a', '#b58ae6'] },
    prosperity: { name: 'La trésorerie', gives: 'iron', colours: ['#f7d35c', '#fff2b8'] },
    cornucopia: { name: 'La fête des moissons', gives: 'food', colours: ['#f0923c', '#ecd06a'] },
    guilds: { name: 'La halle des guildes', gives: 'wood', colours: ['#c9a24e', '#7da2d6'] },
    hinterlands: { name: 'Le caravansérail', gives: 'stone', colours: ['#f0c27a', '#d9704a'] },
    dark_ages: { name: 'Les ruines', gives: 'stone', colours: ['#a49cb8', '#6f6a86'] },
    adventures: { name: 'L’auberge des aventuriers', gives: 'food', colours: ['#ffb84d', '#8fb65a'] },
    empires: { name: 'Les arènes', gives: 'stone', colours: ['#e0574c', '#f3e3bf'] },
    nocturne: { name: 'Le manoir hanté', gives: 'stone', colours: ['#9b7ad6', '#9fe8e0'] },
    renaissance: { name: 'L’atelier de l’inventeur', gives: 'iron', colours: ['#e0a35a', '#8fd0ea'] },
    menagerie: { name: 'Les écuries', gives: 'food', colours: ['#c98f56', '#8fb65a'] },
    allies: { name: 'Le camp des alliés', gives: 'wood', colours: ['#5d9cc0', '#e0574c', '#ecd06a'] },
    plunder: { name: 'Le bateau pirate', gives: 'iron', colours: ['#f7d35c', '#e0574c'] },
    rising_sun: { name: 'La pagode', gives: 'wood', colours: ['#f29ab4', '#fff0f3'] },
    promos: { name: 'La montgolfière', gives: 'wood', colours: ['#e0574c', '#ecd06a', '#5d9cc0'] },
};
/** The first ones near the bridge; the ships stay on the water */
const GROUND: [number, number][] = [[152, 106], [246, 102], [340, 106], [432, 104], [160, 212], [254, 216], [348, 212], [434, 216]];
const WATER: Partial<Record<ExpansionId, [number, number]>> = { seaside: [44, 104], plunder: [40, 206] };
export const STONES: [number, number] = [296, 160];
/** The land starts here; the river is on its left */
export const EAST = 92;
export const FOLK = 26;
const EVERY = 45;
/** In every game: they bring nobody */
export const COMMON = new Set(['copper', 'silver', 'gold', 'platinum', 'estate', 'duchy', 'province', 'colony', 'curse', 'hovel', 'necropolis', 'overgrown_estate']);

export interface Monument { of: ExpansionId; x: number; y: number; cards: number; level: number; pop: number; since: number; cheer: number }
export interface Folk { card: string; name: string; theme: Theme; look: number; x: number; y: number; tx: number; ty: number; w: number; face: 1 | -1; step: number; say: number; /** Asleep, out of sight */ home?: boolean; /** Walking in the village itself, for so many seconds; below 0: on the way to the bridge */ here?: number; path?: [number, number][] }
export type FarEgg = 'sirene' | 'fees' | Meeting;
export interface Answer { egg?: FarEgg; got?: { of: Resource; n: number }; text?: string }

export const levelFor = (cards: number) => (cards >= 7 ? 3 : cards >= 3 ? 2 : 1);

export class Rive {
    marks: Monument[] = []; folk: Folk[] = [];
    /** The places that found no room in the village */
    lots: Lot[] = [];
    passing: { k: 'sirene' | 'fees'; x: number; y: number; t: number; life: number }[] = [];
    t = 0; night = false;
    /** A meeting: they join first (on: 0), then it happens */
    scene?: { k: Meeting; a: Folk; b: Folk; on: number; x: number };
    private next = 14;
    private met = new Set<string>();
    private touched = { zone: '', n: 0, at: -9 };
    constructor(private r: () => number) {}

    /** The cards owned, each counted at its highest; what is new is told, unless it is a page opened again */
    sync(owned: Record<string, number>): Map<string, string> {
        const told = new Map<string, string>(), count = new Map<ExpansionId, number>();
        for (const [id, n] of Object.entries(owned)) {
            const def = n > 0 && !COMMON.has(id) && CardRegistry.get(id);
            if (!def) continue;
            const of = getCardExpansion(def) ?? 'base';
            count.set(of, (count.get(of) ?? 0) + n);
            if (!this.met.has(id) && !placeOf(id)) {
                this.met.add(id);
                // Full: the oldest inhabitant of a place moves out first, then the oldest of all
                if (this.folk.length >= FOLK) { const old = this.folk.findIndex(f => !castOf(f.card) && !this.busy(f)); this.folk.splice(old < 0 ? this.folk.findIndex(f => !this.busy(f)) : old, 1); }
                const x = 110 + this.r() * 340;
                this.folk.push({ card: id, name: def.name, theme: themeFor(id), look: (this.met.size * 13 + 5) % 105, x, y: 124 + this.r() * 20, tx: x, ty: 130, w: 0, face: 1, step: 0, say: 0 });
                told.set(id, castOf(id) ? `${def.name} : arrivée au village !` : `${def.name} : quelqu’un arrive au village.`);
            }
            const m = this.marks.find(o => o.of === of), level = levelFor(count.get(of)!);
            if (!m) {
                const p = WATER[of] ?? GROUND[this.marks.filter(o => !WATER[o.of]).length];
                if (!p) continue;
                this.marks.push({ of, x: p[0], y: p[1], cards: n, level, pop: 1, since: this.t - EVERY + 12, cheer: 0 });
                told.set(id, `${EXPANSION_LABELS[of]} : ${MONUMENTS[of].name.replace(/^L/, 'l')} apparaît sur l’autre rive !`);
            } else if (level > m.level) { m.level = level; m.pop = 1; told.set(id, `${MONUMENTS[of].name} s’agrandit sur l’autre rive.`); }
        }
        for (const m of this.marks) m.cards = Math.max(m.cards, count.get(m.of) ?? 0);
        return told;
    }
    /** The ground left by the monuments, from the farthest: two places on each. Then, when expansions are many, between them */
    settle(rest: [string, string][], old: Map<string, Lot>) {
        const free = GROUND.slice(this.marks.filter(o => !WATER[o.of]).length).reverse().flatMap(([x, y]): [number, number][] => [[x - 25, y], [x + 25, y + 4]]);
        free.push([352, 166], [446, 170], [178, 166]);
        this.lots = rest.slice(0, free.length).map(([card, name], i) => ({ card, name, place: placeOf(card)!, x: free[i][0], y: free[i][1], pop: old.get(card)?.pop ?? 1 }));
    }
    full(m: Monument) { return this.t - m.since > EVERY; }
    get waiting() { return this.marks.some(m => this.full(m)); }

    private busy(f: Folk) { return !!this.scene && (this.scene.a === f || this.scene.b === f); }
    private meet(dt: number) {
        const s = this.scene, run = (f: Folk, x: number, y: number, v: number) => {
            const d = Math.hypot(x - f.x, y - f.y);
            if (d < 1) return true;
            const k = Math.min(1, (v * dt) / d);
            if (Math.abs(x - f.x) > 0.8) f.face = x > f.x ? 1 : -1;
            f.x += (x - f.x) * k; f.y += (y - f.y) * k; f.step += dt * 11; f.w = 0; f.say = 0;
            return d < 2;
        };
        if (!s) {
            if (this.t < this.next) return;
            this.next = this.t + 8;
            const home = this.folk.filter(f => f.here === undefined && !f.home), can = (Object.keys(MEETINGS) as Meeting[]).flatMap(k => {
                const a = home.filter(f => MEETINGS[k].a.has(f.card)), b = home.filter(f => MEETINGS[k].b.has(f.card) && f !== a[0]);
                return a.length && b.length ? [{ k, a: a[0], b: b[Math.floor(this.r() * b.length)] }] : [];
            });
            if (can.length) { this.next = this.t + 35 + this.r() * 45; this.scene = { ...can[Math.floor(this.r() * can.length)], on: 0, x: 0 }; }
            return;
        }
        const { chase, icon } = MEETINGS[s.k];
        if (!s.on) {
            const ax = chase ? 132 : 300, A = run(s.a, ax, 137, 42), B = run(s.b, chase ? ax - 24 : ax + 17, chase ? 138 : 137, 42);
            if (A && B) { s.on = 0.01; s.a.face = 1; s.b.face = chase ? 1 : -1; }
            return;
        }
        s.on += dt;
        if (chase) {
            // Along the road and back, around the standing stones
            const at = (u: number): [number, number] => (u < 320 ? [132 + u, 137] : u < 360 ? [452, 137 + (u - 320)] : u < 680 ? [452 - (u - 360), 177] : [132, Math.max(137, 177 - (u - 680))]), u = s.on * 62;
            for (const [f, late] of [[s.a, 0], [s.b, 22]] as const) { const [x, y] = at(Math.max(0, u - late)); if (Math.abs(x - f.x) > 0.3) f.face = x > f.x ? 1 : -1; f.x = x; f.y = y; f.step += dt * 13; f.w = 0; }
            if (u > 740) this.part();
        } else {
            s.a.face = 1; s.b.face = -1; s.a.w = s.b.w = 1; s.a.step += dt * 3;
            if (s.on > 11) { this.part(); return; }
            if (icon === 'heart') s.b.say = 0.2;
        }
    }
    private part() { const s = this.scene!; this.scene = undefined; for (const f of [s.a, s.b]) { f.w = 1.5; f.tx = f.x; f.ty = f.y; f.say = 2.4; } }

    step(dt: number) {
        this.t += dt;
        this.meet(dt);
        const q = this.r;
        for (const o of this.lots) o.pop = Math.max(0, o.pop - dt * 1.4);
        for (const m of this.marks) { m.pop = Math.max(0, m.pop - dt * 1.6); m.cheer = Math.max(0, m.cheer - dt); }
        this.passing = this.passing.filter(p => (p.t += dt) < p.life);
        for (const f of this.folk) {
            f.say = Math.max(0, f.say - dt);
            if (f.here !== undefined || this.busy(f)) continue;
            if (this.night && !upAtNight(f.card)) { this.sleep(f, dt); continue; }
            if (f.home) { if ((f.w -= dt) <= 0) { f.home = false; f.tx = f.x; f.ty = f.y; } continue; }
            if ((f.w -= dt) > 0) continue;
            const d = Math.hypot(f.tx - f.x, f.ty - f.y);
            if (d < 1) {
                f.w = 1.5 + q() * 5;
                // Along the road, or in front of a monument
                const m = q() < 0.5 ? this.marks[Math.floor(q() * this.marks.length)] : undefined;
                if (m && !WATER[m.of]) { f.tx = Math.max(EAST + 12, Math.min(470, m.x - 34 + q() * 68)); f.ty = m.y + 6 + q() * 10; } else { f.tx = 104 + q() * 362; f.ty = 124 + q() * 22; }
                if (q() < 0.2) f.say = 2.4;
                continue;
            }
            const v = Math.min(d, (f.theme === 'ride' ? 26 : 15) * dt);
            if (Math.abs(f.tx - f.x) > 0.8) f.face = f.tx > f.x ? 1 : -1;
            f.x += ((f.tx - f.x) / d) * v; f.y += ((f.ty - f.y) / d) * v; f.step += dt * 7;
        }
    }

    /** To the door of the nearest monument, then in; without any, across the bridge */
    private sleep(f: Folk, dt: number) {
        if (f.home) return;
        const doors = this.marks.filter(m => !WATER[m.of]).map((m): [number, number] => [m.x, m.y + 3]);
        const [x, y] = doors.sort((a, b) => Math.hypot(a[0] - f.x, a[1] - f.y) - Math.hypot(b[0] - f.x, b[1] - f.y))[0] ?? [EAST, 124], d = Math.hypot(x - f.x, y - f.y), v = Math.min(d, 24 * dt);
        if (d < 2) { f.home = true; f.w = 1 + this.r() * 9; return; }
        if (Math.abs(x - f.x) > 0.8) f.face = x > f.x ? 1 : -1;
        f.w = 0; f.x += ((x - f.x) / d) * v; f.y += ((y - f.y) / d) * v; f.step += dt * 8;
    }

    markAt(x: number, y: number): Monument | undefined { return [...this.marks].sort((a, b) => b.y - a.y).find(m => Math.abs(x - m.x) < 36 && y < m.y + 5 && y > m.y - 62); }
    folkAt(x: number, y: number, reach: number): Folk | undefined { return this.folk.filter(f => f.here === undefined && !f.home).map(f => ({ f, d: Math.hypot(f.x - x, f.y - 8 - y) })).filter(o => o.d < reach).sort((a, b) => a.d - b.d)[0]?.f; }

    /** Mine: it gives something. That of someone else only answers */
    touch(x: number, y: number, mine: boolean, reach = 10): Answer {
        const f = this.folkAt(x, y, reach), m = f ? undefined : this.markAt(x, y), zone = f ? '' : m ? '' : Math.hypot(x - STONES[0], y - STONES[1] + 7) < 17 ? 'stones' : x < EAST - 8 && y > 60 && !(y > 114 && y < 132) ? 'water' : '';
        this.touched = { zone, n: zone && zone === this.touched.zone && this.t - this.touched.at < 2.5 ? this.touched.n + 1 : 1, at: this.t };
        if (f) { f.say = 3; if (!this.busy(f)) { f.w = 2.5; f.tx = f.x; f.ty = f.y; } return { text: f.name }; }
        if (m) {
            m.cheer = 2.6;
            const { name, gives } = MONUMENTS[m.of], n = m.level + 1;
            if (!mine || !this.full(m)) return { text: `${name} · ${EXPANSION_LABELS[m.of]}, ${m.cards} carte${m.cards > 1 ? 's' : ''}` };
            m.since = this.t;
            return { got: { of: gives, n }, text: name };
        }
        const lot = this.lots.find(o => Math.abs(x - o.x) < 25 && y < o.y + 4 && y > o.y - 40);
        if (lot) { lot.pop = 1; return { text: lot.name }; }
        if (zone === 'stones' && this.touched.n >= 3) { this.touched.n = 0; this.passing.push({ k: 'fees', x: STONES[0], y: STONES[1], t: 0, life: 9 }); return { egg: 'fees' }; }
        if (zone === 'water' && this.touched.n >= 4) { this.touched.n = 0; this.passing.push({ k: 'sirene', x: Math.max(16, Math.min(70, x)), y: Math.max(76, y), t: 0, life: 8 }); return { egg: 'sirene' }; }
        return {};
    }
}
/** For the test: every expansion has its place */
export const ALL = EXPANSION_IDS;
