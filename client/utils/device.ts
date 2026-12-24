/**
 * Phone layout: which layout to use, the scale of the board, and touch gestures (a long press replaces the right click).
 * Classes on <html>: phone, phone-portrait, phone-landscape (see styles/phone.css).
 */
import { useSyncExternalStore } from 'react';

export type Device = 'desktop' | 'phone-portrait' | 'phone-landscape';

/** A game is played with the phone held sideways: height of the board before scaling, and the least width it needs */
const PHONE_HEIGHT = 560, PHONE_MIN_WIDTH = 1180;

export function deviceFor(width: number, height: number): Device {
    if (width <= 540) return 'phone-portrait';
    if (height <= 500 && width <= 1000) return 'phone-landscape';
    return 'desktop';
}

export function boardScaleFor(device: Device, width: number, height: number): number {
    if (device === 'phone-landscape') return Math.min(height / PHONE_HEIGHT, width / PHONE_MIN_WIDTH);
    if (device === 'phone-portrait') return 1; // the board is hidden ("turn your phone")
    // Beyond 1920 × 1080 the board grows with the screen
    return Math.min(width / 1440, height / 900, Math.max(1, Math.min(width / 1920, height / 1080)));
}

let device: Device = 'desktop';
const listeners = new Set<() => void>();
const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? '');

function update() {
    // The on-screen keyboard shrinks the window: the layout must not change while typing
    const next = typing() && device !== 'desktop' ? device : deviceFor(window.innerWidth, window.innerHeight);
    const root = document.documentElement;
    root.classList.toggle('phone', next !== 'desktop');
    root.classList.toggle('phone-portrait', next === 'phone-portrait');
    root.classList.toggle('phone-landscape', next === 'phone-landscape');
    if (!(typing() && next !== 'desktop')) {
        root.style.setProperty('--layout-scale', String(boardScaleFor(next, window.innerWidth, window.innerHeight)));
    }
    if (next !== device) { device = next; listeners.forEach(f => f()); }
}

if (typeof window !== 'undefined') {
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', () => setTimeout(update, 250));
    document.addEventListener('focusout', () => setTimeout(update, 250));
}

export const isPhone = () => device !== 'desktop';
export const isTouch = () => typeof window !== 'undefined' && (isPhone() || !!window.matchMedia?.('(hover: none)').matches);

export function useDevice(): Device {
    return useSyncExternalStore(f => { listeners.add(f); return () => listeners.delete(f); }, () => device, () => 'desktop' as Device);
}

/**
 * Long press = right click, everywhere a right click does something (phones never send it, or not all of them).
 * The tap that ends a long press is swallowed, so that it plays or buys nothing.
 */
export function installTouchGestures(): void {
    const DELAY = 420;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let start: { x: number; y: number } | null = null;
    let fired = false;
    let lastTouch = 0;
    const field = (t: EventTarget | null) => t instanceof HTMLElement && !!t.closest('input, textarea, select');
    const cancel = () => { if (timer) clearTimeout(timer); timer = null; };

    document.addEventListener('touchstart', e => {
        lastTouch = Date.now();
        fired = false;
        cancel();
        if (e.touches.length !== 1 || field(e.target)) return;
        const touch = e.touches[0], target = e.target as HTMLElement;
        start = { x: touch.clientX, y: touch.clientY };
        timer = setTimeout(() => {
            timer = null;
            const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: touch.clientX, clientY: touch.clientY });
            // Something answered (a card opened): the end of this touch is not a tap
            fired = !target.dispatchEvent(ev);
            if (fired) navigator.vibrate?.(12);
        }, DELAY);
    }, { passive: true, capture: true });

    document.addEventListener('touchmove', e => {
        const t = e.touches[0];
        if (start && t && Math.hypot(t.clientX - start.x, t.clientY - start.y) > 10) cancel();
    }, { passive: true, capture: true });

    const end = (e: TouchEvent) => {
        lastTouch = Date.now();
        cancel();
        if (fired && e.cancelable) e.preventDefault();
        fired = false;
    };
    document.addEventListener('touchend', end, { passive: false, capture: true });
    document.addEventListener('touchcancel', end, { passive: false, capture: true });

    // Android also sends its own "contextmenu" on a long press: ours is enough
    window.addEventListener('contextmenu', e => {
        if (!e.isTrusted || Date.now() - lastTouch > 2500 || field(e.target)) return;
        e.preventDefault();
        e.stopImmediatePropagation();
    }, { capture: true });
}

export const canFullscreen = () => typeof document !== 'undefined' && !!document.documentElement.requestFullscreen && document.fullscreenEnabled;

/** Full screen, sideways (Android; an iPhone has neither: the player turns it) */
export async function playFullscreen(): Promise<void> {
    try {
        if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
        await (screen.orientation as any)?.lock?.('landscape');
    } catch { /* refused: the game works without it */ }
}

/** Keeps the screen on during a game (phones turn it off while waiting for the others) */
export function keepScreenOn(): () => void {
    let lock: any = null, stopped = false;
    const ask = async () => {
        if (stopped || document.visibilityState !== 'visible') return;
        try { lock = await (navigator as any).wakeLock?.request('screen'); } catch { /* refused: the screen just turns off */ }
    };
    ask();
    document.addEventListener('visibilitychange', ask);
    return () => { stopped = true; document.removeEventListener('visibilitychange', ask); lock?.release?.().catch(() => undefined); };
}
