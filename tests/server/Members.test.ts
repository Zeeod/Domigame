import { afterEach, describe, expect, it } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { createServer, Server as HttpServer } from 'http';
import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { Server } from 'socket.io';
import { io as connect, Socket } from 'socket.io-client';
import { cleanName, DEVICE_LINK_MS, INVITE_MS, INVITE_USES, Members, nameKey } from '../../server/Members';
import { COOKIE, createApi, ownerKey, tokenFromCookies } from '../../server/Api';
import { setupSocketHandlers } from '../../server/SocketHandler';
import { VoiceHearts } from '../../server/VoiceHearts';
import { Blasons } from '../../server/Blasons';
import { blasonFor } from '../../shared/blason';

function database(legacy: string[] = []) {
    const db = new DatabaseSync(':memory:');
    db.exec('PRAGMA foreign_keys = ON');
    db.exec('CREATE TABLE players (token TEXT PRIMARY KEY, name TEXT)');
    for (const t of legacy) db.prepare('INSERT INTO players VALUES (?, ?)').run(t, 'x');
    return db;
}
function world(legacy: string[] = []) {
    const clock = { t: 1_000_000 };
    const db = database(legacy);
    const members = new Members(db, () => clock.t);
    const tom = members.enterAsOwner('Tom');
    if (!tom.ok) throw new Error();
    return { db, members, clock, tom: tom.value };
}

describe('Members', () => {
    it('recognises a device by its secret, which is not kept', () => {
        const { members, db, tom } = world();
        expect(members.byToken(tom.token)?.name).toBe('Tom');
        expect(members.byToken(tom.token + 'x')).toBeNull();
        expect(members.byToken(tom.member.id)).toBeNull(); // the public id opens nothing
        expect(JSON.stringify(db.prepare('SELECT * FROM member_devices').all())).not.toContain(tom.token);
    });

    it('lets nobody in without a valid invitation', () => {
        const { members, clock, tom } = world();
        expect(members.enterWithInvite('nope', 'Léa').ok).toBe(false);
        const code = members.invite(tom.member.id);
        expect(members.inviteFrom(code)).toBe('Tom');
        clock.t += INVITE_MS + 1;
        expect(members.enterWithInvite(code, 'Léa').ok).toBe(false);
    });

    it('lets a guest invite in turn; an invitation is for 5 people', () => {
        const { members, tom } = world();
        const code = members.invite(tom.member.id);
        const lea = members.enterWithInvite(code, 'Léa');
        if (!lea.ok) throw new Error(lea.error);
        const second = members.invite(lea.value.member.id);
        expect(members.enterWithInvite(second, 'Max').ok).toBe(true);
        expect(members.list().find(m => m.name === 'Max')?.invitedBy).toBe('Léa');
        for (let i = 1; i < INVITE_USES; i++) expect(members.enterWithInvite(code, `Ami ${i}`).ok).toBe(true);
        expect(members.enterWithInvite(code, 'De trop').ok).toBe(false);
    });

    it('keeps a name for one member, whatever the case, accents or invisible characters', () => {
        const { members, tom } = world();
        const code = members.invite(tom.member.id);
        for (const same of ['tom', ' TOM ', 'Tóm', 'T​om', 'T.o.m']) expect(members.enterWithInvite(code, same).ok).toBe(false);
        expect(members.enterWithInvite(code, 'Tomas').ok).toBe(true); // a refusal does not use the invitation up
        expect(members.rename(tom.member.id, 'tomas').ok).toBe(false);
        expect(members.rename(tom.member.id, 'TOM').ok).toBe(true);
        expect(cleanName('<b>x</b>')).toBe('bxb');
        expect(cleanName('a')).toBeNull();
        expect(cleanName(undefined)).toBeNull();
        expect(nameKey('Élodie')).toBe('elodie');
    });

    it('links another device once, for a few minutes', () => {
        const { members, clock, tom } = world();
        const code = members.deviceLink(tom.member.id);
        expect(members.enterWithInvite(code, 'Intrus').ok).toBe(false);
        const phone = members.enterWithDeviceLink(code);
        expect(phone.ok && members.byToken(phone.value.token)?.id).toBe(tom.member.id);
        expect(members.enterWithDeviceLink(code).ok).toBe(false);
        const late = members.deviceLink(tom.member.id);
        clock.t += DEVICE_LINK_MS + 1;
        expect(members.enterWithDeviceLink(late).ok).toBe(false);
        expect(members.byToken(tom.token)).not.toBeNull();
    });

    it('lets those who already played come in once, with their former id', () => {
        const { members } = world(['p_1_old']);
        expect(members.canEnterAsLegacy('p_other')).toBe(false);
        const r = members.enterAsLegacy('p_1_old', 'Ancien');
        expect(r.ok && r.value.member.id).toBe('p_1_old');
        members.remove('p_1_old');
        expect(members.enterAsLegacy('p_1_old', 'Ancien').ok).toBe(false);
    });

    it('removing a member closes their devices and invitations, and frees the name; never the owner', () => {
        const { members, tom } = world();
        const lea = members.enterWithInvite(members.invite(tom.member.id), 'Léa');
        if (!lea.ok) throw new Error();
        const code = members.invite(lea.value.member.id);
        expect(members.remove(lea.value.member.id)).toBe(true);
        expect(members.byToken(lea.value.token)).toBeNull();
        expect(members.enterWithInvite(code, 'Max').ok).toBe(false);
        expect(members.enterWithInvite(members.invite(tom.member.id), 'Léa').ok).toBe(true);
        expect(members.remove(tom.member.id)).toBe(false);
    });
});

