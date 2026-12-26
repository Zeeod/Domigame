import { safeStorage } from '../utils/safeStorage';

/**
 * SoundManager - game sound effects and background music.
 *
 * Recorded sounds are mixed by tools/sound/mix.py into data/sounds (given by the server at /sounds/gen, listed in manifest.json): each effect
 * has a few variants, one picked at random and slightly re-pitched each time, so that nothing sounds
 * mechanical. An effect without a file is made on the fly with the Web Audio API, as below.
 *
 * The sounds imitate real things rather than beeps: paper for the cards (filtered noise),
 * metal for the coins (inharmonic partials), a small bell for the start of a turn, a fanfare
 * for a Province and for the end of the game. A short echo bus gives them a bit of room.
 */

export type SoundEffect =
    | 'click'
    | 'card_play'
    | 'card_draw'
    | 'card_gain'
    | 'shuffle'
    | 'coins'
    | 'coins_big'
    | 'turn_start'
    | 'turn_other'
    | 'error'
    | 'success'
    | 'hover'
    | 'trash'
    | 'attack'
    | 'curse'
    | 'province'
    | 'reveal'
    | 'victory'
    | 'defeat'
    | 'warning'
    // Signature cards (client/fx/recipes.ts)
    | 'fx_whoosh'
    | 'fx_slam'
    | 'fx_hammer'
    | 'fx_spell'
    | 'fx_orb'
    | 'fx_orb_hit'
    | 'fx_gold_hit';

/** Loaded with the page (the worlds of the cards come later) */
const EFFECTS = new Set<string>(['click', 'card_play', 'card_draw', 'card_gain', 'shuffle', 'coins', 'coins_big', 'turn_start', 'turn_other', 'error',
    'success', 'trash', 'attack', 'curse', 'province', 'reveal', 'victory', 'defeat', 'fx_whoosh', 'fx_slam', 'fx_hammer', 'fx_spell', 'fx_orb',
    'fx_orb_hit', 'fx_gold_hit'] satisfies SoundEffect[]);

class SoundManager {
    private ctx: AudioContext | null = null;
    private masterGain: GainNode | null = null;
    private room: GainNode | null = null;
    private noise: AudioBuffer | null = null;
    private isMuted = false;
    /** Effects and music have their own volume (0..1), kept in this browser */
    private sfxVolume = 1;
    private musicVolume = 0.35;
    private voiceVolume = 0.8;
    private tuneVolume = 0.4;
    private sfxGain: GainNode | null = null;
    private musicGain: GainNode | null = null;
    private voiceGain: GainNode | null = null;
    private tuneGain: GainNode | null = null;
    private tuneListener: () => void = () => undefined;
    /** Recorded variants per sound (from manifest.json), their decoded audio, the last one played */
    private variants: Record<string, number> = {};
    private buffers = new Map<string, AudioBuffer | null>();
    private lastVariant: Record<string, number> = {};
    private music: { source: AudioBufferSourceNode; track: string; fade: GainNode } | null = null;
    private musicWanted = false;
    /** The end of the game coming closer (0..1): a drone, then drums, over the sounds of the place */
    private suspense = 0;
    private tense: { source: AudioBufferSourceNode; gain: GainNode; from: number }[] = [];
    /** Track of the place where the game is played */
    private ambience = 'music_taverne';
    private worldsWanted = new Set<string>();
    private lastWorld = { id: '', at: -Infinity };
    /** Last time each sound started: the same sound many times in a row is played once */
    private lastPlayed: Partial<Record<SoundEffect, number>> = {};

