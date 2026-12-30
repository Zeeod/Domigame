/**
 * /api: who this device belongs to, invitations, devices, the owner's list of players.
 * The device is recognised by a cookie the page's scripts cannot read (HttpOnly), and that other sites cannot
 * send (SameSite): it lasts much longer than what a browser lets a page remember by itself.
 */
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express, { Request, Response } from 'express';
import { Member, Members, RETURN_LINK_MS } from './Members.js';
import type { Souvenirs } from './Souvenirs.js';
import type { Stats } from './Stats.js';
import type { Blasons } from './Blasons.js';
import type { Challenge } from './Challenge.js';
import type { VoiceHearts } from './VoiceHearts.js';
import type { RecordedVoices } from './RecordedVoices.js';
import type { VoiceShelf } from './VoiceShelf.js';

export const COOKIE = 'dominion_appareil';
/** Browsers keep a cookie 400 days at most; each visit starts them again */
const COOKIE_MS = 400 * 24 * 60 * 60 * 1000;

export function tokenFromCookies(header: string | undefined): string | undefined {
    for (const part of (header || '').split(';')) {
        const i = part.indexOf('=');
        if (i > 0 && part.slice(0, i).trim() === COOKIE) return part.slice(i + 1).trim();
    }
    return undefined;
}

/** The owner's key, written on the server's disk (data/cle-proprietaire.txt) the first time */
export function ownerKey(file: string): string {
    try {
        const key = fs.readFileSync(file, 'utf8').match(/#proprietaire=([\w-]{20,})/)?.[1];
        if (key) return key;
    } catch { /* first start */ }
    const key = crypto.randomBytes(24).toString('base64url');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, [
        'Clé du propriétaire du jeu. Ne la donnez à personne.',
        'Ajoutez ceci à la fin de l\'adresse du jeu, puis ouvrez-la dans votre navigateur :',
        '',
        `/#proprietaire=${key}`,
        '',
        'Vous pourrez alors voir les joueurs, en retirer, et annuler les invitations.',
        'Pour changer de clé : supprimez ce fichier et redémarrez le jeu.',
        '',
    ].join('\r\n'));
    return key;
}

export interface ApiOptions {
    members: Members;
    ownerKey: string;
    /** Kept Kingdoms and small feats */
    souvenirs?: Souvenirs;
    stats?: Stats;
    blasons?: Blasons;
    challenge?: Challenge;
    voiceHearts?: VoiceHearts;
    recordedVoices?: RecordedVoices;
    /** All the voices of the server, for the owner */
    voiceShelf?: VoiceShelf;
    /** Somebody recorded a voice, or removed one: everybody has it at once */
    onVoices?: () => void;
    /** The member was removed: their games are disconnected */
    onRemoved?: (id: string) => void;
    /** The owner changed the name or the coat of arms of this member */
    onChanged?: (id: string) => void;
    /** Requests that change something, per address and per minute */
    perMinute?: number;
}

