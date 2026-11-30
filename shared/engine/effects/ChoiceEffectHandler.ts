import { GameState, PlayerState, EffectResult } from '../GameState.js';
import { PromptType } from '../prompts/Prompt.js';
import { EffectUtils } from '../EffectUtils.js';
import { deckShadows } from '../Shadows.js';

export class ChoiceEffectHandler {
    public static handleChooseOption(state: GameState, player: PlayerState, effect: any, ctx: any = {}): EffectResult {
        const count = effect.count !== undefined ? effect.count : 1;
        let min = effect.min !== undefined ? effect.min : count;
        let max = effect.max !== undefined ? effect.max : count;

        // --- ELDER (Allies): a choice of abilities of the card played with Elder gets one more (different) option.
        // A "may" (an option that does nothing) isn't a choice of abilities.
        const e = (player as any).elder;
        const opts: any[] = effect.options || [];
        const isAbilityChoice = opts.length > max && opts.every(o => (o.effects || []).length > 0);
        if (isAbilityChoice && e && e.turn === state.turnNumber && ctx.sourceCardInstanceId && e.ids.includes(ctx.sourceCardInstanceId)) {
            max++;
        }

        state.pendingDecision = {
            id: `option_${Date.now()}`,
            playerId: player.id,
            type: PromptType.SELECT_OPTION,
            message: effect.message || 'Choisissez une option',
            options: effect.options,
            constraints: {
                min,
                max,
                sourceZone: 'hand' // Default/Neutral
            },
            context: {
                ...ctx,
                specialAction: effect.specialAction || 'CHOOSE_OPTION',
                different: effect.different,
                sourceCardInstanceId: ctx.sourceCardInstanceId
            }
        };
        return { state, needsChoice: true };
    }

    public static handleReorder(state: GameState, player: PlayerState, effect: any): EffectResult {
        const sourceZone = String(effect.sourceZone || 'HAND').toUpperCase();
        const cards = (sourceZone === 'HAND' ? player.hand :
            sourceZone === 'DECK' ? player.deck :
                (sourceZone === 'DISCARD' || sourceZone === 'DISCARDPILE') ? player.discardPile :
                    sourceZone === 'LIMBO' ? player.limbo :
                        (sourceZone === 'PLAYAREA' || sourceZone === 'PLAY_AREA') ? player.playArea :
                            player.aside) || [];

        if (cards.length === 0) return { state, needsChoice: false };

        // A single card has only one possible order: move it directly
        if (cards.length === 1 && effect.destination) {
            const card = EffectUtils.removeCardFromPlayer(state, player, cards[0].instanceId);
            if (card) EffectUtils.addCardToZone(player, card, effect.destination, state, effect.position === 'BOTTOM' ? 'BOTTOM' : 'TOP');
            return { state, needsChoice: false };
        }

        state.pendingDecision = {
            id: `reorder_${Date.now()}`,
            playerId: player.id,
            type: PromptType.REORDER,
            message: effect.message || 'Replacez les cartes dans l\'ordre souhaité',
            context: {
                specialAction: 'REORDER',
                sourceZone,
                destination: effect.destination || sourceZone,
                cards: cards.map(c => ({ id: c.id, instanceId: c.instanceId }))
            }
        };
        return { state, needsChoice: true };
    }
    public static handleChooseFromZone(state: GameState, player: PlayerState, effect: any, ctx: any = {}): EffectResult {
        const sourceZoneRaw = effect.sourceZone || 'HAND';
        const sourceZone = sourceZoneRaw.toUpperCase();
        const maxAmount = effect.max !== undefined ? effect.max : EffectUtils.getAmount(state, player, effect.amount || 1);
        const minAmount = effect.min !== undefined ? effect.min : (effect.optional ? 0 : maxAmount);

        let availableCards = sourceZone === 'HAND' ? player.hand :
            sourceZone === 'DECK' ? player.deck :
                (sourceZone === 'DISCARD' || sourceZone === 'DISCARDPILE') ? player.discardPile :
                    sourceZone === 'LIMBO' ? player.limbo :
                        (sourceZone === 'PLAYAREA' || sourceZone === 'PLAY_AREA') ? player.playArea :
                            sourceZone === 'SUPPLY' ? Object.keys(state.supply || {}).filter(k => (state.supply[k]?.count || 0) > 0).map(k => ({ id: k, instanceId: k })) :
                                player.aside;

        availableCards = availableCards || [];
        // Rising Sun: "play a card from your hand" (Throne Room…) can play a Shadow card from the deck
        if (sourceZone === 'HAND' && effect.destination === 'playArea' && state.phase === 'ACTION') {
            availableCards = [...availableCards, ...deckShadows(player)];
        }
        const validCards = EffectUtils.filterCards(availableCards, effect.filter);

        if (validCards.length === 0 || (validCards.length < minAmount && effect.onNoMatch)) {
            // Cannot fulfill constraint, skip choice. Apply fallback if it exists.
            if (effect.onNoMatch && validCards.length < minAmount) {
                state.effectStack.push({
                    type: 'EFFECT',
                    playerId: player.id,
                    effect: effect.onNoMatch,
                    context: ctx
                });
            }
            return { state, needsChoice: false };
        }

        state.pendingDecision = {
            id: `choose_zone_${Date.now()}`,
            playerId: player.id,
            type: PromptType.CHOOSE_CARDS,
            message: effect.message || `Choisissez jusqu'à ${maxAmount} carte${(maxAmount) > 1 ? 's' : ''} depuis votre ${sourceZone}`,
            constraints: {
                min: minAmount,
                max: maxAmount,
                sourceZone: (effect.sourceZone || sourceZoneRaw || 'hand') as any,
                filter: effect.filter
            },
            context: {
                ...ctx,
                specialAction: effect.specialAction || 'ZONE_CHOICE',
                destination: effect.destination,
                sourceCardInstanceId: ctx.sourceCardInstanceId,
                sourceZone: (effect.sourceZone || sourceZoneRaw || 'hand') as any,
                action: effect.action,
                position: effect.position,
                effects: effect.effects,
                next: effect.next,
                onSuccess: effect.onSuccess,
                // Send available cards for UI rendering
                cards: availableCards.map(c => ({
                    id: c.id,
                    instanceId: c.instanceId
                }))
            }
        };
        return { state, needsChoice: true };
    }

