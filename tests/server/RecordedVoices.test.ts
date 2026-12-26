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
import { MAX_PER_PLAYER, RecordedVoices } from '../../server/RecordedVoices';
import { tidy, toWav } from '../../client/utils/recording';
import { RECORDING_RATE } from '../../shared/voiceRecording';

const speech = (seconds: number, level = 0.3) => Float32Array.from({ length: seconds * RECORDING_RATE }, (_, i) => Math.sin(i / 20) * level);
const open: (() => void)[] = [];
afterEach(() => { for (const f of open.splice(0)) f(); });

async function server() {
    const db = new DatabaseSync(':memory:'), folder = fs.mkdtempSync(path.join(os.tmpdir(), 'voix-'));
    const members = new Members(db), told = { n: 0 };
    const enter = (r: ReturnType<Members['enterAsOwner']>) => { if (!r.ok) throw new Error(r.error); return r.value; };
    const tom = enter(members.enterAsOwner('Tom'));
    const friend = (n: string) => enter(members.enterWithInvite(members.invite(tom.member.id), n));
    const app = express();
    app.use('/api', createApi({ members, ownerKey: 'la-cle-de-l-essai', perMinute: 1000, voiceHearts: new VoiceHearts(db), recordedVoices: new RecordedVoices(db, folder), onVoices: () => { told.n++; } }));
    const http = createServer(app);
    await new Promise<void>(r => http.listen(0, r));
    open.push(() => { http.close(); http.closeAllConnections(); fs.rmSync(folder, { recursive: true, force: true }); });
    const call = (p: string, token?: string, body?: unknown) => fetch(`http://localhost:${(http.address() as any).port}/api${p}`, {
        method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(token ? { Cookie: `${COOKIE}=${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined,
    });
    return { tom, friend, call, folder, told };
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

    it('refusent les inconnus, ce qui n’est pas un enregistrement, et l’excès', async () => {
        const { tom, call, folder } = await server();
        const sound = toWav(speech(1)), stereo = Buffer.from(sound, 'base64');
        stereo.writeUInt16LE(2, 22);
        expect((await call('/voices/record', undefined, { cardId: 'witch', sound })).status).toBe(401);
        for (const body of [{ cardId: 'nope', sound }, { cardId: 'witch' }, { cardId: 'witch', sound: Buffer.from('<html>').toString('base64') }, { cardId: 'witch', sound: stereo.toString('base64') },
            { cardId: 'witch', sound: toWav(speech(8.5)) }, { cardId: 'witch', sound: toWav(speech(0.1)) }]) expect((await call('/voices/record', tom.token, body)).status).toBe(400);
        expect((await call('/voices/record', tom.token, { cardId: 'witch', sound: 'A'.repeat(700_000) })).status).toBe(413);
        expect(fs.readdirSync(folder)).toHaveLength(0);
        for (let i = 0; i <= MAX_PER_PLAYER; i++) expect((await call('/voices/record', tom.token, { cardId: 'witch', sound })).status).toBe(i < MAX_PER_PLAYER ? 200 : 400);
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
