/**
 * The voices recorded by the players ("Créer une voix" on a card seen big): the sounds in data/voices-joueurs, the
 * list in the database. A voice changed in the studio is there twice: as it is heard, and as it was said (.brut.wav),
 * for its author alone, who may change it again. Not in data/voices: that folder is a copy of the one made on the PC by tools/sound/voix.
 */
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { DatabaseSync } from 'node:sqlite';
import { CardRegistry } from '../shared/cards/index.js';
import { cleanLook, isPlain, MAX_SOURCE_MS, MAX_VOICE_MS, MAX_VOICE_NAME, RECORDING_RATE, RecordedVoice } from '../shared/voiceRecording.js';
import type { VotedVoice } from '../shared/voiceVote.js';
import type { Member } from './Members.js';
import { weightOf } from './VoiceShelf.js';

export const MAX_PER_PLAYER = 3;
export const MAX_ON_CARD = 20;
const HEADER = 44;

/** The samples of a sound sent by our page (mono, 16 bits, WAV), or null: nothing else is ever written on the disk */
export function samplesOf(b: Buffer, most = MAX_VOICE_MS): Buffer | null {
    if (b.length <= HEADER || b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 16) !== 'WAVEfmt ' || b.toString('latin1', 36, 40) !== 'data') return null;
    if (b.readUInt32LE(16) !== 16 || b.readUInt16LE(20) !== 1 || b.readUInt16LE(22) !== 1 || b.readUInt32LE(24) !== RECORDING_RATE || b.readUInt16LE(34) !== 16) return null;
    const samples = b.subarray(HEADER), ms = samples.length / 2 / RECORDING_RATE * 1000;
    return samples.length % 2 === 0 && b.readUInt32LE(40) === samples.length && ms >= 200 && ms <= most + 100 ? samples : null;
}

