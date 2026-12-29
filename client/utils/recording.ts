/** The microphone, for the voices the players record: silence cut, same loudness as the other voices, small WAV file */
import { MAX_RECORDING_MS, RECORDING_RATE } from '../../shared/voiceRecording';
import { soundManager } from '../managers/SoundManager';

const STEP = RECORDING_RATE / 50; // 20 ms
type Samples = Float32Array<ArrayBuffer>;

/** Cut around what is said, and brought to the level of the other voices; null when nothing was heard */
export function tidy(x: Samples): Samples | null {
    const levels: number[] = [];
    for (let i = 0; i + STEP <= x.length; i += STEP) {
        let s = 0;
        for (let k = i; k < i + STEP; k++) s += x[k] * x[k];
        levels.push(Math.sqrt(s / STEP));
    }
    const top = Math.max(0, ...levels);
    if (top < 0.004) return null;
    const heard = levels.map(l => l > top * 0.06), first = heard.indexOf(true), end = heard.lastIndexOf(true);
    // A little air before and after, so that no word is cut
    const from = Math.max(0, (first - 5) * STEP), to = Math.min(x.length, (end + 13) * STEP, from + RECORDING_RATE * MAX_RECORDING_MS / 1000);
    const y = x.slice(from, to);
    // The level of the words, without the pauses
    const loud = levels.filter(l => l > top * 0.2), mean = Math.sqrt(loud.reduce((n, l) => n + l * l, 0) / loud.length);
    const gain = Math.min(12, 0.16 / mean), fade = Math.min(y.length >> 2, STEP);
    for (let i = 0; i < y.length; i++) {
        const v = y[i] * gain, a = Math.abs(v);
        // Above 0.7, rounded instead of cut: a shout does not crackle
        y[i] = (a <= 0.7 ? v : Math.sign(v) * (0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27))) * Math.min(1, i / fade, (y.length - 1 - i) / fade);
    }
    return y.length < RECORDING_RATE * 0.2 ? null : y;
}

/** WAV, 16 bits, mono, in base64 */
export function toWav(x: Samples): string {
    const b = new Uint8Array(44 + x.length * 2), d = new DataView(b.buffer);
    const text = (at: number, s: string) => { for (let i = 0; i < s.length; i++) b[at + i] = s.charCodeAt(i); };
    text(0, 'RIFF'); d.setUint32(4, 36 + x.length * 2, true); text(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
    d.setUint32(24, RECORDING_RATE, true); d.setUint32(28, RECORDING_RATE * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); text(36, 'data'); d.setUint32(40, x.length * 2, true);
    for (let i = 0; i < x.length; i++) d.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), true);
    let s = '';
    for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
    return btoa(s);
}

/** A sound file, one channel, at our rate */
export async function samplesFrom(file: ArrayBuffer): Promise<Samples> {
    const buf = await soundManager.decode(file);
    const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(buf.duration * RECORDING_RATE)), RECORDING_RATE);
    const src = off.createBufferSource();
    src.buffer = buf;
    src.connect(off.destination);
    src.start();
    return (await off.startRendering()).getChannelData(0) as Samples;
}

export interface Recorder { /** Ends it: what was said, null when nothing was heard */ stop: () => Promise<Samples | null>; cancel: () => void; /** 0 to 1 */ level: () => number }

export function micError(e: any): string {
    if (e?.name === 'NotAllowedError' || e?.name === 'SecurityError') return 'Le micro est bloqué. Autorisez-le avec l’icône à gauche de l’adresse du jeu, puis réessayez.';
    if (e?.name === 'NotFoundError') return 'Aucun micro trouvé sur cet appareil.';
    if (e?.name === 'NotReadableError') return 'Le micro est déjà utilisé par un autre programme.';
    return 'Ce navigateur ne peut pas enregistrer ici. Ouvrez le jeu par son adresse sécurisée (https).';
}

export async function record(): Promise<Recorder> {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') throw new Error('no microphone');
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    const release = () => stream.getTracks().forEach(t => t.stop());
    try {
        const ctx = new AudioContext(), ear = ctx.createAnalyser(), wave = new Float32Array(1024);
        ctx.createMediaStreamSource(stream).connect(ear);
        const mic = new MediaRecorder(stream), parts: Blob[] = [];
        const over = new Promise<void>(r => { mic.onstop = () => r(); });
        mic.ondataavailable = e => parts.push(e.data);
        const end = async () => {
            if (mic.state !== 'inactive') mic.stop();
            await over;
            release();
            ctx.close().catch(() => undefined);
        };
        mic.start();
        return {
            stop: async () => { await end(); return tidy(await samplesFrom(await new Blob(parts, { type: mic.mimeType }).arrayBuffer())); },
            cancel: () => { end(); },
            level: () => { ear.getFloatTimeDomainData(wave); return Math.min(1, Math.sqrt(wave.reduce((n, v) => n + v * v, 0) / wave.length) * 6); },
        };
    } catch (e) { release(); throw e; }
}
