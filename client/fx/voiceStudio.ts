/**
 * The studio of the voices: a recording becomes a giant, a ghost or a choir, somewhere, with noises around it.
 * All is worked out in the browser; what is sent is an ordinary sound, that every player hears as it is.
 */
import { soundManager } from '../managers/SoundManager';
import { MAX_SOURCE_MS, MAX_VOICE_MS, PLAIN, RECORDING_RATE, VoiceClip, VoiceLook } from '../../shared/voiceRecording';
import { pulses, Pulses, Samples, shift } from '../utils/voiceShift';

interface Layer { pitch?: number; size?: number; /** Loudness when the magic is at 100 */ gain: number; /** seconds */ late?: number }
export interface Character {
    id: string; name: string; /** Card whose picture is shown */ card: string; pitch: number; size: number; speed: number; magic: number;
    /** What the magic does: other voices on top, growl, trembling, echo, helmet */
    layers?: Layer[]; growl?: number; tremble?: number; rate?: number; echo?: number; /** seconds */ every?: number; hall?: number; helmet?: number; /** Always the same note */ flat?: number; /** Buzzing of a machine */ buzz?: number;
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
    { id: 'enfant', name: 'Enfant', card: 'urchin', pitch: 5, size: -5, speed: 106, magic: 0, echo: 0.4, every: 0.18, hall: 0.3 },
    { id: 'vieillard', name: 'Vieillard', card: 'hermit', pitch: -1, size: -1, speed: 82, magic: 55, tremble: 1.5, rate: 5.5, growl: 0.3 },
    { id: 'automate', name: 'Automate', card: 'golem', pitch: -3, size: 1, speed: 94, magic: 85, flat: 1, buzz: 0.75, helmet: 0.5 },
    { id: 'sirene', name: 'Sirène', card: 'siren', pitch: 4, size: -1, speed: 88, magic: 65, layers: [{ pitch: 7, size: -1, gain: 0.4, late: 0.04 }, { pitch: 12, gain: 0.25, late: 0.09 }], tremble: 0.6, rate: 5, echo: 0.4, every: 0.36, hall: 1.1 },
    { id: 'vampire', name: 'Vampire', card: 'vampire', pitch: -4, size: 3, speed: 86, magic: 55, layers: [{ pitch: 0.25, size: 1, gain: 0.5, late: 0.03 }], tremble: 0.35, rate: 3, hall: 0.9 },
    { id: 'ivrogne', name: 'Ivrogne', card: 'beggar', pitch: -2, size: 3, speed: 80, magic: 65, tremble: 2.6, rate: 1.7, growl: 0.25 },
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
    { id: 'village', name: 'Village', card: 'village', sound: 'voices/village_place', room: [0.5, 0.07, 3400] },
    { id: 'jardin', name: 'Jardin', card: 'gardens', sound: 'voices/gardens_oiseaux', room: [0.4, 0.05, 3000] },
    { id: 'nuit', name: 'Nuit', card: 'moat', sound: 'voices/moat_grenouilles', room: [0.8, 0.09, 2400] },
    { id: 'mine', name: 'Mine', card: 'mine', sound: 'voices/mine_galerie', room: [1.5, 0.4, 2000] },
    { id: 'laboratoire', name: 'Laboratoire', card: 'laboratory', sound: 'voices/laboratory_bouillon', room: [0.6, 0.15, 3600] },
    { id: 'trone', name: 'Salle du trône', card: 'throne_room', room: [2.2, 0.42, 4600] },
];

/** What may be added to one voice, whoever speaks */
export const EFFECTS: { id: string; name: string }[] = [
    { id: 'loin', name: 'Au loin' }, { id: 'porte', name: 'Derrière une porte' }, { id: 'eau', name: 'Sous l’eau' }, { id: 'puits', name: 'Au fond d’un puits' },
    { id: 'cornet', name: 'Porte-voix' }, { id: 'echo', name: 'Écho' }, { id: 'double', name: 'Dédoublée' }, { id: 'fureur', name: 'Enragée' },
    { id: 'tremble', name: 'Grelottante' }, { id: 'hache', name: 'Hachée' }, { id: 'begaie', name: 'Bégaiement' }, { id: 'monte', name: 'Monte dans l’aigu' },
    { id: 'descend', name: 'Tombe dans le grave' }, { id: 'plate', name: 'Monotone' }, { id: 'approche', name: 'S’approche' }, { id: 'eloigne', name: 'S’éloigne' },
];

