/**
 * Player options, kept in this browser (localStorage). Components read them with usePreference and
 * are re-rendered when they change.
 */
import { useEffect, useState } from 'react';
import { safeStorage } from './safeStorage';

export interface Preferences {
    /** Ask for a second click before ending a phase with Actions or coins left */
    confirmEndPhase: boolean;
    /** Let the server answer decisions that have only one possible answer */
    autoForcedChoices: boolean;
    /** Board animations: full, reduced (no flying cards), off */
    animations: 'full' | 'reduced' | 'off';
    /** Look of the interface: the plain default one, or the medieval one (wood, parchment, iron) */
    theme: 'classic' | 'medieval';
    /** Small pictures of the interface: thin line drawings, painted objects, or the plain symbols of the first versions */
    iconSet: 'line' | 'painted' | 'simple';
    /** Scenery behind the table (fx/scenes.ts): drawn by lot for each game, from its expansions, always the same one, or plain */
    table: 'auto' | 'expansions' | 'none' | import('../fx/scenes').Scene;
    /** The village of the player (client/village): alive behind the played cards, only its button, or nowhere */
    village: 'scene' | 'button' | 'none';
    /** The light goes from morning to night, with some rain or snow */
    timePasses: boolean;
    /** The light and the sounds become tense as the end comes closer */
    suspense: boolean;
    /** Tunes heard during a game (client/fx/tunes.ts) */
    gameTunes: string[];
    /** Phones: a short vibration when it is one's turn, or under attack */
    vibration: boolean;
}

const DEFAULTS: Preferences = {
    confirmEndPhase: true,
    autoForcedChoices: true,
    animations: typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'reduced' : 'full',
    theme: 'classic',
    iconSet: 'line',
    table: 'auto',
    village: 'scene',
    timePasses: true,
    suspense: true,
    gameTunes: [],
    vibration: true,
};

const KEY = 'dominion_preferences';
const listeners = new Set<() => void>();

export function getPreferences(): Preferences {
    try {
        const saved = JSON.parse(safeStorage.get(KEY) || '{}');
        // The old setting (icons) was saved as "painted" along with any other option: only "simple" was a choice
        if (!saved.iconSet && saved.icons === 'simple') saved.iconSet = 'simple';
        delete saved.icons;
        return { ...DEFAULTS, ...saved };
    } catch {
        return { ...DEFAULTS };
    }
}

export function setPreference<K extends keyof Preferences>(key: K, value: Preferences[K]): void {
    safeStorage.set(KEY, JSON.stringify({ ...getPreferences(), [key]: value }));
    listeners.forEach(l => l());
}

export function onPreferencesChange(listener: () => void): () => void {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}

export function usePreference<K extends keyof Preferences>(key: K): Preferences[K] {
    const [value, setValue] = useState(() => getPreferences()[key]);
    useEffect(() => onPreferencesChange(() => setValue(getPreferences()[key])), [key]);
    return value;
}

/**
 * Puts the chosen theme on <html data-theme="…">, and the animation level on <html data-motion="…">
 * (the medieval ornaments stop moving when it is "off"), now and each time they change (styles/theme-medieval.css)
 */
export function installTheme(root: HTMLElement = document.documentElement): () => void {
    const apply = () => {
        const prefs = getPreferences();
        if (prefs.theme === 'medieval') root.dataset.theme = 'medieval';
        else delete root.dataset.theme;
        root.dataset.motion = prefs.animations;
    };
    apply();
    return onPreferencesChange(apply);
}
