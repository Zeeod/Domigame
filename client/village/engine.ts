/**
 * The life of a village, without any drawing (draw.ts) nor window (VillageWindow.tsx): people who walk, work and carry,
 * building sites, animals, gifts, and what answers when it is touched often enough.
 */
import { CardRegistry } from '../../shared/cards';
import { GIFT_SIZE, MAX_CASTLE, MAX_FIELDS, MAX_HOUSES, MAX_PEOPLE, MAX_STOCK, RESOURCES, type BuildingKind, type DecorKind, type Gift, type Job, type Loot, type Resource, RAID_LOOT, RAID_WARN, type Stock, type VillageShot } from '../../shared/village';
import { themeFor, type Theme } from '../fx/themes';
import { placeOf, type Lot } from './places';
import { castOf } from './casting';
import { DARK } from './heure';
import { guards, prowls, upAtNight } from './rencontres';
import { COMMON, Rive, type Folk } from './rive';
import { PEOPLE, PROJECTS, type Price, type Project } from './catalog';

export const W = 480, H = 240;
/** The shore, and where the land starts under the hills */
export const SHORE = 440, TOP = 54;

export interface Building { k: BuildingKind; x: number; y: number; l: number; v: number; p: number; up?: number; pop?: number }
export interface Field { x: number; y: number; g: number }
export type Load = Resource | 'gift';
export type Icon = 'heart' | 'note' | 'sleep' | 'stone' | 'house';
export interface Man {
    name: string; look: number; x: number; y: number; job: Job; path: [number, number][];
    st: 'think' | 'go' | 'work' | 'drop' | 'idle' | 'sit' | 'swim' | 'dance' | 'home'; /** Sent to work at night: stays up until the morning */ late?: boolean; next?: Man['st']; w: number; face: 1 | -1; step: number;
    load: Load | null; amount: number; held?: boolean; at?: Field | Building | null; f?: Field | Building | null; crown?: number; say?: { icon: Icon; t: number }; guest?: boolean; gift?: Resource;
}
export interface Hen { x: number; y: number; tx: number; ty: number; w: number; face: 1 | -1; hop: number; colour: number }
/** Passing things: the monster, the dragon, the frog… t goes from 0 to life */
export interface Passing { k: 'serpent' | 'dragon' | 'frog' | 'ghost' | 'mole' | 'egg' | 'coins' | 'pig' | 'splash'; x: number; y: number; t: number; life: number; f?: Field }
export type Egg = 'oeuf_or' | 'baignade' | 'couronne' | 'serpent' | 'dragon' | 'moulin' | 'voeu' | 'fantome' | 'epouvantail' | 'taupe' | 'tresor';

/** Where things go: the first ones near the square */
const HOMES: [number, number][] = [[192, 114], [300, 118], [160, 142], [340, 150], [206, 172], [374, 134], [262, 184], [384, 172], [176, 206], [306, 206], [236, 224], [400, 206]];
const SPOTS: Record<Exclude<BuildingKind, 'house'>, [number, number]> = { castle: [240, 88], manor: [330, 94], church: [164, 88], mill: [104, 96], forge: [296, 162], tower: [380, 98], market: [240, 142], barn: [56, 138], dock: [434, 172], pen: [352, 226] };
/** Where the places of the cards go: the ground of the last houses (their number, the last first, so that no house has to move), and two corners. Five houses always keep theirs */
const LOTS: (number | [number, number])[] = [11, 10, 9, [44, 188], 8, 7, 6, [46, 234], 5];
const FIELDS: [number, number][] = [[88, 170], [130, 176], [88, 196], [130, 202], [88, 222], [130, 228]];
export const DECO_SPOTS: Record<DecorKind, [number, number]> = { fountain: [240, 113], flowers: [212, 124], statue: [270, 113], lamps: [206, 134], maypole: [270, 222] };
export const LAMPS: [number, number][] = [[206, 136], [276, 138], [120, 134], [350, 126], [226, 200]];
const FOOT: Record<BuildingKind, number> = { castle: 104, manor: 40, church: 38, mill: 18, forge: 34, tower: 16, market: 36, barn: 26, dock: 0, pen: 44, house: 22 };
export const SCARECROW: [number, number] = [109, 186], QUARRY: [number, number] = [414, 96], LONE_TREE: [number, number] = [424, 142], FIRE: [number, number] = [226, 156], BARN = SPOTS.barn;
const OF_THEME: Partial<Record<Theme, Project>> = { forge: 'forge', steel: 'forge', sea: 'dock', nature: 'mill', village: 'house', festive: 'market', holy: 'church', scholar: 'church', dark: 'tower', magic: 'tower', brew: 'tower', ride: 'pen', beast: 'pen' };

