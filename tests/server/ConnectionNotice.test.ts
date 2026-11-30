/** Who lost the connection, came back or left is written in the chat. */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { GameRoomV2 } from '../../server/GameRoomV2.js';

const noop = () => undefined;
afterEach(() => { vi.useRealTimers(); });

function setup(started = true) {
    vi.useFakeTimers();
    const sent: any[] = [];
    const io: any = { to: () => ({ emit: (e: string, d: any) => { if (e === 'chat_message') sent.push(d); } }), emit: noop, sockets: { sockets: new Map() } };
    const room = new GameRoomV2(io, 'co_' + Math.random(), { landscapeInstructions: [], turnTimeoutMs: 0 } as any);
    const sock = (id: string) => ({ id, join: noop, emit: noop }) as any;
    room.addPlayer(sock('s1'), 'Alice', '#f00', 'p1');
    room.addPlayer(sock('s2'), 'Bruno', '#00f', 'p2');
    if (started) {
        room.players.forEach(p => (p.isReady = true));
        room.startGame(['village', 'smithy', 'market', 'moat', 'cellar', 'workshop', 'remodel', 'laboratory', 'festival', 'chapel']);
    }
    return { room, sent, sock, lines: () => sent.filter(m => m.system).map(m => [m.system, m.text]) };
}

describe('Messages de connexion', () => {
    it('annonce la déconnexion, la prise en main par le jeu, et le retour', () => {
        const { room, sock, lines } = setup();
        room.removePlayer('s2', 'disconnect');
        expect(lines()).toEqual([]);
        vi.advanceTimersByTime(3000);
        expect(lines()).toEqual([['away', "Bruno s'est déconnecté(e)"]]);
        vi.advanceTimersByTime(30000);
        expect(lines()[1]).toEqual(['info', 'Le jeu joue à la place de Bruno en attendant son retour']);
        room.addPlayer(sock('s3'), 'Bruno', '#00f', 'p2');
        expect(lines()[2]).toEqual(['back', 'Bruno est de retour']);
    });

    it('un simple rafraîchissement de page n’est pas annoncé', () => {
        const { room, sock, lines } = setup();
        room.removePlayer('s2', 'disconnect');
        vi.advanceTimersByTime(1000);
        room.addPlayer(sock('s3'), 'Bruno', '#00f', 'p2');
        vi.advanceTimersByTime(60000);
        expect(lines()).toEqual([]);
    });

    it('un abandon est annoncé tout de suite, en partie comme au salon', () => {
        const a = setup();
        a.room.removePlayer('s2', 'surrender');
        expect(a.lines()).toEqual([['away', 'Bruno a quitté la partie : le jeu joue à sa place']]);
        vi.useRealTimers();
        const b = setup(false);
        b.room.removePlayer('s2', 'leave');
        expect(b.lines()).toEqual([['away', 'Bruno a quitté la salle']]);
    });
});