function wav(samples: Buffer): Buffer {
    const head = Buffer.alloc(HEADER);
    head.write('RIFF', 0); head.writeUInt32LE(36 + samples.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22);
    head.writeUInt32LE(RECORDING_RATE, 24); head.writeUInt32LE(RECORDING_RATE * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(samples.length, 40);
    return Buffer.concat([head, samples]);
}
const soundOf = (x: unknown, most?: number) => (typeof x === 'string' ? samplesOf(Buffer.from(x, 'base64'), most) : null);

export interface NewVoice { cardId?: unknown; name?: unknown; /** What is heard */ sound?: unknown; /** What was said, and what the studio did to it */ source?: unknown; look?: unknown; /** The voice this one takes the place of */ replaces?: unknown }
type Done = { ok: true; id: string } | { ok: false; error: string };

export class RecordedVoices {
    constructor(private db: DatabaseSync, private folder: string) {
        db.exec('CREATE TABLE IF NOT EXISTS recorded_voices (id TEXT PRIMARY KEY, card_id TEXT NOT NULL, member_id TEXT NOT NULL, name TEXT NOT NULL, author TEXT NOT NULL, ms INTEGER NOT NULL, at INTEGER NOT NULL)');
        if (!(db.prepare('PRAGMA table_info(recorded_voices)').all() as any[]).some(c => c.name === 'look')) db.exec('ALTER TABLE recorded_voices ADD COLUMN look TEXT');
    }
    /** card -> its recorded voices, the oldest first */
    view(me: Member): Record<string, RecordedVoice[]> {
        const r: Record<string, RecordedVoice[]> = {};
        // The name of today, or the one of then when the player left
        for (const v of this.db.prepare('SELECT v.*, COALESCE(m.name, v.author) AS who FROM recorded_voices v LEFT JOIN members m ON m.id = v.member_id ORDER BY v.at, v.rowid').all() as any[])
            (r[v.card_id] ??= []).push({ id: v.id, name: v.name || v.who, by: v.who, ms: Number(v.ms), removable: v.member_id === me.id || me.owner, ...(v.member_id === me.id ? { own: true } : {}), ...(v.look && (v.member_id === me.id || me.owner) ? { look: JSON.parse(v.look) } : {}) });
        return r;
    }
    private mine(me: Member, id: unknown): any {
        return typeof id === 'string' ? this.db.prepare('SELECT * FROM recorded_voices WHERE id = ? AND member_id = ?').get(id, me.id) : undefined;
    }
    /** One's own; the owner of the game: any of them */
    private changeable(me: Member, id: unknown): any {
        return me.owner && typeof id === 'string' ? this.db.prepare('SELECT * FROM recorded_voices WHERE id = ?').get(id) : this.mine(me, id);
    }
    private count = (sql: string, ...p: string[]) => Number((this.db.prepare(`SELECT COUNT(*) AS n FROM recorded_voices WHERE ${sql}`).get(...p) as any).n);
    private title = (name: unknown) => (typeof name === 'string' ? name.replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, MAX_VOICE_NAME).trim() : '');
    private where = (id: string, said = false) => path.join(this.folder, `${id}${said ? '.brut' : ''}.wav`);
    add(me: Member, { cardId, name, sound, source, look: asked, replaces }: NewVoice): Done {
        if (typeof cardId !== 'string' || !CardRegistry.get(cardId)) return { ok: false, error: 'Carte inconnue.' };
        const samples = soundOf(sound), changed = cleanLook(asked), look = changed && !isPlain(changed) ? changed : null;
        const said = look ? soundOf(source, MAX_SOURCE_MS) : null;
        if (!samples || (look && !said)) return { ok: false, error: 'Cet enregistrement n’est pas utilisable.' };
        const old = replaces === undefined ? undefined : this.changeable(me, replaces);
        if (replaces !== undefined && old?.card_id !== cardId) return { ok: false, error: 'Cette voix n’existe plus.' };
        if (!old && !me.owner && this.count('card_id = ? AND member_id = ?', cardId, me.id) >= MAX_PER_PLAYER) return { ok: false, error: `Vous avez déjà ${MAX_PER_PLAYER} voix sur cette carte : supprimez-en une.` };
        if (!old && this.count('card_id = ?', cardId) >= MAX_ON_CARD) return { ok: false, error: 'Cette carte a déjà beaucoup de voix.' };
        const title = this.title(name);
        const id = `j${crypto.randomBytes(8).toString('hex')}`;
        try {
            fs.mkdirSync(this.folder, { recursive: true });
            fs.writeFileSync(this.where(id), wav(samples));
            if (said) fs.writeFileSync(this.where(id, true), wav(said));
        } catch (e) {
            console.error('[VOICES]', e);
            return { ok: false, error: 'Le serveur n’a pas pu garder cette voix.' };
        }
        this.db.prepare('INSERT INTO recorded_voices (id, card_id, member_id, name, author, ms, at, look) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(id, cardId, old?.member_id ?? me.id, title, old?.author ?? me.name, Math.round(samples.length / 2 / RECORDING_RATE * 1000), old ? Number(old.at) : Date.now(), look ? JSON.stringify(look) : null);
        if (old) {
            // Browsers keep a sound for good: a changed voice is a new one, with the ♥ of the old one
            this.db.prepare('UPDATE voice_hearts SET voice = ? WHERE voice = ?').run(id, old.id);
            this.forget(old.id);
        }
        return { ok: true, id };
    }
    /** The same voice on another card */
    copy(me: Member, id: unknown, cardId: unknown): Done {
        const v = this.mine(me, id);
        if (!v) return { ok: false, error: 'Cette voix n’existe plus.' };
        try {
            const read = (said: boolean) => fs.readFileSync(this.where(v.id, said)).toString('base64');
            return this.add(me, { cardId, name: v.name, sound: read(false), source: v.look ? read(true) : undefined, look: v.look ? JSON.parse(v.look) : undefined });
        } catch (e) {
            console.error('[VOICES]', e);
            return { ok: false, error: 'Le serveur n’a pas pu copier cette voix.' };
        }
    }
    /** For the owner (VoiceShelf.ts): each voice with what it weighs, its original included */
    everything(): { id: string; cardId: string; name: string; by: string; ms: number; at: number; bytes: number }[] {
        return (this.db.prepare('SELECT v.*, COALESCE(m.name, v.author) AS who FROM recorded_voices v LEFT JOIN members m ON m.id = v.member_id ORDER BY v.at, v.rowid').all() as any[])
            .map(v => ({ id: v.id, cardId: v.card_id, name: v.name || v.who, by: v.who, ms: Number(v.ms), at: Number(v.at), bytes: weightOf(this.where(v.id)) + weightOf(this.where(v.id, true)) }));
    }
    /** Another name, another card: the sound stays, with its ♥. For the owner of the game (VoiceShelf.ts); null: done */
    change(id: string, name: unknown, cardId: unknown): string | null {
        const v = this.db.prepare('SELECT card_id FROM recorded_voices WHERE id = ?').get(id) as any;
        if (!v) return 'Cette voix n’existe plus.';
        if (typeof cardId !== 'string' || !CardRegistry.get(cardId)) return 'Carte inconnue.';
        if (cardId !== v.card_id && this.count('card_id = ?', cardId) >= MAX_ON_CARD) return 'Cette carte a déjà beaucoup de voix.';
        this.db.prepare('UPDATE recorded_voices SET name = ?, card_id = ? WHERE id = ?').run(this.title(name), cardId, id);
        this.db.prepare('UPDATE voice_hearts SET card_id = ? WHERE voice = ?').run(cardId, id);
        return null;
    }
    forget(id: string) {
        this.db.prepare('DELETE FROM recorded_voices WHERE id = ?').run(id);
        this.db.prepare('DELETE FROM voice_hearts WHERE voice = ?').run(id);
        for (const said of [false, true]) fs.rmSync(this.where(id, said), { force: true });
    }
    /** By the one who recorded it, or by the owner of the game */
    remove(me: Member, id: unknown): boolean {
        if (typeof id !== 'string') return false;
        const v = this.db.prepare('SELECT member_id FROM recorded_voices WHERE id = ?').get(id) as any;
        if (!v || (v.member_id !== me.id && !me.owner)) return false;
        this.forget(id);
        return true;
    }
    about(id: unknown): VotedVoice | null {
        const v = typeof id === 'string' ? this.db.prepare('SELECT v.*, COALESCE(m.name, v.author) AS who FROM recorded_voices v LEFT JOIN members m ON m.id = v.member_id WHERE v.id = ?').get(id) as any : null;
        return v ? { id: v.id, cardId: v.card_id, name: v.name || v.who, by: v.who } : null;
    }
    /** The players of a game voted for it (server/VoiceVote.ts) */
    removeByVote(id: string): void { this.forget(id); }
    file(id: string): string | null {
        return this.db.prepare('SELECT 1 FROM recorded_voices WHERE id = ?').get(id) ? path.resolve(this.where(id)) : null;
    }
    /** What was said, before the studio: for its author, and for the owner of the game */
    said(me: Member, id: string): string | null {
        const v = this.changeable(me, id);
        return v ? path.resolve(this.where(v.id, !!v.look)) : null;
    }
}
