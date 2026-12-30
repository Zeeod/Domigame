import type { CardDefinition } from '../types/CardDefinition.js';

/** What a Treasure always gives, and what a Victory card or a Curse is always worth. Nothing for what depends on the game (Bank, Gardens…) */
export function printedValue(card: CardDefinition | undefined): { coins?: number; points?: number } {
    if (!card) return {};
    const types = card.types as string[], r: { coins?: number; points?: number } = {};
    if (types.includes('TREASURE')) {
        const gives = ((card.effects ?? []) as any[]).filter(e => e.type === 'ADD_MONEY' && typeof e.amount === 'number').reduce((n, e) => n + e.amount, 0);
        const coins = gives || card.treasureValue || 0;
        if (coins > 0) r.coins = coins;
    }
    if ((types.includes('VICTORY') || types.includes('CURSE')) && card.victoryPoints) r.points = card.victoryPoints;
    return r;
}