    constructor() {
        if (typeof window === 'undefined') return;
        const AC = window.AudioContext || (window as any).webkitAudioContext;
        if (AC) {
            this.ctx = new AC();
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = 0.55;
            // Gentle compression so that several sounds together never get harsh
            const comp = this.ctx.createDynamicsCompressor();
            comp.threshold.value = -18;
            comp.ratio.value = 4;
            this.masterGain.connect(comp);
            comp.connect(this.ctx.destination);
            this.sfxGain = this.ctx.createGain();
            this.sfxGain.connect(this.masterGain);
            this.musicGain = this.ctx.createGain();
            this.musicGain.connect(comp);
            this.tuneGain = this.ctx.createGain();
            this.tuneGain.connect(comp);
            // The first click of the player woke it up: the tune of the page can start
            this.ctx.addEventListener('statechange', () => this.tuneListener());
            this.voiceGain = this.ctx.createGain();
            this.voiceGain.connect(this.masterGain);
            // Small room: two short echoes, low-passed
            this.room = this.ctx.createGain();
            this.room.gain.value = 0.18;
            const lp = this.ctx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.value = 2500;
            this.room.connect(lp);
            for (const [t, g] of [[0.045, 0.6], [0.11, 0.35]]) {
                const d = this.ctx.createDelay(0.5);
                d.delayTime.value = t;
                const dg = this.ctx.createGain();
                dg.gain.value = g;
                lp.connect(d); d.connect(dg); dg.connect(this.sfxGain!);
            }
            // One second of white noise, reused by every "paper" sound
            const len = this.ctx.sampleRate;
            this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
            const data = this.noise.getChannelData(0);
            for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        }
        const saved = safeStorage.get('dominion_muted');
        this.isMuted = saved === 'true';
        const sfx = parseFloat(safeStorage.get('dominion_sfx_volume') ?? '');
        if (!Number.isNaN(sfx)) this.sfxVolume = sfx;
        const music = parseFloat(safeStorage.get('dominion_music_volume') ?? '');
        if (!Number.isNaN(music)) this.musicVolume = music;
        const voice = parseFloat(safeStorage.get('dominion_voice_volume') ?? '');
        if (!Number.isNaN(voice)) this.voiceVolume = voice;
        const tune = parseFloat(safeStorage.get('dominion_tune_volume') ?? '');
        if (!Number.isNaN(tune)) this.tuneVolume = tune;
        this.applyVolumes();
        this.loadManifest();
        // Browsers start audio only after a click or a key: wake it up on the first one
        const wake = () => this.resume();
        window.addEventListener('pointerdown', wake, { passive: true });
        window.addEventListener('keydown', wake);
    }

    public setMute(muted: boolean) {
        this.isMuted = muted;
        safeStorage.set('dominion_muted', String(muted));
        if (!muted) this.resume();
        this.applyVolumes();
        if (!muted && this.musicWanted) this.startMusic();
        this.tuneListener();
    }

    public getVolumes() {
        return { sfx: this.sfxVolume, music: this.musicVolume, voice: this.voiceVolume, tune: this.tuneVolume };
    }

    public setVolumes(v: { sfx?: number; music?: number; voice?: number; tune?: number }) {
        if (v.tune !== undefined) {
            this.tuneVolume = Math.max(0, Math.min(1, v.tune));
            safeStorage.set('dominion_tune_volume', String(this.tuneVolume));
        }
        if (v.voice !== undefined) {
            this.voiceVolume = Math.max(0, Math.min(1, v.voice));
            safeStorage.set('dominion_voice_volume', String(this.voiceVolume));
        }
        if (v.sfx !== undefined) {
            this.sfxVolume = Math.max(0, Math.min(1, v.sfx));
            safeStorage.set('dominion_sfx_volume', String(this.sfxVolume));
        }
        if (v.music !== undefined) {
            this.musicVolume = Math.max(0, Math.min(1, v.music));
            safeStorage.set('dominion_music_volume', String(this.musicVolume));
            if (this.musicVolume > 0 && this.musicWanted) this.startMusic();
        }
        this.applyVolumes();
        if (v.tune !== undefined) this.tuneListener();
    }

    // --- Tunes (client/fx/tunes.ts chooses them) ---

