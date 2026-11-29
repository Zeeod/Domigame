/**
 * Bot buying strategy (shared/bot/Strategy.ts): thresholds, Kingdom plan, what to trash first.
 */
import { describe, it, expect } from 'vitest';
import { makeGame, cards, player } from '../helpers/play.js';
import { chooseBuy, planFor, worstFirst } from '../../shared/bot/Strategy.js';

describe('Stratégie des bots', () => {
    it('achète une Province à 8 quand il a déjà de l\'Or', () => {
        const s = makeGame(['smithy']);
        player(s).discardPile = cards('gold');
        expect(chooseBuy(s, player(s), 8)).toBe('province');
    });

    it('prend un Or plutôt qu\'une Province tout au début (deck encore faible)', () => {
        const s = makeGame(['smithy']);
        player(s).deck = cards('copper', 'copper', 'copper', 'copper', 'copper', 'copper', 'copper', 'estate', 'estate', 'estate');
        expect(chooseBuy(s, player(s), 8)).toBe('gold');
    });

    it('prend un Duché à 5 en fin de partie', () => {
        const s = makeGame(['smithy']);
        (s.supply['province'] as any).count = 3;
        expect(chooseBuy(s, player(s), 5)).toBe('duchy');
    });

    it('retient une carte qui pioche beaucoup et une carte non terminale', () => {
        const s = makeGame(['smithy', 'laboratory', 'village']);
        const plan = planFor(s);
        expect(plan.terminal).toBe('smithy');
        expect(plan.cantrips).toContain('laboratory');
    });

    it('n\'achète pas de carte qui donne de la Dette (il ne pourrait plus rien acheter)', () => {
        const s = makeGame(['root_cellar', 'smithy']);
        expect(planFor(s).cantrips).not.toContain('root_cellar');
    });

    it('écarte d\'abord les Malédictions, puis les Domaines, avant les bonnes cartes', () => {
        const s = makeGame([]);
        const order = worstFirst(cards('gold', 'copper', 'estate', 'curse'), s).map(c => c.id);
        expect(order.slice(0, 2)).toEqual(['curse', 'estate']);
        expect(order[order.length - 1]).toBe('gold');
    });
});
