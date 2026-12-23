import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { CardRegistry } from '../../shared/cards';
import { hasOwnTheme, soundFor, themedCards } from '../../client/fx/themes';

const LANDSCAPE = /EVENT|PROJECT|LANDMARK|WAY|TRAIT|PROPHECY|ALLY|BOON|HEX|STATE|ARTIFACT/;

describe('The world of each card (client/fx/themes)', () => {
    const cards = Object.values(CardRegistry.getAll()).filter(c => !c.types.some(t => LANDSCAPE.test(t)));

    it('covers every card, and only real ones', () => {
        expect(cards.length).toBeGreaterThan(500);
        expect(cards.filter(c => !hasOwnTheme(c.id)).map(c => c.id)).toEqual([]);
        expect(themedCards().filter(id => !CardRegistry.get(id))).toEqual([]);
    });

    it('has its sounds in the mix', () => {
        const { sounds, sources } = JSON.parse(readFileSync('tools/sound/mix.json', 'utf8'));
        for (const c of cards) expect(sounds[soundFor(c.id)], c.id).toBeTruthy();
        for (const s of Object.values<any>(sounds)) for (const v of s.versions) for (const [src] of v.layers) expect(sources[src], src).toBeTruthy();
    });
});
