/** The ♥ of the players on the voices of the cards (data/voices): one per member, card and voice */
import type { DatabaseSync } from 'node:sqlite';
import { CardRegistry } from '../shared/cards/index.js';

export interface Hearts {
    /** card -> the voices this player likes */
    mine: Record<string, string[]>;
    /** card -> voice -> how many players like it */
    all: Record<string, Record<string, number>>;
}
const MAX_PER_CARD = 12;

export class VoiceHearts {
    constructor(private db: DatabaseSync) {
        db.exec('CREATE TABLE IF NOT EXISTS voice_hearts (member_id TEXT NOT NULL, card_id TEXT NOT NULL, voice TEXT NOT NULL, PRIMARY KEY (member_id, card_id, voice))');
    }
    view(memberId: string): Hearts {
        const r: Hearts = { mine: {}, all: {} };
        for (const h of this.db.prepare('SELECT card_id, voice, COUNT(*) AS n, MAX(member_id = ?) AS mine FROM voice_hearts GROUP BY card_id, voice').all(memberId) as any[]) {
            (r.all[h.card_id] ??= {})[h.voice] = Number(h.n);
            if (h.mine) (r.mine[h.card_id] ??= []).push(h.voice);
        }
        return r;
    }
    forget(cardId: string, voice: string) { this.db.prepare('DELETE FROM voice_hearts WHERE card_id = ? AND voice = ?').run(cardId, voice); }
    set(memberId: string, cardId: unknown, voice: unknown, on: unknown): boolean {
        if (typeof cardId !== 'string' || !CardRegistry.get(cardId) || typeof voice !== 'string' || !/^[a-z0-9_]{1,30}$/.test(voice)) return false;
        if (!on) this.db.prepare('DELETE FROM voice_hearts WHERE member_id = ? AND card_id = ? AND voice = ?').run(memberId, cardId, voice);
        else {
            const n = Number((this.db.prepare('SELECT COUNT(*) AS n FROM voice_hearts WHERE member_id = ? AND card_id = ?').get(memberId, cardId) as any).n);
            if (n >= MAX_PER_CARD) return false;
            this.db.prepare('INSERT OR IGNORE INTO voice_hearts VALUES (?, ?, ?)').run(memberId, cardId, voice);
        }
        return true;
    }
}