type Noise = { id: string; name: string; sound?: string; gain?: number };
export const NOISE_GROUPS: { name: string; noises: Noise[] }[] = [
    { name: 'Les gens', noises: [
        { id: 'rires', name: 'Rires', sound: 'sounds/gen/react_haha_1' }, { id: 'rire_fou', name: 'Autre rire', sound: 'sounds/gen/react_haha_2' }, { id: 'foule', name: 'Acclamations', sound: 'voices/festival_acclamations' },
        { id: 'enfants', name: 'Enfants', sound: 'voices/village_enfants' }, { id: 'sante', name: 'On trinque', sound: 'sounds/gen/react_sante_1' }] },
    { name: 'Les bêtes', noises: [
        { id: 'chien', name: 'Chien', sound: 'sounds/gen/dog_1' }, { id: 'grenouille', name: 'Grenouille', sound: 'sounds/gen/frog_1' }, { id: 'bete', name: 'Bête', sound: 'sounds/gen/beast_2' }, { id: 'cheval', name: 'Cheval', sound: 'sounds/gen/ride_1' }] },
    { name: 'Bagarre', noises: [
        { id: 'epee', name: 'Épée', sound: 'sounds/gen/steel_2' }, { id: 'coup', name: 'Coup', sound: 'sounds/gen/attack_1' }, { id: 'explosion', name: 'Explosion', sound: 'voices/laboratory_explosion' }, { id: 'siege', name: 'Catapulte', sound: 'sounds/gen/siege_1' },
        { id: 'demolition', name: 'Mur qui tombe', sound: 'voices/remodel_demolition' }, { id: 'feu', name: 'Flammes', sound: 'sounds/gen/fire_1' }] },
    { name: 'Objets', noises: [
        { id: 'pieces', name: 'Pièces', sound: 'sounds/gen/coins_big_1' }, { id: 'porte', name: 'Porte qui grince', sound: 'voices/secret_passage_grincement' }, { id: 'trappe', name: 'Trappe', sound: 'voices/cellar_trappe' }, { id: 'enclume', name: 'Enclume', sound: 'sounds/gen/forge_1' },
        { id: 'fioles', name: 'Fioles', sound: 'voices/laboratory_fioles' }, { id: 'scie', name: 'Scie', sound: 'voices/remodel_scie' }, { id: 'plongeon', name: 'Plongeon', sound: 'voices/moat_plongeon' }] },
    { name: 'Magie et ciel', noises: [
        { id: 'magie', name: 'Sortilège', sound: 'sounds/gen/magic_3' }, { id: 'spectre', name: 'Spectre', sound: 'sounds/gen/ghost_1' }, { id: 'malediction', name: 'Malédiction', sound: 'sounds/gen/curse_1' }, { id: 'chaudron', name: 'Chaudron', sound: 'sounds/gen/brew_1' }, { id: 'tonnerre', name: 'Tonnerre' }] },
    { name: 'Musique', noises: [
        { id: 'fanfare', name: 'Fanfare', sound: 'sounds/gen/royal_1' }, { id: 'cloche', name: 'Cloche', sound: 'voices/chapel_cloche' }, { id: 'sacre', name: 'Chœur sacré', sound: 'sounds/gen/holy_1' }, { id: 'fete', name: 'Fête', sound: 'sounds/gen/festive_1' },
        { id: 'suspense', name: 'Suspense', sound: 'sounds/gen/suspense_a_1' }, { id: 'gagne', name: 'Victoire', sound: 'sounds/gen/victory_1' }, { id: 'perdu', name: 'Défaite', sound: 'sounds/gen/defeat_1' }] },
];
export const NOISES: Noise[] = NOISE_GROUPS.flatMap(g => g.noises);
/** A long one is cut, softly */
const NOISE_MOST = 6;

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

