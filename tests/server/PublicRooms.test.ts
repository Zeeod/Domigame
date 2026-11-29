/**
 * Home page: visible rooms are listed with their players; a room set to invisible is not.
 */
import { describe, it, expect } from 'vitest';
import { GameRoomV2 } from '../../server/GameRoomV2.js';

const noop = () => undefined;
const io: any = { to: () => ({ emit: noop }), emit: noop, sockets: { sockets: new Map() } };

function room() {
    const r = new GameRoomV2(io, 'pub_' + Math.random().toString(36).slice(2, 6), { turnTimeoutMs: 0 } as any);
    r.addPlayer({ id: 's1', join: noop, emit: noop } as any, 'Tom', '#fff', 'p1');
    return r;
}

describe('Salles visibles sur l\'accueil', () => {
    it('une salle est visible par défaut, avec ses joueurs', () => {
        const r = room();
        r.addBot('greedy' as any);
        const s = r.publicSummary();
        expect(s).toBeDefined();
        expect(s!.players.map(p => p.name)).toContain('Tom');
        expect(s!.players.some(p => p.isBot)).toBe(true);
        expect(s!.isStarted).toBe(false);
    });

    it('une salle invisible n\'apparaît pas', () => {
        const r = room();
        r.updateSetup('s1', { isPublic: false });
        expect(r.publicSummary()).toBeUndefined();
    });

    it('une salle sans joueur connecté n\'apparaît pas', () => {
        const r = room();
        r.players.forEach(p => (p.isConnected = false));
        expect(r.publicSummary()).toBeUndefined();
    });
});
