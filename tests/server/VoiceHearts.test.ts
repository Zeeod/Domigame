import { describe, expect, it } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { VoiceHearts } from '../../server/VoiceHearts';
import { candidates } from '../../client/fx/voices';

describe('Les ♥ des voix', () => {
    it('sont comptés par joueur, une seule fois chacun, et se retirent', () => {
        const h = new VoiceHearts(new DatabaseSync(':memory:'));
        for (const who of ['tom', 'tom', 'alix']) expect(h.set(who, 'witch', 'grincante', true)).toBe(true);
        h.set('alix', 'witch', 'novice', true);
        expect(h.view('tom')).toEqual({ mine: { witch: ['grincante'] }, all: { witch: { grincante: 2, novice: 1 } } });
        h.set('tom', 'witch', 'grincante', false);
        expect(h.view('tom')).toEqual({ mine: {}, all: { witch: { grincante: 1, novice: 1 } } });
    });
    it('refusent ce qui n’est pas une voix de carte', () => {
        const h = new VoiceHearts(new DatabaseSync(':memory:'));
        for (const [c, v] of [['pas_une_carte', 'a'], ['witch', '../x'], ['witch', 3], [null, null]]) expect(h.set('tom', c, v, true)).toBe(false);
        for (let i = 0; i < 20; i++) h.set('tom', 'witch', `v${i}`, true);
        expect(h.view('tom').mine.witch).toHaveLength(12);
    });
    it('en jeu : mes ♥, sinon les préférées de tous, sinon toutes', () => {
        const ids = ['a', 'b', 'c'];
        expect(candidates(ids, ['b', 'disparue'], { a: 9 })).toEqual(['b']);
        expect(candidates(ids, [], { a: 2, c: 2, b: 1 })).toEqual(['a', 'c']);
        expect(candidates(ids, ['disparue'], { disparue: 5 })).toEqual(ids);
    });
});
