import { describe, expect, it, vi } from 'vitest';
import { RAID_EVERY, RAID_LOOT, RAID_START } from '../../shared/village.js';
import { GameRoomV2 } from '../../server/GameRoomV2.js';
import { Village } from '../../client/village/engine.js';

describe('Les villages de la salle', () => {
    const sent: any[] = [], io: any = { to: (id: string) => ({ emit: (e: string, d: any) => sent.push([id, e, d]) }), sockets: { sockets: new Map() } };
    const room = new GameRoomV2(io, 'villages_' + Math.random());
    for (const [s, n] of [['s1', 'Alice'], ['s2', 'Bob']]) room.addPlayer({ id: s, join: () => undefined, emit: () => undefined } as any, n, '#f00', 'p_' + s);
    const shot = new Village(1).shot();
    it('rien avant la partie, puis chacun voit ceux des autres', () => {
        room.keepVillage('s1', shot);
        expect(room.seeVillages('s1')).toEqual({});
        (room as any).isStarted = true; (room as any).gameState = { players: [{ id: 'p_s1' }, { id: 'p_s2' }] };
        room.keepVillage('s1', shot); room.keepVillage('s1', { faux: 1 }); room.keepVillage('inconnu', shot);
        expect(room.seeVillages('s2')).toEqual({ p_s1: shot });
        expect(room.seeVillages('inconnu')).toBeNull();
    });
    it('un cadeau va à la bonne personne, sans abus', () => {
        expect(room.giveToVillage('s1', 'p_s2', 'wood').error).toMatch(/Bob/);
        room.keepVillage('s2', shot);
        sent.length = 0;
        expect(room.giveToVillage('s1', 'p_s2', 'wood')).toEqual({ success: true });
        expect(sent).toEqual([['s2', 'village_gift', { from: 'Alice', gift: 'wood' }]]);
        expect(room.giveToVillage('s1', 'p_s1', 'wood').success).toBe(false);
        expect(room.giveToVillage('s1', 'p_s2', 'or').success).toBe(false);
        for (let i = 0; i < 3; i++) room.giveToVillage('s1', 'p_s2', 'pig');
        expect(room.giveToVillage('s1', 'p_s2', 'pig').error).toMatch(/Doucement/);
    });
    it('un raid : rarement, avec une carte qu’on a, et jamais deux de suite chez le même', () => {
        vi.useFakeTimers();
        try {
            const a = new Village(1);
            a.cards({ bandit: 1 });
            room.keepVillage('s1', a.shot());
            sent.length = 0;
            expect(room.raidVillage('s1', 'p_s2', 'bandit').wait).toBeGreaterThan(0);
            vi.advanceTimersByTime(RAID_START * 1000);
            expect(room.raidVillage('s1', 'p_s2', 'witch').success).toBe(false);
            expect(room.raidVillage('s1', 'p_s2', 'toString').success).toBe(false);
            expect(room.raidVillage('s1', 'p_s1', 'bandit').success).toBe(false);
            expect(room.raidVillage('s1', 'p_s2', 'bandit')).toEqual({ success: true });
            const id = sent[0][2].id;
            expect(sent).toEqual([['s2', 'village_raid', { id, from: 'Alice', card: 'bandit' }]]);
            // Only the raided one tells the end, once, and never more than the limit
            room.endRaid('s1', id, { of: 'wood', n: 4 });
            room.endRaid('s2', id, { of: 'wood', n: 900 });
            room.endRaid('s2', id, { of: 'wood', n: 4 });
            expect(sent.slice(1)).toEqual([['s1', 'village_raid_over', { from: 'Bob', card: 'bandit', loot: { of: 'wood', n: RAID_LOOT } }]]);
            expect(room.raidVillage('s1', 'p_s2', 'bandit').wait).toBe(RAID_EVERY);
            vi.advanceTimersByTime(RAID_EVERY * 1000);
            expect(room.raidVillage('s1', 'p_s2', 'bandit').success).toBe(true);
            room.endRaid('s2', id + 1, { of: 'or', n: 3 });
            expect(sent.at(-1)[2].loot).toBeNull();
        } finally { vi.useRealTimers(); }
    });
    it('une partie sérieuse n’a pas de villages', () => {
        const other = new GameRoomV2(io, 'serieuse_' + Math.random());
        other.addPlayer({ id: 's1', join: () => undefined, emit: () => undefined } as any, 'Alice', '#f00', 'p_s1');
        other.updateSetup('s1', { village: false } as any);
        expect((other as any).config.village).toBe(false);
        (other as any).isStarted = true; (other as any).gameState = { players: [{ id: 'p_s1' }] };
        other.keepVillage('s1', shot);
        expect(other.seeVillages('s1')).toEqual({});
    });
});
