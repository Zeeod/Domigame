/** Small vibration on phones that allow it (Android; iPhones do not let web pages do it) */
import { getPreferences } from './preferences';

export const canVibrate = () => typeof navigator !== 'undefined' && 'vibrate' in navigator && !!window.matchMedia?.('(pointer: coarse)').matches;

export function vibrate(pattern: number | number[]): void {
    if (!canVibrate() || !getPreferences().vibration) return;
    try { navigator.vibrate(pattern); } catch { /* refused before the first touch */ }
}
