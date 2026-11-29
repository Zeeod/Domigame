/**
 * Right-click on a card that is not a plain pile: which card of the game it comes from.
 */
import { describe, it, expect } from 'vitest';
import { setGameCatalog, sourcesOf } from '../../client/utils/gameCatalog';

describe('Source d\'une carte (clic droit)', () => {
    it('les Ruines viennent d\'un Pillard du Royaume', () => {
        setGameCatalog({ supply: ['marauder', 'village', 'copper'], landscapes: [], nonSupply: ['ruins', 'spoils'], traits: {} });
        expect(sourcesOf('ruined_village').map(s => s.cardId)).toContain('marauder');
        expect(sourcesOf('spoils').map(s => s.cardId)).toContain('marauder');
    });

    it('une carte du paquet du Marché noir', () => {
        setGameCatalog({ supply: ['black_market', 'village'], landscapes: [], nonSupply: [], traits: {} });
        expect(sourcesOf('smithy').map(s => s.cardId)).toEqual(['black_market']);
    });

    it('un Trait posé sur la pile', () => {
        setGameCatalog({ supply: ['village'], landscapes: ['tireless'], nonSupply: [], traits: { village: ['tireless'] } });
        expect(sourcesOf('village').map(s => s.cardId)).toEqual(['tireless']);
    });

    it('une pile ordinaire n\'a pas de source', () => {
        setGameCatalog({ supply: ['village', 'smithy'], landscapes: [], nonSupply: [], traits: {} });
        expect(sourcesOf('village')).toEqual([]);
    });
});
