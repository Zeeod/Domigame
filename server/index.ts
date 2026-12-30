import express from 'express';
import { createServer } from "http";
import { Server } from "socket.io";
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { setupSocketHandlers } from "./SocketHandler.js";
import { journal } from './ConnectionJournal.js';
import { database } from './Database.js';
import { Souvenirs } from './Souvenirs.js';
import { Stats } from './Stats.js';
import { Blasons } from './Blasons.js';
import { Challenge } from './Challenge.js';
import { VoiceHearts } from './VoiceHearts.js';
import { RecordedVoices } from './RecordedVoices.js';
import { VoiceShelf } from './VoiceShelf.js';
import { Members } from './Members.js';
import { createApi, ownerKey, tokenFromCookies } from './Api.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const httpServer = createServer(app);

// Use environment variables or defaults
const PORT = process.env.PORT || 3005;
// The page and the server have the same address: other sites have nothing to do here, unless one is named
const CLIENT_URL = process.env.CLIENT_URL && process.env.CLIENT_URL !== '*' ? process.env.CLIENT_URL : false;
const SOCKET_PATH = process.env.SOCKET_PATH || "/socket.io/";

// Reverse proxy support
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use((_req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'same-origin' });
    next();
});

const io = new Server(httpServer, {
    path: SOCKET_PATH,
    cors: {
        origin: CLIENT_URL,
        methods: ["GET", "POST"]
    }
});

// Only members connect to the game: the device is recognised by its cookie
const members = new Members(database.getDb());
const recordedVoices = new RecordedVoices(database.getDb(), process.env.RECORDED_VOICES_DIR || path.join(__dirname, '../data/voices-joueurs'));
const madeVoices = path.join(__dirname, '../data/voices'), voiceHearts = new VoiceHearts(database.getDb());
const onVoices = () => { io.emit('voices_changed'); };
const saveGames = setupSocketHandlers(io, socket => members.byToken(tokenFromCookies(socket.handshake.headers.cookie)),
    { about: id => recordedVoices.about(id), remove: id => { recordedVoices.removeByVote(id); onVoices(); } });
app.use('/api', createApi({
    members,
    souvenirs: new Souvenirs(database.getDb()),
    stats: new Stats(database.getDb()),
    blasons: new Blasons(database.getDb()),
    challenge: new Challenge(database.getDb()),
    voiceHearts,
    recordedVoices,
    voiceShelf: new VoiceShelf(madeVoices, recordedVoices, voiceHearts),
    onVoices,
    ownerKey: ownerKey(path.join(__dirname, '../data/cle-proprietaire.txt')),
    onRemoved: id => io.in(`member:${id}`).disconnectSockets(true),
    onChanged: id => io.in(`member:${id}`).emit('member_changed'),
}));

// Card images added on the server (data/card-images, the Docker volume) win over the ones built into the game
const userImagesPath = path.join(__dirname, '../data/card-images');
try { fs.mkdirSync(userImagesPath, { recursive: true }); } catch { /* read-only disk: built-in images only */ }
// Each picture's version (its date): a picture replaced on the server gets a new address, so that
// no cache (browser, Cloudflare) keeps showing the old one. Read again at most every 30 s.
let imageVersions: { at: number; value: Record<string, string> } = { at: 0, value: {} };
app.get('/card-image-versions', (_req, res) => {
    if (Date.now() - imageVersions.at > 30_000) {
        const value: Record<string, string> = {};
        try {
            for (const name of fs.readdirSync(userImagesPath)) {
                const m = name.match(/^(.+)\.(jpg|png)$/);
                if (m) value[m[1]] = Math.floor(fs.statSync(path.join(userImagesPath, name)).mtimeMs / 1000).toString(36);
            }
        } catch { /* no pictures on the server */ }
        imageVersions = { at: Date.now(), value };
    }
    res.set('Cache-Control', 'no-store').json(imageVersions.value);
});
app.use('/card-images', express.static(userImagesPath));
// The recorded sounds (made by tools/sound/mix.py) are only on the server: their licence forbids putting them in the public repository
app.use('/sounds/gen', express.static(path.join(__dirname, '../data/sounds')));

// The voices of the cards (tools/sound/voix) too
app.use('/voices', express.static(madeVoices));

// Serve static files from 'dist' directory
const distPath = path.join(__dirname, '../dist');
app.use(express.static(distPath));

// A missing card image must not be remembered by a cache (Cloudflare…): the image may be added later
app.use('/card-images', (_req, res) => {
    res.set('Cache-Control', 'no-store').status(404).end();
});

// Health check
app.get('/health', (_req, res) => res.send('OK'));

// SPA Fallback: for everything else, serve index.html
// SPA Fallback: for everything else, serve index.html
app.get(/.*/, (req, res, _next) => {
    if (req.path.includes('.')) return _next();
    res.sendFile(path.join(distPath, 'index.html'));
});

httpServer.on('error', (e: any) => {
    if (e.code === 'EADDRINUSE') {
        console.error(`[SERVER] Error: Port ${PORT} is already in use.`);
        console.error(`[SERVER] Please kill the process using this port before starting.`);
        process.exit(1);
    } else {
        console.error('[SERVER] Server error:', e);
    }
});

// Comprehensive Error Handling
process.on('uncaughtException', (err) => {
    console.error('[SERVER] FATAL: Uncaught Exception:', err);
    process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('[SERVER] FATAL: Unhandled Rejection at:', promise, 'reason:', reason);
    process.exit(1);
});

// Stopped on purpose (docker stop, an update): everything is saved, and the exit is a normal one.
// Without this, Docker waits 10 seconds then kills the server ("stopped unexpectedly" in DSM).
let stopping = false;
function stop(signal: string) {
    if (stopping) return;
    stopping = true;
    console.log(`[SERVER] ${signal}: saving and stopping`);
    for (const step of [saveGames, () => journal.close(), () => database.close()]) {
        try { step(); } catch (e) { console.error('[SERVER] While stopping:', e); }
    }
    process.exit(0);
}
process.on('SIGTERM', () => stop('SIGTERM'));
process.on('SIGINT', () => stop('SIGINT'));

httpServer.listen(PORT, () => {
    console.log(`[SERVER] Authoritative Server running on :${PORT}`);
});
