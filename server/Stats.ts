/** The finished games, for the figures of the players (shared/stats.ts). Games stopped before their end do not count */
import type { DatabaseSync } from 'node:sqlite';
import type { GameState } from '../shared/engine/GameState.js';
import { amongFriends, figures, type HomePlayer, type StatGame, type StatPlayer } from '../shared/stats.js';
import { Blasons } from './Blasons.js';
import type { Blason } from '../shared/blason.js';

const MAX_GAMES = 1000;
/** Results kept before `finished` existed: nobody had really played under this score */
const PLAYED_VP = 5;

/** Adds what the older databases did not keep */
export function addStatColumns(db: DatabaseSync): void {
    const cols = (db.prepare('PRAGMA table_info(game_results)').all() as any[]).map(c => c.name);
    for (const [name, type] of [['finished', 'INTEGER'], ['won', 'INTEGER'], ['bot', 'INTEGER'], ['turns', 'INTEGER'], ['minutes', 'INTEGER'], ['stats', 'TEXT']]) {
        if (!cols.includes(name)) db.exec(`ALTER TABLE game_results ADD COLUMN ${name} ${type}`);
    }
}

export class Stats {
    constructor(private db: DatabaseSync) { addStatColumns(db); }

    /** Completes the results just recorded for this game */
    complete(state: GameState, minutes: number | null): void {
        const finished = state.phase === 'GAME_OVER' ? 1 : 0;
        const set = this.db.prepare('UPDATE game_results SET finished = ?, won = ?, bot = ?, turns = ?, minutes = ?, stats = ? WHERE game_id = ? AND player_token = ?');
        const turns = Math.max(0, ...state.players.map(p => p.turnNumber || 0));
        for (const p of state.players) {
            const r = state.gameResults?.find(x => x.playerId === p.id);
            set.run(finished, r?.isWinner ? 1 : 0, (p as any).isBot ? 1 : 0, turns, minutes, r?.stats ? JSON.stringify(r.stats) : null, state.id, p.id);
        }
    }

    /** The latest games; `me` is the key of the one who asks */
    games(memberId: string): { games: StatGame[]; me?: string } {
        const { games, keys } = this.read();
        return { games, me: keys.get(memberId) };
    }

    /** The members, for the home page: those who played with friends first, the best at the top */
    players(memberId: string): HomePlayer[] {
        const { games, keys } = this.read(), blasons = new Blasons(this.db);
        const ranks = new Map(figures(amongFriends(games)).map((f, i) => [f.key, { rank: i, games: f.games, wins: f.wins }]));
        return (this.db.prepare('SELECT id, name FROM members').all() as { id: string; name: string }[])
            .map(m => ({ m, f: ranks.get(keys.get(m.id) ?? '') }))
            .sort((a, b) => (a.f?.rank ?? Infinity) - (b.f?.rank ?? Infinity) || a.m.name.localeCompare(b.m.name, 'fr'))
            .map(({ m, f }) => ({ name: m.name, blason: blasons.of(m.id), games: f?.games ?? 0, wins: f?.wins ?? 0, ...(m.id === memberId && { me: true }) }));
    }

    private read(): { games: StatGame[]; keys: Map<string, string> } {
        const rows = this.db.prepare(`SELECT r.*, m.name AS member_name FROM game_results r LEFT JOIN members m ON m.id = r.player_token
            WHERE r.game_id IN (SELECT game_id FROM game_results GROUP BY game_id ORDER BY MAX(id) DESC LIMIT ${MAX_GAMES}) ORDER BY r.id`).all() as any[];
        const keys = new Map<string, string>();
        const blasons = new Blasons(this.db), arms = new Map<string, Blason | undefined>();
        const armsOf = (id: string) => { if (!arms.has(id)) arms.set(id, blasons.of(id)); return arms.get(id); };
        const byGame = new Map<string, any[]>();
        for (const r of rows) (byGame.get(r.game_id) ?? byGame.set(r.game_id, []).get(r.game_id)!).push(r);
        const games: StatGame[] = [];
        for (const list of byGame.values()) {
            const top = Math.max(...list.map(r => r.vp));
            if (list.length < 2 || (list[0].finished === null ? top < PLAYED_VP : !list[0].finished)) continue;
            games.push({
                at: Date.parse(list[0].created_at.replace(' ', 'T') + 'Z'),
                ...(list[0].turns && { turns: list[0].turns }), ...(list[0].minutes && { minutes: list[0].minutes }),
                players: list.map((r): StatPlayer => {
                    if (!keys.has(r.player_token)) keys.set(r.player_token, `j${keys.size + 1}`);
                    return {
                        key: keys.get(r.player_token)!, name: r.member_name || r.player_name, score: r.vp,
                        won: r.won === null ? r.rank === 1 : !!r.won, bot: r.bot === null ? r.player_token.startsWith('bot') : !!r.bot,
                        ...(r.stats && { stats: JSON.parse(r.stats) }), ...(armsOf(r.player_token) && { blason: armsOf(r.player_token) }),
                    };
                }),
            });
        }
        return { games, keys };
    }
}
