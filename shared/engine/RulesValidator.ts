/**
 * RulesValidator - Validates action legality
 * 
 * NEVER mutates state.
 * Returns explicit errors.
 * Validation MUST be separate from execution.
 */

import { GameState, getCurrentPlayer } from '../engine/GameState.js';
import { canPlayShadowFromDeck } from './Shadows.js';
import { ProphecyManager } from './ProphecyManager.js';
import { GameAction } from '../types/GameAction.js';
import { CardRegistry } from '../cards/index.js';
import { mapActor } from './Possession.js';
import { activeOverrides } from './KingdomRules.js';
import { PromptType } from './prompts/Prompt.js';
import { EconomyEngine } from './EconomyEngine.js';
import { EffectUtils } from './EffectUtils.js';
import { LandscapeRegistry } from '../cards/landscapes/index.js';

// ============================================================================
// Validation Result
// ============================================================================

export interface ValidationResult {
    valid: boolean;
    error?: string;
}

// ============================================================================
// RulesValidator
// ============================================================================

export class RulesValidator {
    /** Rules that forbid playing a card from hand: return an error message, or undefined. */
    static playRestrictions: ((state: GameState, player: any, cardId: string) => string | undefined)[] = [];

    /**
     * Validate an action for a player
     * NEVER mutates state
     */
    static validate(state: GameState, playerId: string, action: GameAction): ValidationResult {
        return CardRegistry.withGameOverrides(activeOverrides(state), () => {
            const actor = mapActor(state, playerId, action);
            if (actor === null) return { valid: false, error: 'Un autre joueur contrôle ce tour (Possession)' };
            return this.validateWithRules(state, actor, action);
        });
    }

    private static validateWithRules(state: GameState, playerId: string, action: GameAction): ValidationResult {
        // Check if it's a pending choice situation
        if (state.pendingDecision) {
            // Closing the window of revealed cards changes nothing in the game: always allowed
            // (it may cover the very choice that is waiting)
            if (action.type === 'ACKNOWLEDGE_REVEAL') return { valid: true };
            if (action.type !== 'CHOOSE') {
                return { valid: false, error: 'Vous devez répondre au choix en attente' };
            }
            if (state.pendingDecision.playerId !== playerId) {
                return { valid: false, error: "Ce n'est pas à votre tour de choisir" };
            }
        }

        switch (action.type) {
            case 'TOGGLE_READY':
                return this.validateToggleReady(state, playerId);

            case 'PLAY_CARD':
                return this.validatePlayCard(state, playerId, action.cardInstanceId, action.wayId);

            case 'BUY_CARD':
                return this.validateBuyCard(state, playerId, action.cardId);

            case 'BUY_PROJECT':
                return this.validateBuyProject(state, playerId, action.projectId);

            case 'BUY_LANDSCAPE' as any:
                return this.validateBuyLandscape(state, playerId, (action as any).landscapeId);

            case 'ACTIVATE_LANDSCAPE' as any:
                return this.validateActivateLandscape(state, playerId, (action as any).landscapeId);

            case 'END_PHASE':
                return this.validateEndPhase(state, playerId);

            case 'CHOOSE':
                return this.validateChoice(state, playerId, action.choiceId, action.payload);

            case 'PLAY_ALL_TREASURES':
                return this.validatePlayAllTreasures(state, playerId);

            case 'ACKNOWLEDGE_REVEAL':
                return { valid: true };

            case 'PAY_DEBT':
                return this.validatePayDebt(state, playerId, action.amount);

            case 'SPEND_COFFERS':
            case 'SPEND_VILLAGERS':
                return this.validateSpendTokens(state, playerId, action.type, (action as any).amount);

            default:
                return { valid: false, error: "Type d'action inconnu" };
        }
    }

    // ========================================================================
    // Specific Validators
    // ========================================================================

    private static validateToggleReady(state: GameState, playerId: string): ValidationResult {
        if (state.phase !== 'PREGAME') {
            return { valid: false, error: 'Impossible de changer son statut "prêt" hors phase PREGAME' };
        }

        const player = state.players.find(p => p.id === playerId);
        if (!player) {
            return { valid: false, error: 'Joueur non trouvé' };
        }

        return { valid: true };
    }

