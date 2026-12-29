/**
 * The studio of the voices: a recording becomes a giant, a ghost or a choir, somewhere, with noises around it.
 * All is worked out in the browser; what is sent is an ordinary sound, that every player hears as it is.
 */
import { soundManager } from '../managers/SoundManager';
import { MAX_VOICE_MS, RECORDING_RATE, VoiceLook } from '../../shared/voiceRecording';
import { pulses, Pulses, Samples, shift } from '../utils/voiceShift';

interface Layer { pitch?: number; size?: number; /** Loudness when the magic is at 100 */ gain: number; /** seconds */ late?: number }
export interface Character {
    id: string; name: string; /** Card whose picture is shown */ card: string; pitch: number; size: number; speed: number; magic: number;
    /** What the magic does: other voices on top, growl, trembling, echo, helmet */
    layers?: Layer[]; growl?: number; tremble?: number; rate?: number; echo?: number; /** seconds */ every?: number; hall?: number; helmet?: number;
}
export const CHARACTERS: Character[] = [
    { id: 'naturel', name: 'Naturelle', card: 'storyteller', pitch: 0, size: 0, speed: 100, magic: 0, echo: 0.5, every: 0.22, hall: 0.4 },
    { id: 'geant', name: 'Géant', card: 'giant', pitch: -6, size: 7, speed: 88, magic: 45, layers: [{ pitch: -5, size: 3, gain: 0.8, late: 0.01 }], hall: 0.25 },
    { id: 'lutin', name: 'Lutin', card: 'leprechaun', pitch: 7, size: -7, speed: 112, magic: 30, layers: [{ pitch: 4, size: -2, gain: 0.35, late: 0.05 }], tremble: 0.5, rate: 9 },
    { id: 'fantome', name: 'Fantôme', card: 'ghost', pitch: 1, size: 1, speed: 90, magic: 65, layers: [{ pitch: 0.3, gain: 0.6, late: 0.05 }, { pitch: 12, gain: 0.22, late: 0.09 }], tremble: 0.7, rate: 4, echo: 0.55, every: 0.31, hall: 1 },
    { id: 'demon', name: 'Démon', card: 'imp', pitch: -7, size: 6, speed: 94, magic: 60, layers: [{ pitch: -5, size: 3, gain: 0.8, late: 0.012 }, { pitch: 5.5, size: -2, gain: 0.35, late: 0.02 }], growl: 0.7, hall: 0.5 },
    { id: 'sorciere', name: 'Sorcière', card: 'witch', pitch: 4, size: -3, speed: 100, magic: 50, layers: [{ pitch: 0.4, size: -2, gain: 0.35, late: 0.03 }], tremble: 1.1, rate: 7, growl: 0.22, hall: 0.2 },
    { id: 'chevalier', name: 'Chevalier', card: 'sir_martin', pitch: -2, size: 2, speed: 98, magic: 60, helmet: 0.75, hall: 0.12 },
    { id: 'orateur', name: 'Orateur', card: 'herald', pitch: -1, size: 2, speed: 95, magic: 50, echo: 0.6, every: 0.27, hall: 0.6 },
    { id: 'choeur', name: 'Chœur', card: 'acolyte', pitch: 0, size: 0, speed: 96, magic: 75, layers: [{ pitch: 0.2, size: 1.5, gain: 0.7, late: 0.03 }, { pitch: -0.25, size: -1.5, gain: 0.7, late: 0.055 }, { pitch: -12, size: 4, gain: 0.65, late: 0.02 }, { pitch: 7, size: -1, gain: 0.35, late: 0.045 }], hall: 0.8 },
    { id: 'monstre', name: 'Monstre', card: 'werewolf', pitch: -9, size: 9, speed: 84, magic: 80, layers: [{ pitch: -5, size: 5, gain: 0.6, late: 0.015 }], growl: 1, hall: 0.3 },
];

