/** The three or four moments that decided a finished game, for the short film shown at its end */
import { GameState } from './GameState.js';
import type { LogEntry } from '../types/Log.js';
import { CardRegistry } from '../cards/index.js';

export interface Highlight {
    kind: 'premiere' | 'coup' | 'tempete' | 'attaque' | 'tete' | 'final';
    playerId: string;
    /** That player's turn number */
    turn: number;
    /** The cards of the scene, the main one first */
    cards: string[];
    /** VP won, Actions played, VP lost by the victim… */
    value: number;
    victimId?: string;
    /** Everyone's score just after */
    scores: Record<string, number>;
}

const isBig = (id: string) => id === 'province' || id === 'colony';
const has = (id: string, type: string) => !!CardRegistry.get(id)?.types.includes(type as any);

interface Turn { playerId: string; turn: number; plays: string[]; buys: string[]; before: Record<string, number>; after: Record<string, number> }

function turnsOf(state: GameState, logs: LogEntry[]): Turn[] {
    const history = state.scoreHistory || [];
    const turns: Turn[] = [];
    for (const l of logs) {
        const p = l.payload as any;
        if ((l.type as string) === 'TURN_START' && l.playerId) {
            const n = turns.length, last = history[history.length - 1] ?? {};
            turns.push({ playerId: l.playerId, turn: p?.index ?? 0, plays: [], buys: [], before: history[n] ?? last, after: history[n + 1] ?? last });
        } else {
            const now = turns[turns.length - 1];
            if (!now || !p?.cardId || l.playerId !== now.playerId) continue;
            if (l.type === 'PLAY_CARD') now.plays.push(p.cardId);
            if (l.type === 'BUY_CARD') now.buys.push(p.cardId);
        }
    }
    return turns;
}

/** Most frequent first */
const byCount = (ids: string[]) => [...new Set(ids)].sort((a, b) => ids.filter(x => x === b).length - ids.filter(x => x === a).length);
const byCost = (ids: string[]) => [...new Set(ids)].sort((a, b) => (CardRegistry.get(b)?.cost ?? 0) - (CardRegistry.get(a)?.cost ?? 0));

export function highlights(state: GameState, logs: LogEntry[]): Highlight[] {
    const turns = turnsOf(state, logs);
    if (turns.length < 6) return [];
    const ids = state.players.map(p => p.id);
    const found: { i: number; h: Highlight; weight: number }[] = [];
    const add = (i: number, kind: Highlight['kind'], weight: number, cards: string[], value: number, victimId?: string) => {
        const t = turns[i];
        found.push({ i, weight, h: { kind, playerId: t.playerId, turn: t.turn, cards: cards.slice(0, 3), value, ...(victimId && { victimId }), scores: t.after } });
    };
    const gain = (t: Turn) => (t.after[t.playerId] ?? 0) - (t.before[t.playerId] ?? 0);
    const actions = (t: Turn) => t.plays.filter(c => has(c, 'ACTION'));
    /** The first turn with the highest value */
    const top = (f: (t: Turn, i: number) => number) => turns.reduce((b, t, i) => { const v = f(t, i); return v > b.v ? { i, v } : b; }, { i: -1, v: 0 });

    // The winner goes ahead for good
    const winner = state.winnerId;
    if (winner) {
        const ahead = (s: Record<string, number>) => ids.every(id => id === winner || (s[winner] ?? 0) > (s[id] ?? 0));
        let i = turns.length - 1;
        while (i >= 0 && ahead(turns[i].before)) i--;
        if (i >= 3 && i < turns.length && ahead(turns[i].after)) {
            const t = turns[i];
            add(i, 'tete', 5, t.playerId === winner ? byCost(t.buys) : [], (t.after[winner] ?? 0) - Math.max(...ids.filter(id => id !== winner).map(id => t.after[id] ?? 0)));
            found[found.length - 1].h.playerId = winner;
        }
    }
    const first = turns.findIndex(t => t.buys.some(isBig));
    if (first >= 0) add(first, 'premiere', 2, turns[first].buys.filter(isBig), turns[first].turn);
    const best = top(gain);
    if (best.v > 6) add(best.i, 'coup', 4, byCost(turns[best.i].buys), best.v);
    const storm = top(t => actions(t).length);
    if (storm.v >= 5) add(storm.i, 'tempete', 3, byCount(actions(turns[storm.i])), storm.v);
    // Points lost by someone else during the turn
    let victim = '';
    const hit = top(t => {
        let worst = 0;
        if (!t.plays.some(c => has(c, 'ATTACK'))) return 0;
        for (const id of ids) if (id !== t.playerId) worst = Math.max(worst, (t.before[id] ?? 0) - (t.after[id] ?? 0));
        return worst;
    });
    if (hit.i >= 0) {
        const t = turns[hit.i];
        victim = ids.find(id => id !== t.playerId && (t.before[id] ?? 0) - (t.after[id] ?? 0) === hit.v) ?? '';
        add(hit.i, 'attaque', 3.5, byCount(t.plays.filter(c => has(c, 'ATTACK'))), hit.v, victim);
    }
    const end = turns.length - 1;
    if (turns[end].buys.length) add(end, 'final', 1, byCost(turns[end].buys), gain(turns[end]));

    // One scene per turn, the four strongest, told in order
    const kept: typeof found = [];
    for (const f of found.sort((a, b) => b.weight - a.weight)) if (kept.length < 4 && !kept.some(k => k.i === f.i)) kept.push(f);
    return kept.sort((a, b) => a.i - b.i).map(k => k.h);
}
