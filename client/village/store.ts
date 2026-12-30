/**
 * The villages of this game, in this browser: mine lives here and is sent to the server now and then, those of the others
 * are followed from there. The life goes on only while a village is on the screen.
 */
import { useSyncExternalStore } from 'react';
import { CardRegistry } from '../../shared/cards';
import type { Gift, Loot, RaidAnswer, Resource, VillageShot } from '../../shared/village';
import { GIFT_SIZE, RAID_EVERY, RAID_WARN, RESOURCE_NAMES } from '../../shared/village';
import { getPreferences } from '../utils/preferences';
import { Village } from './engine';
import { villageDay } from './heure';

export interface VillageRoom {
    save: (v: VillageShot) => void;
    look: () => Promise<Record<string, VillageShot>>;
    give: (to: string, gift: Gift) => Promise<{ success: boolean; error?: string }>;
    raid: (to: string, card: string) => Promise<RaidAnswer>;
    /** How the raid number id on my village ended */
    raided: (id: number, loot: Loot | null) => void;
}
let room: VillageRoom | null = null, me = '', game = '';
let mine: Village | null = null, asked = false, sent = '', owned: Record<string, number> = {};
const others = new Map<string, Village>();
const listeners = new Set<() => void>();
let changes = 0;
const changed = () => { changes++; listeners.forEach(l => l()); };
export const useVillages = () => useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l); }; }, () => changes, () => 0);

/** Null outside of a game: the next one starts with a new village */
export const setVillageRoom = (r: VillageRoom | null) => {
    room = r;
    if (!r) { calm(); me = game = sent = ''; mine = null; asked = false; others.clear(); }
    changed();
};
export const connected = () => !!room;
export const myVillage = () => mine;
export const villageOfPlayer = (id: string) => (id === me ? mine : others.get(id) ?? null);
const seedOf = (id: string) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);

/** Called with each state of the game: another game starts another village */
export function enter(player: string, gameKey: string, cards: Record<string, number>): void {
    owned = cards;
    if (player !== me || gameKey !== game) { calm(); me = player; game = gameKey; mine = null; asked = false; sent = ''; others.clear(); }
    if (mine) { mine.cards(cards); return; }
    if (asked || !player || !room) return;
    asked = true;
    const key = gameKey;
    // Already there if this page was closed and opened again
    void room.look().catch(() => null).then(all => {
        if (key !== game || mine) return;
        // No answer: asked again, rather than starting over a village that exists
        if (!all) { setTimeout(() => { if (key === game && !mine) { asked = false; enter(player, key, owned); } }, 2000); return; }
        mine = new Village(seedOf(player), all[player]);
        mine.cards(owned);
        mine.news = [];
        changed();
    });
}
export function save(): void {
    if (!mine || !room) return;
    const shot = mine.shot(), text = JSON.stringify(shot);
    if (text === sent) return;
    sent = text;
    room.save(shot);
}
export async function visit(): Promise<void> {
    const all = await room?.look().catch(() => null);
    if (!all) return;
    for (const [id, shot] of Object.entries(all)) {
        if (id === me) continue;
        const known = others.get(id);
        if (known) known.follow(shot); else others.set(id, new Village(seedOf(id), shot));
    }
    changed();
}
export async function offer(to: string, gift: Gift): Promise<string | null> {
    const v = mine;
    if (!v || !room) return 'Pas de connexion au serveur.';
    if (gift !== 'pig' && v.stock[gift] < GIFT_SIZE[gift]) return 'Vous n’en avez pas assez.';
    const r = await room.give(to, gift);
    if (!r.success) return r.error ?? 'Le cadeau n’est pas parti.';
    if (gift === 'pig') others.get(to)?.receive('Vous', 'pig');
    else { v.stock[gift] -= GIFT_SIZE[gift]; others.get(to)?.messenger('vous', gift as Resource); }
    changed();
    return null;
}
export function gifted(from: string, gift: Gift): void { mine?.receive(from, gift); changed(); }

