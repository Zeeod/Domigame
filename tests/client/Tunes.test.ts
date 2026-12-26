import { describe, it, expect } from 'vitest';
import { tuneAfter, tunesFor, type Tune } from '../../client/fx/tunes';

const all = (['accueil', 'accueil', 'salon', 'fin'] as const).map((place, i): Tune => ({ id: `t${i}`, name: '', place, s: 1, v: '' }));

describe('Musiques', () => {
    it('ont chacune leur page, et se taisent en partie sauf celles choisies', () => {
        expect(tunesFor('accueil', all, []).map(t => t.id)).toEqual(['t0', 't1']);
        expect(tunesFor('partie', all, [])).toEqual([]);
        expect(tunesFor('partie', all, ['t3', 't0', 'inconnue']).map(t => t.id)).toEqual(['t0', 't3']);
    });
    it('se suivent en boucle', () => {
        const two = all.slice(0, 2);
        expect([tuneAfter(two, 't0')?.id, tuneAfter(two, 't1')?.id, tuneAfter(two, '')?.id, tuneAfter([], 't0')]).toEqual(['t1', 't0', 't0', undefined]);
    });
});
