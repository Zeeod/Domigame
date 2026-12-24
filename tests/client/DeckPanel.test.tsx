// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import '../../shared/cards';
import { groupDeck } from '../../client/components/DeckPanel';

describe('Votre deck', () => {
    it('range les cartes par genre, les plus nombreuses d’abord, sans en compter deux fois', () => {
        const groups = groupDeck({ copper: 7, estate: 3, village: 1, smithy: 2, curse: 1 });
        expect(groups.map(g => [g.total, g.label])).toEqual([[3, 'Actions'], [7, 'Trésors'], [3, 'Victoires'], [1, 'Malédiction']]);
        expect(groups[0].cards[0]).toEqual({ cardId: 'smithy', count: 2 });
    });
    it('garde une carte inconnue dans « Autre » et accepte un deck vide', () => {
        expect(groupDeck({ 'carte-inconnue': 1 })[0].label).toBe('Autre');
        expect(groupDeck({})).toEqual([]);
    });
});
