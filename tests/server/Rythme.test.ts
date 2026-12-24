/** The pauses of the bots: long after what matters, short when there was nothing to see. */
import { describe, expect, it } from 'vitest';
import { READING, longTurnPace, readingTime, seenOf } from '../../shared/rythme.js';

const state = (over: any = {}) => ({
    turnNumber: 3, currentPlayerIndex: 0, supply: { province: { count: 8 }, silver: { count: 20 } }, trash: [],
    players: [{ playArea: [], discard: [] }, { playArea: [], discard: [] }], ...over,
});
const playing = (id: string) => state({ players: [{ playArea: [{ id, instanceId: 'x1' }], discard: [] }, { playArea: [], discard: [] }] });
const time = (after: any, before: any = state()) => readingTime(seenOf(before), seenOf(after));

describe('Rythme des bots', () => {
    it('hardly waits when nothing was to be seen', () => {
        expect(time(state())).toBe(READING.nothing);
        expect(READING.nothing).toBeLessThan(300);
    });

    it('waits according to what was played', () => {
        expect(time(playing('copper'))).toBe(READING.treasure);
        expect(time(playing('village'))).toBe(READING.play);
        expect(time(playing('witch'))).toBe(READING.attack);
        expect(READING.treasure).toBeLessThan(READING.play);
        expect(READING.play).toBeLessThan(READING.attack);
    });

    it('gives more time to a Province than to a Silver', () => {
        const silver = time(state({ supply: { province: { count: 8 }, silver: { count: 19 } } }));
        const province = time(state({ supply: { province: { count: 7 }, silver: { count: 20 } } }));
        expect(silver).toBe(READING.gain);
        expect(province).toBe(READING.province);
    });

    it('lets the last buy be seen before the next turn', () => {
        const next = { currentPlayerIndex: 1 };
        expect(time(state(next))).toBe(READING.newTurn);
        expect(time(state({ ...next, supply: { province: { count: 8 }, silver: { count: 19 } } }))).toBeGreaterThan(READING.newTurn);
        expect(readingTime(null, seenOf(state()))).toBe(READING.newTurn);
    });

    it('speeds up in a long turn, without ever racing', () => {
        expect(longTurnPace(1)).toBe(1);
        expect(longTurnPace(10)).toBeLessThan(1);
        expect(longTurnPace(40)).toBeLessThan(longTurnPace(10));
        expect(READING.play * longTurnPace(100)).toBeGreaterThan(400);
    });
});
