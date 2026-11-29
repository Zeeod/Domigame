/**
 * Buying and card-sorting strategy shared by the bots ("Big Money" plus the best Kingdom cards).
 *
 * At the start of a game the bot reads the Kingdom and keeps one or two cards worth buying:
 * a strong terminal (big draw or attack) and non-terminal "cantrips" (Laboratory, Market…).
 * It then buys Provinces / Gold / Silver at the usual thresholds, greens at the end of the game,
 * and limits the number of terminal Actions so they rarely collide in hand.
 */
import { GameState, PlayerState } from '../engine/GameState.js';
import { CardRegistry } from '../cards/index.js';

export interface CardProfile {
    draw: number;
    actions: number;
    coins: number;
    buys: number;
    attack: boolean;
    /** Gives Debt when played (Root Cellar, Imperial Envoy…) */
    debt: number;
    curser: boolean;
    trasher: boolean;
    gainer: boolean;
    /** Leaves the player without an Action (no +Action) */
    terminal: boolean;
    /** Rough worth of playing it once, in "coins" */
    value: number;
}

const BASIC = new Set(['copper', 'silver', 'gold', 'platinum', 'estate', 'duchy', 'province', 'colony', 'curse', 'potion']);

/** Effects of a card, looking inside sequences and choices (one level of options is enough for a rough value) */
function flatEffects(list: any[] | undefined, depth = 0): any[] {
    if (!Array.isArray(list) || depth > 3) return [];
    const out: any[] = [];
    for (const e of list) {
        if (!e || typeof e !== 'object') continue;
        out.push(e);
        if (Array.isArray(e.effects)) out.push(...flatEffects(e.effects, depth + 1));
        if (e.type === 'SEQUENCE' && Array.isArray(e.effects)) continue;
        if (Array.isArray(e.next)) out.push(...flatEffects(e.next, depth + 1));
        if (Array.isArray(e.onSuccess)) out.push(...flatEffects(e.onSuccess, depth + 1));
    }
    return out;
}

const profiles = new Map<string, CardProfile>();

export function profileOf(cardId: string): CardProfile {
    const cached = profiles.get(cardId);
    if (cached) return cached;
    const def: any = CardRegistry.get(cardId);
    const p: CardProfile = { draw: 0, actions: 0, coins: 0, buys: 0, debt: 0, attack: false, curser: false, trasher: false, gainer: false, terminal: false, value: 0 };
    if (def) {
        const types: string[] = def.types || [];
        // Only the top-level effects count fully (options inside CHOOSE_OPTION are "either/or")
        for (const e of def.effects || []) {
            if (e.type === 'MODIFY_RESOURCE') {
                const n = Number(e.amount) || 0;
                if (e.resource === 'actions') p.actions += n;
                if (e.resource === 'buys') p.buys += n;
                if (e.resource === 'coins') p.coins += n;
            }
            if (e.type === 'DRAW') p.draw += Number(e.amount) || 0;
            if (e.type === 'ADD_ACTIONS') p.actions += Number(e.amount) || 0;
            if (e.type === 'ADD_MONEY') p.coins += Number(e.amount) || 0;
            if (e.type === 'ADD_BUYS') p.buys += Number(e.amount) || 0;
            if (e.type === 'TAKE_DEBT' || (e.type === 'MODIFY_RESOURCE' && e.resource === 'debt')) p.debt += Number(e.amount) || 0;
        }
        const all = flatEffects(def.effects);
        p.attack = types.includes('ATTACK');
        p.curser = all.some(e => (e.type === 'GAIN_CARD' || e.type === 'OTHER_PLAYERS_EFFECT') && JSON.stringify(e).includes('"curse"'));
        p.trasher = all.some(e => e.type === 'TRASH' && (e.max ?? 1) >= 2);
        p.gainer = all.some(e => e.type === 'GAIN_CARD' && e.maxCost !== undefined);
        p.terminal = types.includes('ACTION') && p.actions === 0;
        p.value = p.draw * 1.2 + p.actions * 0.6 + p.coins + p.buys * 0.4
            + (p.attack ? 1 : 0) + (p.curser ? 2.5 : 0) + (p.gainer ? 1.5 : 0) - p.debt * 1.5;
    }
    profiles.set(cardId, p);
    return p;
}

function allCards(player: PlayerState): { id: string }[] {
    return [...player.hand, ...player.deck, ...player.discardPile, ...player.playArea, ...((player as any).aside || [])];
}

function count(player: PlayerState, id: string): number {
    return allCards(player).filter(c => c.id === id).length;
}

function available(state: GameState, id: string): boolean {
    const pile: any = state.supply[id];
    return !!pile && pile.count > 0;
}

