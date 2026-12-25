/**
 * The voices of the cards: a character says a few words (the witch cackles), a place is heard, when the card is
 * played or looked at. Each card has several; the ones with a ♥ of the player are heard, or else the favourites
 * of everybody. They are on the server only (data/voices, made by tools/sound/voix).
 */
import { useEffect, useState } from 'react';
import { soundManager } from '../managers/SoundManager';
import { api } from '../hooks/useMember';
import type { Hearts } from '../../server/VoiceHearts';

export interface Voice { id: string; name: string; ms: number; v: string }
export interface CardVoices { /** Somebody speaks, or the sounds of a place */ kind: 'voix' | 'lieu'; voices: Voice[] }

let list: Record<string, CardVoices> = {};
let hearts: Hearts = { mine: {}, all: {} };
const last = new Map<string, string>();
const listeners = new Set<() => void>();
const tell = () => listeners.forEach(l => l());

const live = typeof window !== 'undefined' && import.meta.env.MODE !== 'test';
const listed: Promise<void> = !live ? Promise.resolve()
    : fetch('/voices/voices.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : {})).then(l => { list = l; tell(); }).catch(() => undefined);
let asked = false;
/** Once the player is known: an unknown device has no ♥ */
function loadHearts() {
    if (!live || asked) return;
    asked = true;
    api<Hearts>('/voices').then(h => { hearts = h; tell(); }).catch(() => { asked = false; });
}

export const voicesOf = (cardId: string): CardVoices | undefined => (Object.hasOwn(list, cardId) ? list[cardId] : undefined);
const address = (cardId: string, v: Voice) => `/voices/${cardId}_${v.id}.mp3?v=${v.v}`;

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
    loadHearts();
    listed.then(() => cardIds.forEach(id => voicesOf(id)?.voices.forEach(v => soundManager.prepareVoice(address(id, v)))));
}

export async function setHeart(cardId: string, voiceId: string, on: boolean): Promise<void> {
    const before = hearts;
    const mine = (before.mine[cardId] ?? []).filter(id => id !== voiceId);
    const n = (before.all[cardId]?.[voiceId] ?? 0) + (on ? 1 : -1);
    hearts = { mine: { ...before.mine, [cardId]: on ? [...mine, voiceId] : mine }, all: { ...before.all, [cardId]: { ...before.all[cardId], [voiceId]: Math.max(0, n) } } };
    tell();
    try { hearts = await api<Hearts>('/voices/heart', { cardId, voice: voiceId, on }); } catch { hearts = before; }
    tell();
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
export const hasVoices = () => Object.keys(list).length > 0;
