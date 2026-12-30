import { describe, expect, it } from 'vitest';
import '../../shared/cards';
import { scenesOf, type FilmPlayer } from '../../client/components/GameFilm';

const player = (id: string, more: Partial<FilmPlayer>): FilmPlayer => ({ id, name: id.toUpperCase(), color: '#fff', score: 10, isWinner: false, ...more });

describe('La rétrospective', () => {
    it('raconte les moments, puis donne la parole à une carte de chaque joueur', () => {
        const players = [player('a', { isWinner: true, favorite: { cardId: 'witch', count: 3 }, deck: [{ cardId: 'copper', count: 7 }] }), player('b', { favorite: { cardId: 'village', count: 1 }, deck: [{ cardId: 'smithy', count: 2 }, { cardId: 'copper', count: 5 }] }), player('c', { deck: [{ cardId: 'gold', count: 2 }] })];
        const scenes = scenesOf([{ kind: 'premiere', playerId: 'a', turn: 8, cards: ['province'], value: 8, scores: { a: 9, b: 3, c: 3 } }], players, id => ['witch', 'smithy'].includes(id));
        expect(scenes.map(s => [s.kind, s.playerId, s.cards[0]])).toEqual([['premiere', 'a', 'province'], ['vedette', 'b', 'smithy'], ['vedette', 'a', 'witch']]);
        expect(scenes[1].text).toContain('2 exemplaires');
        expect(scenes[2].text).toContain('3 fois');
    });
    it('ne répète pas le même personnage', () => {
        const both = ['a', 'b'].map(id => player(id, { favorite: { cardId: 'witch', count: 2 } }));
        expect(scenesOf([], both, () => true)).toHaveLength(1);
        expect(scenesOf([], both, () => false)).toEqual([]);
    });
});
