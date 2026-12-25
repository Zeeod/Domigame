/** The coat of arms each player has chosen */
import type { DatabaseSync } from 'node:sqlite';
import { readBlason, type Blason } from '../shared/blason.js';

export class Blasons {
    constructor(private db: DatabaseSync) {
        db.exec('CREATE TABLE IF NOT EXISTS member_blasons (member_id TEXT PRIMARY KEY, blason TEXT NOT NULL)');
    }
    /** How many different feats the player has done */
    feats(memberId: string): number {
        const known = this.db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'exploits'").get();
        return known ? Number((this.db.prepare('SELECT COUNT(*) AS n FROM exploits WHERE member_id = ?').get(memberId) as any).n) : 0;
    }
    of(memberId: string): Blason | undefined {
        const r = this.db.prepare('SELECT blason FROM member_blasons WHERE member_id = ?').get(memberId) as any;
        try { return r ? readBlason(JSON.parse(r.blason), Infinity) ?? undefined : undefined; } catch { return undefined; }
    }
    choose(memberId: string, raw: unknown): Blason | null {
        const b = readBlason(raw, this.feats(memberId));
        if (b) this.db.prepare('INSERT INTO member_blasons (member_id, blason) VALUES (?, ?) ON CONFLICT(member_id) DO UPDATE SET blason = excluded.blason').run(memberId, JSON.stringify(b));
        return b;
    }
    /** Back to the one of their name */
    forget(memberId: string) { this.db.prepare('DELETE FROM member_blasons WHERE member_id = ?').run(memberId); }
}
