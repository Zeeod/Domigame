import { produce } from 'immer';
import { PlayerState, createPlayerState } from './PlayerState.js';
import { CardInstance } from './CardInstance.js';
import { createCardInstance } from './CardInstance.js';
import { PromptType, PromptConstraints } from './prompts/Prompt.js';
import { EffectDefinition } from '../types/EffectDefinition.js';
import { LogEntry } from '../types/Log.js';

export type { PlayerState, CardInstance, PromptConstraints, EffectDefinition, LogEntry };
export { createCardInstance, PromptType, createPlayerState };

export interface EffectResult {
    state: GameState;
    needsChoice: boolean;
}

// ============================================================================
// Types
// ============================================================================

export type Phase = 'PREGAME' | 'START' | 'ACTION' | 'BUY' | 'NIGHT' | 'CLEANUP' | 'GAME_OVER' | (string & {});

export interface ExtraTurnInfo {
    playerId: string;
    /** OUTPOST: draw 3 for this turn's hand · MISSION: no buying cards · VOYAGE: card limit */
    type?: 'OUTPOST' | 'MISSION' | 'VOYAGE' | 'EXTRA' | 'POSSESSION';
    /** POSSESSION: the player who makes the decisions and gains the cards */
    controllerId?: string;
    /** Max cards that may be played from hand during the turn (Voyage: 3) */
    cardLimit?: number;
}

export interface StateSnapshot {
    logId: string; // The ID of the log event this snapshot belongs to
    state: string; // Serialized state
    timestamp: number;
}

/**
 * Utility to create a new game state
 */
export function createGameState(id: string): GameState {
    return {
        id,
        players: [],
        currentPlayerIndex: 0,
        extraTurns: [],
        phase: 'PREGAME',
        phasePipeline: [],
        phaseIndex: 0,
        boonDeck: [],
        boonDiscard: [],
        hexDeck: [],
        hexDiscard: [],
        turnNumber: 0,
        supply: {},
        nonSupply: {},
        landscapes: [],
        trash: [],
        history: [],
        effectStack: [],
        pendingDecision: null,
        revealedCards: null,
        isGameOver: false,
        winnerId: null,
        executionDepth: 0,
        gameResults: [],
        rng: {
            seed: id,
            state: undefined as number | undefined,
            callCount: 0
        },
        landscapeState: {},
        activeProphecyId: null,
        kingdomCards: [],
        triggers: [],
        durations: []
    };
}

export interface Effect {
    type: string;
    playerId: string;
    cardId?: string;
    amount?: number;
    destination?: string;
}

export interface EffectStep {
    type: string;
    playerId: string;
    effect?: EffectDefinition;
    context?: any;
}



export interface SupplyPile {
    cardId: string;
    count: number;
    tokens?: Record<string, number>;
    isMixed?: boolean;
    /** Traits applied to this pile (Plunder extension) */
    traits?: string[];
    cards: CardInstance[];
}

// ============================================================================
// Choice Options
// ============================================================================

export interface DecisionOption {
    label: string;
    value?: string | number;
    effects?: EffectDefinition[];
}

// ============================================================================
// Pending Decision (for interactive effects)
// ============================================================================

export interface PendingDecision {
    /** Unique ID for this decision */
    id: string;

    /** Player who must make the decision */
    playerId: string;

    /** Type of decision required */
    type: PromptType | string | 'ZONE_SEARCH';

    /** Human-readable prompt */
    message: string;

    /** Constraints for the decision */
    constraints?: PromptConstraints;

    /** Optional options for SELECT_OPTION prompts */
    options?: DecisionOption[];

    /** Optional context for effect resolution (e.g. isAuto, specialAction) */
    context?: any;

    /** Whether the decision is optional (can be passed) */
    optional?: boolean;
}

// ============================================================================
// Game State
// ============================================================================

export interface GameStats {
    /** Cards bought */
    bought: number;
    /** The Kingdom card bought most */
    favorite?: { cardId: string; count: number };
    /** Action cards played */
    actions: number;
    /** Attacks played */
    attacks: number;
    /** Most VP won in a single turn */
    bestTurnVp: number;
}

