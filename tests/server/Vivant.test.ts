/** Bots that speak, the film of the game, coats of arms and the challenge of the week */
import { describe, it, expect } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { BotTalk } from '../../server/BotTalk.js';
import { Blasons } from '../../server/Blasons.js';
import { Souvenirs } from '../../server/Souvenirs.js';
import { Challenge, weekOf } from '../../server/Challenge.js';
import { GameRoomV2 } from '../../server/GameRoomV2.js';
import { highlights } from '../../shared/engine/Highlights.js';
import { createGameState, createPlayerState } from '../../shared/engine/GameState.js';
import { createCardInstance } from '../../shared/engine/CardInstance.js';
import { HISTORICAL_PERSONAS } from '../../shared/data/historicalPersonas.js';
import { lineOf, OCCASIONS, voicesKnown } from '../../shared/data/personaVoices.js';
import { blasonFor, readBlason } from '../../shared/blason.js';
import { CardRegistry } from '../../shared/cards/index.js';
import { dayProgress, weatherOf } from '../../client/fx/day.js';
import { villageOf } from '../../client/fx/village.js';

const game = () => {
    const s = createGameState('g');
    s.players = [createPlayerState('a', 'Alice', '#f00'), createPlayerState('bot_1', 'Louis XI', '#00f')];
    (s.players[1] as any).isBot = true;
    s.phase = 'ACTION'; s.turnNumber = 1;
    return s;
};

describe('Bots qui parlent', () => {
    it('chaque personnage a toutes ses répliques, et aucune n’est de trop', () => {
        for (const p of HISTORICAL_PERSONAS) for (const o of OCCASIONS) expect(lineOf(p.name, o), `${p.name} ${o}`).toBeTruthy();
        expect(voicesKnown().length).toBe(HISTORICAL_PERSONAS.length);
    });
    it('salue, réagit à une attaque et à une Province, sans bavarder', () => {
        let t = 0;
        const talk = new BotTalk(() => t, () => 0), s = game();
        expect(talk.observe(s)).toEqual({ playerId: 'bot_1', text: lineOf('Louis XI', 'salut') });
        expect(talk.observe(s)).toBeNull();
        s.players[0].playedThisTurn = { militia: 1 };
        expect(talk.observe(s)).toBeNull(); // too soon
        t = 60_000;
        s.players[0].playedThisTurn = { militia: 2 };
        expect(talk.observe(s)?.text).toBe(lineOf('Louis XI', 'touche'));
        expect(talk.observe(s)).toBeNull();
        t = 120_000;
        s.players[1].discardPile.push(createCardInstance('province'));
        expect(talk.observe(s)?.text).toBe(lineOf('Louis XI', 'province'));
    });
});

describe('Film de la partie', () => {
    it('garde au plus quatre moments, un par tour, dans l’ordre', () => {
        const s = game(), logs: any[] = [];
        s.scoreHistory = [{ a: 3, bot_1: 3 }];
        const turn = (id: string, n: number, plays: string[], buys: string[], a: number, b: number) => {
            logs.push({ type: 'TURN_START', playerId: id, payload: { index: n } });
            for (const c of plays) logs.push({ type: 'PLAY_CARD', playerId: id, payload: { cardId: c } });
            for (const c of buys) logs.push({ type: 'BUY_CARD', playerId: id, payload: { cardId: c } });
            s.scoreHistory!.push({ a, bot_1: b });
        };
        turn('a', 1, [], ['silver'], 3, 3); turn('bot_1', 1, [], ['witch'], 3, 3);
        turn('a', 2, [], ['village'], 3, 3); turn('bot_1', 2, ['witch'], ['province'], 2, 9);
        turn('a', 3, ['village', 'village', 'smithy', 'village', 'festival'], ['province', 'province'], 14, 9);
        turn('bot_1', 3, [], ['duchy'], 14, 12); turn('a', 4, [], ['province'], 20, 12);
        s.winnerId = 'a';
        const h = highlights(s, logs);
        expect(h.map(x => [x.kind, x.playerId, x.turn])).toEqual([['attaque', 'bot_1', 2], ['tete', 'a', 3], ['final', 'a', 4]]);
        expect(h[0]).toMatchObject({ cards: ['witch'], victimId: 'a', value: 1 });
        expect(h[1]).toMatchObject({ cards: ['province'], value: 5 });
    });
    it('rien pour une partie trop courte', () => expect(highlights(game(), [])).toEqual([]));
});

