import { describe, it, expect } from 'vitest';
import { pickInStack } from '../../client/hooks/usePromptInteraction';

// Copies of one card are a single stack in hand: what does a click on it toggle?
describe('pickInStack', () => {
    const coppers = ['c1', 'c2'];

    it('adds the next copy not yet chosen while there is room', () => {
        expect(pickInStack(coppers, [], 2)).toBe('c1');
        expect(pickInStack(coppers, ['c1'], 2)).toBe('c2');
    });

    it('takes a chosen copy back once the choice is full (Forum: discard 2, Highway + Copper chosen)', () => {
        expect(pickInStack(coppers, ['highway', 'c1'], 2)).toBe('c1');
    });

    it('takes the last chosen copy back when every copy is chosen', () => {
        expect(pickInStack(coppers, ['c1', 'c2'], 5)).toBe('c2');
    });

    it('still offers a copy when choosing one card (it replaces the choice)', () => {
        expect(pickInStack(coppers, ['estate'], 1)).toBe('c1');
    });

    it('offers a free copy when the choice is full with other cards (nothing to take back here)', () => {
        expect(pickInStack(coppers, ['a', 'b'], 2)).toBe('c1');
    });

    it('nothing when the stack is empty', () => {
        expect(pickInStack([], [], 2)).toBeUndefined();
    });
});
