/**
 * The tunes: whole pieces of music on the pages of the menu (home, room, end of a game). During a game there is
 * none, unless the player picked some in the options. They are on the server only (data/sounds, made by tools/sound/morceaux.py).
 */
import { useEffect, useState } from 'react';
import { soundManager } from '../managers/SoundManager';
import { getPreferences, usePreference } from '../utils/preferences';

export type TunePlace = 'accueil' | 'salon' | 'partie' | 'fin';
export interface Tune { id: string; name: string; place: Exclude<TunePlace, 'partie'>; s: number; v: string }

let tunes: Tune[] = [];
let place: TunePlace = 'accueil';
let playing: { tune: Tune; audio: HTMLAudioElement; fade: GainNode | null } | null = null;
let lastId = '';
const listeners = new Set<() => void>();
const tell = () => listeners.forEach(l => l());

/** What may be heard somewhere: the tunes of the place, or in a game those the player picked */
export function tunesFor(where: TunePlace, all: Tune[], picked: string[]): Tune[] {
    return all.filter(t => (where === 'partie' ? picked.includes(t.id) : t.place === where));
}
/** The one after: they follow one another, and the first comes back after the last */
export function tuneAfter(list: Tune[], id: string): Tune | undefined {
    return list[(list.findIndex(t => t.id === id) + 1) % list.length];
}
const wanted = () => tunesFor(place, tunes, getPreferences().gameTunes);

function stop(seconds: number) {
    if (!playing) return;
    const { audio, fade } = playing;
    playing = null;
    audio.onended = null;
    soundManager.fadeTo(fade, 0, seconds);
    setTimeout(() => { audio.pause(); audio.removeAttribute('src'); audio.load(); fade?.disconnect(); }, seconds * 1000 + 50);
}

function start(tune: Tune, seconds: number) {
    stop(seconds);
    const audio = new Audio(`/sounds/gen/morceau_${tune.id}.mp3?v=${tune.v}`);
    // Read as it arrives: decoded at once, a tune would take 70 MB of memory
    const fade = soundManager.connectTune(audio);
    soundManager.fadeTo(fade, 1, seconds);
    playing = { tune, audio, fade };
    lastId = tune.id;
    audio.onended = () => {
        const next = tuneAfter(wanted(), tune.id);
        playing = null;
        if (next) start(next, 0.3);
        tell();
    };
    audio.play().catch(() => undefined); // before the first click: update() tries again
}

/** Play, go on or fall silent, according to the place, the options and the page */
function update() {
    const list = wanted();
    const heard = list.length > 0 && soundManager.tuneOn() && !document.hidden;
    if (!list.length) stop(1.5);
    else if (!heard) playing?.audio.pause();
    else if (!soundManager.awake()) { /* the first click will wake it up */ }
    else if (!playing || !list.some(t => t.id === playing!.tune.id)) {
        start(tuneAfter(list, lastId) ?? list[0], playing ? 1.5 : 0.8);
    } else if (playing.audio.paused) playing.audio.play().catch(() => undefined);
    tell();
}

export function setTunePlace(where: TunePlace) {
    if (where === place && playing) return;
    place = where;
    if (live) update();
}
export function nextTune() {
    const next = tuneAfter(wanted(), playing?.tune.id ?? lastId);
    if (next) start(next, 0.5);
    tell();
}

const live = typeof window !== 'undefined' && import.meta.env.MODE !== 'test';
if (live) {
    fetch('/sounds/gen/morceaux.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : [])).then(l => { tunes = l; update(); }).catch(() => undefined);
    document.addEventListener('visibilitychange', update);
    soundManager.onTuneChange(update);
}

/** The tunes known, the one playing; the page is drawn again when it changes */
export function useTunes() {
    const [, again] = useState(0);
    useEffect(() => {
        const l = () => again(n => n + 1);
        listeners.add(l);
        return () => { listeners.delete(l); };
    }, []);
    const picked = usePreference('gameTunes');
    useEffect(() => { if (live && place === 'partie') update(); }, [picked]);
    return { tunes, here: wanted(), current: playing && !playing.audio.paused ? playing.tune : null };
}