function costOf(state: GameState, id: string): number {
    const pile: any = state.supply[id];
    if (pile && typeof pile.cost === 'number') return pile.cost;
    return (CardRegistry.get(id) as any)?.cost ?? 99;
}

/** A plain Kingdom card the bot can buy and play sensibly (no potion, debt or odd costs) */
function simpleKingdomCard(state: GameState, id: string): boolean {
    if (BASIC.has(id) || !available(state, id)) return false;
    const def: any = CardRegistry.get(id);
    if (!def || !(def.types || []).includes('ACTION')) return false;
    if (def.potionCost || def.debtCost || typeof def.cost !== 'number') return false;
    if (profileOf(id).debt > 0) return false; // the bot would pile up Debt
    return true;
}

export interface KingdomPlan {
    /** Best terminal to own 1-2 copies of */
    terminal?: string;
    /** Non-terminal cards (cantrips, villages with payload) to buy freely */
    cantrips: string[];
}

const plans = new Map<string, KingdomPlan>();

/** What this game's Kingdom offers the bot (computed once per game) */
export function planFor(state: GameState): KingdomPlan {
    const key = state.id + ':' + Object.keys(state.supply).sort().join(',');
    const known = plans.get(key);
    if (known) return known;
    const ids = Object.keys(state.supply).filter(id => simpleKingdomCard(state, id));
    const terminals = ids.map(id => ({ id, p: profileOf(id) }))
        .filter(x => x.p.terminal && (x.p.draw >= 3 || x.p.curser || (x.p.coins >= 2 && x.p.attack) || x.p.gainer))
        .sort((a, b) => b.p.value - a.p.value);
    const cantrips = ids.map(id => ({ id, p: profileOf(id) }))
        .filter(x => !x.p.terminal && x.p.actions >= 1 && (x.p.draw >= 2 || (x.p.draw >= 1 && (x.p.coins + x.p.buys) >= 1)))
        .sort((a, b) => b.p.value - a.p.value)
        .map(x => x.id);
    const plan: KingdomPlan = { terminal: terminals[0]?.id, cantrips: cantrips.slice(0, 2) };
    plans.set(key, plan);
    return plan;
}

/** What to buy (or gain) with `coins`; null = nothing worth it */
export function chooseBuy(state: GameState, player: PlayerState, coins: number): string | null {
    const plan = planFor(state);
    const provinces = (state.supply['province'] as any)?.count ?? 8;
    const colonyGame = available(state, 'colony');
    const deckSize = allCards(player).length;
    const golds = count(player, 'gold');
    const terminals = allCards(player).filter(c => profileOf(c.id).terminal).length;
    const can = (id: string) => available(state, id) && costOf(state, id) <= coins;
    // Green the deck when the game is close to its end
    const endgame = provinces <= 4;
    const lastTurns = provinces <= 2;

    if (colonyGame) {
        if (can('colony')) return 'colony';
        if (can('platinum') && !endgame) return 'platinum';
    }
    if (can('province') && (golds > 0 || deckSize > 15 || endgame)) return 'province';
    if (endgame && can('duchy') && coins <= 7) return 'duchy';
    if (can('gold')) return 'gold';
    if (lastTurns && can('estate') && coins <= 4) return 'estate';

    // Kingdom cards: non-terminals freely (up to 5 each), one terminal per ~11 cards
    for (const id of plan.cantrips) {
        if (can(id) && costOf(state, id) >= 3 && count(player, id) < 5) return id;
    }
    if (plan.terminal && can(plan.terminal) && terminals < Math.max(1, Math.floor(deckSize / 11))) return plan.terminal;

    if (can('silver')) return 'silver';
    return null;
}

/** How much the player wants to keep a card (lower = trash / discard it first) */
export function keepValue(cardId: string, state?: GameState): number {
    const provinces = (state?.supply['province'] as any)?.count ?? 8;
    switch (cardId) {
        case 'curse': return -10;
        case 'estate': return provinces <= 3 ? 1 : -5;
        case 'copper': return -1;
        case 'silver': return 3;
        case 'gold': return 6;
        case 'platinum': return 9;
        case 'duchy': return provinces <= 4 ? 4 : -3;
        case 'province': return 10;
        case 'colony': return 12;
    }
    const def: any = CardRegistry.get(cardId);
    const types: string[] = def?.types || [];
    if (types.includes('RUINS') || cardId.startsWith('ruin')) return -4;
    if (types.includes('VICTORY') && !types.includes('ACTION') && !types.includes('TREASURE')) return -2;
    return 2 + profileOf(cardId).value / 2;
}

/** Sorts cards from the least wanted to the most wanted */
export function worstFirst<T extends { id: string }>(cards: T[], state?: GameState): T[] {
    return [...cards].sort((a, b) => keepValue(a.id, state) - keepValue(b.id, state));
}