// — Raids ——————————————————————————————————————————
export interface RaidNews { id: number; text: string; /** When he arrives; without: it is over */ at?: number; safe?: boolean }
let news: RaidNews | null = null, nextRaid = 0, timers: ReturnType<typeof setTimeout>[] = [];
const nameOf = (card: string) => CardRegistry.get(card)?.name ?? 'Un bandit';
const tell = (n: RaidNews | null, seconds = 0) => {
    news = n;
    if (n && seconds) timers.push(setTimeout(() => { if (news === n) { news = null; changed(); } }, seconds * 1000));
    changed();
};
function calm(): void { timers.forEach(clearTimeout); timers = []; news = null; nextRaid = 0; }
export const raidNews = () => news;
/** Seconds before I may send someone again */
export const raidWait = () => Math.max(0, Math.ceil((nextRaid - Date.now()) / 1000));
export async function sendRaid(to: string, card: string): Promise<string | null> {
    if (!mine || !room) return 'Pas de connexion au serveur.';
    save();
    const r = await room.raid(to, card);
    if (r.wait) nextRaid = Date.now() + r.wait * 1000;
    if (!r.success) { changed(); return r.error ?? 'Personne n’est parti.'; }
    nextRaid = Date.now() + RAID_EVERY * 1000;
    others.get(to)?.invade(card);
    changed();
    return null;
}
/** Someone comes: there is time to hide everybody */
export function invaded(id: number, from: string, card: string): void {
    const v = mine;
    if (!v || getPreferences().village === 'none') { room?.raided(id, null); return; }
    v.invade(card);
    tell({ id, text: `${from} vous envoie : ${nameOf(card)}`, at: Date.now() + RAID_WARN * 1000 });
    timers.push(setTimeout(() => {
        if (v !== mine) return;
        const loot = v.rob(!!news?.safe), text = loot ? `${nameOf(card)} repart avec ${loot.n} ${RESOURCE_NAMES[loot.of]}.` : `${nameOf(card)} repart les mains vides !`;
        room?.raided(id, loot);
        save();
        tell({ id, text }, 6);
    }, RAID_WARN * 1000));
}
export function takeShelter(): void {
    if (!news?.at || news.safe || !mine) return;
    mine.hide((news.at - Date.now()) / 1000 + 6);
    tell({ ...news, safe: true });
}
/** My raider is back */
export function raidOver(from: string, card: string, loot: Loot | null): void {
    if (mine && loot) mine.stock[loot.of] = Math.min(999, mine.stock[loot.of] + loot.n);
    // A warning for me comes first
    if (!news?.at) tell({ id: -Date.now(), text: loot ? `${nameOf(card)} revient de chez ${from} avec ${loot.n} ${RESOURCE_NAMES[loot.of]}.` : `Chez ${from}, tout le monde s’était caché : ${nameOf(card)} revient bredouille.` }, 7);
    else changed();
}

/** The hour of a village: that of the clock, except in the pictures of the end */
export const hourOf = (v: Village) => v.fixed ?? villageDay();
/** Time passes for what is on the screen; after a while in another tab, a minute is caught up at most */
const watching = new Map<Village, number>();
let clock: ReturnType<typeof setInterval> | null = null, last = 0, ticks = 0;
export function watch(v: Village): () => void {
    watching.set(v, (watching.get(v) ?? 0) + 1);
    if (!clock) {
        last = performance.now();
        clock = setInterval(() => {
            const now = performance.now();
            let dt = Math.min(60, (now - last) / 1000);
            last = now;
            const all = new Set(watching.keys());
            if (mine) all.add(mine);
            all.forEach(o => { o.day = hourOf(o); });
            while (dt > 0.001) { const d = Math.min(0.1, dt); all.forEach(o => o.step(d)); dt -= d; }
            if (++ticks % 100 === 0) save();
        }, 40);
    }
    return () => {
        const n = (watching.get(v) ?? 1) - 1;
        if (n > 0) watching.set(v, n); else watching.delete(v);
        if (!watching.size && clock) { clearInterval(clock); clock = null; save(); }
    };
}
