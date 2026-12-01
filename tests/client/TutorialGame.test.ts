import { describe, expect, it } from 'vitest';
import { ME, TutorialGame } from '../../client/tutorial/TutorialGame';
import { CHAPTERS, STEPS } from '../../client/tutorial/steps';

describe('Tutorial', () => {
    it('can be played from the first step to the last, and the player wins', () => {
        const game = new TutorialGame();
        const hand = () => game.state.players[0].hand.map(c => c.id).sort();
        for (const step of STEPS) {
            for (const move of [...(step.auto || []), ...(step.move ? [step.move] : [])]) {
                const action = game.actionOf(move);
                expect(action, `${step.title}: ${JSON.stringify(move)}`).toBeTruthy();
                if (step.move === move) expect(game.matches(move, action)).toBe(true);
                if ('buy' in move && !move.by) expect(game.view().public.buyable).toContain(move.buy);
                expect(game.do(move), `${step.title}: ${JSON.stringify(move)}`).toBe(true);
            }
            // What the texts say
            if (step.title === 'Le Forgeron') expect([game.state.phase, hand().length]).toEqual(['BUY', 7]);
            if (step.title === '2. La phase Achat') expect(game.state.players[0].coins).toBe(6);
            if (step.title === 'Acheter') expect(hand()).toEqual(['copper', 'copper', 'estate', 'moat', 'silver']);
            if (step.title === 'Une Attaque !') expect(game.state.pendingDecision?.playerId).toBe(ME);
            if (step.title === 'Protégé') expect([game.state.phase, game.state.currentPlayerIndex, hand().length, game.state.pendingDecision ?? null]).toEqual(['ACTION', 0, 5, null]);
            if (step.title === 'Pioche vide') expect(hand()).toContain('gold');
            if (step.title === 'Encore une fois') expect(game.state.players[0].coins).toBe(8);
        }
        expect(game.state.isGameOver).toBe(true);
        expect(game.view().public.phase).toBe('GAME_OVER');
        expect(game.state.winnerId).toBe(ME);
    });

    it('has steps in every chapter, in order', () => {
        const order = STEPS.map(s => CHAPTERS.indexOf(s.chapter));
        expect(order).toEqual([...order].sort((a, b) => a - b));
        expect(new Set(order).size).toBe(CHAPTERS.length);
    });
});
