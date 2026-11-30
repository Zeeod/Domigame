/**
 * "Signaler un bug": what this screen knows, joined to the report (the server adds the state of the game).
 */

const errors: { at: string; text: string }[] = [];

/** Keeps the last errors seen by this browser: JavaScript errors and answers refused by the server */
export function noteError(text: string): void {
    errors.push({ at: new Date().toISOString(), text: String(text).slice(0, 1500) });
    if (errors.length > 12) errors.shift();
}

if (typeof window !== 'undefined') {
    window.addEventListener('error', e => noteError(`${e.message} ${e.error?.stack ?? ''}`));
    window.addEventListener('unhandledrejection', e => noteError(`promesse : ${(e.reason as any)?.stack ?? e.reason}`));
}

const OPEN = 'dominion-report-bug';

/** Opens the report window (from any screen) */
export const openBugReport = () => window.dispatchEvent(new Event(OPEN));
export function onOpenBugReport(f: () => void): () => void {
    window.addEventListener(OPEN, f);
    return () => window.removeEventListener(OPEN, f);
}

export function clientSnapshot(gameState: any): unknown {
    const pub = gameState?.public;
    return {
        screen: `${window.innerWidth}x${window.innerHeight} @${window.devicePixelRatio}`,
        browser: navigator.userAgent,
        errors,
        // What the player sees (it may differ from the server's state: that is a bug in itself)
        turn: pub?.turnNumber,
        phase: pub?.phase,
        decision: pub?.pendingDecision ? { id: pub.pendingDecision.id, type: pub.pendingDecision.type, message: pub.pendingDecision.message } : null,
        windows: Array.from(document.querySelectorAll('.draggable-window, .modal-overlay, .choice-modal'))
            .map(w => (w as HTMLElement).innerText.replace(/\s+/g, ' ').slice(0, 400)).slice(0, 5),
    };
}
