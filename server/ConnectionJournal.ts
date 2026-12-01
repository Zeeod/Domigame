/**
 * Who comes, and when: a small file (data/journal/connexions.json, the Docker volume) read by the owner's
 * dashboard. Only what players show anyway: the name they typed, the room, the hours, phone or computer.
 * Never an IP address, nor the token that identifies a player to the server.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { bugReportDir } from './BugReports.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MAX_VISITS = 300, MAX_GAMES = 100, MAX_REPORTS = 10;
/** Coming back this soon (page refreshed, phone locked) is the same visit */
const SAME_VISIT_MS = 5 * 60 * 1000;
const HEARTBEAT_MS = 60 * 1000;

export interface Visit { nom: string; salle: string; appareil: string; spectateur?: boolean; debut: string; fin: string | null }
export interface PlayedGame { salle: string; debut: string | null; fin: string; arretee: boolean; tours: number; joueurs: { nom: string; pv: number; bot: boolean }[] }
export interface Report { date: string; nom: string; texte: string }
interface JournalFile { maj: string; visites: Visit[]; parties: PlayedGame[]; signalements: { total: number; derniers: Report[] } }

/** undefined: nothing is written (tests) */
function journalDir(): string | undefined {
    if (process.env.JOURNAL_DIR) return process.env.JOURNAL_DIR;
    return process.env.VITEST ? undefined : path.join(__dirname, '..', 'data', 'journal');
}

export function deviceOf(userAgent: string | undefined): string {
    const ua = userAgent || '';
    if (/iPad|Tablet/i.test(ua)) return 'Tablette';
    if (/iPhone|Android|Mobile/i.test(ua)) return 'Téléphone';
    return 'PC';
}

const short = (s: unknown, n: number) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

/** The reports saved on the disk; a report is big (a whole game), only its first lines are read */
function readReports(): JournalFile['signalements'] {
    try {
        const dir = bugReportDir();
        const files = fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort();
        const derniers = files.slice(-MAX_REPORTS).reverse().map(f => {
            const fd = fs.openSync(path.join(dir, f), 'r');
            const buf = Buffer.alloc(8192);
            const n = fs.readSync(fd, buf, 0, buf.length, 0);
            fs.closeSync(fd);
            const head = buf.toString('utf8', 0, n);
            const field = (k: string) => {
                const m = head.match(new RegExp(`"${k}":("(?:[^"\\\\]|\\\\.)*")`));
                try { return m ? String(JSON.parse(m[1])) : ''; } catch { return ''; }
            };
            return { date: field('date'), nom: short(field('reporter'), 30), texte: short(field('comment'), 300) };
        });
        return { total: files.length, derniers };
    } catch {
        return { total: 0, derniers: [] };
    }
}

export class ConnectionJournal {
    private visits: Visit[] = [];
    private games: PlayedGame[] = [];
    private reports: JournalFile['signalements'] = { total: 0, derniers: [] };
    /** Player token -> their visit, and the sockets they have open */
    private open = new Map<string, { visit: Visit; sockets: Set<string> }>();
    private last = new Map<string, Visit>();
    private tokenOfSocket = new Map<string, string>();
    private timer?: ReturnType<typeof setInterval>;

    constructor(private dir: string | undefined = journalDir(), private now: () => number = Date.now) {
        this.load();
    }

    private iso() { return new Date(this.now()).toISOString(); }

    private load() {
        if (!this.dir) return;
        try {
            const f = JSON.parse(fs.readFileSync(path.join(this.dir, 'connexions.json'), 'utf8')) as JournalFile;
            this.visits = Array.isArray(f.visites) ? f.visites : [];
            this.games = Array.isArray(f.parties) ? f.parties : [];
            // The server was stopped: the visits still open ended, at the latest, when the file was last written
            for (const v of this.visits) if (!v.fin) v.fin = f.maj;
        } catch { /* first start */ }
        this.reports = readReports();
        this.write();
        // While someone is here, the file is refreshed every minute: an old one means the game is stopped
        this.timer = setInterval(() => { if (this.open.size) this.write(); }, HEARTBEAT_MS);
        this.timer.unref?.();
    }

    stop() { if (this.timer) clearInterval(this.timer); }

    /** The server is stopping: the visits end now */
    close() {
        this.stop();
        for (const { visit } of this.open.values()) visit.fin = this.iso();
        this.open.clear();
        this.write();
    }

    enter(socketId: string, token: string, p: { name: string; room: string; userAgent?: string; spectator?: boolean }) {
        const was = this.tokenOfSocket.get(socketId);
        if (was !== undefined && was !== token) this.leave(socketId);
        this.tokenOfSocket.set(socketId, token);

        const here = this.open.get(token);
        if (here && here.visit.salle === p.room) {
            here.sockets.add(socketId);
            here.visit.nom = short(p.name, 30);
            return;
        }
        if (here) { here.visit.fin = this.iso(); this.open.delete(token); }

        const previous = this.last.get(token);
        let visit: Visit;
        if (previous?.fin && previous.salle === p.room && this.now() - Date.parse(previous.fin) < SAME_VISIT_MS) {
            visit = previous;
            visit.fin = null;
        } else {
            visit = { nom: short(p.name, 30), salle: short(p.room, 20), appareil: deviceOf(p.userAgent), ...(p.spectator ? { spectateur: true } : {}), debut: this.iso(), fin: null };
            this.visits.push(visit);
            this.visits.splice(0, Math.max(0, this.visits.length - MAX_VISITS));
        }
        this.last.set(token, visit);
        if (this.last.size > 1000) this.last.delete(this.last.keys().next().value!);
        this.open.set(token, { visit, sockets: new Set([socketId]) });
        this.write();
    }

    leave(socketId: string) {
        const token = this.tokenOfSocket.get(socketId);
        this.tokenOfSocket.delete(socketId);
        const here = token !== undefined ? this.open.get(token) : undefined;
        if (!here) return;
        here.sockets.delete(socketId);
        if (here.sockets.size) return; // another tab, or already back
        here.visit.fin = this.iso();
        this.open.delete(token!);
        this.write();
    }

    game(g: PlayedGame) {
        this.games.push(g);
        this.games.splice(0, Math.max(0, this.games.length - MAX_GAMES));
        this.write();
    }

    reported() {
        this.reports = readReports();
        this.write();
    }

    private write() {
        if (!this.dir) return;
        const file: JournalFile = { maj: this.iso(), visites: this.visits, parties: this.games, signalements: this.reports };
        try {
            fs.mkdirSync(this.dir, { recursive: true });
            const target = path.join(this.dir, 'connexions.json');
            fs.writeFileSync(target + '.tmp', JSON.stringify(file));
            fs.renameSync(target + '.tmp', target);
        } catch (e) {
            console.error('[JOURNAL] ', e); // never a reason to stop a game
        }
    }
}

export const journal = new ConnectionJournal();