export interface GameState {
    id: string;
    /** Per-game changes to card definitions (KingdomRules), e.g. Charlatan makes Curse a Treasure */
    cardOverrides?: Record<string, any>;
    /** Per-player card changes, active during that player's turns (Inheritance: Estates) */
    playerCardOverrides?: Record<string, Record<string, any>>;
    /** Instance ids of the cards discarded from play in the current Clean-up */
    cleanupDiscardedFromPlay?: string[];
    /** Effects to run when this turn's cards are discarded from play (Scheme) */
    discardFromPlayEffects?: { playerId: string; turn: number; effect: any }[];
    /** Index of the player who took the last normal (non-extra) turn: rotation resumes after them */
    lastNormalTurnIndex?: number;
    /** Ferryman: the set-aside Kingdom pile (in nonSupply) */
    ferrymanPile?: string;
    /** Renaissance — Fleet: the extra round after the game end has started */
    fleetRound?: boolean;
    players: PlayerState[];
    currentPlayerIndex: number;
    /** Queue of extra turns with metadata (Outpost, etc) */
    extraTurns: ExtraTurnInfo[];
    /** The extra turn being played right now (null on a normal turn) */
    currentExtraTurn?: ExtraTurnInfo | null;
    /** Player whose turn came right before the current one ("not a 3rd turn in a row") */
    previousTurnPlayerId?: string;
    /** Cards played from hand this turn (Voyage limit) */
    cardsPlayedFromHandThisTurn?: number;
    phase: Phase;
    /** Dynamic phase pipeline for the current turn */
    phasePipeline: string[];
    /** Current index into the phase pipeline */
    phaseIndex: number;
    /** Nocturne - Boons deck and discard */
    boonDeck: string[];
    boonDiscard: string[];

    /** Nocturne - Hexes deck and discard */
    hexDeck: string[];
    hexDiscard: string[];
    turnNumber: number;
    supply: Record<string, SupplyPile>;
    /** Non-supply piles (Ruins, Spoils, Madman, Mercenary) */
    nonSupply: Record<string, SupplyPile>;
    /** Active Landscapes (Events, Landmarks, Projects, Ways, Traits) */
    landscapes: string[];
    /** List of cards in the trash */
    trash: CardInstance[];
    /** Tracking last card(s) trashed for effects like Forge or Upgrade */
    lastTrashedCard?: CardInstance | null;
    lastTrashedCards?: CardInstance[] | null;
    /** Tracking results of last decision (e.g. cards chosen) for contextual effects like Vault */
    lastDecisionResults?: { cards?: CardInstance[]; optionIndex?: number } | null;
    /** Tracking last card(s) revealed for effects like Courtier */
    effectStack: EffectStep[];
    history: LogEntry[];
    pendingDecision: PendingDecision | null;
    revealedCards: {
        cards: CardInstance[];
        visibleTo: string[] | 'ALL';
        cause?: string;
        autoHide?: boolean;
        highlightedIds?: string[];
        /** One group per player who revealed (attacks): the attacker sees all, each player their own */
        groups?: { playerId: string; name: string; cards: CardInstance[] }[];
        attackerId?: string;
        /** Same attack: the next player's cards are added instead of replacing the window */
        groupKey?: string;
    } | null;
    /** Tracking last card(s) revealed for effects like Courtier */
    lastRevealedCards?: CardInstance[] | null;
    /** Last card gained by ANY player this turn (used by Ironworks, Replace) */
    lastGainedCard?: CardInstance;

    /** Last card ID bought by current player this turn (used by Haggler, Merchant Guild) */
    lastBoughtCardId?: string;