// ---------------------------------------------------------------- The voices, one by one

/** The voices of a sound; a look of before the timeline has one, which says everything */
export const clipsOf = (look: VoiceLook, seconds: number): VoiceClip[] =>
    look.clips ?? [{ character: look.character, pitch: look.pitch, size: look.size, speed: look.speed, magic: look.magic, from: 0, to: seconds, at: look.start, volume: 100, effects: [] }];
export const newClip = (from: number, to: number, at: number): VoiceClip => ({ character: PLAIN.character, pitch: 0, size: 0, speed: 100, magic: 0, from, to, at, volume: 100, effects: [] });
const bare = (c: VoiceClip) => !c.pitch && !c.size && c.speed === 100 && !c.magic && !c.back && !c.effects.length;
/** Nothing was done to what was said: it is sent as it is */
export const isUntouched = (look: VoiceLook, seconds: number) => {
    const [c, other] = clipsOf(look, seconds);
    return !other && bare(c) && c.from < 0.01 && c.to > seconds - 0.01 && look.place === PLAIN.place && !look.noises.length;
};
const force = (c: VoiceClip, id: string) => (c.effects.find(e => e.id === id)?.force ?? 0) / 100;
const stammer = (c: VoiceClip) => (force(c, 'begaie') ? 1 + Math.round(force(c, 'begaie') * 3) : 0);
const STAMMER = 0.15;
/** How long the words of a voice last once slowed down or hurried, in seconds */
export const lasts = (c: VoiceClip) => (c.to - c.from + stammer(c) * STAMMER) / (c.speed / 100);

/** The piece of the recording this voice says, with its pulses: found once */
const pieces = new WeakMap<Samples, Map<string, { x: Samples; pulses?: Pulses }>>();
function pieceOf(source: Samples, c: VoiceClip) {
    let known = pieces.get(source);
    if (!known) pieces.set(source, known = new Map());
    const key = [c.from, c.to, !!c.back, stammer(c)].join();
    let p = known.get(key);
    if (!p) {
        let x = source.slice(Math.round(c.from * RATE), Math.round(c.to * RATE));
        if (c.back) x.reverse();
        const again = stammer(c), n = Math.round(STAMMER * RATE), edge = Math.min(RATE / 100, x.length >> 2);
        if (again && x.length > n) {
            // The first sound that is heard, several times, then the words
            let first = 0;
            while (first < x.length - n && Math.abs(x[first]) < 0.08) first++;
            const y = new Float32Array(x.length + again * n);
            y.set(x.subarray(0, first));
            for (let k = 0; k < again; k++) for (let i = 0; i < n * 0.8; i++) y[first + k * n + i] = x[first + i] * Math.min(1, i / edge, (n * 0.8 - i) / edge);
            y.set(x.subarray(first), first + again * n);
            x = y;
        }
        // Cut in the middle of a word, it does not click
        for (let i = 0; i < edge; i++) { x[i] *= i / edge; x[x.length - 1 - i] *= i / edge; }
        known.set(key, p = { x });
        if (known.size > 40) known.delete(known.keys().next().value!);
    }
    return p;
}

const made = new WeakMap<Samples, Map<string, Promise<Samples>>>();
/** What a voice sounds like alone, always at the same loudness; made once for the same settings */
function voiceOf(source: Samples, c: VoiceClip): Promise<Samples> {
    let known = made.get(source);
    if (!known) made.set(source, known = new Map());
    const key = JSON.stringify({ ...c, at: 0, volume: 0 });
    let v = known.get(key);
    if (!v) {
        known.set(key, v = speak(source, c));
        v.catch(() => known!.delete(key));
        if (known.size > 30) known.delete(known.keys().next().value!);
    }
    return v;
}

