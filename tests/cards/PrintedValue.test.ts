import { describe, expect, it } from 'vitest';
import { CardRegistry } from '../../shared/cards/index';
import { printedValue } from '../../shared/cards/printedValue';

describe('La valeur écrite sur les cartes', () => {
    it.each([
        ['copper', { coins: 1 }], ['silver', { coins: 2 }], ['gold', { coins: 3 }], ['platinum', { coins: 5 }],
        ['estate', { points: 1 }], ['duchy', { points: 3 }], ['province', { points: 6 }], ['colony', { points: 10 }], ['curse', { points: -1 }],
        ['farm', { coins: 2, points: 2 }], ['nobles', { points: 2 }],
        // It depends on the game: nothing rather than something wrong
        ['gardens', {}], ['bank', {}], ['philosophers_stone', {}], ['potion', {}], ['market', {}],
    ])('%s', (id, value) => expect(printedValue(CardRegistry.get(id))).toEqual(value));
});
