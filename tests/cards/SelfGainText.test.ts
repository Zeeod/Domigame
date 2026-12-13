import { describe, it, expect } from 'vitest';
import { CardRegistry } from '../../shared/cards/index.js';

// Bug report of 12/12: Ville portuaire said "recevez un autre Port" (its English name)
describe('cards that gain a copy of themselves name it in their text', () => {
    const gainsItself = (effects: any[] | undefined, id: string) => (effects || []).some(e => e?.type === 'GAIN_CARD' && e.cardId === id);
    const cards = Object.values(CardRegistry.getAll()).filter((c: any) => gainsItself(c.onBuy, c.id) || gainsItself(c.onGain, c.id));

    it('finds them (Ville portuaire among them)', () => {
        expect(cards.map(c => c.id)).toContain('port');
    });

    it.each(cards.map(c => [c.id, c] as const))('%s', (_id, card) => {
        expect(card.description).toContain(card.name);
    });

    it('Ville portuaire: "recevez une autre Ville portuaire"', () => {
        expect(CardRegistry.get('port')!.description).toContain('recevez une autre Ville portuaire');
        expect(CardRegistry.get('port')!.description).not.toMatch(/\bPort\b/);
    });
});