/** A studio of its own for each sound: what the voice goes through, and what is laid end to end */
function studio(seconds: number) {
    const off = new OfflineAudioContext(1, Math.max(1, Math.round(seconds * RATE)), RATE);
    const gain = (v: number, to?: AudioNode) => { const g = off.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    const filter = (type: BiquadFilterType, hz: number, from?: AudioNode, q = 0.7, db = 0) => { const f = off.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.Q.value = q; f.gain.value = db; from?.connect(f); return f; };
    const late = (s: number, from: AudioNode, most = 1) => { const d = off.createDelay(most); d.delayTime.value = s; from.connect(d); return d; };
    /** Something that goes up and down: added to a setting */
    const sway = (hz: number, depth: number, to: AudioParam, type: OscillatorType = 'sine') => { const o = off.createOscillator(); o.type = type; o.frequency.value = hz; o.connect(gain(depth)).connect(to); o.start(); };
    const play = (samples: Samples | AudioBuffer, at: number, to: AudioNode) => {
        const src = off.createBufferSource();
        if (samples instanceof AudioBuffer) src.buffer = samples;
        else { src.buffer = off.createBuffer(1, samples.length, RATE); src.buffer.copyToChannel(samples, 0); }
        src.connect(to); src.start(at);
        return src;
    };
    const reverb = (s: number, bright: number, part: number, from: AudioNode, to: AudioNode) => { const c = off.createConvolver(); c.buffer = echoOf(off, s, bright); from.connect(c); c.connect(gain(part, to)); };
    /** Pushed until it breaks up, then brought back to where it was */
    const push = (from: AudioNode, hard: number, dark: number) => {
        const p = off.createWaveShaper();
        p.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * hard) / Math.tanh(hard)); p.oversample = '4x';
        from.connect(p);
        return filter('lowpass', dark, p).connect(gain(0.16 * Math.tanh(hard) / Math.tanh(0.16 * hard)));
    };
    return { off, gain, filter, late, sway, play, reverb, push, end: async () => (await off.startRendering()).getChannelData(0) as Samples };
}
type Desk = ReturnType<typeof studio>;