    public tuneOn(): boolean { return !this.isMuted && this.tuneVolume > 0; }
    /** Browsers keep silent until the first click */
    public awake(): boolean { return !this.ctx || this.ctx.state === 'running'; }
    /** Told when a tune may have to start or stop */
    public onTuneChange(listener: () => void) { this.tuneListener = listener; }
    public connectTune(audio: HTMLAudioElement): GainNode | null {
        if (!this.ctx || !this.tuneGain) return null;
        const fade = this.ctx.createGain();
        fade.gain.value = 0;
        this.ctx.createMediaElementSource(audio).connect(fade);
        fade.connect(this.tuneGain);
        return fade;
    }
    public fadeTo(fade: GainNode | null, level: number, seconds: number) {
        if (!fade || !this.ctx) return;
        const t = this.ctx.currentTime;
        fade.gain.cancelScheduledValues(t);
        fade.gain.setValueAtTime(fade.gain.value, t);
        fade.gain.linearRampToValueAtTime(level, t + seconds);
    }

    /** Whether recorded music exists (the music slider is shown only then) */
    public hasMusic(): boolean {
        return this.musicTracks().length > 0;
    }

    /** Silence while the player records a voice: the microphone would hear the game */
    public silence(on: boolean) {
        this.silent = on;
        if (on) this.hush();
        this.applyVolumes();
    }
    private silent = false;

    private applyVolumes() {
        if (!this.ctx || !this.sfxGain || !this.musicGain) return;
        const t = this.ctx.currentTime;
        const off = this.isMuted || this.silent;
        this.sfxGain.gain.setTargetAtTime(off ? 0 : this.sfxVolume, t, 0.05);
        this.voiceGain?.gain.setTargetAtTime(off ? 0 : this.voiceVolume * 1.8, t, 0.05);
        this.musicGain.gain.setTargetAtTime(off ? 0 : this.musicVolume * 0.8, t, this.silent ? 0.05 : 0.3);
        this.tuneGain?.gain.setTargetAtTime(off ? 0 : this.tuneVolume, t, 0.1);
    }

    // --- Recorded sounds ---

    private async loadManifest() {
        try {
            const res = await fetch('/sounds/gen/manifest.json', { cache: 'no-cache' });
            if (!res.ok) return;
            this.variants = await res.json();
            // Everyday effects are decoded now, so that the first play is instant; the worlds of the cards
            // when a game needs them (preloadWorlds)
            for (const id of Object.keys(this.variants)) {
                if (!id.startsWith('music_') && (EFFECTS.has(id) || this.worldsWanted.has(id))) this.loadAll(id);
            }
            if (this.musicWanted) this.startMusic();
        } catch { /* no recorded sounds: the made-up ones are used */ }
    }

    private loadAll(id: string) {
        for (let i = 1; i <= (this.variants[id] ?? 0); i++) this.load(`${id}_${i}`);
    }

    /** The worlds (client/fx/themes.ts) of the cards of this game, ready before they are played */
    public preloadWorlds(ids: Iterable<string>) {
        for (const id of ids) {
            if (this.worldsWanted.has(id)) continue;
            this.worldsWanted.add(id);
            this.loadAll(id);
        }
    }

    /** The sound of a card's world. Several cards at once: the first is heard, the next ones are quieter or skipped */
    public playWorld(id: string, volume = 0.45) {
        this.listeners.forEach(l => l(id));
        if (this.isMuted || !this.ctx || this.ctx.state !== 'running') return;
        const now = performance.now(), since = now - this.lastWorld.at;
        if (since < 160 || (this.lastWorld.id === id && since < 500)) return;
        this.lastWorld = { id, at: now };
        this.preloadWorlds([id]);
        this.playRecorded(id, since < 1200 ? volume * 0.65 : volume);
    }

    /** A recorded sound by its name in the manifest (reactions, feats…); silent when it does not exist */
    public async playNamed(id: string, volume = 0.45) {
        if (this.isMuted || !this.ctx || this.ctx.state !== 'running' || !this.variants[id]) return;
        await Promise.all(Array.from({ length: this.variants[id] }, (_, i) => this.ready(`${id}_${i + 1}`)));
        this.playRecorded(id, volume);
    }

    private waiting = new Map<string, Promise<AudioBuffer | null>>();
    private ready(name: string): Promise<AudioBuffer | null> {
        const known = this.buffers.get(name);
        if (known) return Promise.resolve(known);
        let p = this.waiting.get(name);
        if (!p) {
            this.buffers.delete(name);
            p = this.load(name).finally(() => this.waiting.delete(name));
            this.waiting.set(name, p);
        }
        return p;
    }

