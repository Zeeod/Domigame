/** When the bots speak (their lines: shared/data/personaVoices.ts). Looks at the game after each move, changes nothing in it */
import type { GameState, PlayerState } from '../shared/engine/GameState.js';
import { CardRegistry } from '../shared/cards/index.js';
import { lineOf, type Occasion } from '../shared/data/personaVoices.js';

export interface Said { playerId: string; text: string }

/** Rare enough to stay funny */
const QUIET_MS = 11_000, EACH_QUIET_MS = 40_000;
const CHANCE: Partial<Record<Occasion, number>> = { salut: 1, touche: 0.45, province: 0.7 };

const owns = (p: PlayerState, test: (id: string) => boolean) =>
    [p.hand, p.deck, p.discardPile, p.playArea, p.aside, p.limbo].reduce((n, z) => n + (z || []).filter(c => test(c.id)).length, 0);
const isBig = (id: string) => id === 'province' || id === 'colony';
const attacks = (p?: PlayerState) => Object.entries(p?.playedThisTurn || {}).reduce((n, [id, k]) => n + (CardRegistry.get(id)?.types.includes('ATTACK' as any) ? k : 0), 0);

export class BotTalk {
    private gameId = '';
    private turn = '';
    private attacks = 0;
    private greeted = false;
    private before = new Map<string, { big: number; curses: number }>();
    private lastAt = -Infinity;
    private lastOf = new Map<string, number>();

    constructor(private now: () => number = Date.now, private random: () => number = Math.random) {}

    /** The line to say now, if any: one at a time */
    observe(state: GameState): Said | null {
        // The end is told with the scores, on the page
        if (state.phase === 'PREGAME' || state.phase === 'GAME_OVER') return null;
        const bots = state.players.filter(p => (p as any).isBot);
        if (!bots.length) return null;
        const current = state.players[state.currentPlayerIndex];
        const news: { p: PlayerState; on: Occasion }[] = [];

        const fresh = state.id !== this.gameId;
        if (fresh) {
            this.gameId = state.id;
            this.before.clear();
            this.greeted = state.turnNumber > 1; // a saved game taken up again
            this.turn = '';
        }
        if (!this.greeted) {
            this.greeted = true;
            news.push({ p: bots[Math.floor(this.random() * bots.length)], on: 'salut' });
        }
        const turn = `${state.turnNumber}/${current?.id}/${current?.turnNumber ?? 0}`;
        const n = attacks(current);
        const attacked = turn === this.turn ? n > this.attacks : n > 0 && !fresh;
        this.turn = turn;
        this.attacks = n;
        const targets = bots.filter(b => b.id !== current?.id);
        for (const b of bots) {
            const now = { big: owns(b, isBig), curses: owns(b, id => id === 'curse') };
            const was = this.before.get(b.id);
            this.before.set(b.id, now);
            if (!was) continue;
            if (now.big > was.big) news.push({ p: b, on: 'province' });
            else if (now.curses > was.curses) news.push({ p: b, on: 'touche' });
        }
        if (attacked && targets.length) news.push({ p: targets[Math.floor(this.random() * targets.length)], on: 'touche' });

        for (const { p, on } of news) {
            const t = this.now();
            if (t - this.lastAt < QUIET_MS || t - (this.lastOf.get(p.id) ?? -Infinity) < EACH_QUIET_MS) continue;
            const text = this.random() < (CHANCE[on] ?? 0) ? lineOf(p.name, on) : undefined;
            if (!text) continue;
            this.lastAt = t;
            this.lastOf.set(p.id, t);
            return { playerId: p.id, text };
        }
        return null;
    }
}