/** The effects, in the order they are heard: the voice goes in, something else comes out. f is the slider, 0 to 1 */
const TREAT: Record<string, { tail?: number; do: (d: Desk, from: AudioNode, f: number, seconds: number) => AudioNode }> = {
    fureur: { do: (d, from, f) => d.push(from, 2 + 14 * f, 5600 - 1800 * f) },
    cornet: { do: (d, from, f) => d.push(d.filter('peaking', 1500, d.filter('lowpass', 4200 - 1700 * f, d.filter('highpass', 300 + 350 * f, from)), 1, 9 * f), 1.5 + 5 * f, 4200) },
    tremble: { do: (d, from, f) => { const g = d.gain(1 - 0.42 * f); d.sway(8.5, 0.42 * f, g.gain); from.connect(g); return g; } },
    hache: { do: (d, from, f) => {
        // A square that opens and closes, its corners rounded
        const g = d.gain(1 - 0.5 * f), corner = d.filter('lowpass', 90), o = d.off.createOscillator();
        o.type = 'square'; o.frequency.value = 9; o.connect(d.gain(0.5 * f)).connect(corner); corner.connect(g.gain); o.start(); from.connect(g);
        return g;
    } },
    double: { tail: 0.1, do: (d, from, f) => {
        const sum = d.gain(1);
        from.connect(sum);
        [[0.021, 0.9, 0.0028], [0.034, 0.6, -0.0034]].forEach(([s, hz, depth]) => { const l = d.late(s, from); d.sway(hz, depth, l.delayTime); l.connect(d.gain(0.85 * f, sum)); });
        return sum;
    } },
    eau: { tail: 0.3, do: (d, from, f) => {
        const low = d.filter('lowpass', 1300 - 850 * f, d.filter('lowpass', 1700 - 900 * f, from), 2.5), wave = d.late(0.02, low);
        d.sway(3.2, 0.0035 * f, wave.delayTime); d.sway(5.3, 220 * f, low.frequency);
        return wave.connect(d.gain(1.5 + f));
    } },
    porte: { tail: 0.2, do: (d, from, f) => d.filter('peaking', 180, d.filter('lowpass', 1500 - 1050 * f, d.filter('lowpass', 1900 - 1200 * f, from)), 1, 5 * f).connect(d.gain(1.3 + 0.9 * f)) },
    puits: { tail: 1.4, do: (d, from, f) => {
        const sum = d.gain(1), loop = d.off.createDelay(1), back = d.filter('lowpass', 2300), again = d.gain(0.3 + 0.35 * f);
        from.connect(d.gain(1 - 0.3 * f, sum)); loop.delayTime.value = 0.083;
        from.connect(loop); loop.connect(back); back.connect(again); again.connect(loop); back.connect(d.gain(0.9 * f, sum));
        d.reverb(1.8, 1900, 1.6 * f, from, sum);
        return sum;
    } },
    loin: { tail: 1.3, do: (d, from, f) => {
        const sum = d.gain(1), thin = d.filter('lowpass', 3800 - 2200 * f, d.filter('highpass', 200 + 350 * f, from));
        thin.connect(d.gain(1 - 0.6 * f, sum)); d.reverb(2.4, 2300, 1.7 * f, thin, sum);
        return sum;
    } },
    echo: { tail: 1.8, do: (d, from, f) => {
        const sum = d.gain(1);
        from.connect(sum);
        let last = from;
        for (let i = 1; i <= 5; i++) { const g = d.gain(0.35 + 0.4 * f, sum); d.filter('lowpass', 3600 / i ** 0.4, d.late(0.34, last)).connect(g); last = g; }
        return sum;
    } },
    approche: { do: (d, from, f, s) => travel(d, from, f, s, true) },
    eloigne: { tail: 0.6, do: (d, from, f, s) => travel(d, from, f, s, false) },
};
/** From far away to the ear, or the other way */
function travel(d: Desk, from: AudioNode, f: number, seconds: number, near: boolean): AudioNode {
    const g = d.gain(1), low = d.filter('lowpass', 9000), sum = d.gain(1), far = [1 - 0.9 * f, 9000 - 7900 * f] as const, close = [1, 9000] as const, [a, b] = near ? [far, close] : [close, far];
    g.gain.setValueAtTime(a[0], 0); g.gain.linearRampToValueAtTime(b[0], seconds);
    low.frequency.setValueAtTime(a[1], 0); low.frequency.exponentialRampToValueAtTime(b[1], seconds);
    from.connect(low); low.connect(g); g.connect(sum); d.reverb(1.6, 2400, 0.35 * f, low, sum);
    return sum;
}

