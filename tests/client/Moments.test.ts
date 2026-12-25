import { describe, it, expect } from 'vitest';
import { endMoment, isFinale, suspenseOf } from '../../client/animations/moments';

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

describe('La tension qui monte', () => {
    const piles = (province: number, empty = 0) => ({ province: { count: province }, ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`c${i}`, { count: i < empty ? 0 : 10 }])) });
    it('reste nulle au début, monte avec les Provinces, et est entière à la dernière', () => {
        expect(suspenseOf(piles(8), 2)).toBe(0);
        expect(suspenseOf(piles(5), 2)).toBe(0);
        const steps = [4, 3, 2, 1].map(n => suspenseOf(piles(n), 2));
        expect([...steps].sort((a, b) => a - b)).toEqual(steps);
        expect(steps[0]).toBeGreaterThan(0);
        expect(steps[3]).toBe(1);
    });
    it('compte les piles vides : la fin en demande une de plus à cinq joueurs', () => {
        expect(suspenseOf(piles(8, 1), 2)).toBeCloseTo(0.3);
        expect(suspenseOf(piles(8, 2), 2)).toBeCloseTo(0.85);
        expect(suspenseOf(piles(15, 1), 5)).toBe(0);
        expect(suspenseOf(piles(15, 3), 5)).toBeCloseTo(0.85);
    });
});