    private static validatePlayCard(state: GameState, playerId: string, cardInstanceId: string, wayId?: string): ValidationResult {
        // Check if it's this player's turn
        const currentPlayer = getCurrentPlayer(state);
        if (!currentPlayer || currentPlayer.id !== playerId) {
            return { valid: false, error: "Ce n'est pas votre tour" };
        }

        const limit = state.currentExtraTurn?.playerId === playerId ? state.currentExtraTurn.cardLimit : undefined;
        if (limit !== undefined && (state.cardsPlayedFromHandThisTurn || 0) >= limit) {
            return { valid: false, error: `Vous ne pouvez jouer que ${limit} cartes de votre main ce tour-ci` };
        }

        // If playing as a Way
        if (wayId) {
            const way = LandscapeRegistry.get(wayId);
            if (!way || !way.types.includes('WAY')) {
                return { valid: false, error: 'Voie invalide' };
            }
        }

        // Find card in hand (or a Shadow card in the deck, playable as if in hand)
        const card = currentPlayer.hand.find(c => c.instanceId === cardInstanceId)
            || (canPlayShadowFromDeck(state, currentPlayer, cardInstanceId) ? currentPlayer.deck.find(c => c.instanceId === cardInstanceId) : undefined);
        if (!card) {
            return { valid: false, error: 'Carte non trouvée dans la main' };
        }

        const cardDef = CardRegistry.get(card.id);
        if (!cardDef) {
            return { valid: false, error: 'Carte inconnue' };
        }

        // Expansion restrictions (Allies — Warlord)
        for (const rule of RulesValidator.playRestrictions) {
            const error = rule(state, currentPlayer, card.id);
            if (error) return { valid: false, error };
        }

        // Phase-specific validation

        if (state.phase === 'ACTION') {
            if (cardDef.types.includes('ACTION')) {
                if (currentPlayer.actions <= 0) {
                    return { valid: false, error: "Plus d'actions disponibles" };
                }
            } else if (!cardDef.types.includes('TREASURE')) {
                return { valid: false, error: "Seules les Actions ou les Trésors peuvent être joués en phase Action" };
            }
        } else if (state.phase === 'BUY') {
            if (!cardDef.types.includes('TREASURE')) {
                return { valid: false, error: "Seuls les Trésors peuvent être joués manuellement en phase Achat" };
            }
        } else if (state.phase === 'NIGHT') {
            if (!cardDef.types.includes('NIGHT')) {
                return { valid: false, error: 'Seules les cartes Nuit peuvent être jouées en phase Nuit' };
            }
        } else {
            return { valid: false, error: 'Impossible de jouer des cartes dans cette phase' };
        }

        return { valid: true };
    }

    private static validateBuyCard(state: GameState, playerId: string, cardId: string): ValidationResult {
        {
            const p = state.players.find(x => x.id === playerId) as any;
            const d = CardRegistry.get(cardId);
            if (p?.deludedTurn === state.turnNumber && d?.types.includes('ACTION')) {
                return { valid: false, error: 'Trompé : vous ne pouvez pas acheter de carte Action ce tour-ci' };
            }
        }
        // Check if it's this player's turn
        const currentPlayer = getCurrentPlayer(state);
        if (!currentPlayer || currentPlayer.id !== playerId) {
            return { valid: false, error: "Ce n'est pas votre tour" };
        }

        if (state.phase !== 'BUY') {
            return { valid: false, error: "Vous n'êtes pas en phase Achat" };
        }

        if (state.currentExtraTurn?.type === 'MISSION' && state.currentExtraTurn.playerId === playerId) {
            return { valid: false, error: "Pendant le tour de la Mission, vous ne pouvez pas acheter de cartes" };
        }

        const actionsAsBuys = ProphecyManager.isActive(state, 'flourishing_trade') ? currentPlayer.actions : 0;
        if (currentPlayer.buys + actionsAsBuys <= 0) {
            return { valid: false, error: "Plus d'achats disponibles" };
        }

        const cardDef = CardRegistry.get(cardId);
        if (!cardDef) {
            return { valid: false, error: 'Carte inconnue' };
        }

        // Debt is paid off automatically before buying (it has to be: no buying with Debt)
        const debt = currentPlayer.debt || 0;
        if (debt > 0 && currentPlayer.coins < debt) {
            return { valid: false, error: "Vous devez rembourser votre dette avant de pouvoir acheter d'autres cartes" };
        }

        // Split / mixed piles: the card bought is the one on top
        const pileState = state.supply[cardId];
        const topId = pileState?.isMixed && pileState.cards?.length ? pileState.cards[pileState.cards.length - 1].id : cardId;
        const topDef = CardRegistry.get(topId) || cardDef;

        const cardCost = EconomyEngine.getCardCost(state, playerId, topId);
        const altCost = !!(topDef as any)?.altCostTrashAction && currentPlayer.hand.some(c => CardRegistry.get(c.id)?.types.includes('ACTION'));
        if (currentPlayer.coins - debt < cardCost && !altCost) {
            return { valid: false, error: 'Pas assez de pièces' };
        }

        const potionCost = topDef.potionCost || 0;
        if (potionCost > 0 && (currentPlayer.potions || 0) < potionCost) {
            return { valid: false, error: 'Pas assez de potions' };
        }

        const pile = state.supply[cardId];
        if (!pile || pile.count <= 0) {
            return { valid: false, error: 'Réserve vide' };
        }

        // Check buy restrictions
        if (cardDef.buyRestriction) {
            if (cardDef.buyRestriction.type === 'NO_COPPER_IN_PLAY') {
                const copperInPlay = currentPlayer.playArea.some(c => c.id === 'copper');
                if (copperInPlay) {
                    return { valid: false, error: 'Vous ne pouvez pas acheter cette carte si vous avez du Cuivre en jeu' };
                }
            }
        }

        return { valid: true };
    }