async function speak(source: Samples, c: VoiceClip): Promise<Samples> {
    const who = CHARACTERS.find(x => x.id === c.character) ?? CHARACTERS[0], magic = c.magic / 100, speed = c.speed / 100, piece = pieceOf(source, c);
    if (bare(c)) return piece.x;
    const flat = Math.max((who.flat ?? 0) * magic, force(c, 'plate')), climb = 14 * (force(c, 'monte') - force(c, 'descend')), tremble = (who.tremble ?? 0) * magic, hall = (who.hall ?? 0) * magic;
    const talk = piece.x.length / RATE / speed, treats = Object.keys(TREAT).filter(id => force(c, id));
    const tail = Math.max(0.05, hall * 1.6, magic * (who.echo ?? 0) * (who.every ?? 0) * 4) + treats.reduce((n, id) => Math.max(n, TREAT[id].tail ?? 0), 0);
    const d = studio(Math.min(MAX_VOICE_MS / 1000, talk + tail)), { off, gain } = d;

    // The voice, and those that go with it
    const untouched = !c.pitch && !c.size && speed === 1 && !tremble && !flat && !climb;
    const p = untouched && !who.layers ? undefined : (piece.pulses ??= pulses(piece.x, RATE));
    const one = (l: Layer) => shift(piece.x, RATE, { pitch: c.pitch + (l.pitch ?? 0), size: c.size + (l.size ?? 0), speed, tremble, rate: who.rate, flat, climb }, p);
    const voice = gain(1 / Math.sqrt(1 + (who.layers ?? []).reduce((n, l) => n + (l.gain * magic) ** 2, 0)));
    d.play(untouched ? piece.x : one({ gain: 1 }), 0, voice);
    if (magic) for (const l of who.layers ?? []) d.play(one(l), l.late ?? 0, gain(l.gain * magic, voice));

    let last: AudioNode = voice;
    if (who.buzz && magic) {
        // Two metal reeds instead of a throat
        const sum = gain(1), ring = gain(0), b = who.buzz * magic;
        last.connect(gain(1 - 0.6 * b, sum)); last.connect(ring); ring.connect(gain(1.1 * b, sum)); d.sway(58, 1, ring.gain, 'triangle');
        last = sum;
    }
    if (who.growl && magic) {
        // A throat that rattles: the voice beats 30 times a second, and is pushed until it breaks up
        const beat = gain(1 - 0.35 * who.growl * magic);
        d.sway(31, 0.35 * who.growl * magic, beat.gain, 'triangle');
        last.connect(beat);
        last = d.push(beat, 1 + 7 * who.growl * magic, 5200 - 1800 * who.growl * magic);
    }
    if (who.helmet && magic) {
        // Inside a helmet: narrow, with the ring of the metal
        const h = who.helmet * magic, box = d.filter('peaking', 1150, d.filter('highpass', 120 + 260 * h, last), 1.4, 9 * h), sum = gain(1);
        box.connect(sum);
        [[0.0031, 0.5], [0.0047, -0.42], [0.0083, 0.34], [0.0121, -0.26]].forEach(([s, v]) => d.late(s, box).connect(gain(v * h, sum)));
        last = sum;
    }
    for (const id of treats) last = TREAT[id].do(d, last, force(c, id), talk);
    const out = gain(1, off.destination);
    last.connect(out);
    if (who.echo && magic) {
        // Each answer is softer and darker than the one before
        let from = last;
        for (let i = 1; i <= 4; i++) { const g = gain(who.echo * magic * (i === 1 ? 0.8 : 0.6), out); d.filter('lowpass', 3400 / i ** 0.4, d.late(who.every ?? 0.25, from)).connect(g); from = g; }
    }
    if (hall) d.reverb(2.6, 4200, hall * 1.5, last, out);
    const y = await d.end(), g = Math.min(8, LOUD / spokenLevel(y));
    for (let i = 0; i < y.length; i++) y[i] *= g;
    return y;
}

// ---------------------------------------------------------------- All of them, somewhere, with noises

