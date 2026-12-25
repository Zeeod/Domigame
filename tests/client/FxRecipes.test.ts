import { describe, expect, it } from 'vitest';
import { RECIPES, paceFor, recipeFor, schedule } from '../../client/fx/recipes';
import { FILM_HOLD, FILM_LIFT } from '../../client/fx/films';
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
            expect(schedule(r, 1).felt).toBe(schedule(r, 1).impact);
            expect(schedule(r, 1).hit).toBeGreaterThanOrEqual(schedule(r, 1).impact);
        }
    });

    it('with a film stay in front a second and a half at most, whatever its length, and give at the first blow', () => {
        const film = { frames: 49, cols: 5, ms: 2042, hits: [450], v: '1' };
        const r = { ...RECIPES.smithy, film, timing: { lift: FILM_LIFT, hold: FILM_HOLD, slam: 120 } };
        expect(schedule(r, 1).impact).toBeLessThanOrEqual(1500);
        expect(schedule(r, 1).felt).toBe(FILM_LIFT + 450);
        expect(schedule(r, 0.5).felt).toBeLessThanOrEqual(schedule(r, 0.5).impact);
        // A scene without a blow does not hold back what the card gives
        expect(schedule({ ...r, film: { ...film, hits: [] } }, 1).felt).toBeLessThan(600);
    });
});
