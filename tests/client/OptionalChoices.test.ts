import { describe, expect, it } from 'vitest';
import { declineLabel, isDeclinable } from '../../client/utils/decisionView';

describe('Choix facultatifs', () => {
    it('un choix de cartes qui peut être vide se refuse (Hameau)', () => {
        const hamlet = { type: 'CHOOSE_CARDS', constraints: { min: 0, max: 1, sourceZone: 'hand' }, context: { specialAction: 'DISCARD' } };
        expect(isDeclinable(hamlet)).toBe(true);
        expect(declineLabel(hamlet)).toBe('Ne rien défausser');
    });
    it('un choix obligatoire ne se refuse pas', () => {
        expect(isDeclinable({ type: 'CHOOSE_CARDS', constraints: { min: 1, max: 1 } })).toBe(false);
        expect(isDeclinable(undefined)).toBe(false);
    });
    it('une carte de la Réserve facultative se refuse (Dame Natalie)', () => {
        const gain = { type: 'CHOOSE_CARDS', constraints: { min: 0, max: 1, sourceZone: 'supply' }, context: { specialAction: 'GAINER' } };
        expect(isDeclinable(gain)).toBe(true);
        expect(declineLabel(gain)).toBe('Ne rien recevoir');
    });
});