export function createApi({ members, ownerKey: key, souvenirs, stats, blasons, challenge, voiceHearts, recordedVoices, voiceShelf, onVoices, onRemoved, onChanged, perMinute = 40 }: ApiOptions) {
    const api = express.Router();
    // A recorded voice (15 s at most, and the 24 s it is made from) is the only big thing a page sends
    api.use('/voices/record', express.json({ limit: '2700kb' }));
    api.use('/voices/shelf', express.json({ limit: '100kb' }));
    api.use(express.json({ limit: '10kb' }));
    api.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

    let counts = new Map<string, number>();
    const timer = setInterval(() => { counts = new Map(); }, 60_000);
    timer.unref?.();
    api.post(/.*/, (req, res, next) => {
        // Only our own pages can send JSON to us
        if (!req.is('application/json')) { res.status(415).json({ error: 'JSON attendu.' }); return; }
        const n = (counts.get(req.ip || '') ?? 0) + 1;
        counts.set(req.ip || '', n);
        if (n > perMinute) { res.status(429).json({ error: 'Trop d’essais : attendez une minute.' }); return; }
        next();
    });

    const tokenOf = (req: Request) => tokenFromCookies(req.headers.cookie);
    const setCookie = (req: Request, res: Response, token: string) =>
        res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: req.secure, maxAge: COOKIE_MS, path: '/' });
    const isKey = (k: unknown) => {
        if (typeof k !== 'string') return false;
        const a = crypto.createHash('sha256').update(k).digest(), b = crypto.createHash('sha256').update(key).digest();
        return crypto.timingSafeEqual(a, b);
    };
    const asMember = (f: (req: Request, res: Response, me: Member) => void) => (req: Request, res: Response) => {
        const me = members.byToken(tokenOf(req));
        if (!me) res.status(401).json({ error: 'Cet appareil n’est pas reconnu.' });
        else f(req, res, me);
    };
    const asOwner = (f: (req: Request, res: Response, me: Member) => void) => asMember((req, res, me) => {
        if (!me.owner) res.status(403).json({ error: 'Réservé au propriétaire.' });
        else f(req, res, me);
    });

    api.get('/me', (req, res) => {
        const token = tokenOf(req), member = members.byToken(token);
        if (member) setCookie(req, res, token!); // 400 more days
        res.json({ member });
    });

    /** What the link followed is worth, before doing anything with it */
    api.post('/look', (req, res) => {
        const { invitation, appareil, legacy } = req.body ?? {};
        res.json({ invitedBy: members.inviteFrom(invitation), device: members.deviceOf(appareil), known: members.canEnterAsLegacy(legacy) });
    });

    api.post('/enter', (req, res) => {
        const { name, invitation, appareil, proprietaire, legacy } = req.body ?? {};
        const r = appareil ? members.enterWithDeviceLink(appareil)
            : isKey(proprietaire) ? members.enterAsOwner(name)
            : members.canEnterAsLegacy(legacy) ? members.enterAsLegacy(legacy, name)
            : members.enterWithInvite(invitation, name);
        if (!r.ok) { res.status(400).json({ error: r.error }); return; }
        // Before taking another name on this device, the former one is forgotten
        const old = tokenOf(req);
        if (old) members.forgetDevice(old);
        setCookie(req, res, r.value.token);
        res.json({ member: r.value.member });
    });

    api.post('/name', asMember((req, res, me) => {
        const r = members.rename(me.id, req.body?.name);
        if (r.ok) res.json({ member: r.value });
        else res.status(400).json({ error: r.error });
    }));
    api.post('/invite', asMember((_req, res, me) => { res.json({ code: members.invite(me.id) }); }));
    api.post('/device-link', asMember((_req, res, me) => { res.json({ code: members.deviceLink(me.id) }); }));
    api.post('/owner', asMember((req, res, me) => {
        if (!isKey(req.body?.proprietaire)) { res.status(403).json({ error: 'Cette clé n’est pas la bonne.' }); return; }
        members.makeOwner(me.id);
        res.json({ member: members.byId(me.id) });
    }));

    if (stats) {
        api.get('/stats', asMember((_req, res, me) => { res.json(stats.games(me.id)); }));
        api.get('/players', asMember((_req, res, me) => { res.json({ players: stats.players(me.id) }); }));
    }
    if (challenge) api.get('/challenge', asMember((_req, res, me) => { res.json(challenge.view(me.id)); }));
    if (voiceHearts) {
        const voices = (me: Member) => ({ ...voiceHearts.view(me.id), recorded: recordedVoices?.view(me) ?? {} });
        api.get('/voices', asMember((_req, res, me) => { res.json(voices(me)); }));
        api.post('/voices/heart', asMember((req, res, me) => {
            if (voiceHearts.set(me.id, req.body?.cardId, req.body?.voice, req.body?.on)) res.json(voices(me));
            else res.status(400).json({ error: 'Cette voix n’est pas possible.' });
        }));
        if (recordedVoices) {
            api.post('/voices/record', asMember((req, res, me) => {
                const r = recordedVoices.add(me, req.body ?? {});
                if (!r.ok) { res.status(400).json({ error: r.error }); return; }
                // Whoever records a voice wants to hear it in the game; a changed one keeps the ♥ it had
                if (!req.body.replaces) voiceHearts.set(me.id, req.body.cardId, r.id, true);
                res.json({ id: r.id, ...voices(me) });
                onVoices?.();
            }));
            api.post('/voices/copy', asMember((req, res, me) => {
                const r = recordedVoices.copy(me, req.body?.id, req.body?.cardId);
                if (!r.ok) { res.status(400).json({ error: r.error }); return; }
                voiceHearts.set(me.id, req.body.cardId, r.id, true);
                res.json({ id: r.id, ...voices(me) });
                onVoices?.();
            }));
            api.post('/voices/remove', asMember((req, res, me) => {
                if (!recordedVoices.remove(me, req.body?.id)) { res.status(400).json({ error: 'Cette voix ne peut pas être supprimée.' }); return; }
                res.json(voices(me));
                onVoices?.();
            }));
            const send = (find: (id: string, me: Member) => string | null) => asMember((req, res, me) => {
                const file = find(String(req.params.id), me);
                if (!file) { res.status(404).json({ error: 'Voix introuvable.' }); return; }
                res.sendFile(file, { cacheControl: false, headers: { 'Cache-Control': 'private, max-age=31536000, immutable' } }, e => { if (e && !res.headersSent) res.status(404).json({ error: 'Voix introuvable.' }); });
            });
            api.get('/voices/recorded/:id', send(id => recordedVoices.file(id)));
            api.get('/voices/recorded/:id/original', send((id, me) => recordedVoices.said(me, id)));
        }
    }
    if (voiceShelf) {
        api.get('/voices/shelf', asOwner((_req, res) => { res.json(voiceShelf.view()); }));
        api.post('/voices/shelf/change', asOwner((req, res) => {
            const no = voiceShelf.change(req.body?.key, req.body?.name, req.body?.cardId);
            if (no) { res.status(400).json({ error: no }); return; }
            res.json(voiceShelf.view());
            onVoices?.();
        }));
        api.post('/voices/shelf/remove', asOwner((req, res) => {
            const n = voiceShelf.remove(req.body?.keys);
            if (!n) { res.status(400).json({ error: 'Ces voix n’existent plus.' }); return; }
            console.log(`[VOICES] ${n} removed by the owner`);
            res.json(voiceShelf.view());
            onVoices?.();
        }));
    }
    if (blasons) {
        api.get('/blason', asMember((_req, res, me) => { res.json({ blason: blasons.of(me.id) ?? null, feats: blasons.feats(me.id) }); }));
        api.post('/blason', asMember((req, res, me) => {
            const blason = blasons.choose(me.id, req.body?.blason);
            if (blason) res.json({ blason });
            else res.status(400).json({ error: 'Ce blason n’est pas possible.' });
        }));
    }
    if (souvenirs) {
        api.get('/kingdoms', asMember((_req, res, me) => { res.json({ kingdoms: souvenirs.kingdoms(me.id) }); }));
        api.post('/kingdoms/forget', asMember((req, res, me) => {
            souvenirs.forget(req.body?.id, me.id, me.owner);
            res.json({ kingdoms: souvenirs.kingdoms(me.id) });
        }));
        api.get('/exploits', asMember((_req, res, me) => { res.json({ exploits: souvenirs.exploits(me.id) }); }));
    }

    const everyone = () => members.list().map(m => ({ ...m, blason: blasons?.of(m.id), feats: blasons?.feats(m.id) ?? 0 }));
    api.get('/members', asOwner((_req, res) => { res.json({ members: everyone() }); }));
    api.post('/members/name', asOwner((req, res) => {
        const id = String(req.body?.id);
        if (!members.byId(id)) { res.status(404).json({ error: 'Joueur introuvable.' }); return; }
        const r = members.rename(id, req.body?.name);
        if (!r.ok) { res.status(400).json({ error: r.error }); return; }
        onChanged?.(id);
        res.json({ members: everyone() });
    }));
    if (blasons) api.post('/members/blason', asOwner((req, res) => {
        const id = String(req.body?.id);
        if (!members.byId(id)) { res.status(404).json({ error: 'Joueur introuvable.' }); return; }
        if (req.body?.blason === null) blasons.forget(id);
        else if (!blasons.choose(id, req.body?.blason)) { res.status(400).json({ error: 'Ce blason n’est pas possible.' }); return; }
        onChanged?.(id);
        res.json({ members: everyone() });
    }));
    api.post('/members/return-link', asOwner((req, res) => {
        if (!members.byId(String(req.body?.id))) { res.status(404).json({ error: 'Joueur introuvable.' }); return; }
        res.json({ code: members.deviceLink(String(req.body.id), RETURN_LINK_MS) });
    }));
    api.post('/members/remove', asOwner((req, res) => {
        const id = String(req.body?.id);
        if (!members.remove(id)) { res.status(400).json({ error: 'Ce joueur ne peut pas être retiré.' }); return; }
        onRemoved?.(id);
        res.json({ members: everyone() });
    }));
    api.post('/members/cancel-invites', asOwner((_req, res) => { res.json({ cancelled: members.cancelInvites() }); }));

    api.use((_req: Request, res: Response) => { res.status(404).json({ error: 'Inconnu.' }); });
    api.use((err: any, _req: Request, res: Response, _next: unknown) => {
        if ((err?.status ?? 500) >= 500) console.error('[API]', err);
        res.status(err?.status ?? 500).json({ error: 'Demande impossible.' });
    });
    return api;
}
