/**
 * How the board shows a "choose cards" decision (also used by scripts/audit/choices.ts, which checks
 * that the server accepts everything offered here). Never decided from the words of the message.
 */

/** The cards are chosen in a window (deck, discard, revealed cards…), not in the hand nor the Supply */
export function isCardWindow(d: any): boolean {
    if (!d || !['CHOOSE_CARDS', 'ZONE_SEARCH'].includes(String(d.type))) return false;
    const zone = String(d.constraints?.sourceZone ?? '').toUpperCase();
    return !!zone && zone !== 'HAND' && !zone.includes('SUPPLY');
}

/** "Vous pouvez…": the choice can be refused */
export function isDeclinable(d: any): boolean {
    if (!d) return false;
    return !!d.optional || (['CHOOSE_CARDS', 'ZONE_SEARCH'].includes(String(d.type)) && d.constraints?.min === 0);
}

/** What the button that refuses says */
export function declineLabel(d: any): string {
    const action = String(d?.context?.specialAction ?? '');
    const said = String(d?.message ?? '').toLowerCase();
    if (action.startsWith('DISCARD') || action === '' && /défausse[rz]/.test(said)) return 'Ne rien défausser';
    if (action.startsWith('TRASH')) return 'Ne rien écarter';
    if (action === 'GAINER') return 'Ne rien recevoir';
    return 'Passer';
}

/** The window asks to put all the cards in order */
export function isReorderWindow(d: any): boolean {
    return String(d?.type) === 'REORDER';
}

/** The cards listed in the window: those of the decision itself, else those of its zone that may be chosen */
export function cardsOfWindow(d: any, limbo: any[] = []): any[] {
    const own = d?.context?.cards;
    if (own?.length) return own;
    const zone = d?.cards?.length ? d.cards : String(d?.constraints?.sourceZone).toLowerCase() === 'limbo' ? limbo : [];
    const allowed = d?.context?.candidates;
    return Array.isArray(allowed) ? zone.filter((c: any) => allowed.includes(c.instanceId)) : zone;
}
