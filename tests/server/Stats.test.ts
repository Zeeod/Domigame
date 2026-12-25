/** Figures of the players, and the lives of the bots' historical figures. */
import { describe, it, expect } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { Stats } from '../../server/Stats.js';
import { amongFriends, figures, records } from '../../shared/stats.js';
import { HISTORICAL_PERSONAS } from '../../shared/data/historicalPersonas.js';
import { PERSONA_LIVES, lifeOf } from '../../shared/data/personaLives.js';

function base() {
    const db = new DatabaseSync(':memory:');
    db.exec(`CREATE TABLE members (id TEXT, name TEXT);
        CREATE TABLE game_results (id INTEGER PRIMARY KEY AUTOINCREMENT, game_id TEXT, player_token TEXT, player_name TEXT, vp INTEGER, rank INTEGER, created_at TEXT, UNIQUE(game_id, player_token));
        INSERT INTO members VALUES ('p_a', 'Alice'), ('p_b', 'Bruno');`);
    const add = (game: string, day: number, ...list: [string, string, number][]) => list.forEach(([t, n, vp], i) =>
        db.prepare('INSERT INTO game_results (game_id, player_token, player_name, vp, rank, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(game, t, n, vp, i + 1, `2026-12-0${day} 20:00:00`));
    return { db, add };
}

describe('Statistiques', () => {
    it('compte les anciennes parties, sans celles qui n’ont pas été jouées, et cache les identifiants', () => {
        const { db, add } = base();
        add('g1', 1, ['p_a', 'Ancien nom', 40], ['p_b', 'Bruno', 30]);
        add('g2', 2, ['p_b', 'Bruno', 3], ['p_a', 'Alice', 3]);
        add('g3', 3, ['p_a', 'Alice', 20], ['bot_1', 'Clovis Ier', 10]);
        const { games, me } = new Stats(db).games('p_a');
        expect(games.length).toBe(2);
        expect(JSON.stringify(games)).not.toMatch(/p_a|bot_1/);
        expect(amongFriends(games).length).toBe(1);
        const [alice] = figures(games);
        expect(alice).toMatchObject({ key: me, name: 'Alice', games: 2, wins: 2, rate: 100, average: 30, best: 40, streak: 2 });
        expect(alice.versus).toMatchObject([{ name: 'Bruno', games: 1, won: 1, lost: 0 }]);
        expect(records(games).find(r => r.title === 'Plus large victoire')).toMatchObject({ who: 'Alice', value: '10 PV d’avance' });
    });

    it('classe les membres pour l’accueil, avec ceux qui n’ont pas encore joué, sans les bots ni les identifiants', () => {
        const { db, add } = base();
        db.exec("INSERT INTO members VALUES ('p_c', 'Chloé')");
        add('g1', 1, ['p_b', 'Bruno', 40], ['p_a', 'Alice', 30]);
        add('g2', 2, ['p_c', 'Chloé', 40], ['bot_1', 'Clovis Ier', 10]);
        const players = new Stats(db).players('p_a');
        expect(players).toMatchObject([{ name: 'Bruno', games: 1, wins: 1 }, { name: 'Alice', games: 1, wins: 0, me: true }, { name: 'Chloé', games: 0, wins: 0 }]);
        expect(JSON.stringify(players)).not.toMatch(/p_a|p_b|p_c|bot_1/);
    });

    it('complète une partie finie, et ignore une partie arrêtée', () => {
        const { db, add } = base();
        const stats = new Stats(db);
        const state = (id: string, phase: string): any => ({ id, phase, players: [{ id: 'p_a', turnNumber: 12 }, { id: 'p_b', turnNumber: 11 }],
            gameResults: phase === 'GAME_OVER' ? [{ playerId: 'p_a', isWinner: false }, { playerId: 'p_b', isWinner: true, stats: { bought: 9, actions: 20, attacks: 2, bestTurnVp: 12, favorite: { cardId: 'village', count: 7 } } }] : [] });
        // Same score: the one who took fewer turns wins, whatever the order kept
        add('g1', 1, ['p_a', 'Alice', 30], ['p_b', 'Bruno', 30]);
        stats.complete(state('g1', 'GAME_OVER'), 42);
        add('g2', 2, ['p_a', 'Alice', 30], ['p_b', 'Bruno', 10]);
        stats.complete(state('g2', 'ACTION'), 10);
        const { games } = new Stats(db).games('p_b');
        expect(games.length).toBe(1);
        expect(games[0]).toMatchObject({ turns: 12, minutes: 42 });
        expect(figures(games)[0]).toMatchObject({ name: 'Bruno', wins: 1, bestTurn: 12, actions: 20, cards: [{ cardId: 'village', count: 7 }] });
        expect(new Stats(db).games('inconnu').me).toBeUndefined();
    });
});

describe('Personnages des bots', () => {
    it('ont tous leur vie racontée', () => {
        for (const p of HISTORICAL_PERSONAS) {
            const life = lifeOf(p.name);
            expect(life, p.name).toBeDefined();
            expect(life!.dates.length, p.name).toBeGreaterThanOrEqual(4);
            expect(life!.facts.length, p.name).toBeGreaterThanOrEqual(3);
        }
        expect(Object.keys(PERSONA_LIVES).length).toBe(HISTORICAL_PERSONAS.length);
    });
});