// ---------------------------------------------------------------------------- With a real server

const open: (() => void)[] = [];
afterEach(() => { for (const f of open.splice(0)) f(); });

async function server(perMinute = 1000) {
    const { members, tom, db } = world();
    const app = express();
    const http: HttpServer = createServer(app);
    const io = new Server(http);
    setupSocketHandlers(io, s => members.byToken(tokenFromCookies(s.handshake.headers.cookie)));
    app.use('/api', createApi({ members, ownerKey: 'the-owner-key-of-the-test', perMinute, voiceHearts: new VoiceHearts(db), blasons: new Blasons(db), onRemoved: id => io.in(`member:${id}`).disconnectSockets(true), onChanged: id => io.in(`member:${id}`).emit('member_changed') }));
    await new Promise<void>(r => http.listen(0, r));
    const url = `http://localhost:${(http.address() as any).port}`;
    open.push(() => { io.close(); http.close(); });
    const post = (p: string, body: unknown, token?: string, type = 'application/json') => fetch(`${url}/api${p}`, {
        method: 'POST', headers: { 'Content-Type': type, ...(token ? { Cookie: `${COOKIE}=${token}` } : {}) }, body: JSON.stringify(body)
    });
    const socket = (token?: string): Socket => {
        const s = connect(url, { transports: ['websocket'], reconnection: false, extraHeaders: token ? { Cookie: `${COOKIE}=${token}` } : {} });
        open.push(() => s.close());
        return s;
    };
    const friend = (name: string) => {
        const r = members.enterWithInvite(members.invite(tom.member.id), name);
        if (!r.ok) throw new Error(r.error);
        return r.value;
    };
    return { members, tom, url, post, socket, friend };
}
const next = <T = any>(s: Socket, event: string): Promise<T> => new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`no ${event}`)), 3000);
    s.once(event, (d: T) => { clearTimeout(t); resolve(d); });
});

