/**
 * Who got the cards that just left a Supply pile? (AnimationDirector flies them there.)
 * Pure: it only compares two snapshots of the public piles, so it can be tested without a screen.
 */
export interface PilesSnapshot {
    topDiscard?: string;
    discardCount: number;
    deckCount: number;
    handCount: number;
    play: string[];
}

/** Every card of a player that the others can count */
const total = (p: PilesSnapshot) => p.handCount + p.deckCount + p.discardCount + p.play.length;

export function gainRecipients(
    cardId: string,
    before: Record<string, PilesSnapshot>,
    now: Record<string, PilesSnapshot>,
    actingId: string | undefined,
): { ids: string[]; seenOnDiscard: boolean } {
    // Whose discard now shows this card
    const onDiscard = Object.keys(now).filter(id => {
        const a = now[id], b = before[id];
        return b && a.topDiscard === cardId && (a.discardCount > b.discardCount || b.topDiscard !== cardId);
    });
    if (onDiscard.length) return { ids: onDiscard, seenOnDiscard: true };
    // Hidden by something else (the last buy ends the turn: the hand and the play area are discarded on
    // top of it, in the same update): whoever has more cards than before
    const grew = Object.keys(now).filter(id => before[id] && total(now[id]) > total(before[id]));
    if (grew.length) return { ids: grew, seenOnDiscard: false };
    // Else the player who was playing: not the one whose turn it is now, when the turn just passed
    return { ids: actingId ? [actingId] : [], seenOnDiscard: false };
}
