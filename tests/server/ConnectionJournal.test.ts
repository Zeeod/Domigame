import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { ConnectionJournal, deviceOf, journal } from '../../server/ConnectionJournal';
import { GameRoomV2 } from '../../server/GameRoomV2';

let dir: string, time: number, j: ConnectionJournal;
const read = () => JSON.parse(fs.readFileSync(path.join(dir, 'connexions.json'), 'utf8'));
const open = () => new ConnectionJournal(dir, () => time);
const TOKEN = 'jeton-secret-de-tom-123456';

beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'journal-')); time = Date.parse('2026-12-01T20:00:00Z'); j = open(); });
afterEach(() => { j.stop(); fs.rmSync(dir, { recursive: true, force: true }); });

describe('Journal des connexions', () => {
    it('note qui vient, quand et sur quoi, sans le jeton du joueur', () => {
        j.enter('s1', TOKEN, { name: 'Tom', room: 'EKYO', userAgent: 'Mozilla/5.0 (Linux; Android 16) Mobile' });
        expect(read().visites).toEqual([{ nom: 'Tom', salle: 'EKYO', appareil: 'Téléphone', debut: '2026-12-01T20:00:00.000Z', fin: null }]);
        time += 3600e3;
        j.leave('s1');
        expect(read().visites[0].fin).toBe('2026-12-01T21:00:00.000Z');
        expect(fs.readFileSync(path.join(dir, 'connexions.json'), 'utf8')).not.toContain(TOKEN);
    });
    it('une page rechargée ou un téléphone verrouillé reste la même visite', () => {
        j.enter('s1', TOKEN, { name: 'Tom', room: 'EKYO' });
        j.enter('s2', TOKEN, { name: 'Tom', room: 'EKYO' }); // the new page arrives before the old one closes
        j.leave('s1');
        expect(read().visites[0].fin).toBeNull();
        j.leave('s2');
        time += 60e3;
        j.enter('s3', TOKEN, { name: 'Tom', room: 'EKYO' });
        expect(read().visites).toHaveLength(1);
        j.leave('s3');
        time += 3600e3;
        j.enter('s4', TOKEN, { name: 'Tom', room: 'EKYO' });
        expect(read().visites).toHaveLength(2);
    });
    it('un serveur redémarré ne laisse personne « en ligne »', () => {
        j.enter('s1', TOKEN, { name: 'Tom', room: 'EKYO' });
        j.stop();
        time += 3600e3;
        j = open();
        expect(read().visites[0].fin).toBe('2026-12-01T20:00:00.000Z');
    });
    it('un fichier abîmé ou une déconnexion inconnue ne gêne pas', () => {
        fs.writeFileSync(path.join(dir, 'connexions.json'), '{"visites":');
        j = open();
        j.leave('inconnu');
        expect(read().visites).toEqual([]);
    });
    it('reconnaît téléphone, tablette et PC', () => {
        expect(deviceOf('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0)')).toBe('Téléphone');
        expect(deviceOf('Mozilla/5.0 (iPad)')).toBe('Tablette');
        expect(deviceOf('Mozilla/5.0 (Windows NT 10.0)')).toBe('PC');
    });
});

describe('Partie finie normalement', () => {
    it('est enregistrée une seule fois, avec les scores', () => {
        const noop = () => undefined;
        const io: any = { to: () => ({ emit: noop }), emit: noop, sockets: { sockets: new Map() } };
        const kingdom = ['village', 'smithy', 'market', 'moat', 'cellar', 'chapel', 'workshop', 'militia', 'festival', 'laboratory'];
        const room: any = new GameRoomV2(io, 'FINI', { kingdomCards: kingdom } as any);
        for (const n of ['1', '2']) room.addPlayer({ id: 's' + n, join: noop, emit: noop } as any, 'J' + n, '#fff', 't' + n);
        room.players.forEach((p: any) => (p.isReady = true));
        room.startGame(kingdom);
        if (room.turnTimer) clearTimeout(room.turnTimer);
        const games: any[] = [];
        const original = journal.game;
        (journal as any).game = (g: any) => games.push(g);
        try {
            room.onStateChanged();
            expect(games).toHaveLength(0);
            room.gameState = { ...room.gameState, phase: 'GAME_OVER', isGameOver: true };
            room.onStateChanged();
            room.onStateChanged();
            room.forceEndGame(); // the host closes the room afterwards
        } finally { (journal as any).game = original; }
        expect(games).toHaveLength(1);
        expect(games[0]).toMatchObject({ salle: 'FINI', arretee: false });
        expect(games[0].joueurs.map((p: any) => p.nom).sort()).toEqual(['J1', 'J2']);
    });
});
