/**
 * The challenge of the week: the same Kingdom for everyone, alone against a bot, with its own small ranking.
 * A new one each Monday (UTC). It is kept in the database the first time it is asked for, so that an update of
 * the game in the middle of the week does not change it.
 */
import type { DatabaseSync } from 'node:sqlite';
import type { GameState } from '../shared/engine/GameState.js';
import { CardRegistry } from '../shared/cards/index.js';
import { SupplyGenerator } from '../shared/engine/SupplyGenerator.js';
import { Blasons } from './Blasons.js';

const DAY = 86_400_000;
/** They draw something more at random when the game is set up: the Kingdom would not be the same for all */
const UNEVEN = ['young_witch', 'black_market', 'riverboat', 'druid', 'ferryman', 'way_of_the_mouse', 'approaching_army'];

export interface ChallengeKingdom { cards: string[]; landscapes: string[] }
export interface ChallengeRow { name: string; me: boolean; won: boolean; margin: number; score: number; turns: number; tries: number; blason?: unknown }

/** Monday 0:00 UTC of that week, as 2026-12-21 */
export const weekOf = (at: number): string => new Date(at - ((new Date(at).getUTCDay() + 6) % 7) * DAY).toISOString().slice(0, 10);

export class Challenge {
    constructor(private db: DatabaseSync, private now: () => number = Date.now) {
        db.exec(`
            CREATE TABLE IF NOT EXISTS challenges (week TEXT PRIMARY KEY, kingdom TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS challenge_results (
                week TEXT NOT NULL, member_id TEXT NOT NULL, member_name TEXT NOT NULL, won INTEGER NOT NULL, margin INTEGER NOT NULL,
                score INTEGER NOT NULL, turns INTEGER NOT NULL, tries INTEGER NOT NULL DEFAULT 1, game_id TEXT NOT NULL, PRIMARY KEY (week, member_id)
            );
        `);
    }

    week(): string { return weekOf(this.now()); }

    kingdom(week = this.week()): ChallengeKingdom {
        const kept = this.db.prepare('SELECT kingdom FROM challenges WHERE week = ?').get(week) as any;
        if (kept) {
            const k = JSON.parse(kept.kingdom) as ChallengeKingdom;
            if ([...k.cards, ...k.landscapes].every(c => CardRegistry.get(c))) return k;
        }
        const seed = `defi-${week}`;
        // A Liaison would bring an Ally chosen at random
        const uneven = [...UNEVEN, ...CardRegistry.getKingdomCandidates().filter(id => CardRegistry.get(id)?.types.includes('LIAISON' as any))];
        const cards = SupplyGenerator.generate({ seed, count: 10, excludeCards: uneven });
        const kind = ['event', 'project', 'landmark', ''][Math.floor(Date.parse(week) / (7 * DAY)) % 4];
        const landscapes = kind ? SupplyGenerator.getLandscapes({ seed, landscapeInstructions: [`random:${kind}`], excludeCards: uneven, kingdomCardIds: cards }) : [];
        const k = { cards, landscapes };
        this.db.prepare('INSERT INTO challenges (week, kingdom) VALUES (?, ?) ON CONFLICT(week) DO UPDATE SET kingdom = excluded.kingdom').run(week, JSON.stringify(k));
        return k;
    }

    /** A finished challenge game: only the best try of each player counts */
    record(state: GameState): void {
        const week = state.challenge;
        if (!week || state.phase !== 'GAME_OVER') return;
        const me = state.gameResults?.find(r => !(state.players.find(p => p.id === r.playerId) as any)?.isBot);
        const bot = state.gameResults?.find(r => r !== me);
        if (!me || !bot) return;
        const won = me.isWinner ? 1 : 0, margin = me.score - bot.score, turns = me.turns ?? 0;
        const old = this.db.prepare('SELECT * FROM challenge_results WHERE week = ? AND member_id = ?').get(week, me.playerId) as any;
        if (old?.game_id === state.id) return;
        const better = !old || won - old.won || margin - old.margin || old.turns - turns;
        if (!old) {
            this.db.prepare('INSERT INTO challenge_results (week, member_id, member_name, won, margin, score, turns, game_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
                .run(week, me.playerId, me.name, won, margin, me.score, turns, state.id);
        } else if (Number(better) > 0) {
            this.db.prepare('UPDATE challenge_results SET member_name = ?, won = ?, margin = ?, score = ?, turns = ?, tries = tries + 1, game_id = ? WHERE week = ? AND member_id = ?')
                .run(me.name, won, margin, me.score, turns, state.id, week, me.playerId);
        } else {
            this.db.prepare('UPDATE challenge_results SET tries = tries + 1, game_id = ? WHERE week = ? AND member_id = ?').run(state.id, week, me.playerId);
        }
    }

    ranking(week: string, memberId: string): ChallengeRow[] {
        const blasons = new Blasons(this.db);
        return (this.db.prepare(`SELECT r.*, m.name AS now_name FROM challenge_results r LEFT JOIN members m ON m.id = r.member_id
            WHERE week = ? ORDER BY won DESC, margin DESC, turns, r.rowid`).all(week) as any[]).map(r => ({
            name: r.now_name || r.member_name, me: r.member_id === memberId, won: !!r.won, margin: r.margin, score: r.score, turns: r.turns, tries: r.tries, blason: blasons.of(r.member_id),
        }));
    }

    /** What the window of the challenge shows */
    view(memberId: string) {
        const week = this.week(), start = Date.parse(week);
        const last = weekOf(start - DAY);
        return { week, endsAt: start + 7 * DAY, ...this.kingdom(week), ranking: this.ranking(week, memberId), lastWinner: this.ranking(last, memberId).find(r => r.won)?.name };
    }
}