    public static handleSelectFromDiscard(state: GameState, player: PlayerState, effect: any, ctx: any = {}): EffectResult {
        // "You may put a card from it onto your deck" (Harbinger); nothing asked with an empty discard pile
        const amount = effect.amount || 1;
        if (!player.discardPile.length) return { state, needsChoice: false };
        state.pendingDecision = {
            id: `select_discard_${Date.now()}`,
            playerId: player.id,
            type: PromptType.CHOOSE_CARDS,
            message: effect.message || `Choisissez ${amount} carte${(amount) > 1 ? 's' : ''} de votre défausse à placer sur votre pioche`,
            constraints: {
                min: 0,
                max: amount,
                sourceZone: 'DISCARD' as any,
                filter: effect.filter
            },
            context: {
                ...ctx,
                type: 'SELECT_FROM_DISCARD',
                sourceCardInstanceId: ctx.sourceCardInstanceId,
                cards: player.discardPile.map(c => ({ id: c.id, instanceId: c.instanceId }))
            }
        };
        return { state, needsChoice: true };
    }

    public static handleSelectAndApply(state: GameState, player: PlayerState, effect: any, ctx: any = {}): EffectResult {
        const sourceZoneRaw = effect.sourceZone || effect.source || 'HAND';
        const sourceZone = sourceZoneRaw.toUpperCase();
        const zoneCards = (sourceZone === 'HAND' ? player.hand :
            sourceZone === 'DECK' ? player.deck :
                (sourceZone === 'DISCARD' || sourceZone === 'DISCARDPILE') ? player.discardPile :
                    sourceZone === 'LIMBO' ? player.limbo :
                        (sourceZone === 'PLAYAREA' || sourceZone === 'PLAY_AREA') ? player.playArea :
                            player.aside) || [];
        // Nothing to choose from (Lookout with an almost empty deck): no question asked
        const selectable = EffectUtils.filterCards(zoneCards, effect.filter);
        if (selectable.length === 0 && !effect.next) return { state, needsChoice: false };
        state.pendingDecision = {
            id: `select_and_apply_${Date.now()}`,
            playerId: player.id,
            type: PromptType.CHOOSE_CARDS,
            message: effect.message || 'Choisissez des cartes',
            constraints: {
                min: Math.min(effect.min || 0, selectable.length),
                max: effect.max || 1,
                sourceZone: sourceZone as any,
                filter: effect.filter
            },
            context: {
                ...ctx,
                specialAction: 'SELECT_AND_APPLY',
                sourceCardInstanceId: ctx.sourceCardInstanceId,
                action: effect.action,
                destination: effect.destination,
                sourceCardDestination: effect.sourceCardDestination,
                effects: effect.effects,
                next: effect.next,
                onSuccess: effect.onSuccess,
                cards: zoneCards.map(c => ({ id: c.id, instanceId: c.instanceId }))
            }
        };
        return { state, needsChoice: true };
    }
}
