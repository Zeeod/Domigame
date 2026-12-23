/**
 * What the friends keep of their games: the Kingdoms they liked (shared by all, to play again) and the small
 * feats each has done. No ranking.
 */
import type { DatabaseSync } from 'node:sqlite';
import { CardRegistry } from '../shared/cards/index.js';
import { exploitById } from '../shared/exploits.js';

export interface Kingdom {
    cards: string[]; landscapes: string[];
    bane?: string; druidBoons?: string[]; riverboatCard?: string; approachingArmyPile?: string; mouseCard?: string; traitTargets?: Record<string, string>;
}
export interface KeptKingdom extends Kingdom { id: number; name: string; by: string; mine: boolean; at: number }

const MAX_KINGDOMS = 300, MAX_EACH = 60;

/** The Kingdom of a game, as the lobby can set it up again */
export function kingdomOf(state: any): Kingdom {
    const army = state.approachingArmyPile as string | undefined;
    const bane = state.landscapeState?.young_witch_bane?.state?.baneId as string | undefined;
    const traitTargets: Record<string, string> = {};
    for (const [pile, v] of Object.entries<any>(state.supply || {})) for (const t of v?.traits || []) traitTargets[t] = pile;
    return {
        cards: (state.kingdomCards || []).filter((c: string) => c && c !== army && c !== bane),
        landscapes: [...(state.landscapes || [])],
        ...(bane && { bane }), ...(army && { approachingArmyPile: army }),
        ...(state.landscapeState?.druid_boons?.state?.boons?.length === 3 && { druidBoons: [...state.landscapeState.druid_boons.state.boons] }),
        ...(state.riverboatCard && { riverboatCard: state.riverboatCard }),
        ...(state.landscapeState?.way_of_the_mouse?.state?.cardId && { mouseCard: state.landscapeState.way_of_the_mouse.state.cardId }),
        ...(Object.keys(traitTargets).length && { traitTargets }),
    };
}

export class Souvenirs {
    constructor(private db: DatabaseSync, private now: () => number = Date.now) {
        db.exec(`
            CREATE TABLE IF NOT EXISTS kept_kingdoms (
                id INTEGER PRIMARY KEY AUTOINCREMENT, member_id TEXT NOT NULL, member_name TEXT NOT NULL, name TEXT NOT NULL,
                cards_key TEXT NOT NULL UNIQUE, kingdom TEXT NOT NULL, created_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS exploits (
                member_id TEXT NOT NULL, member_name TEXT NOT NULL, exploit TEXT NOT NULL, times INTEGER NOT NULL DEFAULT 1,
                first_at INTEGER NOT NULL, PRIMARY KEY (member_id, exploit)
            );
        `);
    }

    keep(memberId: string, memberName: string, rawName: unknown, k: Kingdom): { success: boolean; error?: string } {
        if (k.cards.length < 5 || k.cards.some(c => !CardRegistry.get(c))) return { success: false, error: 'Ce royaume ne peut pas être gardé.' };
        const key = [...k.cards].sort().join(',') + '|' + [...k.landscapes].sort().join(',');
        const already = this.db.prepare('SELECT member_name FROM kept_kingdoms WHERE cards_key = ?').get(key) as any;
        if (already) return { success: false, error: `Déjà gardé par ${already.member_name}.` };
        const n = (sql: string, ...a: any[]) => (this.db.prepare(sql).get(...a) as any).n as number;
        if (n('SELECT COUNT(*) AS n FROM kept_kingdoms') >= MAX_KINGDOMS || n('SELECT COUNT(*) AS n FROM kept_kingdoms WHERE member_id = ?', memberId) >= MAX_EACH) {
            return { success: false, error: 'Il y a trop de royaumes gardés : retirez-en un d’abord.' };
        }
        const name = String(rawName ?? '').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 40) || 'Royaume sans nom';
        this.db.prepare('INSERT INTO kept_kingdoms (member_id, member_name, name, cards_key, kingdom, created_at) VALUES (?, ?, ?, ?, ?, ?)')
            .run(memberId, memberName, name, key, JSON.stringify(k), this.now());
        return { success: true };
    }

    kingdoms(memberId: string): KeptKingdom[] {
        return (this.db.prepare('SELECT * FROM kept_kingdoms ORDER BY id DESC').all() as any[]).flatMap(r => {
            try {
                return [{ ...JSON.parse(r.kingdom) as Kingdom, id: r.id, name: r.name, by: r.member_name, mine: r.member_id === memberId, at: r.created_at }];
            } catch { return []; }
        });
    }

    /** One's own only (the owner of the game: all) */
    forget(id: unknown, memberId: string, owner: boolean): boolean {
        const r = owner ? this.db.prepare('DELETE FROM kept_kingdoms WHERE id = ?').run(Number(id) || 0)
            : this.db.prepare('DELETE FROM kept_kingdoms WHERE id = ? AND member_id = ?').run(Number(id) || 0, memberId);
        return Number(r.changes) > 0;
    }

    /** Returns true the first time this player does it */
    done(memberId: string, memberName: string, exploit: string): boolean {
        if (!exploitById(exploit)) return false;
        const known = this.db.prepare('SELECT 1 FROM exploits WHERE member_id = ? AND exploit = ?').get(memberId, exploit);
        this.db.prepare(`INSERT INTO exploits (member_id, member_name, exploit, first_at) VALUES (?, ?, ?, ?)
            ON CONFLICT(member_id, exploit) DO UPDATE SET times = times + 1, member_name = excluded.member_name`).run(memberId, memberName, exploit, this.now());
        return !known;
    }

    /** Who has done each, the first ones first */
    exploits(memberId: string): Record<string, { names: string[]; mine: number }> {
        const out: Record<string, { names: string[]; mine: number }> = {};
        for (const r of this.db.prepare('SELECT * FROM exploits ORDER BY first_at').all() as any[]) {
            const e = (out[r.exploit] ??= { names: [], mine: 0 });
            e.names.push(r.member_name);
            if (r.member_id === memberId) e.mine = r.times;
        }
        return out;
    }
}
