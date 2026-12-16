import { describe, it, expect } from 'vitest';
import { makeGame, cards, player, play, chooseCards, chooseSupply } from '../../helpers/play.js';

const ids = (cs: { id: string }[]) => cs.map(c => c.id);
const nextBoon = (s: any, id: string) => { s.boonDeck = [id, ...s.boonDeck.filter((b: string) => b !== id)]; return s; };

describe('Don de la terre (par le Barde)', () => {
    it('propose de défausser un Trésor, puis de recevoir une carte jusqu\'à 4', () => {
        let s = nextBoon(makeGame(['bard', 'smithy']), 'the_earths_gift');
        player(s).hand = cards('bard', 'copper', 'estate');
        s = play(s, 'bard');
        expect(s.pendingDecision).toBeTruthy();
        s = chooseCards(s, ['copper']);
        s = chooseSupply(s, 'smithy');
        expect(ids(player(s).discardPile)).toEqual(expect.arrayContaining(['copper', 'smithy']));
    });
});