describe('API', () => {
    it('shares the hearts given to the voices of the cards, for members only', async () => {
        const { url, post, tom, friend } = await server();
        const alix = friend('Alix'), heart = { cardId: 'witch', voice: 'novice', on: true };
        expect((await post('/voices/heart', heart)).status).toBe(401);
        expect((await post('/voices/heart', { ...heart, voice: '../x' }, tom.token)).status).toBe(400);
        await post('/voices/heart', heart, tom.token);
        const seen = await fetch(`${url}/api/voices`, { headers: { Cookie: `${COOKIE}=${alix.token}` } }).then(r => r.json());
        expect(seen).toEqual({ mine: {}, all: { witch: { novice: 1 } }, recorded: {} });
    });

    it('gives a cookie scripts and other sites cannot use', async () => {
        const { post, members, tom } = await server();
        const r = await post('/enter', { name: 'Léa', invitation: members.invite(tom.member.id) });
        const cookie = r.headers.get('set-cookie')!;
        expect(r.status).toBe(200);
        expect(cookie).toMatch(/HttpOnly/);
        expect(cookie).toMatch(/SameSite=Lax/);
        expect(JSON.stringify(await r.json())).not.toContain(tokenFromCookies(cookie.split(';')[0])!);
        expect((await post('/enter', { name: 'Max' })).status).toBe(400);
        expect((await post('/enter', { name: 'Max', proprietaire: 'wrong' })).status).toBe(400);
        expect((await post('/enter', { name: 'Max', invitation: { $ne: 1 } })).status).toBe(400);
    });

    it('lets the owner, and nobody else, change the name and the coat of arms of a friend', async () => {
        const { post, url, tom, friend, members, socket } = await server();
        const lea = friend('Léa'), max = friend('Max'), arms = blasonFor('essai');
        for (const [path, body] of [['/members/name', { name: 'Pirate' }], ['/members/blason', { blason: arms }], ['/members/blason', { blason: null }]] as const) {
            expect((await post(path, { id: max.member.id, ...body })).status).toBe(401);
            expect((await post(path, { id: max.member.id, ...body }, lea.token)).status).toBe(403);
            expect((await post(path, { id: tom.member.id, ...body }, lea.token)).status).toBe(403);
            expect((await post(path, { id: 'nobody', ...body }, tom.token)).status).toBe(404);
        }
        expect(members.byId(max.member.id)?.name).toBe('Max');

        const s = socket(lea.token);
        await next(s, 'connect');
        const told = next(s, 'member_changed');
        const r = await post('/members/name', { id: lea.member.id, name: 'Léonie' }, tom.token);
        expect(r.status).toBe(200);
        expect((await r.json()).members.map((m: any) => m.name)).toContain('Léonie');
        await told;
        expect(members.byToken(lea.token)?.name).toBe('Léonie'); // her device still opens her account
        expect((await post('/members/name', { id: lea.member.id, name: 'max' }, tom.token)).status).toBe(400);

        const blasonOf = async () => (await fetch(`${url}/api/blason`, { headers: { Cookie: `${COOKIE}=${lea.token}` } }).then(x => x.json())).blason;
        expect((await post('/members/blason', { id: lea.member.id, blason: arms }, tom.token)).status).toBe(200);
        expect(await blasonOf()).toEqual(arms);
        expect((await post('/members/blason', { id: lea.member.id, blason: { ...arms, ornament: 'gloire' } }, tom.token)).status).toBe(400); // not earned
        expect((await post('/members/blason', { id: lea.member.id }, tom.token)).status).toBe(400);
        await post('/members/blason', { id: lea.member.id, blason: null }, tom.token);
        expect(await blasonOf()).toBeNull();
    });

    it('keeps the list of players for the owner', async () => {
        const { post, url, tom, friend } = await server();
        const lea = friend('Léa');
        const list = (token: string) => fetch(`${url}/api/members`, { headers: { Cookie: `${COOKIE}=${token}` } });
        expect((await list(lea.token)).status).toBe(403);
        expect((await list('')).status).toBe(401);
        expect((await list(tom.token)).status).toBe(200);
        expect((await post('/members/remove', { id: tom.member.id }, lea.token)).status).toBe(403);
        expect((await post('/members/return-link', { id: tom.member.id }, lea.token)).status).toBe(403);
        expect((await post('/owner', { proprietaire: 'wrong' }, lea.token)).status).toBe(403);
        expect((await post('/invite', {}, lea.token)).status).toBe(200);
        expect((await post('/invite', {})).status).toBe(401);
    });

    it('refuses forms of other sites, and too many tries', async () => {
        const { post } = await server(5);
        expect((await post('/look', {}, undefined, 'text/plain')).status).toBe(415);
        for (let i = 0; i < 5; i++) expect((await post('/look', {})).status).toBe(200);
        expect((await post('/look', {})).status).toBe(429);
    });

    it('writes the owner’s key once', () => {
        const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'dom-')), 'cle.txt');
        const key = ownerKey(file);
        expect(key.length).toBeGreaterThan(20);
        expect(ownerKey(file)).toBe(key);
    });
});

