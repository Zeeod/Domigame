import { describe, expect, it } from 'vitest';
import { RECIPES, paceFor, recipeFor, schedule } from '../../client/fx/recipes';
import { CardRegistry } from '../../shared/cards';

describe('Signature cards (client/fx)', () => {
    it('are real cards, staged when played or when gained', () => {
        for (const id of Object.keys(RECIPES)) expect(CardRegistry.get(id), id).toBeTruthy();
        expect(recipeFor('smithy', 'play')).toBeTruthy();
        expect(recipeFor('smithy', 'gain')).toBeUndefined();
        expect(recipeFor('province', 'gain')).toBeTruthy();
        expect(recipeFor('village', 'play')).toBeUndefined();
        expect(recipeFor('constructor', 'play')).toBeUndefined();
    });

    it('get shorter when cards are played one after the other, and never keep the table waiting', () => {
        expect(paceFor(Infinity)).toBe(1);
        expect(paceFor(1500)).toBeLessThan(1);
        expect(paceFor(200)).toBeLessThan(paceFor(1500));
        for (const r of Object.values(RECIPES)) {
            if (r.on === 'play') expect(schedule(r, 1).impact).toBeLessThanOrEqual(600);
            expect(schedule(r, 0.5).impact).toBeCloseTo(schedule(r, 1).impact / 2);
            expect(schedule(r, 1).hit).toBeGreaterThanOrEqual(schedule(r, 1).impact);
        }
    });
});