    private static validateBuyProject(state: GameState, playerId: string, projectId: string): ValidationResult {
        const currentPlayer = getCurrentPlayer(state);
        if (!currentPlayer || currentPlayer.id !== playerId) return { valid: false, error: "Ce n'est pas votre tour" };
        if (state.phase !== 'BUY') return { valid: false, error: "Seulement pendant votre phase Achat" };
        if (currentPlayer.buys <= 0) return { valid: false, error: "Plus d'achats disponibles" };

        const def = CardRegistry.get(projectId);
        if (!def) return { valid: false, error: "Projet inconnu" };
        if (!def.types.includes('PROJECT')) return { valid: false, error: "Ce n'est pas un Projet" };

        if (currentPlayer.projects.includes(projectId)) return { valid: false, error: "Vous avez déjà ce Projet" };
        if (currentPlayer.debt > 0) return { valid: false, error: "Vous devez d'abord rembourser votre Dette" };

        const cost = EconomyEngine.getCardCost(state, playerId, projectId);
        if (currentPlayer.coins < cost) return { valid: false, error: "Pas assez de pièces" };

        return { valid: true };
    }

    private static validateActivateLandscape(state: GameState, playerId: string, landscapeId: string): ValidationResult {
        const currentPlayer = getCurrentPlayer(state);
        if (!currentPlayer || currentPlayer.id !== playerId) return { valid: false, error: "Ce n'est pas votre tour" };

        // Check if landscape is active
        if (!state.landscapes.includes(landscapeId)) return { valid: false, error: "Ce paysage n'est pas utilisé dans cette partie" };

        const def = LandscapeRegistry.get(landscapeId);
        if (!def) return { valid: false, error: 'unknown_landscape' };

        // Allies: Can be activated in Action or Buy phase?
        // Usually Allies have "At start of turn" or "In Buy Phase" or "In Action Phase".
        // The ability usually specifies.
        // For generic activation, we might need to check def.allowedPhases?
        // Or assume Action/Buy is fine?
        // Most Allies are "You may spend X favors to..."
        // Let's allow in Action and Buy for now unless strictly restricted.
        if (state.phase !== 'ACTION' && state.phase !== 'BUY') return { valid: false, error: "Seulement pendant votre phase Achat" };

        // Check Favor cost (stored where? In def.cost or specific favorCost?)
        // LandscapeDefinition needs favorCost?
        // Or we check cost.debt/potion/coin? Allies use Favors.
        // We might need to cast cost to any or add favorCost to definition.
        // Let's assume def.setupRequirements or a specific property 'favorCost'.
        // For now, I'll access it safely.
        const favors = (def as any).favorCost || 0;
        if (favors > 0 && currentPlayer.favors < favors) return { valid: false, error: "Pas assez de Faveurs" };

        return { valid: true };
    }