export async function dress(source: Samples, look: VoiceLook): Promise<Samples> {
    const where = PLACES.find(p => p.id === look.place) ?? PLACES[0], room = where.room, most = MAX_VOICE_MS / 1000;
    const clips = clipsOf(look, source.length / RATE), noises = look.noises.map(s => ({ ...s, is: NOISES.find(n => n.id === s.id) })).filter(s => s.is);
    const [bed, voices, sounds] = await Promise.all([where.sound && look.ambience ? fetched(where.sound) : null, Promise.all(clips.map(c => voiceOf(source, c))), Promise.all(noises.map(s => (s.is!.sound ? fetched(s.is!.sound) : null)))]);

    const tail = Math.max(where.id !== PLAIN.place ? 0.7 : 0, room ? Math.min(1.6, room[0] * 0.6) : 0);
    const total = Math.min(most, Math.max(0.3, ...clips.map((c, i) => c.at + voices[i].length / RATE + tail), ...noises.map((s, i) => s.at + Math.min(NOISE_MOST, sounds[i]?.duration ?? (s.is!.sound ? 0 : 3.6)))));
    const { off, gain, play, reverb, end } = studio(total), scene = off.destination;
    const words = gain(1, scene);
    clips.forEach((c, i) => { if (c.at < total) play(voices[i], c.at, gain(c.volume / 100, words)); });
    if (room) reverb(room[0], room[2], room[1] * 2.2, words, scene);

    const around = look.ambience / 100;
    if (around && (bed || where.storm)) {
        const air = gain(0, scene), loud = 1.5 * around ** 1.4 * (where.loud ?? 1);
        air.gain.setValueAtTime(0, 0); air.gain.linearRampToValueAtTime(loud, Math.min(0.35, total / 4));
        air.gain.setValueAtTime(loud, Math.max(0.36, total - 0.9)); air.gain.linearRampToValueAtTime(0, total);
        if (where.storm) [0, 2.7, 5.6, 8.4, 11.2].filter(t => t < total - 0.8).forEach((t, i) => play(thunder(off, 31 + i * 17), t, gain(i % 2 ? 0.32 : 0.5, air)));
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
    noises.forEach((s, i) => {
        const b = sounds[i] ?? (s.is!.sound ? null : thunder(off, 5));
        if (!b || s.at >= total) return;
        const g = gain((s.is!.sound ? 1.3 : 0.75) * (s.volume ?? 100) / 100, scene);
        if (b.duration > NOISE_MOST) { g.gain.setValueAtTime(g.gain.value, s.at + NOISE_MOST - 1); g.gain.linearRampToValueAtTime(0, s.at + NOISE_MOST); }
        play(b, s.at, g);
    });
    return finish(await end());
}

/** One more recording for the same voice; what no voice uses any more leaves when there is no room. Null when there is still none */
export function recordMore(source: Samples, clips: VoiceClip[], more: Samples): { source: Samples; clips: VoiceClip[]; from: number; to: number } | null {
    const most = MAX_SOURCE_MS / 1000 * RATE;
    if (source.length + more.length > most) {
        const kept: [number, number][] = [];
        for (const c of [...clips].sort((a, b) => a.from - b.from)) {
            const last = kept[kept.length - 1];
            if (last && c.from <= last[1]) last[1] = Math.max(last[1], c.to); else kept.push([c.from, c.to]);
        }
        let at = 0;
        const parts = kept.map(([a, b]) => { const x = source.slice(Math.round(a * RATE), Math.round(b * RATE)), moved = at / RATE - a; at += x.length; return { a, b, x, moved }; });
        if (at + more.length > most) return null;
        source = new Float32Array(at);
        at = 0;
        for (const p of parts) { source.set(p.x, at); at += p.x.length; }
        clips = clips.map(c => { const p = parts.find(q => c.from >= q.a && c.to <= q.b)!; return { ...c, from: Math.max(0, c.from + p.moved), to: c.to + p.moved }; });
    }
    const all = new Float32Array(source.length + more.length);
    all.set(source); all.set(more, source.length);
    return { source: all, clips, from: source.length / RATE, to: all.length / RATE };
}

const LOUD = 0.16;
/** The level of the words, without the pauses */
function spokenLevel(y: Samples): number {
    const step = RATE / 50, levels: number[] = [];
    for (let i = 0; i + step <= y.length; i += step) levels.push(rms(y.subarray(i, i + step)));
    const top = Math.max(1e-4, ...levels), loud = levels.filter(l => l > top * 0.25);
    return Math.max(1e-4, Math.sqrt(loud.reduce((n, l) => n + l * l, 0) / Math.max(1, loud.length)));
}
/** Never louder than the other voices, never cracked, and it ends softly */
export function finish(y: Samples): Samples {
    const g = Math.min(6, LOUD / spokenLevel(y)), fade = Math.min(y.length >> 2, RATE / 50 * 3);
    for (let i = 0; i < y.length; i++) {
        const v = y[i] * g, a = Math.abs(v);
        y[i] = (a <= 0.7 ? v : Math.sign(v) * (0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27))) * Math.min(1, (y.length - 1 - i) / fade);
    }
    return y;
}