    private async load(name: string): Promise<AudioBuffer | null> {
        if (this.buffers.has(name)) return this.buffers.get(name) ?? null;
        this.buffers.set(name, null);
        if (!this.ctx) return null;
        try {
            const res = await fetch(`/sounds/gen/${name}.mp3`);
            const buf = await this.ctx.decodeAudioData(await res.arrayBuffer());
            this.buffers.set(name, buf);
            return buf;
        } catch {
            return null;
        }
    }

    /** Plays a recorded variant of the sound; false when there is none ready (the made-up one plays then) */
    private playRecorded(effect: string, volume: number): boolean {
        const id = effect === 'warning' ? 'error' : effect;
        const n = this.variants[id];
        if (!n || !this.ctx || !this.sfxGain) return false;
        // Never the same variant twice in a row
        let k = 1 + Math.floor(Math.random() * n);
        if (n > 1 && k === this.lastVariant[id]) k = (k % n) + 1;
        const buf = this.buffers.get(`${id}_${k}`);
        if (!buf) return false;
        this.lastVariant[id] = k;
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        // A slightly different pitch each time: the same card played 5 times does not sound copied
        const long = buf.duration > 2;
        src.playbackRate.value = long ? 1 : 0.94 + Math.random() * 0.12;
        const g = this.ctx.createGain();
        g.gain.value = Math.max(0, Math.min(1, volume)) * 2;
        src.connect(g);
        g.connect(this.sfxGain);
        if (this.room && !long) g.connect(this.room);
        src.start();
        if (long) this.duckMusic(buf.duration);
        return true;
    }

    // --- Voices of the cards (client/fx/voices.ts) ---

    private voices = new Map<string, Promise<AudioBuffer | null>>();
    private voicesReady = new Map<string, AudioBuffer>();
    private speaking: { source: AudioBufferSourceNode; fade: GainNode; until: number } | null = null;
    private asked = '';

    public prepareVoice(url: string): Promise<AudioBuffer | null> {
        let p = this.voices.get(url);
        if (!p) {
            const ctx = this.ctx;
            p = !ctx ? Promise.resolve(null) : fetch(url).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
                .then(b => ctx.decodeAudioData(b)).then(b => { this.voicesReady.set(url, b); return b; })
                .catch(() => { this.voices.delete(url); return null; });
            this.voices.set(url, p);
        }
        return p;
    }

    /** Heard as soon as it is there, instead of the one that was speaking */
    public async speak(url: string) {
        this.hush();
        this.asked = url;
        const buf = await this.prepareVoice(url);
        if (buf && this.asked === url) this.say(buf);
    }

    /** The recording of the player, before it is sent; false when the sound is off */
    public tryVoice(samples: Float32Array<ArrayBuffer>, rate: number): boolean {
        if (!this.ctx) return false;
        this.hush();
        const buf = this.ctx.createBuffer(1, samples.length, rate);
        buf.copyToChannel(samples, 0);
        return this.say(buf);
    }
    public decode(b: ArrayBuffer): Promise<AudioBuffer> { return this.ctx ? this.ctx.decodeAudioData(b) : Promise.reject(new Error('no audio')); }

    /** During the game: false when it is not ready, or when somebody is still speaking (never two at once) */
    public speakNow(url: string): boolean {
        const buf = this.voicesReady.get(url);
        if (!buf) { this.prepareVoice(url); return false; }
        if (this.speaking && this.ctx && this.speaking.until > this.ctx.currentTime) return false;
        return this.say(buf);
    }

    /** The voice stops, softly */
    public hush() {
        this.asked = '';
        if (!this.speaking || !this.ctx) return;
        const { source, fade } = this.speaking, t = this.ctx.currentTime;
        this.speaking = null;
        fade.gain.setTargetAtTime(0, t, 0.04);
        try { source.stop(t + 0.25); } catch { /* already over */ }
    }

