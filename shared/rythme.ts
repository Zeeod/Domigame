/**
 * The rhythm of the game, all in one place: how long each move takes on the screen, and how long a bot
 * waits so that the others can see what it has just done.
 *
 * One rule: a move is felt when it lands. Its sound, its light and what it gives (coins, drawn cards) come
 * at the landing, never before. Nothing here blocks a click: a player in a hurry never waits.
 */
import { CardRegistry } from './cards/index.js';

export type FlightKind = 'gain' | 'curse' | 'play' | 'sweep' | 'discard' | 'trash';

/** Trip of a card from one place to another, in ms */
export const FLIGHT_MS: Record<FlightKind, number> = { gain: 800, curse: 560, play: 280, sweep: 400, discard: 460, trash: 520 };

/** Several cards at once: the gap between two of them */
export const PLAY_GAP_MS = 85;

export const DRAW = {
    /** From the deck to the hand */
    flight: 480,
    /** Between two cards drawn by an effect */
    gap: 125,
    /** Between two cards of a new hand */
    handGap: 55,
    /** A new hand waits for the old one to be swept away… */
    afterSweep: 330,
    /** …and for the discard pile to be shuffled */
    afterShuffle: 420,
    /** After the card that makes you draw has landed */
    afterLanding: 40,
};
export const SHUFFLE = { cards: 5, gap: 50, flight: 380 };

/** How long a banner stays, with its fades */
export const BANNER_MS = { mine: 1250, other: 950, moment: 1700 };

/** Spells and blows thrown at the other players, once the card is on the table */
export const THROW = { after: 100, flight: 330 };
export const WITCH = { charge: 240, orb: 380 };

/** Shown big before being slammed on the table: attacks and the most expensive cards, not the plain Treasures */
export function isBigPlay(cardId: string): boolean {
    const def = CardRegistry.get(cardId);
    if (!def) return false;
    const types: string[] = def.types ?? [];
    return types.includes('ATTACK') || (def.cost >= 6 && !['gold', 'platinum'].includes(cardId));
}

// ------------------------------------------------------------------------------------------------ the bots

/** What the others can see of a game, to know what has just changed */
export interface Seen {
    turn: string;
    supply: Record<string, number>;
    trash: number;
    discards: number;
    play: Map<string, string>;
}

export function seenOf(state: any): Seen {
    const players: any[] = state.players ?? [];
    const supply: Record<string, number> = {};
    for (const [id, pile] of Object.entries<any>(state.supply ?? {})) supply[id] = typeof pile === 'number' ? pile : pile?.count ?? 0;
    return {
        turn: `${state.turnNumber}/${state.currentPlayerIndex}`,
        supply,
        trash: state.trash?.length ?? 0,
        discards: players.reduce((n, p) => n + (p.discard?.length ?? 0), 0),
        play: new Map(players.flatMap(p => (p.playArea ?? []).map((c: any) => [c.instanceId ?? c.id, c.id] as [string, string]))),
    };
}

/** Time to see each thing, in ms */
export const READING = {
    nothing: 220, discard: 600, trash: 700, treasure: 650, play: 850, gain: 850, newTurn: 1000, attack: 1150, province: 1700,
};

/** How long the last change needs to be seen before the next one */
export function readingTime(before: Seen | null, now: Seen): number {
    if (!before) return READING.newTurn;
    let ms = READING.nothing;
    const atLeast = (n: number) => { ms = Math.max(ms, n); };
    if (now.discards > before.discards) atLeast(READING.discard);
    if (now.trash > before.trash) atLeast(READING.trash);
    for (const [iid, id] of now.play) {
        if (before.play.has(iid)) continue;
        const types: string[] = CardRegistry.get(id)?.types ?? [];
        atLeast(isBigPlay(id) ? READING.attack : types.includes('TREASURE') ? READING.treasure : READING.play);
    }
    let gained = false;
    for (const [id, n] of Object.entries(now.supply)) {
        if (!(n < before.supply[id])) continue;
        gained = true;
        atLeast(id === 'province' || id === 'colony' ? READING.province : READING.gain);
    }
    // The last buy also ends the turn: it is seen first, then the table is cleared
    if (now.turn !== before.turn) atLeast(gained ? ms + 400 : READING.newTurn);
    return ms;
}

/** A long turn speeds up: after the first moves, everyone has understood */
export const longTurnPace = (steps: number): number => (steps <= 6 ? 1 : steps <= 12 ? 0.8 : 0.6);