const CELL = 6, GW = W / CELL, GH = H / CELL;
export const seeded = (s: number) => { let a = s | 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/** The sun until the evening, then the moon */
export function skyBody(day: number): { moon: boolean; x: number; y: number } {
    if (day > 0.86) return { moon: true, x: 94, y: 13 };
    const s = day / 0.86;
    return { moon: false, x: Math.round(40 + s * 400), y: Math.round(34 - Math.sin(s * Math.PI) * 25) };
}

export class Village {
    b: Building[] = []; fields: Field[] = []; men: Man[] = []; hens: Hen[] = []; deco: DecorKind[] = []; passing: Passing[] = [];
    puffs: { x: number; y: number; a: number }[] = [];
    trees: { x: number; y: number; v: number; cut: number }[] = [];
    stock: Stock = { food: 4, wood: 5, stone: 2, iron: 0 };
    owned: Record<string, number> = {};
    dog = { x: 230, y: 140, face: 1 as 1 | -1, step: 0, moving: false };
    /** The places that the cards raised here; the others are across the river */
    lots: Lot[] = [];
    t = 0; day = 0.3; wild = 0; scare = 0;
    /** Seconds left with everybody indoors */
    shelter = 0;
    /** Someone sent by a neighbour, for t seconds; what is taken */
    raid?: { card: string; look: number; t: number; loot?: Loot };
    /** Always this hour (the pictures at the end of the game), rather than that of the clock */
    fixed?: number;
    /** What happened since the last look: told by the window */
    news: string[] = [];
    /** The other bank, where the cards of the expansions go */
    far: Rive;
    private r: () => number;
    private grid = new Uint8Array(GW * GH);
    private touched = { zone: '', n: 0, at: -9, x: 0, y: 0 };

    constructor(seed = 1, shot?: VillageShot) {
        this.r = seeded(seed);
        this.far = new Rive(seeded(seed + 77));
        const q = seeded(5);
        for (let i = 0; i < 26; i++) this.trees.push({ x: q() * 62 + 2, y: 60 + q() * 48, v: i, cut: 0 });
        for (let i = 0; i < 16; i++) { const x = 90 + q() * 290, y = 52 + q() * 9; if (x < 180 || x > 300) this.trees.push({ x, y, v: i, cut: 0 }); }
        [[...LONE_TREE], [14, 234], [424, 236], [418, 218], [28, 206]].forEach(([x, y], i) => this.trees.push({ x, y, v: i ? i : 3, cut: 0 }));
        for (let i = 0; i < 3; i++) this.hens.push({ x: 30 + i * 9, y: 148 + i * 3, tx: 30, ty: 150, w: i, face: 1, hop: 0, colour: i });
        if (shot) this.restore(shot);
        else {
            this.raise('barn', true); this.raise('castle', true); this.raise('house', true); this.raise('field', true);
            (['field', 'wood', 'stone'] as Job[]).forEach((job, i) => { const m = this.welcome(job)!; m.x = 220 + i * 14; m.y = 128 + (i % 2) * 5; m.path = []; m.st = 'think'; });
        }
    }

    // — What stands there ————————————————————————————————
    find(k: BuildingKind) { return this.b.find(b => b.k === k); }
    ready(k: BuildingKind) { return this.b.some(b => b.k === k && b.p >= 1); }
    get houses() { return this.b.filter(b => b.k === 'house').length; }
    sites() { return this.b.filter(b => b.p < 1 || b.up !== undefined); }
    private block() {
        this.grid.fill(0);
        const put = (x: number, y: number, w: number, h: number) => {
            for (let j = Math.floor((y - h) / CELL); j <= Math.floor((y - 1) / CELL); j++) for (let i = Math.floor((x - w / 2) / CELL); i <= Math.floor((x + w / 2 - 1) / CELL); i++) if (i >= 0 && j >= 0 && i < GW && j < GH) this.grid[j * GW + i] = 1;
        };
        this.b.forEach(b => FOOT[b.k] && put(b.x, b.y, b.k === 'castle' ? (b.l > 3 ? 104 : b.l > 1 ? 66 : 30) : FOOT[b.k], b.k === 'pen' ? 20 : 8));
        this.lots.forEach(o => put(o.x, o.y, 30, 8));
        this.deco.forEach(d => (d === 'fountain' || d === 'statue') && put(...DECO_SPOTS[d], 14, 5));
        for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) if (j < TOP / CELL || i * CELL >= SHORE - 6) this.grid[j * GW + i] = 1;
    }
    private raise(k: Project, done = false): boolean {
        if (k === 'field') {
            if (this.fields.length >= MAX_FIELDS) return false;
            const [x, y] = FIELDS[this.fields.length];
            this.fields.push({ x, y, g: done ? 0.7 : 0.1 });
            return true;
        }
        if (k in DECO_SPOTS) {
            if (this.deco.includes(k as DecorKind)) return false;
            this.deco.push(k as DecorKind);
        } else if (k === 'house') {
            const n = this.houses;
            if (this.full('house')) return false;
            this.b.push({ k, x: HOMES[n][0], y: HOMES[n][1], l: 1, v: n, p: done ? 1 : 0 });
        } else {
            const kind = k as Exclude<BuildingKind, 'house'>;
            if (this.find(kind)) return false;
            this.b.push({ k: kind, x: SPOTS[kind][0], y: SPOTS[kind][1], l: 1, v: 0, p: done ? 1 : 0 });
        }
        this.block();
        return true;
    }

    // — Building ————————————————————————————————————
    price(k: Exclude<Project, 'barn'>): Price {
        const p = PROJECTS[k].price;
        if (k === 'castle') { const l = this.find('castle')?.l ?? 1; return { stone: 3 + l * 3, iron: 1 + l }; }
        if (k === 'house') { const n = Math.floor(this.houses / 2); return { wood: p.wood! + n, food: p.food! + n }; }
        return p;
    }
    /** Nothing left to build of this kind */
    full(k: Project): boolean {
        if (k === 'house') { const n = this.houses; return n >= MAX_HOUSES || this.lots.some(o => o.x === HOMES[n][0] && o.y === HOMES[n][1]); }
        if (k === 'field') return this.fields.length >= MAX_FIELDS;
        if (k === 'castle') { const c = this.find('castle'); return !c || c.l >= MAX_CASTLE || c.up !== undefined; }
        return this.deco.includes(k as DecorKind) || !!this.find(k as BuildingKind);
    }
    canPay(p: Price) { return RESOURCES.every(r => this.stock[r] >= (p[r] ?? 0)); }
    build(k: Exclude<Project, 'barn'>): boolean {
        const p = this.price(k);
        if (this.full(k) || !this.canPay(p)) return false;
        RESOURCES.forEach(r => { this.stock[r] -= p[r] ?? 0; });
        if (k === 'castle') this.find('castle')!.up = 0;
        else this.raise(k);
        return true;
    }
    private finished(b: Building) {
        b.p = 1; b.pop = 1;
        if (b.up !== undefined) { b.up = undefined; b.l = Math.min(MAX_CASTLE, b.l + 1); this.block(); this.news.push('Le château s’agrandit.'); return; }
        const extra = b.k === 'house' || b.k === 'church' || b.k === 'manor';
        const who = extra ? this.welcome() : null;
        const names = { house: 'Une maison', church: 'La chapelle', manor: 'Le manoir', forge: 'La forge', mill: 'Le moulin', market: 'Le marché', dock: 'Le ponton', pen: 'L’enclos', tower: 'La tour', castle: 'Le château', barn: 'La grange' };
        this.news.push(`${names[b.k]} : c’est fini !${who ? ` ${who.name} s’installe.` : ''}`);
    }
    private add(r: Resource, n: number) { this.stock[r] = Math.min(MAX_STOCK, this.stock[r] + n); }

    /** Each card that is a place has it standing: here while there is ground, then on the other bank. It follows from the cards and the houses alone */
    private settle() {
        const old = new Map([...this.lots, ...this.far.lots].map(o => [o.card, o])), min = Math.max(5, this.houses);
        const ids = Object.keys(this.owned).filter(id => this.owned[id] > 0 && !COMMON.has(id) && placeOf(id) && CardRegistry.get(id)).map((id): [string, string] => [id, CardRegistry.get(id)!.name]);
        const free = LOTS.filter(s => typeof s !== 'number' || s >= min).map(s => (typeof s === 'number' ? HOMES[s] : s));
        this.lots = ids.slice(0, free.length).map(([card, name], i) => ({ card, name, place: placeOf(card)!, x: free[i][0], y: free[i][1], pop: old.get(card)?.pop ?? 1 }));
        this.far.settle(ids.slice(free.length), old);
        this.block();
    }
    lotAt(x: number, y: number): Lot | undefined { return [...this.lots].sort((a, b) => b.y - a.y).find(o => Math.abs(x - o.x) < 25 && y < o.y + 4 && y > o.y - 40); }

    // — The cards of the player —————————————————————————
    /** Everything owned, as the game tells it: only what is new counts */
    cards(owned: Record<string, number>) {
        const before = { ...this.owned };
        // A trashed card takes nothing away, and gives again only when there are more of them than ever
        for (const [id, n] of Object.entries(owned)) this.owned[id] = Math.max(this.owned[id] ?? 0, n);
        const known = new Set(this.far.folk), across = this.far.sync(this.owned);
        // They come by the road on the left and look around before they cross the bridge
        this.far.folk.filter(f => !known.has(f)).slice(-5).forEach((f, i) => { f.here = 38 + i * 4; f.x = 2 - i * 13; f.y = 119 + (i % 2) * 3; f.path = [[70, 121], [170, 126]]; });
        this.settle();
        let said = 0;
        for (const [id, n] of Object.entries(owned)) for (let i = before[id] ?? 0; i < n; i++) {
            const text = this.card(id), far = i === (before[id] ?? 0) && across.get(id);
            for (const t of [far, text]) if (t && said++ < 3) this.news.push(t);
        }
    }
    private card(id: string): string | null {
        const name = CardRegistry.get(id)?.name ?? id;
        if (['copper', 'hovel', 'necropolis', 'overgrown_estate'].includes(id)) return null;
        if (id === 'estate') { if (this.raise('field')) return `${name} : un champ de plus.`; this.add('food', 3); return `${name} : 3 blé.`; }
        if (id === 'duchy') { if (this.raise('manor')) return `${name} : un manoir se prépare.`; this.add('stone', 4); return `${name} : 4 pierre.`; }
        if (id === 'province' || id === 'colony') {
            const c = this.find('castle')!;
            if (c.l < MAX_CASTLE) { c.l++; c.pop = 1; this.block(); return `${name} : le château gagne en hauteur !`; }
            this.add('iron', 3); return `${name} : 3 fer.`;
        }
        if (id === 'curse') { this.fields.forEach(f => { f.g = 0.05; }); return `${name} : la récolte est perdue…`; }
        const coin: Record<string, number> = { silver: 1, gold: 2, platinum: 3 };
        if (coin[id]) { this.add('iron', coin[id]); return `${name} : ${coin[id]} fer.`; }
        if (placeOf(id)) { this.add('wood', 2); return (this.owned[id] ?? 0) > 1 || COMMON.has(id) ? `${name} : 2 bois.` : `${name} : ${this.far.lots.some(o => o.card === id) ? 'le lieu apparaît sur l’autre rive' : 'le lieu apparaît au village'} !`; }
        const k = CardRegistry.get(id) ? OF_THEME[themeFor(id)] : undefined;
        if (k && this.raise(k)) return `${name} : un chantier s’ouvre.`;
        this.add('wood', 2); this.add('stone', 1);
        return `${name} : 2 bois et 1 pierre.`;
    }

    // — People ——————————————————————————————————————
    welcome(job: Job = 'rest'): Man | null {
        const i = this.men.filter(m => !m.guest).length;
        if (i >= MAX_PEOPLE) return null;
        const m: Man = { name: PEOPLE[i], look: (i * 13 + 3) % 105, x: 3, y: 119, job, path: [], st: 'think', w: 0, face: 1, step: 0, load: null, amount: 0 };
        this.men.push(m);
        return m;
    }
    count(job: Job) { return this.men.filter(m => m.job === job && !m.guest).length; }
    /** Someone at rest, or else from the busiest place */
    spare(job: Job): Man | undefined {
        const at = (j: Job) => this.men.filter(m => m.job === j && !m.guest);
        const idle = at('rest')[0] ?? (this.sites().length ? undefined : at('build')[0]);
        if (idle || job === 'rest') return idle;
        const from = (['field', 'wood', 'stone', 'fish', 'forge', 'build'] as Job[]).filter(j => j !== job).sort((a, b) => at(b).length - at(a).length)[0];
        return at(from)[0];
    }
    /** Why nobody can do it, or null */
    closed(job: Job): string | null {
        if (job === 'forge' && !this.ready('forge')) return this.find('forge') ? 'La forge n’est pas finie.' : 'Il faut d’abord bâtir une forge.';
        if (job === 'fish' && !this.ready('dock')) return this.find('dock') ? 'Le ponton n’est pas fini.' : 'Il faut d’abord bâtir un ponton.';
        return null;
    }
    get night() { return this.day > DARK; }
    send(m: Man, job: Job, at?: Field | Building | null) { m.late = this.night; m.job = job; m.load = null; m.at = at ?? null; m.st = 'think'; m.w = 0; m.path = []; }
    walkTo(m: Man, x: number, y: number) { this.send(m, 'rest'); this.go(m, x, y, 'idle'); }

    private go(m: Man, x: number, y: number, next: Man['st']) { m.path = this.way(m.x, m.y, x, y); m.st = 'go'; m.next = next; }
    /** The door of his house */
    private goHome(m: Man) {
        const homes = this.b.filter(b => b.p >= 1 && ['house', 'church', 'manor', 'castle'].includes(b.k)), b = homes[Math.max(0, this.men.indexOf(m)) % homes.length] ?? this.b[0];
        this.go(m, b.x, b.y + 4, 'home');
    }
    /** Everybody runs indoors, and goes back to work afterwards */
    hide(seconds: number) {
        this.shelter = Math.max(this.shelter, seconds);
        for (const m of this.men) if (!m.guest && !m.held && m.st !== 'home') { m.crown = undefined; m.say = undefined; this.goHome(m); }
    }

    // — Raids ———————————————————————————————————————
    /** Those of the player who can be sent: the villains, and the cards that attack */
    raiders(): { card: string; name: string }[] {
        return Object.keys(this.owned).filter(id => { const c = this.owned[id] > 0 && !COMMON.has(id) && CardRegistry.get(id); return c && castOf(id) && (prowls(id) || c.types.some(t => String(t).toUpperCase() === 'ATTACK')); }).map(card => ({ card, name: CardRegistry.get(card)!.name }));
    }
    get guarded() { return Object.keys(this.owned).some(id => this.owned[id] > 0 && guards(id)); }
    invade(card: string) { this.shelter = 0; this.raid = { card, look: 41, t: 0 }; }
    /** He is on the square. Everybody hidden: nothing. Else some of what there is most of, half as much where there are guards */
    rob(safe: boolean): Loot | null {
        const of = [...RESOURCES].sort((a, b) => this.stock[b] - this.stock[a])[0];
        let n = safe ? 0 : Math.min(RAID_LOOT, Math.floor(this.stock[of] / 2));
        if (n && this.guarded) n = Math.ceil(n / 2);
        // Nobody was looking: he is on the square all the same
        if (this.raid) this.raid.t = Math.max(this.raid.t, RAID_WARN);
        if (!n) return null;
        this.stock[of] -= n;
        if (this.raid) this.raid.loot = { of, n };
        this.hide(5);
        return { of, n };
    }
    /** Where the raider is: along the road to the square, a moment there, then back, faster */
    get raider(): Folk | undefined {
        const r = this.raid;
        if (!r) return undefined;
        const road: [number, number][] = [[-14, 118], [130, 125], [238, 134]], along = (k: number): [number, number] => { const a = k < 0.55 ? 0 : 1, u = a ? (k - 0.55) / 0.45 : k / 0.55; return [road[a][0] + (road[a + 1][0] - road[a][0]) * u, road[a][1] + (road[a + 1][1] - road[a][1]) * u]; };
        const back = r.t - RAID_WARN - 3, k = back > 0 ? 1 - back / 8 : Math.min(1, r.t / RAID_WARN), [x, y] = along(Math.max(0, k));
        return { card: r.card, name: CardRegistry.get(r.card)?.name ?? 'Un bandit', theme: 'shadow', look: r.look, x, y, tx: x, ty: y, w: k >= 1 ? 1 : 0, face: back > 0 ? -1 : 1, step: r.t * (back > 0 ? 12 : 7), say: 0 };
    }

    private think(m: Man) {
        const q = this.r;
        if (!m.guest && (this.shelter > 0 || (this.night && !m.late && !m.load))) { this.goHome(m); return; }
        if (m.load) { this.go(m, m.load === 'gift' ? 232 + q() * 16 : BARN[0] + 6 + q() * 8, m.load === 'gift' ? 148 : BARN[1] + 4, 'drop'); return; }
        const site = this.sites();
        if (m.job === 'field' && this.fields.length) {
            const f = m.at && 'g' in m.at ? m.at : this.fields[Math.floor(q() * this.fields.length)];
            m.f = f; this.go(m, f.x - 14 + q() * 28, f.y - 3 - q() * 10, 'work');
        } else if (m.job === 'forge' && this.ready('forge')) {
            const b = this.find('forge')!;
            m.f = b;
            if (this.stock.stone < 1) { m.say = { icon: 'stone', t: 3 }; this.go(m, b.x - 14 + q() * 28, b.y + 7, 'idle'); return; }
            this.go(m, b.x + q() * 14, b.y + 4, 'work');
        } else if (m.job === 'wood') {
            const up = this.trees.slice(0, 26).filter(t => !t.cut), t = up[Math.floor(q() * up.length)] ?? this.trees[0];
            m.f = null; m.at = null; this.go(m, Math.max(8, t.x - 7), t.y + 1, 'work');
        } else if (m.job === 'stone') { m.f = null; this.go(m, QUARRY[0] - 14 + q() * 26, QUARRY[1] + 3 + q() * 4, 'work'); }
        else if (m.job === 'fish' && this.ready('dock')) { m.f = null; this.go(m, 433, 170 + q() * 3, 'work'); }
        else if (m.job === 'build' && site.length) {
            const b = m.at && 'k' in m.at && site.includes(m.at) ? m.at : site[0], half = Math.min(30, FOOT[b.k] / 2 + 2);
            m.f = b; this.go(m, b.x - half + q() * half * 2, b.y + 4, 'work');
        } else {
            m.f = null;
            const pole = this.deco.includes('maypole') && q() < 0.3;
            if (pole) this.go(m, DECO_SPOTS.maypole[0] - 12 + q() * 24, DECO_SPOTS.maypole[1] + 3, 'dance');
            else if (this.day > 0.72 && q() < 0.75) { const a = q() * 6.3; this.go(m, FIRE[0] + Math.cos(a) * 16, FIRE[1] + 1 + Math.sin(a) * 6, 'sit'); }
            else if (this.lots.length && q() < 0.45) { const o = this.lots[Math.floor(q() * this.lots.length)]; this.go(m, o.x - 14 + q() * 28, Math.min(H - 3, o.y + 5), 'idle'); }
            else this.go(m, 180 + q() * 170, 108 + q() * 112, 'idle');
        }
    }

    /** A* on a small grid, then straight lines where nothing is in the way */
    way(x0: number, y0: number, x1: number, y1: number): [number, number][] {
        const g = this.grid, id = (a: number, b: number) => b * GW + a, clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
        const sx = clamp(Math.floor(x0 / CELL), 0, GW - 1), sy = clamp(Math.floor(y0 / CELL), 0, GH - 1), ex = clamp(Math.floor(x1 / CELL), 0, GW - 1), ey = clamp(Math.floor(y1 / CELL), 0, GH - 1);
        const cost = new Float32Array(GW * GH).fill(1e9), from = new Int32Array(GW * GH).fill(-1), done = new Uint8Array(GW * GH), open: [number, number, number][] = [[0, sx, sy]];
        const start = id(sx, sy);
        cost[start] = 0;
        let best = start, near = 1e9;
        while (open.length) {
            let k = 0;
            for (let i = 1; i < open.length; i++) if (open[i][0] < open[k][0]) k = i;
            const [, a, b] = open.splice(k, 1)[0], me = id(a, b);
            if (done[me]) continue;
            done[me] = 1;
            const d = Math.hypot(a - ex, b - ey);
            if (d < near) { near = d; best = me; }
            if (d === 0) break;
            for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
                const c = a + i, e = b + j;
                if ((!i && !j) || c < 0 || e < 0 || c >= GW || e >= GH) continue;
                const n = id(c, e);
                if (g[n] && !g[me]) continue;
                const v = cost[me] + (i && j ? 1.41 : 1);
                if (v < cost[n]) { cost[n] = v; from[n] = me; open.push([v + Math.hypot(c - ex, e - ey), c, e]); }
            }
        }
        let p: [number, number][] = [];
        for (let n = best; n !== start && n >= 0; n = from[n]) p.push([(n % GW) * CELL + 3, Math.floor(n / GW) * CELL + 3]);
        p.reverse();
        if (near < 1) p = [...p.slice(0, -1), [x1, y1]];
        const out: [number, number][] = [];
        let cur: [number, number] = [x0, y0];
        while (p.length) {
            let k = p.length - 1;
            for (; k > 0; k--) {
                const [a, b] = p[k], len = Math.hypot(a - cur[0], b - cur[1]);
                let free = true;
                for (let s = 0; s < len && free; s += 3) free = !g[id(clamp(Math.floor((cur[0] + ((a - cur[0]) * s) / len) / CELL), 0, GW - 1), clamp(Math.floor((cur[1] + ((b - cur[1]) * s) / len) / CELL), 0, GH - 1))];
                if (free) break;
            }
            out.push((cur = p[k]));
            p = p.slice(k + 1);
        }
        return out;
    }

    // — Time ————————————————————————————————————————
    step(dt: number) {
        this.t += dt;
        this.shelter = Math.max(0, this.shelter - dt);
        if (this.raid && (this.raid.t += dt) > RAID_WARN + 11) this.raid = undefined;
        this.far.night = this.night;
        this.far.step(dt);
        this.stroll(dt);
        const fast = this.ready('tower') ? 1.25 : 1, q = this.r;
        this.fields.forEach(f => { f.g = Math.min(1, f.g + dt * 0.02); });
        this.trees.forEach(t => { if (t.cut) t.cut = Math.max(0, t.cut - dt); });
        for (const b of this.sites()) this.work(b, dt * 0.008);
        this.lots.forEach(o => { o.pop = Math.max(0, o.pop - dt * 1.4); });
        this.b.forEach(b => { if (b.pop) b.pop = Math.max(0, b.pop - dt * 2.2); });
        if (this.ready('pen') && Math.floor(this.t / 25) !== Math.floor((this.t - dt) / 25)) this.add('food', 1);
        this.wild = Math.max(0, this.wild - dt); this.scare = Math.max(0, this.scare - dt);
        for (const m of [...this.men]) if (!m.held) this.live(m, dt, fast);
        this.animals(dt);
        if (q() < dt * 1.3) {
            const s = this.b.filter(b => b.p >= 1 && (b.k === 'forge' || (b.k === 'house' && this.day > 0.5)));
            if (s.length) { const b = s[Math.floor(q() * s.length)]; this.puffs.push({ x: b.x + (b.k === 'forge' ? 10 : 7), y: b.y - (b.k === 'forge' ? 34 : 30), a: 0 }); }
        }
        this.puffs = this.puffs.filter(p => { p.a += dt; p.y -= dt * 5; p.x += dt * 2; return p.a < 3; });
        this.passing = this.passing.filter(p => { p.t += dt; if (p.k === 'pig' && p.f && p.t > p.life / 2) { p.f.g = 0.05; p.f = undefined; } return p.t < p.life; });
    }
    /** The people of the cards who are on this side */
    get visitors(): Folk[] { return this.far.folk.filter(f => f.here !== undefined); }
    private back = 50;
    private stroll(dt: number) {
        const q = this.r, here = this.visitors;
        // Now and then, someone comes back to say hello
        if ((this.back -= dt) < 0) {
            this.back = this.night ? 8 + q() * 8 : 30 + q() * 40;
            const all = this.far.folk.filter(f => f.here === undefined && !f.home && (!this.night || upAtNight(f.card)) && f !== this.far.scene?.a && f !== this.far.scene?.b), f = all[Math.floor(q() * all.length)];
            if (f && here.length < (this.night ? 5 : 3)) { f.here = 32; f.x = 477; f.y = 124; f.path = [[430, 125], [340, 131]]; f.w = 0; }
        }
        for (const f of here) {
            // A raid: into the nearest house, except the guards and those who fear nobody
            if (this.shelter > 0 && !upAtNight(f.card)) {
                if (f.home) continue;
                const b = this.b.filter(o => o.p >= 1 && (o.k === 'house' || o.k === 'castle')).sort((a, c) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(c.x - f.x, c.y - f.y))[0], d = b ? Math.hypot(b.x - f.x, b.y + 3 - f.y) : 0;
                if (d < 3) { f.home = true; continue; }
                f.face = b.x > f.x ? 1 : -1; f.w = 0; f.x += ((b.x - f.x) / d) * Math.min(d, 56 * dt); f.y += ((b.y + 3 - f.y) / d) * Math.min(d, 56 * dt); f.step += dt * 14;
                continue;
            }
            if (f.home) { f.home = false; f.path = undefined; f.w = q(); }
            f.here! -= dt;
            if (this.night && !upAtNight(f.card) && f.here! > 0) { f.here = 0; f.path = undefined; f.w = 0; }
            if ((f.w -= dt) > 0) continue;
            if (!f.path?.length) {
                if (f.x > 474) { f.here = undefined; f.x = 5; f.y = 124; f.tx = 130 + q() * 60; f.ty = 128; continue; }
                if (f.here! < 0) { f.path = [...this.way(f.x, f.y, 430, 125), [478, 124]]; continue; }
                f.w = 1 + q() * 3; if (q() < 0.35) f.say = 2.2;
                f.path = this.way(f.x, f.y, 130 + q() * 250, 122 + q() * 16);
                continue;
            }
            const [x, y] = f.path[0], d = Math.hypot(x - f.x, y - f.y), v = (f.theme === 'ride' ? 28 : 19) * dt;
            if (d <= v) { f.x = x; f.y = y; f.path.shift(); continue; }
            if (Math.abs(x - f.x) > 0.8) f.face = x > f.x ? 1 : -1;
            f.x += ((x - f.x) / d) * v; f.y += ((y - f.y) / d) * v; f.step += dt * 7;
        }
    }
    visitorAt(x: number, y: number, reach = 11): Folk | undefined { return this.visitors.find(f => !f.home && Math.hypot(f.x - x, f.y - 8 - y) < reach); }
    private work(b: Building, n: number) {
        if (b.up !== undefined) { b.up += n; if (b.up >= 1) this.finished(b); } else if (b.p < 1) { b.p += n; if (b.p >= 1) this.finished(b); }
    }
    private live(m: Man, dt: number, fast: number) {
        const q = this.r;
        if (m.say && (m.say.t -= dt) <= 0) m.say = undefined;
        if (m.crown && (m.crown -= dt) <= 0) m.crown = undefined;
        if (!this.night) m.late = false;
        if (m.st === 'go') {
            if (!m.path.length) {
                m.st = m.next ?? 'think';
                m.w = m.st === 'work' ? (m.job === 'fish' ? 8 : 5) + q() * 3 : m.st === 'idle' ? 1 + q() * 4 : m.st === 'sit' ? 6 + q() * 8 : m.st === 'dance' ? 7 : 0.3;
                if ((m.st === 'idle' || m.st === 'sit') && !m.say && q() < 0.3) m.say = { icon: m.st === 'sit' && q() < 0.4 ? 'sleep' : q() < 0.5 ? 'heart' : 'note', t: 2.2 };
                return;
            }
            const [a, b] = m.path[0], d = Math.hypot(a - m.x, b - m.y), v = (m.load ? 16 : 20) * (this.shelter > 0 ? 3 : 1) * fast * dt;
            if (d <= v) { m.x = a; m.y = b; m.path.shift(); } else {
                if (Math.abs(a - m.x) > 0.8) m.face = a > m.x ? 1 : -1;
                m.x += ((a - m.x) / d) * v; m.y += ((b - m.y) / d) * v; m.step += dt * 7;
            }
        } else if (m.st === 'home') {
            if (this.shelter > 0 || (this.night && !m.late)) { m.w = this.shelter > 0 ? 0.5 + q() : 1 + q() * 8; return; }
            if ((m.w -= dt) <= 0) this.think(m);
        } else if (m.st === 'swim') {
            m.x -= dt * 9; m.step += dt * 5; m.face = -1;
            if (m.x <= SHORE - 8) { m.st = 'think'; m.load = 'food'; m.amount = 2; }
        } else if (m.st === 'work') {
            m.w -= dt * fast; m.step += dt * 4;
            if (m.job === 'build' && m.f && 'k' in m.f) { this.work(m.f, dt * 0.045 * fast); if (!this.sites().includes(m.f)) m.w = 0; }
            if (m.w > 0) return;
            m.st = 'think';
            const twice = this.ready('market') ? 2 : 1;
            if (m.job === 'field' && m.f && 'g' in m.f) { m.load = 'food'; m.amount = this.ready('mill') ? 2 : 1; m.f.g *= 0.6; }
            else if (m.job === 'wood') {
                m.load = 'wood'; m.amount = twice;
                const t = this.trees.slice(0, 26).filter(t => !t.cut).sort((a, b) => Math.hypot(a.x - 7 - m.x, a.y - m.y) - Math.hypot(b.x - 7 - m.x, b.y - m.y))[0];
                if (t) t.cut = 45;
            } else if (m.job === 'stone') { m.load = 'stone'; m.amount = twice; }
            else if (m.job === 'fish') { m.load = 'food'; m.amount = 2; }
            else if (m.job === 'forge' && this.stock.stone > 0) { this.stock.stone--; m.load = 'iron'; m.amount = 1; }
        } else if (m.st === 'drop') {
            if ((m.w -= dt) > 0) return;
            if (m.load === 'gift') { if (m.gift) this.add(m.gift, m.amount); m.load = null; m.job = 'rest'; m.w = 0; this.go(m, 3, 119, 'idle'); m.say = { icon: 'heart', t: 3 }; return; }
            if (m.load) this.add(m.load, m.amount);
            m.load = null; m.st = 'think';
        } else {
            if (m.st === 'dance') m.step += dt * 5;
            if (m.guest && m.st === 'idle') { this.men = this.men.filter(o => o !== m); return; }
            if ((m.w -= dt) <= 0) this.think(m);
        }
    }
    private animals(dt: number) {
        const q = this.r;
        for (const h of this.hens) {
            h.hop = Math.max(0, h.hop - dt);
            if ((h.w -= dt) > 0) continue;
            const d = Math.hypot(h.tx - h.x, h.ty - h.y);
            if (d < 1) { h.w = 1 + q() * 4; h.tx = 16 + q() * 66; h.ty = 146 + q() * 10; continue; }
            h.face = h.tx > h.x ? 1 : -1; h.x += ((h.tx - h.x) / d) * dt * 8; h.y += ((h.ty - h.y) / d) * dt * 8;
        }
        const m = this.men[0], g = this.dog;
        if (!m) return;
        const d = Math.hypot(m.x - 10 - g.x, m.y - g.y);
        g.moving = d > (g.moving ? 3 : 16);
        if (g.moving && m.st !== 'swim') { g.face = m.x - 10 > g.x ? 1 : -1; g.x += ((m.x - 10 - g.x) / d) * dt * 23; g.y += ((m.y - g.y) / d) * dt * 23; g.step += dt * 9; }
    }

    // — Others ———————————————————————————————————————
    receive(from: string, gift: Gift) {
        if (gift === 'pig') { this.passing.push({ k: 'pig', x: 0, y: 150, t: 0, life: 14, f: this.fields[Math.floor(this.r() * this.fields.length)] }); this.news.push(`${from} a lâché un cochon dans vos champs !`); return; }
        this.messenger(from, gift);
        this.news.push(`${from} vous envoie un cadeau.`);
    }
    messenger(from: string, gift: Resource) {
        this.men.push({ name: `Messager de ${from}`, look: 41, x: 3, y: 119, job: 'rest', path: [], st: 'think', w: 0, face: 1, step: 0, load: 'gift', gift, amount: GIFT_SIZE[gift], guest: true });
    }

    /** Something of the other bank touched; what it gives goes to the barn */
    touchFar(x: number, y: number, mine: boolean, reach = 10) {
        const a = this.far.touch(x, y, mine, reach);
        if (a.got) this.add(a.got.of, a.got.n);
        return a;
    }

    // — What is under the finger ————————————————————————
    manAt(x: number, y: number, reach = 12): Man | null {
        let best: Man | null = null, near = reach;
        for (const m of this.men) { if (m.st === 'home') continue; const d = Math.hypot(m.x - x, m.y - 8 - y); if (d < near) { near = d; best = m; } }
        return best;
    }
    /** The work done at this place, and what stands there */
    placeAt(x: number, y: number): { job: Job; at?: Field | Building } {
        for (const b of [...this.b].sort((a, c) => c.y - a.y)) {
            const [w, h] = b.p < 1 ? [30, 26] : SIZE[b.k];
            if (Math.abs(x - b.x) > w / 2 + 2 || y > b.y + 5 || y < b.y - h) continue;
            return { job: b.p < 1 || b.up !== undefined ? 'build' : b.k === 'forge' ? 'forge' : b.k === 'dock' ? 'fish' : b.k === 'barn' || b.k === 'mill' ? 'field' : 'rest', at: b };
        }
        for (const f of this.fields) if (Math.abs(x - f.x) < 21 && y > f.y - 20 && y < f.y + 5) return { job: 'field', at: f };
        if (x < 74 && y < 114 && y > 40) return { job: 'wood' };
        if (Math.hypot(x - QUARRY[0], y - (QUARRY[1] - 10)) < 24) return { job: 'stone' };
        return x > SHORE ? { job: 'fish' } : { job: 'rest' };
    }

    /** A villager put down by hand. A surprise, sometimes */
    put(m: Man, x: number, y: number): Egg | null {
        m.held = false;
        const c = this.find('castle');
        if (x > SHORE + 4 && y > TOP && !(y > 112 && y < 134)) {
            m.job = m.job === 'rest' ? 'rest' : m.job; m.x = Math.min(W - 6, x); m.y = Math.min(H - 4, Math.max(64, y)); m.load = null; m.path = []; m.st = 'swim';
            this.passing.push({ k: 'splash', x: m.x, y: m.y, t: 0, life: 0.8 });
            return 'baignade';
        }
        const place = this.placeAt(x, y - 3);
        m.x = Math.max(4, Math.min(SHORE - 8, x)); m.y = Math.max(TOP + 4, Math.min(H - 3, y));
        if (c && place.at === c && c.up === undefined) { m.crown = 45; m.y = c.y + 4; this.send(m, 'rest'); m.say = { icon: 'note', t: 4 }; this.men.filter(o => o !== m && o.job === 'rest').forEach(o => { o.say = { icon: 'heart', t: 3 }; }); return 'couronne'; }
        if (!this.closed(place.job)) this.send(m, place.job, place.at); else this.send(m, 'rest');
        return null;
    }
    /** The same thing touched several times quickly: something answers, or nothing */
    touch(x: number, y: number): Egg | null {
        const sky = skyBody(this.day), hen = this.hens.find(h => Math.hypot(h.x - x, h.y - 4 - y) < 9), near = (p: [number, number], r: number, up = 8) => Math.hypot(p[0] - x, p[1] - up - y) < r;
        const on = this.placeAt(x, y).at, k = on && 'k' in on && on.p >= 1 ? on.k : '';
        const zone = hen ? 'hen' : y < 46 && Math.hypot(sky.x - x, sky.y - y) < 12 ? 'sky' : near(LONE_TREE, 13, 13) ? 'tree' : near(SCARECROW, 9) ? 'scare' : x > SHORE + 6 && y > 60 ? 'water' : this.deco.includes('fountain') && near(DECO_SPOTS.fountain, 12) ? 'fountain'
            : k === 'mill' ? 'mill' : k === 'castle' && this.day > 0.68 ? 'ghost' : !k && y > TOP ? 'grass' : '';
        const last = this.touched, again = zone && zone === last.zone && this.t - last.at < 2.5 && (zone !== 'grass' || Math.hypot(x - last.x, y - last.y) < 14);
        this.touched = { zone, n: again ? last.n + 1 : 1, at: this.t, x, y };
        if (hen) { hen.hop = 0.5; hen.tx = Math.max(12, Math.min(90, hen.x + (hen.x > x ? 18 : -18))); hen.w = 0; }
        if (!zone || this.touched.n < ({ hen: 3, sky: 3, tree: 3, scare: 2, water: 5, fountain: 3, mill: 3, ghost: 3, grass: 6 } as Record<string, number>)[zone]) return null;
        this.touched.n = 0;
        const pass = (p: Passing['k'], px: number, py: number, life: number) => this.passing.push({ k: p, x: px, y: py, t: 0, life });
        switch (zone) {
            case 'hen': pass('egg', hen!.x, hen!.y, 6); return 'oeuf_or';
            case 'sky': pass('dragon', 0, 30, 9); return 'dragon';
            case 'tree': pass('coins', LONE_TREE[0], LONE_TREE[1], 3); return 'tresor';
            case 'scare': this.scare = 8; return 'epouvantail';
            case 'water': pass('serpent', 462, Math.max(84, Math.min(226, y)), 7); return 'serpent';
            case 'fountain': pass('frog', ...DECO_SPOTS.fountain, 7); return 'voeu';
            case 'mill': this.wild = 6; return 'moulin';
            case 'ghost': pass('ghost', 240, 50, 7); return 'fantome';
            default: pass('mole', x, y, 6); return 'taupe';
        }
    }

    // — Kept and shown to the others ————————————————————
    shot(): VillageShot {
        const r = (n: number) => Math.round(n * 100) / 100;
        return { b: this.b.map(b => (b.up === undefined ? [b.k, b.l, r(b.p)] : [b.k, b.l, r(b.p), r(b.up)])), fields: this.fields.length, deco: [...this.deco], jobs: this.men.filter(m => !m.guest).map(m => m.job), stock: { ...this.stock }, owned: { ...this.owned } };
    }
    private restore(s: VillageShot) {
        for (const [k, l, p, up] of s.b) if (this.raise(k)) { const b = this.b[this.b.length - 1]; b.l = l; b.p = p; b.up = up; }
        for (let i = 0; i < s.fields; i++) this.raise('field', true);
        s.deco.forEach(d => this.raise(d));
        s.jobs.forEach((job, i) => { const m = this.welcome(job); if (m) { m.x = 180 + (i * 37) % 160; m.y = 110 + (i * 23) % 100; } });
        this.stock = { ...s.stock }; this.owned = { ...s.owned };
        this.far.sync(this.owned);
        if (!this.find('barn')) this.raise('barn', true);
        if (!this.find('castle')) this.raise('castle', true);
        this.settle();
        [...this.lots, ...this.far.lots].forEach(o => { o.pop = 0; });
    }
    /** A newer picture of the village of someone else: what grew, grows here too, and nobody jumps */
    follow(s: VillageShot) {
        const seen = new Map<string, number>();
        for (const [k, l, p, up] of s.b) {
            const n = seen.get(k) ?? 0;
            seen.set(k, n + 1);
            let b = this.b.filter(o => o.k === k)[n];
            if (!b) { if (!this.raise(k)) continue; b = this.b[this.b.length - 1]; }
            if (l > b.l || (p >= 1 && b.p < 1)) b.pop = 1;
            b.l = l; b.p = p; b.up = up;
        }
        while (this.fields.length < s.fields) if (!this.raise('field')) break;
        s.deco.forEach(d => this.raise(d));
        const mine = this.men.filter(m => !m.guest);
        s.jobs.forEach((job, i) => { if (!mine[i]) this.welcome(job); else if (mine[i].job !== job) { this.send(mine[i], job); mine[i].late = false; } });
        this.stock = { ...s.stock };
        this.owned = { ...s.owned };
        this.far.sync(this.owned);
        this.news = [];
        this.settle();
    }
}
/** Width and height of each building, as drawn */
export const SIZE: Record<BuildingKind, [number, number]> = { house: [28, 29], manor: [46, 42], castle: [110, 86], forge: [40, 32], mill: [30, 44], church: [44, 52], market: [42, 20], tower: [22, 54], barn: [34, 28], dock: [34, 14], pen: [50, 22] };
