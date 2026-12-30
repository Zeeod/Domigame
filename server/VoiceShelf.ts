/**
 * The owner's view of all the voices kept on the server: the ones the players recorded (RecordedVoices.ts) and the
 * ones that came with the game (data/voices, listed in voices.json).
 */
import fs from 'fs';
import path from 'path';
import type { ShelfVoice, VoiceShelfView } from '../shared/voiceShelf.js';
import type { RecordedVoices } from './RecordedVoices.js';
import type { VoiceHearts } from './VoiceHearts.js';

type Listed = Record<string, { kind: string; voices: { id: string; name: string; ms: number; v: string }[] }>;
export const weightOf = (file: string): number => { try { return fs.statSync(file).size; } catch { return 0; } };

export class VoiceShelf {
    constructor(private folder: string, private recorded: RecordedVoices, private hearts: VoiceHearts) {}
    private list(): Listed {
        try { return JSON.parse(fs.readFileSync(path.join(this.folder, 'voices.json'), 'utf8')); } catch { return {}; }
    }
    private file = (cardId: string, id: string) => path.join(this.folder, `${cardId}_${id}.mp3`);
    view(): VoiceShelfView {
        const loved = this.hearts.view('').all, hearts = (cardId: string, id: string) => loved[cardId]?.[id] ?? 0;
        const made: ShelfVoice[] = Object.entries(this.list()).flatMap(([cardId, c]) => c.voices.map(v =>
            ({ key: `${cardId}/${v.id}`, id: v.id, cardId, name: v.name, ms: v.ms, bytes: weightOf(this.file(cardId, v.id)), hearts: hearts(cardId, v.id) })));
        const players: ShelfVoice[] = this.recorded.everything().map(v => ({ ...v, key: v.id, hearts: hearts(v.cardId, v.id) }));
        let free: number | null = null;
        try { const d = fs.statfsSync(path.dirname(this.folder)); free = d.bavail * d.bsize; } catch { /* not known on this disk */ }
        return { voices: [...players, ...made], free };
    }
    private write(list: Listed) {
        // Whole or not at all
        const to = path.join(this.folder, 'voices.json');
        fs.writeFileSync(`${to}.tmp`, JSON.stringify(list, null, 1));
        fs.renameSync(`${to}.tmp`, to);
    }
    /** Another name, or another card for the voice of a player; null: done */
    change(key: unknown, name: unknown, cardId: unknown): string | null {
        if (typeof key !== 'string') return 'Cette voix n’existe plus.';
        if (!key.includes('/')) return this.recorded.change(key, name, cardId);
        const [card, id] = key.split('/'), list = this.list(), v = Object.hasOwn(list, card) ? list[card].voices.find(x => x.id === id) : undefined;
        const title = typeof name === 'string' ? name.replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 40).trim() : '';
        if (!v) return 'Cette voix n’existe plus.';
        if (!title) return 'Il faut un nom.';
        v.name = title;
        this.write(list);
        return null;
    }
    /** For everybody and for good. How many are gone */
    remove(keys: unknown): number {
        if (!Array.isArray(keys)) return 0;
        const asked = new Set(keys.filter(k => typeof k === 'string')), list = this.list(), gone: [string, string][] = [];
        let n = 0;
        for (const v of this.recorded.everything()) if (asked.has(v.id)) { this.recorded.forget(v.id); n++; }
        for (const [cardId, c] of Object.entries(list)) {
            const out = c.voices.filter(v => asked.has(`${cardId}/${v.id}`));
            if (!out.length) continue;
            gone.push(...out.map(v => [cardId, v.id] as [string, string]));
            c.voices = c.voices.filter(v => !out.includes(v));
            if (!c.voices.length) delete list[cardId];
        }
        if (gone.length) {
            // The list first: no page asks for a sound that is gone
            this.write(list);
            for (const [cardId, id] of gone) { fs.rmSync(this.file(cardId, id), { force: true }); this.hearts.forget(cardId, id); n++; }
        }
        return n;
    }
}