    private static validateBuyLandscape(state: GameState, playerId: string, landscapeId: string): ValidationResult {
        const currentPlayer = getCurrentPlayer(state);
        if (!currentPlayer || currentPlayer.id !== playerId) return { valid: false, error: "Ce n'est pas votre tour" };
        if (state.phase !== 'BUY') return { valid: false, error: "Seulement pendant votre phase Achat" };
        if (currentPlayer.buys <= 0) return { valid: false, error: "Plus d'achats disponibles" };

        if (!state.landscapes.includes(landscapeId)) return { valid: false, error: "Ce paysage n'est pas utilisé dans cette partie" };

        const def = LandscapeRegistry.get(landscapeId);
        if (!def) return { valid: false, error: "Paysage inconnu" };
        if (!(def.types as string[]).some(t => t === 'EVENT' || t === 'PROJECT')) return { valid: false, error: "Cette carte ne s'achète pas" };
        if (currentPlayer.debt > 0) return { valid: false, error: "Vous devez d'abord rembourser votre Dette" };
        if ((def as any).oncePerTurn && currentPlayer.eventsThisTurn?.includes(landscapeId)) {
            return { valid: false, error: 'Une seule fois par tour' };
        }
        if ((def as any).oncePerGame && (currentPlayer as any).eventsOnce?.includes(landscapeId)) {
            return { valid: false, error: 'Une seule fois par partie' };
        }

        // Cost check
        if (def.cost) {
            const coinCost = def.cost.coin ?? 0;
            const potionCost = def.cost.potion ?? 0;

            if (currentPlayer.coins < coinCost) return { valid: false, error: "Pas assez de pièces" };
            if (currentPlayer.potions < potionCost) return { valid: false, error: "Pas assez de Potions" };
            // Debt doesn't prevent buying if you can take more? 
            // Actually in Dominion, you can buy if you have enough coins/potions. Debt is added AFTER.
            // But some rules might differ. Usually, you don't need to "have" debt to buy, you "gain" it.
        }

        return { valid: true };
    }

    private static validatePlayAllTreasures(state: GameState, playerId: string): ValidationResult {
        // Check if it's this player's turn
        const currentPlayer = getCurrentPlayer(state);
        if (!currentPlayer || currentPlayer.id !== playerId) {
            return { valid: false, error: "Ce n'est pas votre tour" };
        }

        // Allow in ACTION (triggers auto-end) or BUY phase
        if (state.phase !== 'BUY' && state.phase !== 'ACTION') {
            return { valid: false, error: 'Phase incorrecte (Action ou Achat uniquement)' };
        }

        return { valid: true };
    }

    private static validatePayDebt(state: GameState, playerId: string, amount: number): ValidationResult {
        // "A player can remove Debt tokens at any point in their turn by paying $1 per Debt token"
        const player = getCurrentPlayer(state);
        if (!player || player.id !== playerId) return { valid: false, error: "Ce n'est pas votre tour" };
        if (state.pendingDecision) return { valid: false, error: 'Vous devez répondre au choix en attente' };
        if (!['ACTION', 'BUY', 'NIGHT'].includes(state.phase)) return { valid: false, error: 'Phase incorrecte' };
        if (!Number.isInteger(amount) || amount <= 0) return { valid: false, error: 'Montant invalide' };
        if (amount > player.coins) return { valid: false, error: 'Pas assez de pièces' };
        if (amount > player.debt) return { valid: false, error: 'Le montant dépasse la dette' };
        return { valid: true };
    }

    /** Coffers: +$1 each, in your Buy phase. Villagers: +1 Action each, in your Action phase. */
    private static validateSpendTokens(state: GameState, playerId: string, type: string, amount: number): ValidationResult {
        const player = getCurrentPlayer(state);
        if (!player || player.id !== playerId) return { valid: false, error: "Ce n'est pas votre tour" };
        if (state.pendingDecision) return { valid: false, error: 'Vous devez répondre au choix en attente' };
        if (!Number.isInteger(amount) || amount <= 0) return { valid: false, error: 'Montant invalide' };
        if (type === 'SPEND_COFFERS') {
            if (state.phase !== 'BUY') return { valid: false, error: 'Les Coffres se dépensent en phase Achat' };
            if ((player.coffers || 0) < amount) return { valid: false, error: 'Pas assez de Coffres' };
        } else {
            if (state.phase !== 'ACTION') return { valid: false, error: 'Les Villageois se dépensent en phase Action' };
            if ((player.villagers || 0) < amount) return { valid: false, error: 'Pas assez de Villageois' };
        }
        return { valid: true };
    }

