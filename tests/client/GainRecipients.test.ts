import { describe, it, expect } from 'vitest';
import '../../shared/cards/index.js';
import { createGameState } from '../../shared/engine/GameState.js';
import { createPlayerState } from '../../shared/engine/PlayerState.js';
import { createCardInstances } from '../../shared/engine/CardInstance.js';
import { ActionResolver } from '../../shared/engine/ActionResolver.js';
import { StateSerializerV2 } from '../../server/StateSerializerV2.js';
import { gainRecipients, PilesSnapshot } from '../../client/animations/gainRecipients';

/** The piles AnimationDirector compares, as a player's screen gets them */
const piles = (state: any, viewer: string): Record<string, PilesSnapshot> => {
    const out: Record<string, PilesSnapshot> = {};
    for (const p of StateSerializerV2.serialize(state, viewer).public.players as any[]) {
        out[p.id] = { topDiscard: p.topDiscard?.id, discardCount: p.discardCount, deckCount: p.deckCount, handCount: p.handCount, play: (p.playArea || []).map((c: any) => c.instanceId) };
    }
    return out;
};

const twoPlayers = () => {
    const state: any = createGameState('gain_recipients');
    const tom = createPlayerState('tom', 'Tom', '#f00');
    const bob = createPlayerState('bob', 'bob2', '#00f');
    state.players.push(tom, bob);
    state.supply['silver'] = { cardId: 'silver', count: 40, cards: [] };
    state.supply['port'] = { cardId: 'port', count: 12, cards: [] };
    state.currentPlayerIndex = 0;
    state.phase = 'BUY';
    tom.deck = createCardInstances('copper', 7);
    tom.playArea = createCardInstances('copper', 3);
    tom.hand = createCardInstances('estate', 2);
    tom.coins = 3;
    tom.buys = 1;
    bob.deck = createCardInstances('copper', 5);
    bob.discardPile = createCardInstances('estate', 3);
    return state;
};

// Bug report of 12/12: "when you buy a card, it flies to the opponent's discard pile"
describe('gainRecipients (who gets a bought card, for the animation)', () => {
    it('the last buy ends the turn in the same update: the card still goes to the buyer, not to the next player', () => {
        const state = twoPlayers();
        const r: any = ActionResolver.resolve(state, 'tom', { type: 'BUY_CARD', cardId: 'silver' } as any);
        expect(r.success).toBe(true);
        expect(r.state.currentPlayerIndex).toBe(1); // the turn passed at once
        for (const viewer of ['tom', 'bob']) {
            const before = piles(state, viewer), now = piles(r.state, viewer);
            expect(now.tom.topDiscard).not.toBe('silver'); // the hand and the play area went on top of it
            const acting = state.players[state.currentPlayerIndex].id;
            expect(gainRecipients('silver', before, now, acting).ids).toEqual(['tom']);
        }
    });

    it('a card seen on top of a discard pile goes there', () => {
        const before = { a: { topDiscard: 'estate', discardCount: 3, deckCount: 5, handCount: 5, play: [] }, b: { discardCount: 0, deckCount: 5, handCount: 5, play: [] } };
        const now = { ...before, b: { ...before.b, topDiscard: 'curse', discardCount: 1 } };
        expect(gainRecipients('curse', before, now, 'a')).toEqual({ ids: ['b'], seenOnDiscard: true });
    });

    it('nothing tells: the player who was playing', () => {
        const same = { a: { discardCount: 0, deckCount: 5, handCount: 5, play: [] }, b: { discardCount: 0, deckCount: 5, handCount: 5, play: [] } };
        expect(gainRecipients('silver', same, same, 'a').ids).toEqual(['a']);
    });
});