    private say(buf: AudioBuffer): boolean {
        if (this.isMuted || this.voiceVolume <= 0 || !this.ctx || !this.voiceGain || this.ctx.state !== 'running') return false;
        const source = this.ctx.createBufferSource(), fade = this.ctx.createGain();
        source.buffer = buf;
        source.connect(fade);
        fade.connect(this.voiceGain);
        source.start();
        this.speaking = { source, fade, until: this.ctx.currentTime + buf.duration - 0.3 };
        this.duckMusic(buf.duration);
        return true;
    }

    // --- Music ---

    private musicTracks(): string[] {
        return Object.keys(this.variants).filter(id => id.startsWith('music_') && this.variants[id] > 0);
    }

    /** Background music during a game (a recorded loop picked at random) */
    public async startMusic() {
        this.musicWanted = true;
        if (this.music || !this.ctx || !this.musicGain || this.musicVolume <= 0 || this.isMuted) return;
        const tracks = this.musicTracks();
        if (!tracks.length) return;
        const track = tracks.includes(this.ambience) ? this.ambience : tracks[0];
        const buf = await this.ready(`${track}_1`);
        if (!buf || this.music || !this.musicWanted) return;
        // The place changed while it was loading
        if (track !== this.ambience && tracks.includes(this.ambience)) { this.startMusic(); return; }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const fade = this.ctx.createGain();
        fade.gain.setValueAtTime(0.0001, this.ctx.currentTime);
        fade.gain.linearRampToValueAtTime(1, this.ctx.currentTime + 2);
        src.connect(fade);
        fade.connect(this.musicGain);
        src.start();
        this.music = { source: src, track, fade };
        if (this.suspense > 0) this.setSuspense(this.suspense);
    }

    /** The sounds of the place (client/fx/scenes.ts): the former ones fade away */
    public setAmbience(scene: string) {
        this.ambience = `music_${scene}`;
        if (!this.music || this.music.track === this.ambience || !this.variants[this.ambience]) return;
        const wanted = this.musicWanted;
        this.stopMusic(1.5);
        if (wanted) this.startMusic();
    }

    public stopMusic(seconds = 0.05) {
        this.musicWanted = false;
        this.endSuspense(seconds);
        if (!this.music || !this.ctx || !this.musicGain) return;
        const { source, fade } = this.music;
        this.music = null;
        const t = this.ctx.currentTime;
        fade.gain.cancelScheduledValues(t);
        fade.gain.setValueAtTime(fade.gain.value, t);
        fade.gain.linearRampToValueAtTime(0.0001, t + seconds);
        try { source.stop(t + seconds); } catch { /* already stopped */ }
    }

    public async setSuspense(level: number) {
        this.suspense = level;
        if (level > 0 && this.musicWanted && !this.tense.length && this.ctx && this.musicGain) {
            const bufs = await Promise.all(['suspense_a', 'suspense_b'].map(id => (this.variants[id] ? this.ready(`${id}_1`) : null)));
            if (this.tense.length || !this.musicWanted) return;
            bufs.forEach((buf, i) => {
                if (!buf) return;
                const source = this.ctx!.createBufferSource(), gain = this.ctx!.createGain();
                source.buffer = buf;
                source.loop = true;
                gain.gain.value = 0;
                source.connect(gain);
                gain.connect(this.musicGain!);
                source.start();
                // The drums only join in when the end is near
                this.tense.push({ source, gain, from: i ? 0.5 : 0 });
            });
        }
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        for (const { gain, from } of this.tense) gain.gain.setTargetAtTime(Math.max(0, (this.suspense - from) / (1 - from)) * 1.1, t, 2);
        // The place itself grows quieter
        this.music?.fade.gain.setTargetAtTime(1 - this.suspense * 0.4, t, 2);
    }

    private endSuspense(seconds: number) {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        for (const { source, gain } of this.tense) {
            gain.gain.cancelScheduledValues(t);
            gain.gain.setTargetAtTime(0, t, seconds / 4);
            try { source.stop(t + seconds); } catch { /* already stopped */ }
        }
        this.tense = [];
    }