    private static validateEndPhase(state: GameState, playerId: string): ValidationResult {
        const currentPlayer = getCurrentPlayer(state);
        if (!currentPlayer || currentPlayer.id !== playerId) {
            return { valid: false, error: "Ce n'est pas votre tour" };
        }

        if (state.phase !== 'ACTION' && state.phase !== 'BUY' && state.phase !== 'NIGHT') {
            return { valid: false, error: 'Impossible de terminer la phase maintenant' };
        }

        return { valid: true };
    }

    private static validateChoice(
        state: GameState,
        playerId: string,
        choiceId: string,
        payload: { type: string;[key: string]: unknown }
    ): ValidationResult {
        if (!state.pendingDecision) {
            return { valid: false, error: "Aucun choix en attente" };
        }

        if (state.pendingDecision.id !== choiceId) {
            return { valid: false, error: 'ID de choix invalide' };
        }

        if (state.pendingDecision.playerId !== playerId) {
            return { valid: false, error: "Ce n'est pas à votre tour de choisir" };
        }

        // Validate payload based on choice type
        switch (state.pendingDecision.type as any) {
            case PromptType.CHOOSE_CARDS:
            case 'ZONE_SEARCH':
            case PromptType.ZONE_SEARCH: {
                // Check if it's a Supply selection or Card selection
                if (state.pendingDecision.constraints?.sourceZone === 'supply') {
                    // Optional supply choice: passing is allowed
                    if (payload.type === 'PASS' && (state.pendingDecision.constraints?.min ?? 1) === 0) {
                        return { valid: true };
                    }
                    // Expect SUPPLY payload
                    if (payload.type !== 'SUPPLY') {
                        return { valid: false, error: 'Sélection de réserve attendue' };
                    }
                    const cardId = payload.cardId as string;
                    const pile = state.supply[cardId];
                    if (!pile || pile.count <= 0) {
                        return { valid: false, error: 'Sélection de réserve invalide' };
                    }
                    const filter: any = state.pendingDecision.constraints?.filter || {};
                    if (filter.maxCost !== undefined && EconomyEngine.getCardCost(state, playerId, cardId) > filter.maxCost) {
                        return { valid: false, error: 'Coût de la carte trop élevé' };
                    }
                    if (!EconomyEngine.supplyCardMatches(state, playerId, cardId, filter)) {
                        return { valid: false, error: 'Cette carte ne peut pas être choisie ici' };
                    }
                } else {
                    // Expect CARDS payload OR UPDATE_SELECTION for real-time sync
                    if (payload.type !== 'CARDS' && payload.type !== 'PASS' && payload.type !== 'UPDATE_SELECTION') {
                        return { valid: false, error: 'Sélection de carte attendue' };
                    }
                    if (payload.type === 'PASS' || payload.type === 'UPDATE_SELECTION') return { valid: true };

                    const cardIds = payload.cardInstanceIds as string[];
                    if (!Array.isArray(cardIds) || cardIds.some(id => typeof id !== 'string')) {
                        return { valid: false, error: 'Sélection de cartes invalide' };
                    }
                    const min = state.pendingDecision.constraints?.min ?? 0;
                    const max = state.pendingDecision.constraints?.max ?? Infinity;

                    let effectiveMin = min;
                    const sourceZone = state.pendingDecision.constraints?.sourceZone;

                    if (sourceZone) {
                        const player = state.players.find(p => p.id === state.pendingDecision!.playerId);
                        if (player) {
                            // Zone names come in both cases ('limbo' / 'LIMBO'); other zones: the cards of the decision itself
                            const z = String(sourceZone).toLowerCase();
                            let availableCards: any[] = z === 'hand' ? player.hand :
                                z === 'deck' ? player.deck :
                                    (z === 'discardpile' || z === 'discard') ? player.discardPile :
                                        z === 'limbo' ? player.limbo :
                                            (z === 'playarea' || z === 'play_area') ? player.playArea :
                                                z === 'trash' ? state.trash :
                                                    z === 'aside' ? player.aside :
                                                        (state.pendingDecision.context as any)?.cards || [];
                            availableCards = availableCards || [];
                            const validCards = EffectUtils.filterCards(availableCards, state.pendingDecision.constraints?.filter);
                            effectiveMin = Math.min(min, validCards.length);
                            // A card of that zone that doesn't match the filter can't be chosen
                            // (decisions listing their own candidates are checked by their handler)
                            const ctx: any = state.pendingDecision.context || {};
                            if (ctx.specialAction === 'TRASH' && !ctx.cards && !ctx.candidates) {
                                const ids = new Set(validCards.map(c => c.instanceId));
                                const bad = (payload.cardInstanceIds as string[] || []).find(id => availableCards.some(c => c.instanceId === id) && !ids.has(id));
                                if (bad) return { valid: false, error: 'Cette carte ne peut pas être choisie' };
                            }
                        }
                    }

                    // The decision lists the cards it offers: nothing else may be chosen (a card from the hand
                    // must not answer a choice among revealed cards)
                    {
                        const ctx: any = state.pendingDecision.context || {};
                        const offered: string[] | undefined = Array.isArray(ctx.candidates) && ctx.candidates.length
                            ? ctx.candidates
                            : (Array.isArray(ctx.cards) && ctx.cards.length && ctx.cards.every((c: any) => c && typeof c.instanceId === 'string')
                                ? ctx.cards.map((c: any) => c.instanceId) : undefined);
                        const fromHand = String(state.pendingDecision.constraints?.sourceZone || 'hand').toLowerCase() === 'hand';
                        if (offered && !fromHand && cardIds.some(id => !offered.includes(id))) {
                            return { valid: false, error: 'Cette carte ne fait pas partie du choix' };
                        }
                    }

                    if (cardIds.length < effectiveMin) {
                        return { valid: false, error: `Vous devez sélectionner au moins ${effectiveMin} cartes` };
                    }
                    if (cardIds.length > max) {
                        return { valid: false, error: `Vous ne pouvez pas sélectionner plus de ${max} cartes` };
                    }

                    // Check unique names if required (Empires: Temple)
                    if (state.pendingDecision.constraints?.filter?.uniqueNames) {
                        const player = state.players.find(p => p.id === state.pendingDecision!.playerId);
                        if (player) {
                            const sourceZone = (state.pendingDecision.constraints.sourceZone || 'hand').toLowerCase();
                            const cards = (player as any)[sourceZone] as any[] || []; // e.g. hand, discardPile
                            const selectedCards = cards.filter(c => cardIds.includes(c.instanceId));
                            const uniqueNames = new Set(selectedCards.map(c => c.id));
                            if (uniqueNames.size !== selectedCards.length) {
                                return { valid: false, error: 'Les cartes sélectionnées doivent avoir des noms différents' };
                            }
                        }
                    }
                }
                break;
            }
            case PromptType.SELECT_OPTION: {
                // Support both single OPTION (legacy/single) and OPTIONS (multi)
                if (payload.type === 'OPTION') {
                    // Legacy: Check if choice is in options (string comparison)
                    // If options are objects, this might fail if client sends label.
                    // But effectively, payload should send INDEX for robustness if possible, but legacy sends string?
                    // Let's check pendingDecision.options structure.
                    // If options are strings, easy. If objects {label, effects}, we need to check how client sends it.
                    // Assuming legacy client sends index now? No, type definition says optionIndex: number.
                    // Wait, previous RulesValidator code used `payload.choice as string`.
                    // Let's standardise on indices if possible, or support both.

                    const options = (state.pendingDecision.options && state.pendingDecision.options.length > 0)
                        ? state.pendingDecision.options
                        : (state.pendingDecision.context?.options || []);
                    const optionsCount = options.length;

                    if (typeof payload.optionIndex === 'number') {
                        if (payload.optionIndex < 0 || payload.optionIndex >= optionsCount) {
                            return { valid: false, error: 'Index d\'option invalide' };
                        }
                    } else if (typeof payload.choice === 'string') {
                        // Fallback for string-based check (checking labels)
                        const choiceLabel = payload.choice;
                        if (state.pendingDecision.options && !state.pendingDecision.options.some(o => o.label === choiceLabel)) {
                            // Option with this label not found
                            // We allow it loosely IF strict validation isn't critical or relying on yes/no which might not be in options explicitly?
                            // But DecisionOption[] usually implies explicit options.
                            // For YES_NO, options might be undefined in PendingDecision?
                            // If options is undefined, this block is skipped.
                        }
                    }
                    // We should encourage index usage.
                    // For now, let's trust if it's not strictly found but maybe we should rely on index.
                    // Let's assume Valid for now to not break legacy if strict mode isn't desired, 
                    // BUT for Pawn we NEED indices.

                } else if (payload.type === 'OPTIONS') {
                    // Multi-select validation
                    if (!Array.isArray(payload.optionIndices)) {
                        return { valid: false, error: "Indices d'options attendus" };
                    }
                    const indices = payload.optionIndices as number[];
                    const min = state.pendingDecision.constraints?.min ?? 1;
                    const max = state.pendingDecision.constraints?.max ?? 1;

                    if (indices.length < min) {
                        return { valid: false, error: `Vous devez choisir au moins ${min} option${(min) > 1 ? 's' : ''}` };
                    }
                    if (indices.length > max) {
                        return { valid: false, error: `Vous ne pouvez pas choisir plus de ${max} option${(max) > 1 ? 's' : ''}` };
                    }

                    const options = (state.pendingDecision.options && state.pendingDecision.options.length > 0)
                        ? state.pendingDecision.options
                        : (state.pendingDecision.context?.options || []);
                    const optionsCount = options.length;
                    for (const idx of indices) {
                        if (typeof idx !== 'number' || idx < 0 || idx >= optionsCount) {
                            return { valid: false, error: 'Index d\'option hors limites' };
                        }
                    }

                    // Check for uniqueness if required
                    if (state.pendingDecision.context?.different) {
                        const unique = new Set(indices);
                        if (unique.size !== indices.length) {
                            return { valid: false, error: 'Les options doivent être différentes' };
                        }
                    }
                } else {
                    return { valid: false, error: "Sélection d'option attendue" };
                }
                break;
            }
            case PromptType.CONFIRM: {
                if (payload.type !== 'CONFIRM') {
                    return { valid: false, error: 'Confirmation attendue' };
                }
                break;
            }
            case PromptType.YES_NO: {
                if (payload.type !== 'OPTION') {
                    return { valid: false, error: 'Option attendue (OUI/NON)' };
                }
                const choice = payload.choice as string;
                if (!['YES', 'NO'].includes(choice)) {
                    return { valid: false, error: 'Choix invalide (doit être OUI ou NON)' };
                }
                break;
            }
            case PromptType.REORDER:
            case 'REORDER': {
                if (payload.type !== 'CARDS') {
                    return { valid: false, error: 'Sélection de cartes attendue pour la réorganisation' };
                }
                const cardIds = payload.cardInstanceIds as string[];
                // Basic validation: must have at least one card unless deck/aside was empty?
                // But usually REORDER arrives with specific cards.
                if (!Array.isArray(cardIds) || cardIds.length === 0) {
                    return { valid: false, error: 'Liste de cartes vide' };
                }
                break;
            }
            case PromptType.DECK_INSERTION: {
                if (payload.type !== 'CARDS') {
                    return { valid: false, error: 'Sélection de cartes attendue pour l\'insertion' };
                }
                // Deck insertion payload includes 'index'
                if (typeof payload.index !== 'number') {
                    return { valid: false, error: 'Index d\'insertion attendu' };
                }
                break;
            }
            case 'NAME_CARD' as any: {
                if (payload.type !== 'NAMED_CARD' || typeof payload.cardId !== 'string' || !CardRegistry.get(payload.cardId as string)) {
                    return { valid: false, error: 'Nom de carte attendu' };
                }
                return { valid: true };
            }
            case PromptType.COMPOSITE_FILTER: {
                if (payload.type === 'UPDATE_SELECTION') return { valid: true };
                if (payload.type !== 'COMPOSITE_RESPONSE' || typeof payload.decisions !== 'object' || !payload.decisions) {
                    return { valid: false, error: 'Répartition des cartes attendue' };
                }
                const buckets: any[] = (state.pendingDecision.context as any)?.buckets || [];
                for (const b of buckets) {
                    const ids = (payload.decisions as any)[b.id] || [];
                    if (b.max !== undefined && ids.length > b.max) {
                        return { valid: false, error: `Trop de cartes dans « ${b.label ?? b.id} » (max ${b.max})` };
                    }
                }
                return { valid: true };
            }
            case 'SENTRY_INTERACTION' as any: {
                // SENTRY_INTERACTION payload has trashIds, discardIds, reorderIds
                // It can also be an UPDATE_SELECTION (though unlikely for this specialized UI, good to be safe)
                if (payload.type === 'UPDATE_SELECTION') return { valid: true };

                // For final submission, we don't strictly validate the lists here 
                // as they are processed by the specialized handler.
                return { valid: true };
            }
            default:
                // Handle legacy types or mismatch if logical
                return { valid: false, error: 'Type de choix inconnu' };
        }

        return { valid: true };
    }
}
