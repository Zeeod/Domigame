import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameRoomV2 } from '../../server/GameRoomV2';
import { VOTE_MS } from '../../shared/voiceVote';

const noop = () => undefined;
const voice = { id: 'jabc', cardId: 'witch', name: 'Le pirate', by: 'Léa' };
afterEach(() => vi.useRealTimers());

function room(n: number) {
    const seen: any[] = [];
    const io: any = { to: () => ({ emit: (e: string, s: any) => { if (e === 'room_state') seen.push(s); } }), emit: noop, sockets: { sockets: new Map() } };
    const r = new GameRoomV2(io, 'vote_' + Math.random());
    for (let i = 1; i <= n; i++) r.addPlayer({ id: `s${i}`, join: noop, emit: noop } as any, `J${i}`, '#fff', `p${i}`);
    const removed = vi.fn();
    return { r, removed, ask: (s = 's1') => r.askVoiceVote(s, voice, removed), vote: () => seen.at(-1)?.voiceVote };
}

describe('Le vote pour supprimer une voix', () => {
    it.each([[2, 2], [3, 2], [4, 3], [5, 3]])('à %i joueurs, il faut %i oui', (n, needed) => {
        const { r, removed, ask, vote } = room(n);
        expect(ask().success).toBe(true);
        expect(vote()).toMatchObject({ yes: 1, needed, answered: ['p1'] });
        for (let i = 2; i <= needed; i++) {
            expect(removed).not.toHaveBeenCalled();
            r.answerVoiceVote(`s${i}`, true);
        }
        expect(removed).toHaveBeenCalledTimes(1);
        expect(vote().result).toBe('removed');
        r.answerVoiceVote(`s${n}`, true);
        expect(removed).toHaveBeenCalledTimes(1);
    });

    it('la voix reste dès que la majorité n’est plus possible, et on ne redemande pas', () => {
        vi.useFakeTimers();
        const { r, removed, ask, vote } = room(4);
        ask();
        r.answerVoiceVote('s2', false);
        expect(vote().result).toBeUndefined();
        r.answerVoiceVote('s3', false);
        expect(vote().result).toBe('kept');
        vi.advanceTimersByTime(6000);
        expect(vote()).toBeNull();
        expect(ask('s4').error).toContain('déjà voté');
        expect(removed).not.toHaveBeenCalled();
    });

    it('sans réponse, ou si les autres partent, la voix reste', () => {
        vi.useFakeTimers();
        const { r, removed, ask, vote } = room(3);
        ask();
        r.removePlayer('s2', 'leave'); r.removePlayer('s3', 'leave');
        r.answerVoiceVote('s1', true);
        expect(vote().result).toBeUndefined();
        vi.advanceTimersByTime(VOTE_MS + 10);
        expect(vote().result).toBe('kept');
        expect(removed).not.toHaveBeenCalled();
    });

    it('pas de vote tout seul ou avec des robots, un seul à la fois, et celui qui demande peut annuler', () => {
        const alone = room(1);
        alone.r.addBot('greedy' as any);
        expect(alone.ask().success).toBe(false);
        const { r, ask, vote } = room(2);
        expect(ask('inconnu').success).toBe(false);
        ask();
        expect(ask('s2').error).toContain('déjà en cours');
        r.answerVoiceVote('s1', false);
        expect(vote()).toBeNull();
        expect(ask('s2').success).toBe(true);
    });
});
