import type { Blason } from './blason.js';

/** Figures of the players, worked out from the finished games. The server sends the games, the page counts */
export interface StatPlayer {
    /** The coat of arms chosen (shared/blason.ts) */
    blason?: Blason;
    /** Same key for the same player in every game (never the real identifier) */
    key: string; name: string; score: number; won: boolean; bot: boolean;
    stats?: { bought: number; actions: number; attacks: number; bestTurnVp: number; favorite?: { cardId: string; count: number } };
}
export interface StatGame { at: number; turns?: number; minutes?: number; players: StatPlayer[] }

/** A member on the home page */
export interface HomePlayer { name: string; blason?: Blason; games: number; wins: number; me?: boolean }

export interface PlayerFigures {
    key: string; name: string; blason?: Blason; games: number; wins: number; rate: number; average: number; best: number; bestTurn: number;
    /** Wins in a row: now, and the longest */
    streak: number; bestStreak: number;
    actions: number; attacks: number; minutes: number;
    cards: { cardId: string; count: number }[];
    /** Against each other player: games together, won by the one, won by the other */
    versus: { key: string; name: string; games: number; won: number; lost: number }[];
    /** The latest first */
    last: { at: number; score: number; won: boolean; against: string[] }[];
}

export const amongFriends = (games: StatGame[]) => games.filter(g => g.players.filter(p => !p.bot).length > 1);

/** The most wins first, then the best rate, then the best average */
export function figures(games: StatGame[]): PlayerFigures[] {
    const all = new Map<string, PlayerFigures & { total: number }>();
    for (const g of [...games].sort((a, b) => a.at - b.at)) {
        for (const p of g.players) {
            if (p.bot) continue;
            let f = all.get(p.key);
            if (!f) all.set(p.key, f = { key: p.key, name: p.name, games: 0, wins: 0, rate: 0, average: 0, best: -Infinity, bestTurn: 0, streak: 0, bestStreak: 0, actions: 0, attacks: 0, minutes: 0, cards: [], versus: [], last: [], total: 0 });
            f.name = p.name;
            f.blason = p.blason;
            f.games++;
            f.total += p.score;
            f.best = Math.max(f.best, p.score);
            if (p.won) f.wins++;
            f.streak = p.won ? f.streak + 1 : 0;
            f.bestStreak = Math.max(f.bestStreak, f.streak);
            f.minutes += g.minutes ?? 0;
            if (p.stats) {
                f.bestTurn = Math.max(f.bestTurn, p.stats.bestTurnVp);
                f.actions += p.stats.actions;
                f.attacks += p.stats.attacks;
                const fav = p.stats.favorite;
                if (fav) {
                    const c = f.cards.find(x => x.cardId === fav.cardId);
                    if (c) c.count += fav.count; else f.cards.push({ ...fav });
                }
            }
            for (const o of g.players) {
                if (o === p || o.bot) continue;
                let v = f.versus.find(x => x.key === o.key);
                if (!v) f.versus.push(v = { key: o.key, name: o.name, games: 0, won: 0, lost: 0 });
                v.name = o.name;
                v.games++;
                if (p.won && !o.won) v.won++;
                if (o.won && !p.won) v.lost++;
            }
            f.last.unshift({ at: g.at, score: p.score, won: p.won, against: g.players.filter(o => o !== p).map(o => o.name) });
        }
    }
    return [...all.values()].map(({ total, ...f }) => ({
        ...f, rate: Math.round(f.wins / f.games * 100), average: Math.round(total / f.games * 10) / 10,
        cards: f.cards.sort((a, b) => b.count - a.count).slice(0, 5), versus: f.versus.sort((a, b) => b.games - a.games), last: f.last.slice(0, 10),
    })).sort((a, b) => b.wins - a.wins || b.rate - a.rate || b.average - a.average);
}

export interface GameRecord { icon: string; title: string; who: string; value: string; at: number }

/** The records of the table (players only, not the bots) */
export function records(games: StatGame[]): GameRecord[] {
    const out: GameRecord[] = [];
    const best = <T,>(list: T[], value: (x: T) => number | undefined, show: (x: T, n: number) => Omit<GameRecord, 'at'> & { at: number }, least = false) => {
        let top: T | undefined, n = 0;
        for (const x of list) {
            const v = value(x);
            if (v === undefined || !Number.isFinite(v)) continue;
            if (top === undefined || (least ? v < n : v > n)) { top = x; n = v; }
        }
        if (top !== undefined && (n > 0 || least)) out.push(show(top, n));
    };
    const played = games.flatMap(g => g.players.filter(p => !p.bot).map(p => ({ g, p })));
    const lead = (g: StatGame, p: StatPlayer) => (p.won && g.players.length > 1 ? p.score - Math.max(...g.players.filter(o => o !== p).map(o => o.score)) : undefined);
    const names = (g: StatGame) => g.players.map(p => p.name).join(', ');
    best(played, x => x.p.score, (x, n) => ({ icon: '👑', title: 'Meilleur score', who: x.p.name, value: `${n} PV`, at: x.g.at }));
    best(played, x => lead(x.g, x.p), (x, n) => ({ icon: '🏆', title: 'Plus large victoire', who: x.p.name, value: `${n} PV d’avance`, at: x.g.at }));
    best(played, x => x.p.stats?.bestTurnVp, (x, n) => ({ icon: '⚡', title: 'Meilleur tour', who: x.p.name, value: `+${n} PV`, at: x.g.at }));
    best(played, x => x.p.stats?.actions, (x, n) => ({ icon: '🎭', title: 'Le plus d’Actions jouées', who: x.p.name, value: `${n} en une partie`, at: x.g.at }));
    best(played, x => x.p.stats?.attacks, (x, n) => ({ icon: '⚔️', title: 'Le plus agressif', who: x.p.name, value: `${n} Attaque${n > 1 ? 's' : ''} en une partie`, at: x.g.at }));
    best(played.filter(x => x.p.won), x => x.g.turns, (x, n) => ({ icon: '🏇', title: 'Victoire la plus rapide', who: x.p.name, value: `${n} tours`, at: x.g.at }), true);
    best(games, g => g.minutes, (g, n) => ({ icon: '🕰️', title: 'Partie la plus longue', who: names(g), value: n >= 60 ? `${Math.floor(n / 60)} h ${String(n % 60).padStart(2, '0')}` : `${n} min`, at: g.at }));
    return out;
}
