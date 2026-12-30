/**
 * The voices of the cards: a character says a few words (the witch cackles), a place is heard, when the card is
 * played or looked at. Each card has several; the ones with a ♥ of the player are heard, or else the favourites
 * of everybody. They are on the server only (data/voices, made by tools/sound/voix), with those the players record
 * themselves (server/RecordedVoices.ts), which everybody has at once.
 */
import { useEffect, useState } from 'react';
import { soundManager } from '../managers/SoundManager';
import { api } from '../hooks/useMember';
import type { Hearts } from '../../server/VoiceHearts';
import type { RecordedVoice, VoiceLook } from '../../shared/voiceRecording';

export interface Voice { id: string; name: string; ms: number; v: string; /** Recorded by a player */ by?: string; removable?: boolean; own?: boolean; look?: VoiceLook }
export interface CardVoices { /** Somebody speaks, or the sounds of a place */ kind: 'voix' | 'lieu'; voices: Voice[] }

let list: Record<string, CardVoices> = {};
type Known = Hearts & { recorded: Record<string, RecordedVoice[]> };
let hearts: Known = { mine: {}, all: {}, recorded: {} };
const last = new Map<string, string>();
const listeners = new Set<() => void>();
const tell = () => listeners.forEach(l => l());

const live = typeof window !== 'undefined' && import.meta.env.MODE !== 'test';
const loadList = (): Promise<void> => (!live ? Promise.resolve()
    : fetch('/voices/voices.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : {})).then(l => { list = l; tell(); }).catch(() => undefined));
const listed = loadList();
let asked = false;
/** Once the player is known: an unknown device has no ♥ */
function loadHearts() {
    if (!live || asked) return;
    asked = true;
    api<Known>('/voices').then(know).catch(() => { asked = false; });
}
let inGame: string[] = [];
function know(h: Known) {
    hearts = h;
    inGame.forEach(id => h.recorded[id]?.forEach(v => soundManager.prepareVoice(recording(v.id))));
    tell();
}
/** Somebody recorded a voice, or removed one */
export function refreshVoices() {
    void loadList();
    if (!asked) return;
    asked = false;
    loadHearts();
}

export function voicesOf(cardId: string): CardVoices | undefined {
    const made = Object.hasOwn(list, cardId) ? list[cardId] : undefined;
    const recorded = Object.hasOwn(hearts.recorded, cardId) ? hearts.recorded[cardId] : undefined;
    if (!recorded?.length) return made;
    return { kind: made?.kind ?? 'voix', voices: [...(made?.voices ?? []), ...recorded.map(r => ({ ...r, v: '' }))] };
}
const recording = (id: string) => `/api/voices/recorded/${id}`;
const address = (cardId: string, v: Voice) => (v.by ? recording(v.id) : `/voices/${cardId}_${v.id}.mp3?v=${v.v}`);

/** Which ones may be heard: those the player likes, else those liked the most, else all of them */
export function candidates(ids: string[], mine: string[] = [], all: Record<string, number> = {}): string[] {
    const own = ids.filter(id => mine.includes(id));
    if (own.length) return own;
    const best = Math.max(0, ...ids.map(id => all[id] ?? 0));
    return best ? ids.filter(id => (all[id] ?? 0) === best) : ids;
}

function choose(cardId: string, voices: Voice[]): Voice {
    const ids = candidates(voices.map(v => v.id), hearts.mine[cardId], hearts.all[cardId]);
    // Not the same one twice in a row, when there is a choice
    const others = ids.length > 1 ? ids.filter(id => id !== last.get(cardId)) : ids;
    const id = others[Math.floor(Math.random() * others.length)];
    return voices.find(v => v.id === id)!;
}

/** The card is looked at, or a voice is tried: heard at once, instead of the one that was speaking */
export function hearVoice(cardId: string, voiceId?: string) {
    const card = voicesOf(cardId);
    if (!card) return;
    const v = card.voices.find(x => x.id === voiceId) ?? choose(cardId, card.voices);
    last.set(cardId, v.id);
    soundManager.speak(address(cardId, v));
}

/** What a card says in the retrospective: the voice heard last during the game, or one of the others */
export function lineOfCard(cardId: string): { url: string; ms: number; name: string; by?: string; place: boolean } | undefined {
    const card = voicesOf(cardId);
    if (!card?.voices.length) return undefined;
    const v = card.voices.find(x => x.id === last.get(cardId)) ?? choose(cardId, card.voices);
    last.set(cardId, v.id);
    return { url: address(cardId, v), ms: v.ms, name: v.name, by: v.by, place: card.kind === 'lieu' && !v.by };
}

/** The card is played; false when nothing will be heard: no voice, not loaded yet, or somebody is speaking */
export function voiceInPlay(cardId: string): boolean {
    const card = voicesOf(cardId);
    if (!card) return false;
    const v = choose(cardId, card.voices);
    if (!soundManager.speakNow(address(cardId, v))) return false;
    last.set(cardId, v.id);
    return true;
}

/** The cards of the game: their voices are fetched before they are needed */
export function preloadVoices(cardIds: string[]) {
    inGame = cardIds;
    loadHearts();
    listed.then(() => cardIds.forEach(id => voicesOf(id)?.voices.forEach(v => soundManager.prepareVoice(address(id, v)))));
}

export async function setHeart(cardId: string, voiceId: string, on: boolean): Promise<void> {
    const before = hearts;
    const mine = (before.mine[cardId] ?? []).filter(id => id !== voiceId);
    const n = (before.all[cardId]?.[voiceId] ?? 0) + (on ? 1 : -1);
    hearts = { ...before, mine: { ...before.mine, [cardId]: on ? [...mine, voiceId] : mine }, all: { ...before.all, [cardId]: { ...before.all[cardId], [voiceId]: Math.max(0, n) } } };
    tell();
    try { hearts = await api<Known>('/voices/heart', { cardId, voice: voiceId, on }); } catch { hearts = before; }
    tell();
}

/** The recording of the player (a WAV file, base64): kept by the server, then heard by everybody */
export async function sendRecording(v: { cardId: string; name: string; sound: string; source?: string; look?: VoiceLook; replaces?: string }): Promise<string> {
    const r = await api<Known & { id: string }>('/voices/record', v);
    know(r);
    return r.id;
}
export async function copyRecording(id: string, cardId: string): Promise<void> {
    know(await api<Known>('/voices/copy', { id, cardId }));
}
/** What the player said, before the studio */
export async function originalOf(id: string): Promise<ArrayBuffer> {
    const r = await fetch(`${recording(id)}/original`, { credentials: 'same-origin' });
    if (!r.ok) throw new Error('Cette voix est introuvable.');
    return r.arrayBuffer();
}
/** The voices recorded by everybody: another object when something changed */
export function useRecordings(): Record<string, RecordedVoice[]> {
    useVoices(null);
    return hearts.recorded;
}
/** The voices of the player, on every card */
export function useMyRecordings(): (RecordedVoice & { cardId: string })[] {
    return Object.entries(useRecordings()).flatMap(([cardId, l]) => l.filter(v => v.own).map(v => ({ ...v, cardId })));
}
export async function removeRecording(id: string): Promise<void> {
    know(await api<Known>('/voices/remove', { id }));
}

export function useVoices(cardId: string | null) {
    const [, again] = useState(0);
    useEffect(() => {
        const l = () => again(n => n + 1);
        listeners.add(l);
        loadHearts();
        return () => { listeners.delete(l); };
    }, []);
    return { card: cardId ? voicesOf(cardId) : undefined, mine: (cardId && hearts.mine[cardId]) || [], all: (cardId && hearts.all[cardId]) || {} };
}
export const hasVoices = () => Object.keys(list).length > 0 || Object.keys(hearts.recorded).length > 0;
