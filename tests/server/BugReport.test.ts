/**
 * "Signaler un bug": the report holds the situation, without the players' secret ids, and can't be used to flood.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { GameRoomV2 } from '../../server/GameRoomV2.js';
import { hidePlayerIds, writeBugReport } from '../../server/BugReports.js';
import { RulesValidator } from '../../shared/engine/RulesValidator.js';

const noop = () => undefined;
const io: any = { to: () => ({ emit: noop }), emit: noop, sockets: { sockets: new Map() } };
const SECRET1 = 'jeton-secret-alice-0001', SECRET2 = 'jeton-secret-bruno-0002';
let dir: string;

function newRoom() {
    const room = new GameRoomV2(io, 'BUG' + Math.random().toString(36).slice(2, 6), { landscapeInstructions: [], turnTimeoutMs: 0 } as any);
    room.addPlayer({ id: 's1', join: noop, emit: noop } as any, 'Alice', '#f00', SECRET1);
    room.addPlayer({ id: 's2', join: noop, emit: noop } as any, 'Bruno', '#00f', SECRET2);
    return room;
}
const read = (file: string) => fs.readFileSync(path.join(dir, file), 'utf8');

beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bugs-')); process.env.BUG_REPORT_DIR = dir; });
afterEach(() => { vi.useRealTimers(); delete process.env.BUG_REPORT_DIR; fs.rmSync(dir, { recursive: true, force: true }); });

describe('Signaler un bug', () => {
    it('garde l\'état, le journal, les dernières actions et le commentaire ; jamais les identifiants', () => {
        const room = newRoom();
        room.players.forEach(p => (p.isReady = true));
        room.startGame(['village', 'smithy', 'market', 'militia', 'moat', 'cellar', 'workshop', 'remodel', 'laboratory', 'festival']);
        const current = room.gameState.players[room.gameState.currentPlayerIndex];
        const socket = current.id === SECRET1 ? 's1' : 's2';
        expect(room.handleAction(socket, { type: 'BUY_CARD', cardId: 'n_existe_pas' } as any).success).toBe(false);
        expect(room.handleAction(socket, { type: 'END_PHASE' } as any).success).toBe(true);

        const r = room.reportBug(socket, { comment: '  ça bloque  ', client: { screen: '1920x1080' } });
        expect(r.success).toBe(true);
        const raw = read(r.file!);
        expect(raw).not.toContain(SECRET1);
        expect(raw).not.toContain(SECRET2);
        const report = JSON.parse(raw);
        expect(report).toMatchObject({ comment: 'ça bloque', reporter: current.name, started: true, client: { screen: '1920x1080' } });
        expect(report.state.players.map((p: any) => p.hand.length)).toEqual([5, 5]);
        expect(report.logs.length).toBeGreaterThan(0);
        expect(report.actions.map((a: any) => [a.action.type, a.ok])).toEqual([['BUY_CARD', false], ['END_PHASE', true]]);
        expect(report.actions[0].error).toBeTruthy();
        // The state before each action is there: today's code can be asked again
        const end = report.actions[1];
        expect(RulesValidator.validate(end.before, end.playerId, end.action).valid).toBe(true);
    });

    it('marche aussi dans le salon, refuse les inconnus et les envois à la chaîne', () => {
        vi.useFakeTimers();
        const room = newRoom();
        expect(room.reportBug('inconnu', { comment: 'x' }).success).toBe(false);
        const r = room.reportBug('s1', { comment: 'x'.repeat(5000), client: 'y'.repeat(50000) });
        expect(r.success).toBe(true);
        const report = JSON.parse(read(r.file!));
        expect(report.state).toBeNull();
        expect(report.comment.length).toBe(1500);
        expect(report.client).toBe('trop gros');
        expect(room.reportBug('s1', { comment: 'encore' }).success).toBe(false);
        expect(room.reportBug('s2', null).success).toBe(true);
        vi.advanceTimersByTime(16000);
        expect(room.reportBug('s1', { comment: 'encore' }).success).toBe(true);
    });

    it('garde les 200 plus récents, et un nom de fichier sans danger', () => {
        for (let i = 0; i < 205; i++) fs.writeFileSync(path.join(dir, `2000-01-01_${String(i).padStart(3, '0')}.json`), '{}');
        const name = writeBugReport({ room: '../../x', reporter: 'Zoé / <b>' }, []);
        expect(name).toMatch(/^[\w-]+\.json$/);
        const files = fs.readdirSync(dir).sort();
        expect(files.length).toBe(200);
        expect(files).toContain(name);
        expect(files).not.toContain('2000-01-01_000.json');
    });

    it('un identifiant court ne remplace que la valeur entière', () => {
        expect(hidePlayerIds('{"id":"p1","card":"p1x"}', ['p1'])).toBe('{"id":"joueur1","card":"p1x"}');
    });
});
