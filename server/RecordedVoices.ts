/**
 * The voices recorded by the players ("Créer une voix" on a card seen big): the sounds in data/voices-joueurs, the
 * list in the database. Not in data/voices: that folder is a copy of the one made on the PC by tools/sound/voix.
 */
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { DatabaseSync } from 'node:sqlite';
import { CardRegistry } from '../shared/cards/index.js';
import { MAX_RECORDING_MS, MAX_VOICE_NAME, RECORDING_RATE, RecordedVoice } from '../shared/voiceRecording.js';
import type { Member } from './Members.js';

export const MAX_PER_PLAYER = 3;
export const MAX_ON_CARD = 20;
const HEADER = 44;

/** The samples of a sound sent by our page (mono, 16 bits, WAV), or null: nothing else is ever written on the disk */
export function samplesOf(b: Buffer): Buffer | null {
    if (b.length <= HEADER || b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 16) !== 'WAVEfmt ' || b.toString('latin1', 36, 40) !== 'data') return null;
    if (b.readUInt32LE(16) !== 16 || b.readUInt16LE(20) !== 1 || b.readUInt16LE(22) !== 1 || b.readUInt32LE(24) !== RECORDING_RATE || b.readUInt16LE(34) !== 16) return null;
    const samples = b.subarray(HEADER), ms = samples.length / 2 / RECORDING_RATE * 1000;
    return samples.length % 2 === 0 && b.readUInt32LE(40) === samples.length && ms >= 200 && ms <= MAX_RECORDING_MS + 100 ? samples : null;
}

type Done = { ok: true; id: string } | { ok: false; error: string };

export class RecordedVoices {
    constructor(private db: DatabaseSync, private folder: string) {
        db.exec('CREATE TABLE IF NOT EXISTS recorded_voices (id TEXT PRIMARY KEY, card_id TEXT NOT NULL, member_id TEXT NOT NULL, name TEXT NOT NULL, author TEXT NOT NULL, ms INTEGER NOT NULL, at INTEGER NOT NULL)');
    }
    /** card -> its recorded voices, the oldest first */
    view(me: Member): Record<string, RecordedVoice[]> {
        const r: Record<string, RecordedVoice[]> = {};
        // The name of today, or the one of then when the player left
        for (const v of this.db.prepare('SELECT v.*, COALESCE(m.name, v.author) AS who FROM recorded_voices v LEFT JOIN members m ON m.id = v.member_id ORDER BY v.at, v.rowid').all() as any[])
            (r[v.card_id] ??= []).push({ id: v.id, name: v.name || v.who, by: v.who, ms: Number(v.ms), removable: v.member_id === me.id || me.owner });
        return r;
    }
    add(me: Member, cardId: unknown, name: unknown, sound: unknown): Done {
        if (typeof cardId !== 'string' || !CardRegistry.get(cardId)) return { ok: false, error: 'Carte inconnue.' };
        const samples = typeof sound === 'string' ? samplesOf(Buffer.from(sound, 'base64')) : null;
        if (!samples) return { ok: false, error: 'Cet enregistrement n’est pas utilisable.' };
        const count = (sql: string, ...p: string[]) => Number((this.db.prepare(`SELECT COUNT(*) AS n FROM recorded_voices WHERE ${sql}`).get(...p) as any).n);
        if (count('card_id = ? AND member_id = ?', cardId, me.id) >= MAX_PER_PLAYER) return { ok: false, error: `Vous avez déjà ${MAX_PER_PLAYER} voix sur cette carte : supprimez-en une.` };
        if (count('card_id = ?', cardId) >= MAX_ON_CARD) return { ok: false, error: 'Cette carte a déjà beaucoup de voix.' };
        const title = typeof name === 'string' ? name.replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, MAX_VOICE_NAME).trim() : '';
        const id = `j${crypto.randomBytes(8).toString('hex')}`;
        const head = Buffer.alloc(HEADER);
        head.write('RIFF', 0); head.writeUInt32LE(36 + samples.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22);
        head.writeUInt32LE(RECORDING_RATE, 24); head.writeUInt32LE(RECORDING_RATE * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(samples.length, 40);
        try {
            fs.mkdirSync(this.folder, { recursive: true });
            fs.writeFileSync(path.join(this.folder, `${id}.wav`), Buffer.concat([head, samples]));
        } catch (e) {
            console.error('[VOICES]', e);
            return { ok: false, error: 'Le serveur n’a pas pu garder cette voix.' };
        }
        this.db.prepare('INSERT INTO recorded_voices VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, cardId, me.id, title, me.name, Math.round(samples.length / 2 / RECORDING_RATE * 1000), Date.now());
        return { ok: true, id };
    }
    /** By the one who recorded it, or by the owner of the game */
    remove(me: Member, id: unknown): boolean {
        if (typeof id !== 'string') return false;
        const v = this.db.prepare('SELECT member_id FROM recorded_voices WHERE id = ?').get(id) as any;
        if (!v || (v.member_id !== me.id && !me.owner)) return false;
        this.db.prepare('DELETE FROM recorded_voices WHERE id = ?').run(id);
        this.db.prepare('DELETE FROM voice_hearts WHERE voice = ?').run(id);
        fs.rmSync(path.join(this.folder, `${id}.wav`), { force: true });
        return true;
    }
    file(id: string): string | null {
        return this.db.prepare('SELECT 1 FROM recorded_voices WHERE id = ?').get(id) ? path.resolve(this.folder, `${id}.wav`) : null;
    }
}