/** Recorded sounds: "carte_ambiance" from the voices of the places, or a sound of the game */
interface Bed { id: string; name: string; card: string; /** Its sound, looped */ sound?: string; /** Its echo: seconds, part heard, how bright (Hz) */ room?: [number, number, number]; storm?: boolean; /** Some are recorded louder */ loud?: number }
export const PLACES: Bed[] = [
    { id: 'aucun', name: 'Aucun', card: '' },
    { id: 'taverne', name: 'Taverne', card: 'inn', sound: 'voices/festival_banquet', room: [0.5, 0.16, 4200] },
    { id: 'cathedrale', name: 'Cathédrale', card: 'cathedral', sound: 'voices/chapel_cierges', room: [3.2, 0.6, 3600] },
    { id: 'grotte', name: 'Grotte', card: 'secret_cave', sound: 'voices/cellar_gouttes', room: [1.9, 0.5, 2200] },
    { id: 'foret', name: 'Forêt', card: 'lost_in_the_woods', sound: 'voices/wishing_well_clairiere', room: [0.7, 0.1, 2600] },
    { id: 'port', name: 'Port', card: 'port', sound: 'voices/moat_clapotis', room: [0.6, 0.08, 3000], loud: 0.55 },
    { id: 'marche', name: 'Marché', card: 'market', sound: 'voices/market_foule', room: [0.4, 0.1, 4200] },
    { id: 'veillee', name: 'Feu de camp', card: 'bonfire', sound: 'voices/trading_post_feu', room: [0.4, 0.06, 3000] },
    { id: 'bataille', name: 'Bataille', card: 'battlefield', sound: 'voices/courtyard_exercice', room: [0.8, 0.14, 3200] },
    { id: 'orage', name: 'Orage', card: 'the_skys_gift', storm: true, room: [1.4, 0.18, 2400] },
];

export const NOISES: { id: string; name: string; sound?: string; gain?: number }[] = [
    { id: 'cloche', name: 'Cloche', sound: 'voices/chapel_cloche' },
    { id: 'tonnerre', name: 'Tonnerre' },
    { id: 'epee', name: 'Épée', sound: 'sounds/gen/steel_2' },
    { id: 'pieces', name: 'Pièces', sound: 'sounds/gen/coins_big_1' },
    { id: 'rires', name: 'Rires', sound: 'sounds/gen/react_haha_1' },
    { id: 'foule', name: 'Acclamations', sound: 'voices/festival_acclamations' },
    { id: 'porte', name: 'Porte qui grince', sound: 'voices/secret_passage_grincement' },
    { id: 'explosion', name: 'Explosion', sound: 'voices/laboratory_explosion' },
    { id: 'chien', name: 'Chien', sound: 'sounds/gen/dog_1' },
    { id: 'grenouille', name: 'Grenouille', sound: 'sounds/gen/frog_1' },
    { id: 'bete', name: 'Bête', sound: 'sounds/gen/beast_2' },
    { id: 'cheval', name: 'Cheval', sound: 'sounds/gen/ride_1' },
    { id: 'spectre', name: 'Spectre', sound: 'sounds/gen/ghost_1' },
    { id: 'magie', name: 'Sortilège', sound: 'sounds/gen/magic_3' },
    { id: 'fanfare', name: 'Fanfare', sound: 'sounds/gen/royal_1' },
];

const RATE = RECORDING_RATE;
/** The same "random" numbers each time: a voice changed later sounds as before */
function dice(seed: number) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

/** Thunder: a crack, then rolls that fade away, all of it low */
function thunder(ctx: BaseAudioContext, seed: number, seconds = 3.6): AudioBuffer {
    const n = Math.round(seconds * RATE), b = ctx.createBuffer(1, n, RATE), y = b.getChannelData(0), roll = dice(seed);
    const claps = Array.from({ length: 6 }, (_, i) => ({ at: i ? 0.15 + roll() * seconds * 0.55 : 0.02, loud: i ? 0.25 + roll() * 0.5 : 1, long: 0.25 + roll() * 0.6 }));
    let a = 0, low = 0;
    for (let i = 0; i < n; i++) {
        const t = i / RATE;
        let e = 0;
        for (const c of claps) if (t > c.at) e += c.loud * Math.min(1, (t - c.at) / 0.02) * Math.exp(-(t - c.at) / c.long);
        const cut = 0.012 + 0.09 * Math.exp(-t * 5);
        a += (roll() * 2 - 1 - a) * cut; low += (a - low) * cut * 1.6;
        y[i] = low * e * Math.min(1, (seconds - t) * 2);
    }
    return level(b, 0.2);
}

const rms = (y: Float32Array) => { let s = 0; for (const v of y) s += v * v; return Math.sqrt(s / Math.max(1, y.length)); };
function level(b: AudioBuffer, to: number): AudioBuffer {
    const y = b.getChannelData(0), g = to / Math.max(1e-4, rms(y));
    for (let i = 0; i < y.length; i++) y[i] *= g;
    return b;
}

const kept = new Map<string, Promise<AudioBuffer | null>>();
/** A sound of the game, one channel, always at the same loudness */
function fetched(sound: string): Promise<AudioBuffer | null> {
    let p = kept.get(sound);
    if (!p) {
        p = fetch(`/${sound}.mp3`).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).then(b => soundManager.decode(b)).then(async b => {
            const off = new OfflineAudioContext(1, Math.ceil(b.duration * RATE), RATE), src = off.createBufferSource();
            src.buffer = b; src.connect(off.destination); src.start();
            return level(await off.startRendering(), 0.1);
        }).catch(() => { kept.delete(sound); return null; });
        kept.set(sound, p);
    }
    return p;
}

