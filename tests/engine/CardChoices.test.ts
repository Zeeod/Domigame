/**
 * "Choose cards" decisions: what the interface offers, what the server accepts.
 * Every case here blocked or misled a player once (found by scripts/audit/choices.ts).
 */
import { describe, it, expect } from 'vitest';
import { makeGame, cards, player, act } from '../helpers/play.js';
import { autoPayload } from '../helpers/autoPlay.js';
import { RulesValidator } from '../../shared/engine/RulesValidator.js';
import { StateSerializerV2 } from '../../server/StateSerializerV2.js';
import { isCardWindow, isReorderWindow, cardsOfWindow } from '../../client/utils/decisionView.js';

const decide = (message: string, zone: string, context: any = {}) =>
    ({ type: 'CHOOSE_CARDS', message, constraints: { min: 0, max: 2, sourceZone: zone }, context });

describe('Fenêtre ouverte pour un choix de cartes', () => {
    it('ne dépend pas des mots de la consigne', () => {
        // "jusqu'à 2" closed the window, "Ordre" turned it into "put in order"
        for (const m of ['Guetteur : écartez jusqu\'à 2 cartes', 'Ordre des maçons : jusqu\'à 2 cartes', 'Ordre des astrologues : une carte']) {
            expect(isCardWindow(decide(m, 'discardPile'))).toBe(true);
            expect(isReorderWindow(decide(m, 'discardPile'))).toBe(false);
        }
        expect(isCardWindow(decide('x', 'hand'))).toBe(false);
        expect(isCardWindow(decide('x', 'supply'))).toBe(false);
    });

    it('montre les cartes dévoilées, même celles qui ne peuvent pas être choisies (Marché noir)', () => {
        const shown = [{ id: 'gold', instanceId: 'a' }, { id: 'village', instanceId: 'b' }];
        expect(cardsOfWindow(decide('x', 'blackMarket', { cards: shown, candidates: ['b'] }))).toEqual(shown);
    });
});

describe('Réponses acceptées par le serveur', () => {
    it('la réponse automatique respecte les cartes permises (Marché noir)', () => {
        const s = makeGame();
        s.pendingDecision = { id: 'bm', playerId: 'p1', ...decide('x', 'blackMarket', { cards: [{ id: 'village', instanceId: 'b' }, { id: 'gold', instanceId: 'a' }], candidates: ['b'] }), constraints: { min: 0, max: 1, sourceZone: 'blackMarket' } } as any;
        const payload = autoPayload(s, 'last');
        expect(payload.cardInstanceIds).toEqual(['b']);
        expect(RulesValidator.validate(s, 'p1', { type: 'CHOOSE', choiceId: 'bm', payload } as any).valid).toBe(true);
    });

    it('une carte de la main ne répond pas à un choix parmi d\'autres cartes', () => {
        const s = makeGame();
        player(s).hand = cards('gold');
        s.pendingDecision = { id: 'x', playerId: 'p1', ...decide('x', 'limbo', { cards: [{ id: 'estate', instanceId: 'a' }] }) } as any;
        const ids = [player(s).hand[0].instanceId];
        expect(RulesValidator.validate(s, 'p1', { type: 'CHOOSE', choiceId: 'x', payload: { type: 'CARDS', cardInstanceIds: ids } } as any).valid).toBe(false);
    });

    it('l\'interface reçoit les cartes permises par tous les filtres (« non-Trésor »)', () => {
        const s = makeGame();
        player(s).hand = cards('gold', 'estate');
        s.pendingDecision = { id: 'x', playerId: 'p1', type: 'CHOOSE_CARDS', message: 'x', constraints: { min: 1, max: 1, sourceZone: 'hand', filter: { excludeTypes: ['TREASURE'] } }, context: {} } as any;
        const view: any = StateSerializerV2.serialize(s, 'p1').public.pendingDecision;
        expect(view.context.candidates).toEqual([player(s).hand[1].instanceId]);
    });
});

describe('Tout jouer', () => {
    it('s\'arrête au premier choix : la Pioche écarte une carte encore en main', () => {
        let s = makeGame(['pickaxe']);
        player(s).hand = cards('pickaxe', 'copper', 'copper');
        s = act(s, 'p1', { type: 'PLAY_ALL_TREASURES' });
        expect(s.pendingDecision).toBeTruthy();
        expect(player(s).hand.map(c => c.id)).toEqual(['copper', 'copper']);
    });

    it('joue tous les Trésors simples d\'un coup', () => {
        let s = makeGame();
        player(s).hand = cards('copper', 'silver', 'copper', 'gold', 'estate');
        s = act(s, 'p1', { type: 'PLAY_ALL_TREASURES' });
        expect(player(s).coins).toBe(7);
        expect(player(s).hand.map(c => c.id)).toEqual(['estate']);
    });
});