    /** Cost of the last card bought (with reductions) */
    lastBoughtCost?: number;
    /** Cost of the last card gained (used by Taskmaster) */
    lastGainedCost?: number;
    isGameOver: boolean;
    winnerId: string | null;
    executionDepth: number;
    gameResults: {
        playerId: string;
        name: string;
        color: string;
        score: number;
        isWinner: boolean;
        /** Turns taken (breaks ties) */
        turns?: number;
        /** Where the VP come from */
        breakdown?: { source: string; count?: number; vp: number }[];
        /** Every card owned at the end */
        deck?: { cardId: string; count: number }[];
        /** A few figures on how the player played (from the log) */
        stats?: GameStats;
    }[];
    /** Scores hidden from the players until the end of the game (room option) */
    hideScores?: boolean;
    /** Everyone's score after each turn (for the chart at the end of the game) */
    scoreHistory?: Record<string, number>[];
    /** The moments that decided the game, once it is over (Highlights.ts) */
    highlights?: import('./Highlights.js').Highlight[];
    /** The week of the challenge this game is played for (server/Challenge.ts) */
    challenge?: string;
    rng: {
        seed: string;
        state?: number;
        callCount: number;
    };
    /** Enchantress (Empires) tracking */
    activeEnchantresses?: string[]; // IDs of players who played Enchantress
    enchantressAffectedPlayers?: string[]; // Players who already had an Action modified this turn

    // ========================================
    // UNIVERSAL ARCHITECTURE (Generic)
    // ========================================

    /** 
     * Generic state for Landscapes (Events, Landmarks, Projects, etc.)
     * key: cardId or instanceId
     */
    landscapeState: Record<string, {
        tokens: Record<string, number>;
        state: any;
    }>;
    /** Rising Sun - Active Prophecy ID */
    activeProphecyId: string | null;

    /** Promo - Black Market side deck */
    blackMarketDeck?: CardInstance[];
    /** Promo - Current revealed cards from Black Market */
    blackMarketRevealed?: CardInstance[];
    /** Kingdom cards selected for this game */
    kingdomCards: string[];
    /** Triggered effects tracking */
    triggers: {
        type: string;
        playerId: string;
        filter?: any; // CardFilter
        effect?: any;
        effects?: EffectDefinition[];
        sourceCardInstanceId?: string;
        /** Removed after it fires once */
        once?: boolean;
        /** When the trigger disappears even if it never fired */
        expires?: 'END_OF_TURN' | 'START_OF_NEXT_TURN';
        /** Disappears at the start of this player's turn (e.g. "until your next turn" of an attacker) */
        expiresOnTurnOf?: string;
        /** Whose events it listens to: the owner's (SELF, default), other players' (OTHERS), or ANY */
        scope?: 'SELF' | 'OTHERS' | 'ANY';
        /** Who resolves the effects: the owner (default) or the player who caused the event */
        runAs?: 'OWNER' | 'ACTOR';
        description?: string;
    }[];

    /** Active duration card entries (DurationTracker) */
    durations: {
        cardInstanceId: string;
        cardId: string;
        playerId: string;
        turnsRemaining: number | 'PERMANENT' | 'CONDITIONAL';
        conditionKey?: string;
        effects: EffectDefinition[];
        registeredOnTurn?: number;
    }[];

    /** Tokens on specific card instances (e.g. Garrison) */
    cardTokens?: Record<string, number>;

    /** Game-wide restrictions (e.g. Longship, Warlord, Swamp Hag) */
    activeRestrictions?: {
        type: string;
        minCost?: number;
        sourcePlayerId: string;
        expiresOnTurn?: number;
        [key: string]: any;
    }[];
}
/**
 * Utility to get current player state
 */
export function getCurrentPlayer(state: GameState): PlayerState {
    return state.players[state.currentPlayerIndex];
}

/**
 * Utility to clone the game state for immutability
 * Optimized for performance (avoiding JSON.parse/stringify)
 */
/**
 * Utility to clone the game state for immutability.
 * @deprecated Use Immer produce() instead for better performance and structural sharing.
 */
export function cloneGameState(state: GameState, lightweight: boolean = false): GameState {
    return produce(state, (draft: any) => {
        if (lightweight) {
            draft.revealedCards = null;
        }
    });
}