function echoOf(ctx: BaseAudioContext, seconds: number, bright: number): AudioBuffer {
    const n = Math.round(seconds * RATE), b = ctx.createBuffer(1, n, RATE), y = b.getChannelData(0), roll = dice(99), k = Math.min(0.9, bright / RATE * 4);
    let a = 0;
    for (let i = 0; i < n; i++) { const t = i / n; a += (roll() * 2 - 1 - a) * k * (1 - 0.7 * t); y[i] = a * Math.exp(-5.5 * t) * Math.min(1, i / 60); }
    return b;
}

/** The pulses of the recording being worked on, found once */
let studied: { of: Samples; pulses: Pulses } | null = null;
const said = (dry: Samples) => (studied?.of === dry ? studied : (studied = { of: dry, pulses: pulses(dry, RATE) })).pulses;

/** How long the words last once slowed down or hurried, in seconds */
export const spokenFor = (dry: Samples, look: VoiceLook) => dry.length / RATE / (look.speed / 100);

export async function dress(dry: Samples, look: VoiceLook): Promise<Samples> {
    const who = CHARACTERS.find(c => c.id === look.character) ?? CHARACTERS[0], where = PLACES.find(p => p.id === look.place) ?? PLACES[0];
    const magic = look.magic / 100, speed = look.speed / 100, most = MAX_VOICE_MS / 1000;
    const noises = look.noises.map(s => ({ ...s, is: NOISES.find(n => n.id === s.id) })).filter(s => s.is);
    const [bed, ...sounds] = await Promise.all([where.sound && look.ambience ? fetched(where.sound) : null, ...noises.map(s => (s.is!.sound ? fetched(s.is!.sound) : null))]);

    const talk = spokenFor(dry, look), hall = (who.hall ?? 0) * magic, room = where.room;
    const tail = Math.max(where.id !== 'aucun' ? 0.7 : 0, room ? Math.min(1.6, room[0] * 0.6) : 0, hall * 1.6, magic * (who.echo ?? 0) * (who.every ?? 0) * 4);
    const lengths = noises.map((s, i) => s.at + (sounds[i]?.duration ?? (s.is!.sound ? 0 : 3.6)));
    const total = Math.min(most, Math.max(look.start + talk + tail, ...lengths));
    const off = new OfflineAudioContext(1, Math.max(1, Math.round(total * RATE)), RATE);
    const gain = (v: number, to: AudioNode = out) => { const g = off.createGain(); g.gain.value = v; g.connect(to); return g; };
    const play = (samples: Samples | AudioBuffer, at: number, to: AudioNode) => {
        const src = off.createBufferSource();
        if (samples instanceof AudioBuffer) src.buffer = samples;
        else { src.buffer = off.createBuffer(1, samples.length, RATE); src.buffer.copyToChannel(samples, 0); }
        src.connect(to); src.start(at);
        return src;
    };
    const out: AudioNode = off.destination;

    // The voice, and those that go with it
    const untouched = !look.pitch && !look.size && speed === 1 && !(who.tremble && magic);
    const p = said(dry), voice = off.createGain();
    const one = (l: Layer) => shift(dry, RATE, { pitch: look.pitch + (l.pitch ?? 0), size: look.size + (l.size ?? 0), speed, tremble: (who.tremble ?? 0) * magic, rate: who.rate }, p);
    play(untouched ? dry : one({ gain: 1 }), look.start, voice);
    if (magic) for (const l of who.layers ?? []) play(one(l), look.start + (l.late ?? 0), gain(l.gain * magic, voice));

    voice.gain.value = 1 / Math.sqrt(1 + (who.layers ?? []).reduce((n, l) => n + (l.gain * magic) ** 2, 0));
    let last: AudioNode = voice;
    if (who.growl && magic) {
        // A throat that rattles: the voice beats 30 times a second, and is pushed until it breaks up
        const beat = off.createGain(), sway = off.createOscillator(), depth = off.createGain(), push = off.createWaveShaper(), hard = 1 + 7 * who.growl * magic;
        beat.gain.value = 1 - 0.35 * who.growl * magic; depth.gain.value = 0.35 * who.growl * magic;
        sway.type = 'triangle'; sway.frequency.value = 31; sway.connect(depth); depth.connect(beat.gain); sway.start();
        push.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * hard) / Math.tanh(hard)); push.oversample = '4x';
        const dark = off.createBiquadFilter(); dark.type = 'lowpass'; dark.frequency.value = 5200 - 1800 * who.growl * magic;
        last.connect(beat); beat.connect(push); // Pushed, it is louder: brought back to where it was
        push.connect(dark); const back = off.createGain(); back.gain.value = 0.16 * Math.tanh(hard) / Math.tanh(0.16 * hard); dark.connect(back); last = back;
    }
    if (who.helmet && magic) {
        // Inside a helmet: narrow, with the ring of the metal
        const thin = off.createBiquadFilter(), box = off.createBiquadFilter(), sum = off.createGain(), h = who.helmet * magic;
        thin.type = 'highpass'; thin.frequency.value = 120 + 260 * h; box.type = 'peaking'; box.frequency.value = 1150; box.Q.value = 1.4; box.gain.value = 9 * h;
        last.connect(thin); thin.connect(box); box.connect(sum);
        [[0.0031, 0.5], [0.0047, -0.42], [0.0083, 0.34], [0.0121, -0.26]].forEach(([s, v]) => { const d = off.createDelay(0.05); d.delayTime.value = s; box.connect(d); d.connect(gain(v * h, sum)); });
        last = sum;
    }
    const spoken = off.createGain();
    last.connect(spoken);
    if (who.echo && magic) {
        // Each answer is softer and darker than the one before
        let from: AudioNode = last;
        for (let i = 1; i <= 4; i++) {
            const d = off.createDelay(1), f = off.createBiquadFilter(), g = gain(who.echo * magic * (i === 1 ? 0.8 : 0.6), spoken);
            d.delayTime.value = who.every ?? 0.25; f.type = 'lowpass'; f.frequency.value = 3400 / i ** 0.4;
            from.connect(d); d.connect(f); f.connect(g); from = g;
        }
    }

    // The words first at their usual loudness, whatever was done to them; the rest is set against them
    const scene = off.createGain(), words = off.createGain();
    spoken.connect(words); words.connect(scene); scene.connect(out);
    const reverb = (seconds: number, bright: number, part: number, from: AudioNode) => {
        const c = off.createConvolver(); c.buffer = echoOf(off, seconds, bright);
        from.connect(c); c.connect(gain(part, scene));
    };
    if (hall) reverb(2.6, 4200, hall * 1.5, words);
    if (room) reverb(room[0], room[2], room[1] * 2.2, words);

    const around = look.ambience / 100;
    if (around && (bed || where.storm)) {
        const air = gain(0, scene), loud = 1.5 * around ** 1.4 * (where.loud ?? 1);
        air.gain.setValueAtTime(0, 0); air.gain.linearRampToValueAtTime(loud, Math.min(0.35, total / 4));
        air.gain.setValueAtTime(loud, Math.max(0.36, total - 0.9)); air.gain.linearRampToValueAtTime(0, total);
        if (where.storm) [0, 2.7, 5.6, 8.4].filter(t => t < total - 0.8).forEach((t, i) => play(thunder(off, 31 + i * 17), t, gain(i % 2 ? 0.32 : 0.5, air)));
        else if (bed) {
            // Laid end to end, each one fading into the next
            const lap = Math.min(0.7, bed.duration / 3);
            for (let t = 0; t < total; t += bed.duration - lap) {
                const g = gain(1, air);
                if (t) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + lap); }
                g.gain.setValueAtTime(1, t + bed.duration - lap); g.gain.linearRampToValueAtTime(0, t + bed.duration);
                play(bed, t, g);
            }
        }
    }
    noises.forEach((s, i) => { const b = sounds[i] ?? (s.is!.sound ? null : thunder(off, 5)); if (b && s.at < total) play(b, s.at, gain(s.is!.sound ? 1.3 : 0.75, scene)); });

    const y = (await off.startRendering()).getChannelData(0) as Samples;
    return finish(y);
}

/** Never louder than the other voices, never cracked, and it ends softly */
export function finish(y: Samples): Samples {
    const step = RATE / 50, levels: number[] = [];
    for (let i = 0; i + step <= y.length; i += step) levels.push(rms(y.subarray(i, i + step)));
    const top = Math.max(1e-4, ...levels), loud = levels.filter(l => l > top * 0.25), mean = Math.sqrt(loud.reduce((n, l) => n + l * l, 0) / Math.max(1, loud.length));
    const g = Math.min(6, 0.16 / Math.max(1e-4, mean)), fade = Math.min(y.length >> 2, step * 3);
    for (let i = 0; i < y.length; i++) {
        const v = y[i] * g, a = Math.abs(v);
        y[i] = (a <= 0.7 ? v : Math.sign(v) * (0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27))) * Math.min(1, (y.length - 1 - i) / fade);
    }
    return y;
}
