import { beforeEach, describe, expect, it, vi } from 'vitest';
import { answersOf } from '../../client/surprises/decor';
import { find, found, SURPRISES, TOTAL } from '../../client/surprises/carnet';
import type { Scene } from '../../client/fx/scenes';

describe('Surprises cachées', () => {
    beforeEach(() => {
        const kept = new Map<string, string>();
        vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } });
    });

    it('chaque lieu répond par les surprises de son carnet, et rien d’autre', () => {
        for (const [place, names] of Object.entries(SURPRISES)) if (place !== 'interface' && place !== 'village') expect(answersOf(place as Scene).sort()).toEqual(Object.keys(names).sort());
    });
    it('aucun nom interne ne sert deux fois', () => {
        expect(Object.values(SURPRISES).flatMap(p => Object.keys(p)).length).toBe(TOTAL);
    });
    it('une surprise ne compte qu’une fois, et un carnet abîmé repart de zéro', () => {
        expect(find('rose')).toBe(true);
        expect(find('rose')).toBe(false);
        expect(find('inconnue')).toBe(false);
        expect(found()).toEqual(['rose']);
        localStorage.setItem('dominion_surprises', '{"oups"');
        expect(found()).toEqual([]);
    });
});