describe('Blasons', () => {
    it('toujours le même pour un nom ; les ornements se gagnent', () => {
        expect(blasonFor('Alice')).toEqual(blasonFor('Alice'));
        const db = new DatabaseSync(':memory:'), b = new Blasons(db), mine = { ...blasonFor('Alice'), ornament: 'ruban' };
        expect(readBlason(blasonFor('Bruno'), 0)).toBeTruthy();
        expect(b.choose('a', mine)).toBeNull();
        new Souvenirs(db).done('a', 'Alice', 'tornade');
        expect(b.choose('a', mine)).toEqual(mine);
        expect(b.of('a')).toEqual(mine);
        expect(b.choose('a', { ...mine, symbol: 'constructor' })).toBeNull();
        expect(b.of('b')).toBeUndefined();
    });
    it('ceux d’avant ne changent pas ; les nouveaux choix sont vérifiés', () => {
        expect(['Tom', 'Alice', 'Bruno'].map(blasonFor)).toEqual([{"partition":"bordure","c1":"gueules","c2":"sinople","symbol":"corbeau","metal":"or","ornament":"aucun"},{"partition":"parti","c1":"pourpre","c2":"gueules","symbol":"arbre","metal":"or","ornament":"aucun"},{"partition":"bordure","c1":"azur","c2":"sable","symbol":"soleil","metal":"or","ornament":"aucun"}]);
        const old = blasonFor('Alice');
        expect(readBlason({ ...old, shape: 'ecu', layout: 'un', rim: 'or', finish: 'satin' }, 0)).toEqual(old);
        const rich = { ...old, partition: 'ondes', symbol: 'chat', c1: 'nuit', shape: 'rond', layout: 'seme', rim: 'fer', finish: 'damas' };
        expect(readBlason(rich, 0)).toEqual(rich);
        expect(readBlason({ ...old, shape: '<svg>' }, 0)).toBeNull();
    });
});

describe('Défi de la semaine', () => {
    it('le même royaume toute la semaine, un autre ensuite', () => {
        let now = Date.UTC(2026, 11, 24, 12);
        expect(weekOf(now)).toBe('2026-12-21');
        expect(weekOf(Date.UTC(2026, 11, 27, 23, 59))).toBe('2026-12-21');
        const k = new Challenge(new DatabaseSync(':memory:'), () => now).kingdom();
        const other = new Challenge(new DatabaseSync(':memory:'), () => now);
        expect(other.kingdom()).toEqual(k);
        expect(new Set(k.cards).size).toBe(10);
        now += 7 * 86_400_000;
        expect(other.kingdom().cards).not.toEqual(k.cards);
        for (let i = 0; i < 40; i++) { // never a card that would change from one player to the next
            now += 7 * 86_400_000;
            const w = other.kingdom();
            expect(w.cards.length).toBe(10);
            for (const c of [...w.cards, ...w.landscapes]) expect(CardRegistry.get(c)?.types.includes('LIAISON' as any)).toBe(false);
        }
    });
    it('garde le meilleur essai de chacun', () => {
        const db = new DatabaseSync(':memory:');
        db.exec('CREATE TABLE members (id TEXT, name TEXT)');
        const c = new Challenge(db);
        const play = (id: string, gid: string, me: number, bot: number, turns: number) => c.record({
            id: gid, phase: 'GAME_OVER', challenge: 'w', players: [{ id }, { id: 'bot_1', isBot: true }],
            gameResults: [{ playerId: id, name: id, score: me, isWinner: me > bot, turns }, { playerId: 'bot_1', name: 'B', score: bot, isWinner: bot > me, turns }],
        } as any);
        play('a', '1', 20, 30, 15); play('a', '1', 20, 30, 15); play('a', '2', 40, 30, 15); play('a', '3', 31, 30, 10); play('b', '4', 40, 20, 18);
        expect(c.ranking('w', 'a').map(r => [r.name, r.me, r.won, r.margin, r.tries])).toEqual([['b', false, true, 20, 1], ['a', true, true, 10, 3]]);
    });
    it('se joue seul contre un bot, le joueur en premier, sans retour en arrière', () => {
        const io: any = { to: () => ({ emit: () => undefined }), emit: () => undefined, sockets: { sockets: new Map() } };
        const room = new GameRoomV2(io, 'defi_' + Math.random());
        room.addPlayer({ id: 's1', join: () => undefined, emit: () => undefined } as any, 'Alice', '#f00', 'p1');
        room.startChallenge();
        const s = (room as any).gameState;
        expect(s.challenge).toBe(weekOf(Date.now()));
        expect(s.players.map((p: any) => !!p.isBot)).toEqual([false, true]);
        expect(room.handleRewindRequest('s1', 'x').error).toMatch(/défi/);
    });
});

describe('Le royaume et le temps', () => {
    it('grandit avec les cartes, et la nuit tombe avec les Provinces', () => {
        expect(villageOf({ copper: 7, estate: 3 })).toMatchObject({ houses: 1, farms: 3, castle: 0 });
        expect(villageOf({ province: 2, colony: 1, smithy: 1, church: 1, village: 4 })).toMatchObject({ castle: 4, forge: 1, church: 1, houses: 4 });
        const sup = (n: number) => ({ province: { count: n }, silver: { count: 40 } });
        expect(dayProgress(sup(8), 1, 2)).toBe(0);
        expect(dayProgress(sup(4), 8, 2)).toBe(0.5);
        expect(dayProgress(sup(0), 12, 2)).toBe(1);
        expect(weatherOf('x', 0)).toBe(weatherOf('x', 0));
    });
});
