/**
 * The living village of each player: a pastime for the turns of the others. It never changes anything in the game of Dominion.
 * Here: what can be built, and the short form (snapshot) that the server keeps so that the others can visit.
 */
export const RESOURCES = ['food', 'wood', 'stone', 'iron'] as const;
export type Resource = typeof RESOURCES[number];
export type Stock = Record<Resource, number>;
export const RESOURCE_NAMES: Record<Resource, string> = { food: 'blé', wood: 'bois', stone: 'pierre', iron: 'fer' };

export const JOBS = ['rest', 'field', 'wood', 'stone', 'fish', 'forge', 'build'] as const;
export type Job = typeof JOBS[number];

export const BUILDINGS = ['castle', 'barn', 'house', 'manor', 'church', 'tower', 'mill', 'forge', 'market', 'dock', 'pen'] as const;
export type BuildingKind = typeof BUILDINGS[number];
export const DECORS = ['fountain', 'flowers', 'statue', 'lamps', 'maypole'] as const;
export type DecorKind = typeof DECORS[number];

export const MAX_HOUSES = 12, MAX_FIELDS = 6, MAX_PEOPLE = 16, MAX_CASTLE = 6, MAX_STOCK = 999;

export interface VillageShot {
    /** Kind, level, how far it is built (0 to 1), and how far its next level is, if any */
    b: [BuildingKind, number, number, number?][];
    fields: number;
    deco: DecorKind[];
    jobs: Job[];
    stock: Stock;
    /** The cards already counted: a page opened again gives nothing twice */
    owned: Record<string, number>;
}
export const GIFTS = [...RESOURCES, 'pig'] as const;
export type Gift = typeof GIFTS[number];
export const GIFT_SIZE: Record<Resource, number> = { food: 2, wood: 2, stone: 2, iron: 1 };

/** Raids, in seconds: one per player every RAID_EVERY, then the raided one is left alone for RAID_PEACE, and always warned RAID_WARN before; none when the villages have just started */
export const RAID_EVERY = 240, RAID_PEACE = 180, RAID_WARN = 20, RAID_START = 120, RAID_LOOT = 4;
export interface Loot { of: Resource; n: number }
export interface RaidAnswer { success: boolean; error?: string; /** Seconds before this player may try again */ wait?: number }

const num = (v: unknown, max: number, whole = true) => { const n = typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, v)) : 0; return whole ? Math.floor(n) : Math.round(n * 100) / 100; };
const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T => list.includes(v as T);

/** What a browser sends is never trusted: null when it is not a village at all */
export function cleanVillage(raw: any): VillageShot | null {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.b) || !Array.isArray(raw.jobs) || !Array.isArray(raw.deco)) return null;
    const seen = new Set<string>(), b: VillageShot['b'] = [];
    let houses = 0;
    for (const e of raw.b.slice(0, 40)) {
        if (!Array.isArray(e) || !oneOf(BUILDINGS, e[0])) continue;
        const kind = e[0];
        if (kind === 'house' ? ++houses > MAX_HOUSES : seen.has(kind)) continue;
        seen.add(kind);
        const one: VillageShot['b'][number] = [kind, Math.max(1, num(e[1], MAX_CASTLE)), num(e[2], 1, false)];
        if (typeof e[3] === 'number') one.push(num(e[3], 1, false));
        b.push(one);
    }
    const owned: Record<string, number> = {};
    if (raw.owned && typeof raw.owned === 'object') for (const [id, n] of Object.entries(raw.owned).slice(0, 400)) if (/^[a-z0-9_]{1,40}$/.test(id)) owned[id] = num(n, 200);
    return {
        b, fields: num(raw.fields, MAX_FIELDS), deco: DECORS.filter(d => raw.deco.includes(d)),
        jobs: raw.jobs.slice(0, MAX_PEOPLE).map((j: unknown) => (oneOf(JOBS, j) ? j : 'rest')),
        stock: Object.fromEntries(RESOURCES.map(r => [r, num(raw.stock?.[r], MAX_STOCK)])) as Stock, owned,
    };
}
