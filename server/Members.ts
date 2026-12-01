/**
 * Who may play: the members (friends of the owner), without passwords.
 *  - A device is recognised by a secret cookie; only its hash is kept here.
 *  - Nobody becomes a member without an invitation. Every member can make some.
 *  - A name belongs to one member. The id of a member is public (the other players see it) and opens nothing.
 *  - The links (invitations, "link another device") are secrets too: only their hash is kept.
 */
import crypto from 'crypto';
import type { DatabaseSync } from 'node:sqlite';

export interface Member { id: string; name: string; owner: boolean }
export interface MemberInfo extends Member { invitedBy: string | null; createdAt: number; lastSeen: number; devices: number }
export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

const DAY = 24 * 60 * 60 * 1000;
export const INVITE_MS = 7 * DAY, INVITE_USES = 5, DEVICE_LINK_MS = 15 * 60 * 1000;
/** What the owner gives to a friend who lost access to their name: longer, it is sent by message */
export const RETURN_LINK_MS = 2 * DAY;
const MAX_INVITES = 10, MAX_DEVICES = 12, MAX_MEMBERS = 200;
const SEEN_EVERY = 10 * 60 * 1000;

const sha = (s: string) => crypto.createHash('sha256').update(s).digest('hex');
const secret = (bytes: number) => crypto.randomBytes(bytes).toString('base64url');
const fail = (error: string) => ({ ok: false as const, error });
const done = <T>(value: T) => ({ ok: true as const, value });

/** "  Élodie " and "elodie" are the same name */
export const nameKey = (name: string) => name.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

export function cleanName(raw: unknown): string | null {
    // Letters, digits, spaces and simple signs only: no invisible characters to imitate someone's name
    const name = String(raw ?? '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} ._'’-]/gu, '').replace(/\s+/g, ' ').trim();
    return name.length >= 2 && name.length <= 20 && nameKey(name).length >= 2 ? name : null;
}

export class Members {
    constructor(private db: DatabaseSync, private now: () => number = Date.now) {
        const first = !db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'members'").get();
        db.exec(`
            CREATE TABLE IF NOT EXISTS members (
                id TEXT PRIMARY KEY, name TEXT NOT NULL, name_key TEXT NOT NULL UNIQUE, owner INTEGER NOT NULL DEFAULT 0,
                invited_by TEXT, created_at INTEGER NOT NULL, last_seen INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS member_devices (
                token_hash TEXT PRIMARY KEY, member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
                created_at INTEGER NOT NULL, last_seen INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS member_links (
                code_hash TEXT PRIMARY KEY, kind TEXT NOT NULL, member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
                created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, uses_left INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS legacy_players (token TEXT PRIMARY KEY, used INTEGER NOT NULL DEFAULT 0);
        `);
        // Those who played before there were members come in with what their browser remembers, once
        // (a snapshot: the ids written afterwards are public and must open nothing)
        if (first && db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'players'").get()) {
            db.exec('INSERT OR IGNORE INTO legacy_players (token) SELECT token FROM players');
        }
    }

    private get<T = any>(sql: string, ...args: any[]): T | undefined { return this.db.prepare(sql).get(...args) as T | undefined; }
    private run(sql: string, ...args: any[]) { return this.db.prepare(sql).run(...args); }
    private asMember(row: any): Member { return { id: row.id, name: row.name, owner: !!row.owner }; }
    private transaction<T>(f: () => Result<T>): Result<T> {
        this.db.exec('BEGIN');
        try {
            const r = f();
            this.db.exec(r.ok ? 'COMMIT' : 'ROLLBACK');
            return r;
        } catch (e) {
            this.db.exec('ROLLBACK');
            throw e;
        }
    }

    // ------------------------------------------------------------------ Who is it

    byToken(token: string | undefined): Member | null {
        if (!token || token.length > 200) return null;
        const hash = sha(token);
        const row = this.get('SELECT m.*, d.last_seen AS seen FROM member_devices d JOIN members m ON m.id = d.member_id WHERE d.token_hash = ?', hash);
        if (!row) return null;
        if (this.now() - row.seen > SEEN_EVERY) {
            this.run('UPDATE member_devices SET last_seen = ? WHERE token_hash = ?', this.now(), hash);
            this.run('UPDATE members SET last_seen = ? WHERE id = ?', this.now(), row.id);
        }
        return this.asMember(row);
    }

    byId(id: string): Member | null {
        const row = this.get('SELECT * FROM members WHERE id = ?', id);
        return row ? this.asMember(row) : null;
    }

    /** A new secret for this device */
    private addDevice(memberId: string): string {
        const token = secret(32);
        this.run('INSERT INTO member_devices (token_hash, member_id, created_at, last_seen) VALUES (?, ?, ?, ?)', sha(token), memberId, this.now(), this.now());
        // The oldest devices are forgotten
        this.run(`DELETE FROM member_devices WHERE member_id = ? AND token_hash NOT IN
            (SELECT token_hash FROM member_devices WHERE member_id = ? ORDER BY last_seen DESC, rowid DESC LIMIT ${MAX_DEVICES})`, memberId, memberId);
        return token;
    }

    forgetDevice(token: string) { this.run('DELETE FROM member_devices WHERE token_hash = ?', sha(token)); }

    // ------------------------------------------------------------------ Coming in

