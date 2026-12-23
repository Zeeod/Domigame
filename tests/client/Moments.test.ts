import { describe, it, expect } from 'vitest';
import { endMoment, isFinale } from '../../client/animations/moments';

const s = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).map(([k, count]) => [k, { count }]));

describe('Moments forts', () => {
    it('annonce les dernières Provinces une fois', () => {
        expect(endMoment(s({ province: 5 }), s({ province: 4 }))).toBeNull();
        expect(endMoment(s({ province: 4 }), s({ province: 3 }))).toBe('Plus que 3 Provinces !');
        expect(endMoment(s({ province: 3 }), s({ province: 3 }))).toBeNull();
        expect(endMoment(s({ province: 2 }), s({ province: 1 }))).toBe('Dernière Province !');
    });
    it('annonce la deuxième pile vide', () => {
        expect(endMoment(s({ village: 0, smithy: 1 }), s({ village: 0, smithy: 0 }))).toMatch(/Deux piles vides/);
        expect(isFinale(s({ province: 8, village: 0 }))).toBe(false);
        expect(isFinale(s({ province: 8, village: 0, smithy: 0 }))).toBe(true);
    });
});