describe('Connection to the game', () => {
    it('is refused to unknown devices', async () => {
        const { socket } = await server();
        expect((await next<Error>(socket(), 'connect_error')).message).toBe('unauthorized');
        expect((await next<Error>(socket('whatever'), 'connect_error')).message).toBe('unauthorized');
    });

    it('believes the cookie, not what the browser says: nobody takes the place of another', async () => {
        const { socket, tom, friend } = await server();
        const a = socket(tom.token), b = socket(friend('Léa').token);
        await Promise.all([next(a, 'connect'), next(b, 'connect')]);
        a.emit('create_room');
        const { roomId, playerId } = await next(a, 'joined');
        expect(playerId).toBe(tom.member.id);
        expect(roomId).toMatch(/^[A-Z0-9]{10}$/);
        b.emit('join_room', { roomId, playerToken: tom.member.id, playerName: 'Tom' });
        const joined = await next(b, 'joined');
        expect(joined.playerId).not.toBe(tom.member.id);
        expect(joined.isHost).toBe(false);
    });

    it('no secret reaches the other players', async () => {
        const { socket, tom, friend } = await server();
        const lea = friend('Léa');
        const a = socket(tom.token), b = socket(lea.token);
        const seen: string[] = [];
        b.onAny((...args) => seen.push(JSON.stringify(args)));
        await Promise.all([next(a, 'connect'), next(b, 'connect')]);
        a.emit('create_room');
        const { roomId } = await next(a, 'joined');
        b.emit('join_room', { roomId });
        await next(b, 'joined');
        b.emit('list_rooms');
        await next(b, 'room_list');
        expect(seen.join()).toContain('Tom');
        expect(seen.join()).not.toContain(tom.token);
    });

    it('a private room is not listed, and its link opens it', async () => {
        const { socket, tom, friend } = await server();
        const a = socket(tom.token), b = socket(friend('Léa').token);
        await Promise.all([next(a, 'connect'), next(b, 'connect')]);
        a.emit('create_room');
        const { roomId } = await next(a, 'joined');
        a.emit('change_setup', { isPublic: false });
        await next(a, 'room_state');
        b.emit('list_rooms');
        expect(await next(b, 'room_list')).toEqual([]);
        b.emit('join_room', { roomId });
        expect((await next(b, 'joined')).roomId).toBe(roomId);
        b.emit('join_room', { roomId: 'INCONNUE99' });
        expect((await next(b, 'join_error')).gone).toBe(true);
    });

    it('survives bad messages', async () => {
        const { socket, tom } = await server();
        const a = socket(tom.token);
        await next(a, 'connect');
        for (const e of ['join_room', 'game_action', 'change_setup', 'resume_game', 'request_rewind', 'chat_send', 'add_bot']) a.emit(e, null);
        a.emit('create_room');
        await next(a, 'joined');
        for (const e of ['game_action', 'change_setup', 'resume_game', 'request_rewind', 'vote_rewind', 'add_bot', 'change_color', 'remove_bot', 'get_logs', 'spectator_config']) a.emit(e, null);
        a.emit('list_rooms');
        expect((await next(a, 'room_list')).length).toBe(1);
    });

    it('a removed member is disconnected', async () => {
        const { socket, tom, friend, post } = await server();
        const lea = friend('Léa'), b = socket(lea.token);
        await next(b, 'connect');
        const gone = next(b, 'disconnect');
        expect((await post('/members/remove', { id: lea.member.id }, tom.token)).status).toBe(200);
        expect(await gone).toBe('io server disconnect');
    });
});