    private create(rawName: unknown, id: string, invitedBy: string | null, owner = false): Result<{ member: Member; token: string }> {
        const name = cleanName(rawName);
        if (!name) return fail('Choisissez un nom de 2 à 20 caractères.');
        if (this.get('SELECT 1 FROM members WHERE name_key = ?', nameKey(name))) return fail('Ce nom est déjà pris. Si c’est le vôtre, utilisez « Relier un autre appareil » sur l’autre appareil.');
        if ((this.get('SELECT COUNT(*) AS n FROM members')!.n as number) >= MAX_MEMBERS) return fail('Il y a trop de joueurs inscrits.');
        this.run('INSERT INTO members (id, name, name_key, owner, invited_by, created_at, last_seen) VALUES (?, ?, ?, ?, ?, ?, ?)',
            id, name, nameKey(name), owner ? 1 : 0, invitedBy, this.now(), this.now());
        return done({ member: { id, name, owner }, token: this.addDevice(id) });
    }

    private newId() { return `p_${secret(12)}`; }

    enterWithInvite(code: string, name: unknown) {
        return this.transaction(() => {
            const link = this.link(code, 'invite');
            if (!link) return fail('Cette invitation n’est plus valable. Demandez-en une autre.');
            const r = this.create(name, this.newId(), link.member_id);
            if (r.ok) this.useLink(link);
            return r;
        });
    }

    /** Someone who played before: their saved games stay theirs */
    enterAsLegacy(legacyToken: string, name: unknown) {
        return this.transaction(() => {
            if (!this.canEnterAsLegacy(legacyToken)) return fail('Demandez une invitation à un ami qui joue déjà.');
            const r = this.create(name, legacyToken, null);
            if (r.ok) this.run('UPDATE legacy_players SET used = 1 WHERE token = ?', legacyToken);
            return r;
        });
    }

    canEnterAsLegacy(legacyToken: unknown): boolean {
        return typeof legacyToken === 'string' && !!this.get('SELECT 1 FROM legacy_players WHERE token = ? AND used = 0', legacyToken);
    }

    /** With the key written on the server's disk */
    enterAsOwner(name: unknown) { return this.transaction(() => this.create(name, this.newId(), null, true)); }
    makeOwner(id: string) { this.run('UPDATE members SET owner = 1 WHERE id = ?', id); }

    enterWithDeviceLink(code: string): Result<{ member: Member; token: string }> {
        return this.transaction(() => {
            const link = this.link(code, 'device');
            const member = link && this.byId(link.member_id);
            if (!link || !member) return fail('Ce lien n’est plus valable. Demandez-en un autre.');
            this.useLink(link);
            return done({ member, token: this.addDevice(member.id) });
        });
    }

    // ------------------------------------------------------------------ Links

    private link(code: unknown, kind: 'invite' | 'device'): any {
        if (typeof code !== 'string' || !code || code.length > 100) return undefined;
        return this.get('SELECT * FROM member_links WHERE code_hash = ? AND kind = ? AND expires_at > ? AND uses_left > 0', sha(code), kind, this.now());
    }

    private useLink(link: any) {
        if (link.uses_left <= 1) this.run('DELETE FROM member_links WHERE code_hash = ?', link.code_hash);
        else this.run('UPDATE member_links SET uses_left = uses_left - 1 WHERE code_hash = ?', link.code_hash);
    }

    private newLink(kind: 'invite' | 'device', memberId: string, ms: number, uses: number): string {
        const code = secret(18);
        this.run('DELETE FROM member_links WHERE expires_at <= ?', this.now());
        this.run('INSERT INTO member_links (code_hash, kind, member_id, created_at, expires_at, uses_left) VALUES (?, ?, ?, ?, ?, ?)',
            sha(code), kind, memberId, this.now(), this.now() + ms, uses);
        // Only the latest ones stay valid: 10 invitations, one device link
        this.run(`DELETE FROM member_links WHERE member_id = ? AND kind = ? AND code_hash NOT IN
            (SELECT code_hash FROM member_links WHERE member_id = ? AND kind = ? ORDER BY created_at DESC, rowid DESC LIMIT ${kind === 'invite' ? MAX_INVITES : 1})`,
            memberId, kind, memberId, kind);
        return code;
    }

    invite(memberId: string) { return this.newLink('invite', memberId, INVITE_MS, INVITE_USES); }
    deviceLink(memberId: string, ms = DEVICE_LINK_MS) { return this.newLink('device', memberId, ms, 1); }
    /** Who made this invitation (shown to the guest), or null when it is not valid any more */
    inviteFrom(code: unknown): string | null {
        const link = this.link(code, 'invite');
        return link ? this.byId(link.member_id)?.name ?? null : null;
    }
    deviceOf(code: unknown): string | null {
        const link = this.link(code, 'device');
        return link ? this.byId(link.member_id)?.name ?? null : null;
    }

    // ------------------------------------------------------------------ Members

    rename(id: string, raw: unknown): Result<Member> {
        const name = cleanName(raw);
        if (!name) return fail('Choisissez un nom de 2 à 20 caractères.');
        if (this.get('SELECT 1 FROM members WHERE name_key = ? AND id <> ?', nameKey(name), id)) return fail('Ce nom est déjà pris.');
        this.run('UPDATE members SET name = ?, name_key = ? WHERE id = ?', name, nameKey(name), id);
        return done(this.byId(id)!);
    }

    list(): MemberInfo[] {
        return (this.db.prepare(`SELECT m.*, i.name AS inviter, (SELECT COUNT(*) FROM member_devices d WHERE d.member_id = m.id) AS devices
            FROM members m LEFT JOIN members i ON i.id = m.invited_by ORDER BY m.last_seen DESC`).all() as any[])
            .map(r => ({ ...this.asMember(r), invitedBy: r.inviter ?? null, createdAt: r.created_at, lastSeen: r.last_seen, devices: r.devices }));
    }

    remove(id: string): boolean { return this.run('DELETE FROM members WHERE id = ? AND owner = 0', id).changes > 0; }
    cancelInvites(): number { return Number(this.run("DELETE FROM member_links WHERE kind = 'invite'").changes); }
}
