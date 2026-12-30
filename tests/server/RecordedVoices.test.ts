import { afterEach, describe, expect, it } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { createServer } from 'http';
import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { Members } from '../../server/Members';
import { COOKIE, createApi } from '../../server/Api';
import { VoiceHearts } from '../../server/VoiceHearts';
import { VoiceShelf } from '../../server/VoiceShelf';
import { MAX_PER_PLAYER, RecordedVoices } from '../../server/RecordedVoices';
import { tidy, toWav } from '../../client/utils/recording';
import { cleanLook, PLAIN, RECORDING_RATE } from '../../shared/voiceRecording';
import { shift } from '../../client/utils/voiceShift';
import { clipsOf, isUntouched, newClip, recordMore } from '../../client/fx/voiceStudio';

const speech = (seconds: number, level = 0.3) => Float32Array.from({ length: seconds * RECORDING_RATE }, (_, i) => Math.sin(i / 20) * level);
const open: (() => void)[] = [];
afterEach(() => { for (const f of open.splice(0)) f(); });

async function server() {
    const db = new DatabaseSync(':memory:'), folder = fs.mkdtempSync(path.join(os.tmpdir(), 'voix-'));
    const members = new Members(db), told = { n: 0 };
    const enter = (r: ReturnType<Members['enterAsOwner']>) => { if (!r.ok) throw new Error(r.error); return r.value; };
    const tom = enter(members.enterAsOwner('Tom'));
    const friend = (n: string) => enter(members.enterWithInvite(members.invite(tom.member.id), n));
    const hearts = new VoiceHearts(db), recorded = new RecordedVoices(db, folder), made = fs.mkdtempSync(path.join(os.tmpdir(), 'voix-jeu-'));
    const app = express();
    app.use('/api', createApi({ members, ownerKey: 'la-cle-de-l-essai', perMinute: 1000, voiceHearts: hearts, recordedVoices: recorded, voiceShelf: new VoiceShelf(made, recorded, hearts), onVoices: () => { told.n++; } }));
    const http = createServer(app);
    await new Promise<void>(r => http.listen(0, r));
    open.push(() => { http.close(); http.closeAllConnections(); fs.rmSync(folder, { recursive: true, force: true }); fs.rmSync(made, { recursive: true, force: true }); });
    const call = (p: string, token?: string, body?: unknown) => fetch(`http://localhost:${(http.address() as any).port}/api${p}`, {
        method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(token ? { Cookie: `${COOKIE}=${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined,
    });
    return { tom, friend, call, folder, made, told };
}

describe('Les voix enregistrées par les joueurs', () => {
    it('sont tout de suite à tout le monde, avec le ♥ de leur auteur', async () => {
        const { friend, call, told } = await server();
        const lea = friend('Léa'), max = friend('Max'), sound = toWav(speech(2));
        const { id } = await (await call('/voices/record', lea.token, { cardId: 'copper', name: '  Le   pirate ', sound })).json();
        expect(told.n).toBe(1);
        const seen = await (await call('/voices', max.token)).json();
        expect(seen.recorded).toEqual({ copper: [{ id, name: 'Le pirate', by: 'Léa', ms: 2000, removable: false }] });
        expect(seen.all).toEqual({ copper: { [id]: 1 } });
        const heard = await call(`/voices/recorded/${id}`, max.token);
        expect(heard.headers.get('cache-control')).toContain('private');
        expect(Buffer.from(await heard.arrayBuffer()).toString('base64')).toBe(sound);
        expect((await call(`/voices/recorded/${id}`)).status).toBe(401);
        expect((await call('/voices/recorded/..%2F..%2Fdominion.db', max.token)).status).toBe(404);
    });

    it('sont supprimées par leur auteur ou par le propriétaire, avec leurs ♥', async () => {
        const { tom, friend, call, folder } = await server();
        const lea = friend('Léa'), max = friend('Max');
        for (const by of [lea, tom]) {
            const { id } = await (await call('/voices/record', lea.token, { cardId: 'witch', sound: toWav(speech(1)) })).json();
            expect((await call('/voices/remove', max.token, { id })).status).toBe(400);
            expect(fs.readdirSync(folder)).toHaveLength(1);
            expect(await (await call('/voices/remove', by.token, { id })).json()).toEqual({ mine: {}, all: {}, recorded: {} });
            expect(fs.readdirSync(folder)).toHaveLength(0);
        }
    });

    it('sont toutes montrées au propriétaire, avec leur poids, et lui seul en supprime plusieurs', async () => {
        const { tom, friend, call, folder, made, told } = await server();
        const lea = friend('Léa'), sound = toWav(speech(1)), size = Buffer.from(sound, 'base64').length;
        const voice = (id: string) => ({ id, name: id, ms: 1000, v: 'a' });
        fs.writeFileSync(path.join(made, 'voices.json'), JSON.stringify({ witch: { kind: 'voix', voices: [voice('novice'), voice('vieille')] }, village: { kind: 'lieu', voices: [voice('place')] } }));
        for (const f of ['witch_novice', 'witch_vieille', 'village_place']) fs.writeFileSync(path.join(made, `${f}.mp3`), 'x'.repeat(500));
        await call('/voices/heart', lea.token, { cardId: 'witch', voice: 'novice', on: true });
        const { id } = await (await call('/voices/record', lea.token, { cardId: 'copper', name: 'Le pirate', sound, source: sound, look: { ...PLAIN, pitch: 3 } })).json();
        expect((await call('/voices/shelf')).status).toBe(401);
        expect((await call('/voices/shelf', lea.token)).status).toBe(403);
        expect((await call('/voices/shelf/remove', lea.token, { keys: [id] })).status).toBe(403);
        const seen = await (await call('/voices/shelf', tom.token)).json();
        expect(seen.free).toBeGreaterThan(0);
        // With its original
        expect(seen.voices[0]).toMatchObject({ key: id, cardId: 'copper', name: 'Le pirate', by: 'Léa', bytes: 2 * size, hearts: 1 });
        expect(seen.voices.slice(1).map((v: any) => [v.key, v.bytes, v.hearts])).toEqual([['witch/novice', 500, 1], ['witch/vieille', 500, 0], ['village/place', 500, 0]]);

        expect((await call('/voices/shelf/remove', tom.token, { keys: ['../dominion', 'witch/../x', 4] })).status).toBe(400);
        expect(fs.readdirSync(made)).toHaveLength(4);
        const before = told.n, left = await (await call('/voices/shelf/remove', tom.token, { keys: [id, 'witch/novice', 'village/place'] })).json();
        expect(told.n).toBe(before + 1);
        expect(left.voices.map((v: any) => v.key)).toEqual(['witch/vieille']);
        expect(fs.readdirSync(folder)).toEqual([]);
        expect(fs.readdirSync(made).sort()).toEqual(['voices.json', 'witch_vieille.mp3']);
        expect(Object.keys(JSON.parse(fs.readFileSync(path.join(made, 'voices.json'), 'utf8')))).toEqual(['witch']);
        expect((await (await call('/voices', lea.token)).json()).all).toEqual({});
    });

    it('le propriétaire renomme, déplace et retouche celles des autres, qui restent à leur auteur', async () => {
        const { tom, friend, call, made } = await server();
        const lea = friend('Léa'), max = friend('Max'), sound = toWav(speech(1)), look = { ...PLAIN, pitch: 3 };
        fs.writeFileSync(path.join(made, 'voices.json'), JSON.stringify({ witch: { kind: 'voix', voices: [{ id: 'novice', name: 'La novice', ms: 900, v: 'a' }] } }));
        const { id } = await (await call('/voices/record', lea.token, { cardId: 'copper', name: 'Le pirate', sound, source: sound, look })).json();
        const change = (token: string, body: unknown) => call('/voices/shelf/change', token, body);
        expect((await change(max.token, { key: id, name: 'Non', cardId: 'copper' })).status).toBe(403);
        expect((await change(tom.token, { key: id, name: 'Oui', cardId: 'inconnue' })).status).toBe(400);
        const moved = await (await change(tom.token, { key: id, name: ' La  reine ', cardId: 'silver' })).json();
        expect(moved.voices[0]).toMatchObject({ key: id, cardId: 'silver', name: 'La reine', by: 'Léa', hearts: 1 });
        expect((await (await change(tom.token, { key: 'witch/novice', name: 'La jeune' })).json()).voices[1].name).toBe('La jeune');
        expect((await change(tom.token, { key: 'witch/novice', name: ' ' })).status).toBe(400);

        // In the studio: its original, then another sound in its place
        expect((await call(`/voices/recorded/${id}/original`, max.token)).status).toBe(404);
        expect((await call(`/voices/recorded/${id}/original`, tom.token)).status).toBe(200);
        expect((await (await call('/voices', tom.token)).json()).recorded.silver[0].look.pitch).toBe(3);
        expect((await (await call('/voices', max.token)).json()).recorded.silver[0].look).toBeUndefined();
        expect((await call('/voices/record', max.token, { cardId: 'silver', sound, replaces: id })).status).toBe(400);
        const next = await (await call('/voices/record', tom.token, { cardId: 'silver', name: 'La reine', sound: toWav(speech(2)), replaces: id })).json();
        expect(next.recorded.silver).toEqual([{ id: next.id, name: 'La reine', by: 'Léa', ms: 2000, removable: true }]);
        expect((await (await call('/voices', lea.token)).json()).recorded.silver[0].own).toBe(true);
        expect(next.all).toEqual({ silver: { [next.id]: 1 } });
    });

    it('refusent les inconnus, ce qui n’est pas un enregistrement, et l’excès', async () => {
        const { tom, friend, call, folder } = await server();
        const lea = friend('Léa'), sound = toWav(speech(1)), stereo = Buffer.from(sound, 'base64');
        stereo.writeUInt16LE(2, 22);
        expect((await call('/voices/record', undefined, { cardId: 'witch', sound })).status).toBe(401);
        for (const body of [{ cardId: 'nope', sound }, { cardId: 'witch' }, { cardId: 'witch', sound: Buffer.from('<html>').toString('base64') }, { cardId: 'witch', sound: stereo.toString('base64') },
            { cardId: 'witch', sound: toWav(speech(15.5)) }, { cardId: 'witch', sound: toWav(speech(0.1)) }]) expect((await call('/voices/record', tom.token, body)).status).toBe(400);
        expect((await call('/voices/record', tom.token, { cardId: 'witch', sound: 'A'.repeat(2_900_000) })).status).toBe(413);
        expect(fs.readdirSync(folder)).toHaveLength(0);
        for (let i = 0; i <= MAX_PER_PLAYER; i++) expect((await call('/voices/record', lea.token, { cardId: 'witch', sound })).status).toBe(i < MAX_PER_PLAYER ? 200 : 400);
        // The owner of the game is not limited
        for (let i = 0; i <= MAX_PER_PLAYER; i++) expect((await call('/voices/record', tom.token, { cardId: 'witch', sound })).status).toBe(200);
    });

    it('gardent l’original et les réglages pour leur auteur (et le propriétaire du jeu), qui peut les retoucher sans perdre les ♥', async () => {
        const { friend, call, folder } = await server();
        const lea = friend('Léa'), max = friend('Max'), source = toWav(speech(1)), look = { ...PLAIN, character: 'geant', pitch: -6, noises: [{ id: 'cloche', at: 1.2 }] };
        const { id } = await (await call('/voices/record', lea.token, { cardId: 'witch', name: 'Géant', sound: toWav(speech(2)), source, look })).json();
        expect(fs.readdirSync(folder)).toHaveLength(2);
        await call('/voices/heart', max.token, { cardId: 'witch', voice: id, on: true });
        expect((await (await call('/voices', lea.token)).json()).recorded.witch[0]).toMatchObject({ own: true, look });
        const other = (await (await call('/voices', max.token)).json()).recorded.witch[0];
        expect(other.look ?? other.own).toBeUndefined();
        expect(Buffer.from(await (await call(`/voices/recorded/${id}/original`, lea.token)).arrayBuffer()).toString('base64')).toBe(source);
        expect((await call(`/voices/recorded/${id}/original`, max.token)).status).toBe(404);

        const again = { cardId: 'witch', name: 'Lutin', sound: toWav(speech(1.5)), source, look: { ...look, pitch: 7 }, replaces: id };
        expect((await call('/voices/record', max.token, again)).status).toBe(400);
        const changed = await (await call('/voices/record', lea.token, again)).json();
        expect(changed.recorded.witch).toHaveLength(1);
        expect(changed.all).toEqual({ witch: { [changed.id]: 2 } });
        expect((await call(`/voices/recorded/${id}`, lea.token)).status).toBe(404);

        expect((await call('/voices/copy', max.token, { id: changed.id, cardId: 'copper' })).status).toBe(400);
        const copied = await (await call('/voices/copy', lea.token, { id: changed.id, cardId: 'copper' })).json();
        expect(copied.recorded.copper[0]).toMatchObject({ name: 'Lutin', look: { pitch: 7 } });
        expect(fs.readdirSync(folder)).toHaveLength(4);
        for (const v of [changed.id, copied.id]) await call('/voices/remove', lea.token, { id: v });
        expect(fs.readdirSync(folder)).toHaveLength(0);
    });

    it('demandent l’original avec les réglages, et ne croient que des réglages possibles', async () => {
        const { tom, call } = await server(), sound = toWav(speech(1)), look = { ...PLAIN, pitch: 5 };
        expect((await call('/voices/record', tom.token, { cardId: 'witch', sound, look })).status).toBe(400);
        expect((await call('/voices/record', tom.token, { cardId: 'witch', sound, source: toWav(speech(24.5)), look })).status).toBe(400);
        expect(cleanLook('non')).toBeNull();
        expect(cleanLook({ pitch: 99, speed: 'vite', place: '../x', evil: 1, noises: [{ id: 'cloche', at: -4 }, { id: '<b>', at: 1 }, null] })).toEqual({ ...PLAIN, pitch: 12, noises: [{ id: 'cloche', at: 0 }] });
    });

    it('gardent plusieurs voix, leurs effets et leur place, et la plus longue tient dans un envoi', async () => {
        const { tom, call } = await server(), clip = { character: 'lutin', pitch: 7, size: -7, speed: 112, magic: 30, from: 0, to: 8, at: 0, volume: 120, effects: [{ id: 'echo', force: 60 }] };
        const clips = [clip, { ...clip, character: 'geant', from: 8, to: 24, at: 7.5, back: true }], look = { ...PLAIN, clips, noises: [{ id: 'cloche', at: 1, volume: 40 }] };
        const r = await call('/voices/record', tom.token, { cardId: 'witch', sound: toWav(speech(15)), source: toWav(speech(24)), look });
        expect(r.status).toBe(200);
        expect((await r.json()).recorded.witch[0].look).toEqual(look);
        const odd = cleanLook({ ...PLAIN, clips: [{ ...clip, volume: 9999, at: -3, back: 'oui', effects: [{ id: '<b>' }, { id: 'eau', force: 400 }], evil: 1 }, { ...clip, from: 3, to: 2 }, 'non', ...Array(9).fill(clip)] })!;
        expect(odd.clips![0]).toEqual({ ...clip, volume: 150, effects: [{ id: 'eau', force: 100 }] });
        expect(odd.clips!.length).toBeLessThanOrEqual(6);
        expect(cleanLook({ ...PLAIN, clips: [{ from: 1, to: 1 }] })).toEqual(PLAIN);
    });

    it('oublient ce qu’aucune voix ne dit plus quand la place manque', () => {
        const source = Float32Array.from({ length: 24 * RECORDING_RATE }, (_, i) => i / RECORDING_RATE / 100), more = new Float32Array(5 * RECORDING_RATE);
        const a = newClip(2, 6, 0), b = newClip(5, 10, 4), c = newClip(20, 23, 9);
        const r = recordMore(source, [c, a, b], more)!;
        expect([r.from, r.to]).toEqual([11, 16]);
        // Each voice still says the same words
        [c, a, b].forEach((was, i) => { const n = r.clips[i]; expect(n.to - n.from).toBeCloseTo(was.to - was.from); expect(r.source[Math.round((n.from + 1) * RECORDING_RATE)] * 100).toBeCloseTo(was.from + 1, 2); });
        expect(recordMore(source, [newClip(0, 22, 0)], more)).toBeNull();
        expect(recordMore(source.slice(0, 1000), [a], more)!.source).toHaveLength(1000 + more.length);
        expect(clipsOf({ ...PLAIN, character: 'geant', pitch: -6, start: 1.5 }, 3)).toEqual([{ ...newClip(0, 3, 1.5), character: 'geant', pitch: -6 }]);
        expect(isUntouched(PLAIN, 3)).toBe(true);
        expect(isUntouched({ ...PLAIN, clips: [{ ...newClip(0, 3, 0), back: true }] }, 3)).toBe(false);
    });

    it('changent de hauteur, de vitesse et de carrure séparément', () => {
        // A voice at 120 Hz: pulses that ring, as in a throat
        const voice = Float32Array.from({ length: RECORDING_RATE * 1.5 }, (_, i) => { const t = (i % 200) / RECORDING_RATE; return Math.exp(-t * 500) * Math.cos(2 * Math.PI * 800 * t) * 0.5; });
        const period = (x: Float32Array) => {
            let best = 0, at = 0;
            for (let lag = 60; lag < 500; lag++) { let s = 0, e = 0; for (let i = 12000; i < 15000; i++) { s += x[i] * x[i + lag]; e += x[i + lag] ** 2; } const c = s / Math.sqrt(e); if (c > best * 1.02) { best = c; at = lag; } }
            return at;
        };
        const s = { pitch: 0, size: 0, speed: 1 };
        expect(period(shift(voice, RECORDING_RATE, s))).toBeCloseTo(200, -1);
        for (const [pitch, wanted] of [[12, 100], [7, 133], [-7, 300]]) {
            const y = shift(voice, RECORDING_RATE, { ...s, pitch });
            expect(y).toHaveLength(voice.length);
            expect(Math.abs(period(y) - wanted)).toBeLessThan(wanted * 0.04);
        }
        // Climbing: lower at the start, higher at the end
        const up = shift(voice, RECORDING_RATE, { ...s, climb: 12 });
        expect(period(up.slice(0, 20000))).toBeGreaterThan(period(up.slice(16000)));
        const slow = shift(voice, RECORDING_RATE, { ...s, speed: 0.75, size: 8 });
        expect(slow).toHaveLength(voice.length / 0.75);
        expect(Math.abs(period(slow) - 200)).toBeLessThan(8);
        expect(slow.every(v => Number.isFinite(v) && Math.abs(v) <= 1)).toBe(true);
    });

    it('sont coupées autour des mots et mises au même niveau, fortes ou faibles', () => {
        const said = (level: number) => { const x = new Float32Array(RECORDING_RATE * 5); x.set(speech(1, level), RECORDING_RATE * 2); return tidy(x)!; };
        const rms = (x: Float32Array) => Math.sqrt(x.reduce((n, v) => n + v * v, 0) / x.length);
        for (const level of [0.05, 0.9]) {
            const y = said(level);
            expect(y.length / RECORDING_RATE).toBeGreaterThan(1.05);
            expect(y.length / RECORDING_RATE).toBeLessThan(1.5);
            expect(rms(y)).toBeGreaterThan(0.12);
            expect(rms(y)).toBeLessThan(0.18);
        }
        expect(tidy(new Float32Array(RECORDING_RATE))).toBeNull();
    });
});
