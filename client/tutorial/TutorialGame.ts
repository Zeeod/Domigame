/**
 * The game of the tutorial: the real rules, in the browser, with the cards fixed in advance.
 * A game already well under way (one Province left), against one opponent played by the script.
 */
import { createGameState, GameState } from '../../shared/engine/GameState';
import { createPlayerState } from '../../shared/engine/PlayerState';
import { createCardInstance } from '../../shared/engine/CardInstance';
import { ActionResolver } from '../../shared/engine/ActionResolver';
import { PhaseEngine } from '../../shared/engine/PhaseEngine';
import { EffectUtils } from '../../shared/engine/EffectUtils';
import { GameLogStore } from '../../shared/engine/GameLogStore';
import { VictoryChecker } from '../../shared/engine/VictoryChecker';
import { StateSerializerV2 } from '../../server/StateSerializerV2';

export const ME = 'tuto-me', RIVAL = 'tuto-rival';

/** What the player or the opponent does, by card name (the ids of the cards change at each start) */
export type Move =
    | { by?: string; play: string }
    | { by?: string; treasures: true }
    | { by?: string; buy: string }
    | { by?: string; reveal: string };

const SUPPLY: Record<string, number> = {
    copper: 46, silver: 34, gold: 27, estate: 8, duchy: 8, province: 1, curse: 10,
    moat: 9, chapel: 10, village: 9, merchant: 10, workshop: 10, smithy: 9, militia: 9, market: 9, festival: 10, laboratory: 10,
};

const cards = (ids: string) => ids.split(' ').map(id => createCardInstance(id));

export class TutorialGame {
    state: GameState;

    constructor() {
        const state = createGameState('tutorial');
        GameLogStore.init(state.id);
        const me = createPlayerState(ME, 'Vous', '#f1c40f');
        const rival = createPlayerState(RIVAL, 'Alix', '#5dade2');
        me.hand = cards('village smithy copper copper estate');
        me.deck = cards('silver silver estate province moat silver copper copper estate');
        me.discardPile = cards('province copper province province market');
        rival.hand = cards('militia silver copper estate estate');
        rival.deck = cards('copper copper village silver province copper province estate');
        rival.discardPile = cards('copper province silver');
        state.players = [me, rival];
        for (const [cardId, count] of Object.entries(SUPPLY)) state.supply[cardId] = { cardId, count, cards: [] } as any;
        state.kingdomCards = Object.keys(SUPPLY).slice(7);
        PhaseEngine.initTurnPipeline(state);
        state.phase = 'ACTION';
        state.turnNumber = 15;
        me.turnNumber = 8;
        rival.turnNumber = 7;
        (me as any).turnsTaken = (rival as any).turnsTaken = 7;
        me.actions = 1;
        me.buys = 1;
        for (const s of VictoryChecker.getCurrentScores(state)) state.players.find(p => p.id === s.playerId)!.score = s.score;
        state.scoreHistory = [Object.fromEntries(VictoryChecker.getCurrentScores(state).map(s => [s.playerId, s.score]))];
        this.state = state;
    }

    /** The action of the game for this move, or null if it cannot be done now */
    actionOf(move: Move): any {
        const player = this.state.players.find(p => p.id === (move.by ?? ME))!;
        if ('play' in move) {
            const card = player.hand.find(c => c.id === move.play);
            return card ? { type: 'PLAY_CARD', cardInstanceId: card.instanceId } : null;
        }
        if ('treasures' in move) return { type: 'PLAY_ALL_TREASURES' };
        if ('buy' in move) return { type: 'BUY_CARD', cardId: move.buy };
        const card = player.hand.find(c => c.id === move.reveal), decision = this.state.pendingDecision;
        return card && decision ? { type: 'CHOOSE', choiceId: decision.id, payload: { type: 'CARDS', cardInstanceIds: [card.instanceId] } } : null;
    }

    /** Is what the player just did the move that is asked? */
    matches(move: Move, action: any): boolean {
        if ('play' in move) return action.type === 'PLAY_CARD' && this.state.players[0].hand.find(c => c.instanceId === action.cardInstanceId)?.id === move.play;
        if ('treasures' in move) return action.type === 'PLAY_ALL_TREASURES';
        if ('buy' in move) return action.type === 'BUY_CARD' && action.cardId === move.buy;
        return action.type === 'CHOOSE' && (action.payload?.cardInstanceIds || []).some((id: string) => this.state.players[0].hand.find(c => c.instanceId === id)?.id === move.reveal);
    }

    do(move: Move): boolean {
        const action = this.actionOf(move);
        return !!action && this.act(move.by ?? ME, action);
    }

    act(playerId: string, action: any): boolean {
        // The Gold bought earlier comes back on top of the deck: the shuffle is not left to chance
        const utils = EffectUtils as any, shuffle = utils.shuffle;
        utils.shuffle = (list: any[]) => {
            const rest = [...(list || [])];
            const first = ['gold', 'copper'].flatMap(id => { const i = rest.findIndex(c => c.id === id); return i < 0 ? [] : rest.splice(i, 1); });
            return [...first, ...rest];
        };
        try {
            const r: any = ActionResolver.resolve(this.state, playerId, action);
            if (r.success && r.state) this.state = r.state;
            return !!r.success;
        } finally {
            utils.shuffle = shuffle;
        }
    }

    view() { return StateSerializerV2.serialize(this.state, ME) as any; }
}
