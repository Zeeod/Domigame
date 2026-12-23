/**
 * Quick reactions, small feats, and Kingdoms kept to play again.
 */
import { describe, it, expect } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { GameRoomV2 } from '../../server/GameRoomV2.js';
import { ExploitWatcher } from '../../server/Exploits.js';
import { Souvenirs, kingdomOf } from '../../server/Souvenirs.js';
import { createGameState, createPlayerState } from '../../shared/engine/GameState.js';
import { createCardInstances } from '../../shared/engine/CardInstance.js';

const CARDS = ['village', 'smithy', 'market', 'militia', 'moat', 'cellar', 'witch', 'festival', 'laboratory', 'chapel'];

describe('Réactions rapides', () => {
    it('sont vues de tous, connues et limitées', () => {
        const sent: { event: string; data: any }[] = [];
        const io: any = { to: () => ({ emit: (event: string, data: any) => sent.push({ event, data }) }), emit: () => undefined, sockets: { sockets: new Map() } };
        const room = new GameRoomV2(io, 'react_' + Math.random(), { landscapeInstructions: [], turnTimeoutMs: 0 } as any);
        room.addPlayer({ id: 's1', join: () => undefined, emit: () => undefined } as any, 'Alice', '#f00', 'p1');
        expect(room.react('s1', 'bravo').success).toBe(true);
        expect(sent.filter(s => s.event === 'reaction')).toEqual([{ event: 'reaction', data: { playerId: 'p1', id: 'bravo' } }]);
        expect(room.react('s1', '<b>').success).toBe(false);
        expect(room.react('inconnu', 'bravo').success).toBe(false);
        room.react('s1', 'aie'); room.react('s1', 'vite');
        expect(room.react('s1', 'haha').error).toMatch(/trop de réactions/);
    });
});

describe('Exploits', () => {
    const game = () => {
        const s = createGameState('g1');
        s.players = [createPlayerState('a', 'Alice', '#f00'), createPlayerState('b', 'Bruno', '#00f')];
        s.phase = 'ACTION'; s.turnNumber = 9;
        return s;
    };
    it('sont remarqués une seule fois par partie', () => {
        const w = new ExploitWatcher(), s = game();
        expect(w.observe(s)).toEqual([]);
        s.players[0].playedThisTurn = { village: 9, copper: 5 };
        expect(w.observe(s)).toEqual([]);
        s.players[0].playedThisTurn = { village: 9, smithy: 1, copper: 5 };
        s.players[0].coins = 20;
        s.trash = createCardInstances('copper', 4);
        s.players[1].discardPile = createCardInstances('curse', 5);
        expect(w.observe(s).map(f => `${f.playerId}/${f.id}`).sort()).toEqual(['a/coffre', 'a/grand_menage', 'a/tornade', 'b/maudit']);
        expect(w.observe(s)).toEqual([]);
        // The Trash counts from the start of each turn
        s.currentPlayerIndex = 1; s.players[1].turnNumber = 3;
        expect(w.observe(s)).toEqual([]);
    });
    it('à la fin de la partie', () => {
        const s = game();
        s.phase = 'GAME_OVER';
        const r = (playerId: string, score: number, isWinner: boolean, deck: any[]) => ({ playerId, name: playerId, color: '#fff', score, isWinner, deck });
        s.gameResults = [r('a', 7, true, [{ cardId: 'duchy', count: 2 }, { cardId: 'gold', count: 8 }]), r('b', 6, false, [{ cardId: 'province', count: 50 }])] as any;
        expect(new ExploitWatcher().observe(s).map(f => `${f.playerId}/${f.id}`).sort()).toEqual(['a/moine', 'a/sans_province', 'a/sur_le_fil', 'b/accapareur']);
    });
    it('sont gardés avec le nom de chacun', () => {
        const m = new Souvenirs(new DatabaseSync(':memory:'));
        expect(m.done('a', 'Alice', 'tornade')).toBe(true);
        expect(m.done('a', 'Alice', 'tornade')).toBe(false);
        expect(m.done('b', 'Bruno', 'tornade')).toBe(true);
        expect(m.done('b', 'Bruno', 'inconnu')).toBe(false);
        expect(m.exploits('a')).toEqual({ tornade: { names: ['Alice', 'Bruno'], mine: 2 } });
    });
});

describe('Nos royaumes', () => {
    it('garde un royaume, une seule fois, et seul son auteur le retire', () => {
        const m = new Souvenirs(new DatabaseSync(':memory:'));
        expect(m.keep('a', 'Alice', '  Le  <b>grand</b> marché ', { cards: CARDS, landscapes: [] }).success).toBe(true);
        expect(m.keep('b', 'Bruno', 'Copie', { cards: [...CARDS].reverse(), landscapes: [] }).error).toMatch(/Alice/);
        expect(m.keep('b', 'Bruno', 'Faux', { cards: ['zzz', ...CARDS], landscapes: [] }).success).toBe(false);
        const [k] = m.kingdoms('a');
        expect(k).toMatchObject({ name: 'Le bgrand/b marché', by: 'Alice', mine: true, cards: CARDS });
        expect(m.forget(k.id, 'b', false)).toBe(false);
        expect(m.forget(k.id, 'a', false)).toBe(true);
        expect(m.kingdoms('a')).toEqual([]);
    });
    it('retrouve le Fléau, les Traits et les cartes ajoutées à part', () => {
        const k = kingdomOf({
            kingdomCards: [...CARDS, 'gardens'], landscapes: ['cheap'], approachingArmyPile: 'gardens',
            supply: { village: { traits: ['cheap'] }, smithy: {} }, landscapeState: { young_witch_bane: { state: { baneId: 'pawn' } } },
        });
        expect(k).toEqual({ cards: CARDS, landscapes: ['cheap'], bane: 'pawn', approachingArmyPile: 'gardens', traitTargets: { cheap: 'village' } });
    });
});