    /** Music steps back while a fanfare plays */
    private duckMusic(seconds: number) {
        if (!this.ctx || this.isMuted) return;
        const t = this.ctx.currentTime;
        for (const [g, full] of [[this.musicGain?.gain, this.musicVolume * 0.8], [this.tuneGain?.gain, this.tuneVolume]] as const) {
            if (!g) continue;
            g.cancelScheduledValues(t);
            g.setTargetAtTime(full * 0.3, t, 0.08);
            g.setTargetAtTime(full, t + seconds, 0.6);
        }
    }

    public getMute(): boolean {
        return this.isMuted;
    }

    public resume() {
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => undefined);
    }

    private listeners = new Set<(effect: string) => void>();
    /** Told of every sound of the game, heard or not (the scenery reacts to them); the function returned stops it */
    public onEffect(listener: (effect: string) => void): () => void {
        this.listeners.add(listener);
        return () => { this.listeners.delete(listener); };
    }

    public play(effect: SoundEffect, volume = 0.5) {
        this.listeners.forEach(l => l(effect));
        if (this.isMuted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
        const now = performance.now();
        const minGap = effect === 'coins' || effect === 'card_draw' ? 45 : 70;
        if (effect === 'hover') return; // silent on purpose: a sound on every hover tires quickly
        if (now - (this.lastPlayed[effect] ?? 0) < minGap) return;
        this.lastPlayed[effect] = now;
        if (this.playRecorded(effect, volume)) return;
        const t = this.ctx.currentTime + 0.005;
        const v = Math.max(0, Math.min(1, volume)) * 1.6;

        switch (effect) {
            case 'click':
                this.tone(1500, t, 0.035, v * 0.25, 'sine', 900);
                this.paper(t, 0.02, v * 0.2, 4000, 3);
                return;
            case 'card_play':
                // A card snapped onto the table
                this.paper(t, 0.09, v * 0.55, 2200, 1.2, 1200);
                this.tone(160, t, 0.08, v * 0.35, 'sine', 90);
                return;
            case 'card_draw':
                this.paper(t, 0.07, v * 0.35, 3200, 1.5, 2000);
                return;
            case 'card_gain':
                // A swish, then the card lands
                this.paper(t, 0.18, v * 0.4, 1200, 1.2, 3400);
                this.paper(t + 0.17, 0.06, v * 0.4, 1800, 1.5);
                this.tone(130, t + 0.17, 0.07, v * 0.3, 'sine', 80);
                return;
            case 'shuffle':
                // A riffle: many small paper ticks
                for (let i = 0; i < 16; i++) {
                    const ti = t + i * 0.028 + Math.random() * 0.01;
                    this.paper(ti, 0.03, v * (0.25 + Math.random() * 0.15), 2500 + Math.random() * 2500, 2);
                }
                this.paper(t + 0.48, 0.08, v * 0.4, 1500, 1.2);
                return;
            case 'coins_big':
                for (let i = 0; i < 6; i++) this.coin(t + i * 0.05 + Math.random() * 0.03, v * (0.55 - i * 0.06));
                return;
            case 'coins':
                // Two or three coins clinking
                for (let i = 0; i < 3; i++) this.coin(t + i * 0.06 + Math.random() * 0.02, v * (0.5 - i * 0.1));
                return;
            case 'turn_start':
                // Small bell, two notes
                this.bell(659.25, t, 1.4, v * 0.4);
                this.bell(987.77, t + 0.12, 1.6, v * 0.35);
                return;
            case 'turn_other':
                this.bell(523.25, t, 0.9, v * 0.18);
                return;
            case 'reveal':
                this.bell(880, t, 0.6, v * 0.2);
                return;
            case 'success':
                this.bell(783.99, t, 0.8, v * 0.3);
                this.bell(1174.66, t + 0.1, 1.0, v * 0.3);
                return;
            case 'province':
                // Short fanfare: C E G C
                [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
                    this.brass(f, t + i * 0.09, i === 3 ? 0.7 : 0.16, v * 0.32);
                });
                this.bell(2093, t + 0.27, 1.2, v * 0.15);
                return;
            case 'victory':
                // Longer fanfare, ending on a chord
                [[392, 0], [523.25, 0.14], [659.25, 0.28], [783.99, 0.42]].forEach(([f, d]) => this.brass(f, t + d, 0.18, v * 0.3));
                [523.25, 659.25, 783.99, 1046.5].forEach(f => this.brass(f, t + 0.6, 1.4, v * 0.2));
                this.bell(2093, t + 0.6, 2, v * 0.15);
                return;
            case 'defeat':
                [[392, 0], [349.23, 0.22], [329.63, 0.44]].forEach(([f, d]) => this.brass(f, t + d, 0.35, v * 0.22, 900));
                this.brass(261.63, t + 0.7, 1.2, v * 0.2, 700);
                return;
            case 'trash':
                // Crumpled and thrown away
                for (let i = 0; i < 5; i++) this.paper(t + i * 0.035, 0.05, v * 0.35, 700 + Math.random() * 900, 1);
                this.tone(90, t + 0.15, 0.15, v * 0.45, 'sine', 50);
                return;
            case 'attack':
                // A sword swish and a hit
                this.paper(t, 0.22, v * 0.5, 3500, 2, 900);
                this.tone(110, t + 0.18, 0.25, v * 0.6, 'triangle', 55);
                this.paper(t + 0.18, 0.12, v * 0.4, 600, 0.8);
                return;
            case 'curse':
                // Two notes sliding down, slightly out of tune
                this.tone(440, t, 0.7, v * 0.22, 'triangle', 300, 1200);
                this.tone(466, t, 0.7, v * 0.18, 'triangle', 310, 1200);
                this.paper(t, 0.5, v * 0.15, 400, 0.7);
                return;
            case 'fx_whoosh':
                // The card leaves the table
                this.paper(t, 0.3, v * 0.5, 500, 1.1, 2600);
                this.paper(t, 0.05, v * 0.3, 3200, 1.5);
                return;
            case 'fx_slam':
                // Heavy: a deep thump, the wood, the snap of the card
                this.tone(120, t, 0.32, v * 0.9, 'sine', 38);
                this.tone(210, t, 0.09, v * 0.4, 'triangle', 90);
                this.paper(t, 0.14, v * 0.7, 420, 0.7);
                this.paper(t, 0.035, v * 0.5, 3000, 1.2);
                return;
            case 'fx_hammer': {
                // Iron on the anvil: a dull blow, then a ringing that lasts
                const f = 830 + Math.random() * 40;
                this.tone(150, t, 0.12, v * 0.7, 'sine', 60);
                this.paper(t, 0.03, v * 0.8, 5200, 0.8);
                [[1, 0.5, 0.9], [2.41, 0.42, 0.65], [3.94, 0.3, 0.45], [5.83, 0.2, 0.28], [8.1, 0.12, 0.15]].forEach(([r, a, d]) => {
                    this.tone(f * r, t, d, v * a * 0.5, 'sine');
                });
                // Sparks falling
                for (let i = 0; i < 6; i++) this.paper(t + 0.08 + Math.random() * 0.35, 0.02, v * 0.1, 6500, 3);
                return;
            }
            case 'fx_spell':
                // Something bad gathers: a rising, uneasy chord
                [110, 116.5, 164.8].forEach(f => this.tone(f, t, 0.75, v * 0.3, 'sawtooth', f * 2.02, 900));
                this.paper(t, 0.6, v * 0.4, 300, 1.2, 2400);
                for (let i = 0; i < 5; i++) this.tone(1300 + Math.random() * 1500, t + i * 0.08, 0.25, v * 0.07, 'sine', 700);
                return;
            case 'fx_orb':
                this.paper(t, 0.5, v * 0.55, 700, 1.4, 3000);
                this.tone(330, t, 0.5, v * 0.25, 'triangle', 990);
                return;
            case 'fx_orb_hit':
                this.tone(170, t, 0.4, v * 0.8, 'sine', 40);
                this.paper(t, 0.3, v * 0.6, 1800, 0.7, 250);
                this.tone(622, t, 0.7, v * 0.2, 'triangle', 294, 1500);
                this.tone(659, t, 0.7, v * 0.16, 'triangle', 311, 1500);
                return;
            case 'fx_gold_hit':
                this.tone(95, t, 0.6, v * 0.9, 'sine', 32);
                this.paper(t, 0.5, v * 0.35, 5000, 0.6, 1500);
                for (let i = 0; i < 12; i++) this.coin(t + 0.05 + i * 0.055 + Math.random() * 0.03, v * (0.5 - i * 0.03));
                return;
            case 'error':
            case 'warning':
                this.tone(220, t, 0.09, v * 0.3, 'triangle');
                this.tone(196, t + 0.11, 0.12, v * 0.3, 'triangle');
                return;
        }
    }

    public playCardSound(_cardId: string) {
        this.play('card_play');
    }

    // --- Building blocks ---

    private out(node: AudioNode, wet = true) {
        node.connect(this.sfxGain ?? this.masterGain!);
        if (wet && this.room) node.connect(this.room);
    }

    /** Filtered noise burst: paper, cards, swishes. `sweepTo` moves the filter during the sound */
    private paper(t: number, dur: number, vol: number, freq: number, q = 1, sweepTo?: number) {
        const ctx = this.ctx!;
        const src = ctx.createBufferSource();
        src.buffer = this.noise;
        const f = ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.setValueAtTime(freq, t);
        if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
        f.Q.value = q;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.012, dur / 3));
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        src.connect(f); f.connect(g); this.out(g);
        src.start(t, Math.random() * 0.5, dur + 0.05);
    }

    /** Plain tone with a quick attack, optionally gliding to `to` Hz, optionally low-passed */
    private tone(freq: number, t: number, dur: number, vol: number, type: OscillatorType = 'sine', to?: number, lowpass?: number) {
        const ctx = this.ctx!;
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.setValueAtTime(freq, t);
        if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        let last: AudioNode = o;
        if (lowpass) {
            const f = ctx.createBiquadFilter();
            f.type = 'lowpass';
            f.frequency.value = lowpass;
            o.connect(f); last = f;
        }
        last.connect(g); this.out(g);
        o.start(t); o.stop(t + dur + 0.05);
    }

    /** Metal: partials that are not multiples of each other, fading at different speeds */
    private coin(t: number, vol: number) {
        const base = 2300 + Math.random() * 900;
        [[1, 1, 0.35], [2.32, 0.6, 0.22], [3.85, 0.4, 0.15], [5.4, 0.25, 0.1]].forEach(([r, a, d]) => {
            this.tone(base * r, t, d, vol * a * 0.4, 'sine');
        });
        this.paper(t, 0.015, vol * 0.4, 6000, 2);
    }

    /** Bell: a fundamental and a few bright partials with a long tail */
    private bell(freq: number, t: number, dur: number, vol: number) {
        [[1, 1], [2, 0.45], [2.76, 0.3], [5.4, 0.12]].forEach(([r, a], i) => {
            this.tone(freq * r, t, dur / (1 + i * 0.6), vol * a, 'sine');
        });
    }

    /** Soft brass: two slightly detuned saws through a low-pass that opens at the attack */
    private brass(freq: number, t: number, dur: number, vol: number, bright = 2600) {
        const ctx = this.ctx!;
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.setValueAtTime(bright * 0.3, t);
        f.frequency.exponentialRampToValueAtTime(bright, t + 0.05);
        f.frequency.exponentialRampToValueAtTime(bright * 0.5, t + dur);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.03);
        g.gain.setValueAtTime(vol, t + Math.max(0.03, dur - 0.08));
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.15);
        f.connect(g); this.out(g);
        for (const det of [-6, 6]) {
            const o = ctx.createOscillator();
            o.type = 'sawtooth';
            o.frequency.value = freq;
            o.detune.value = det;
            o.connect(f);
            o.start(t); o.stop(t + dur + 0.2);
        }
    }
}

export const soundManager = new SoundManager();
