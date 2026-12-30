/**
 * Another voice from the same words: higher or lower, from a smaller or bigger body, faster or slower, each apart from
 * the others. The voice is cut into its own pulses (one per vibration of the vocal cords), laid again closer or further
 * apart (pitch), each one stretched or shrunk (body), some twice or none at all (speed): the method known as PSOLA.
 */
export type Samples = Float32Array<ArrayBuffer>;
export interface Shift { /** Half tones */ pitch: number; /** Half tones too, positive for a bigger body */ size: number; /** 1: as spoken */ speed: number; /** Trembling: depth in half tones, times per second */ tremble?: number; rate?: number; /** 1: always the same note, like a machine */ flat?: number; /** Half tones climbed (or gone down) from the first word to the last */ climb?: number }
export interface Pulses { /** Where each pulse is, and how long it lasts, in samples */ at: number[]; period: number[]; voiced: boolean[] }

const DOWN = 4;

/** The period of the voice every 10 ms, in samples; 0 for a breath, an "s", a silence */
function periods(x: Samples, rate: number): number[] {
    const r = rate / DOWN, n = Math.floor(x.length / DOWN), y = new Float32Array(n);
    for (let i = 0; i < n; i++) y[i] = (x[i * DOWN] + x[i * DOWN + 1] + x[i * DOWN + 2] + x[i * DOWN + 3]) / 4;
    const hop = Math.round(r / 100), win = Math.round(r * 0.03), min = Math.floor(r / 450), max = Math.ceil(r / 70), out: number[] = [];
    let top = 0;
    for (const v of y) top = Math.max(top, Math.abs(v));
    const c = new Float32Array(max + 2);
    for (let f = 0; f * hop < n; f++) {
        const from = f * hop - (win >> 1);
        let e0 = 0;
        for (let i = 0; i < win; i++) e0 += (y[from + i] || 0) ** 2;
        if (Math.sqrt(e0 / win) < top * 0.02) { out.push(0); continue; }
        let best = 0;
        for (let lag = min - 1; lag <= max + 1; lag++) {
            let s = 0, e = 0;
            for (let i = 0; i < win; i++) { const a = y[from + i] || 0, b = y[from + i + lag] || 0; s += a * b; e += b * b; }
            c[lag] = s / Math.sqrt(e0 * e + 1e-9);
            if (lag >= min && lag <= max) best = Math.max(best, c[lag]);
        }
        if (best < 0.55) { out.push(0); continue; }
        // The shortest period that fits nearly as well: its double fits too
        let lag = min;
        while (lag < max && !(c[lag] > best * 0.9 && c[lag] >= c[lag - 1] && c[lag] >= c[lag + 1])) lag++;
        const a = c[lag - 1], b = c[lag], d = c[lag + 1], bend = a - 2 * b + d;
        out.push((lag + (bend < 0 ? Math.max(-0.5, Math.min(0.5, 0.5 * (a - d) / bend)) : 0)) * DOWN);
    }
    // One frame that jumps alone is a mistake
    return out.map((p, i) => {
        const near = out.slice(Math.max(0, i - 2), i + 3).sort((a, b) => a - b), mid = near[near.length >> 1];
        return !p || !mid ? mid : Math.abs(p - mid) > mid * 0.2 ? mid : p;
    });
}

export function pulses(x: Samples, rate: number): Pulses {
    const p = periods(x, rate), hop = rate / 100, breath = rate / 125, r: Pulses = { at: [], period: [], voiced: [] };
    let t = 0, before = false;
    while (t < x.length) {
        const own = p[Math.min(p.length - 1, Math.round(t / hop))], voiced = own > 0, period = voiced ? own : breath;
        if (voiced) {
            // On the highest point of the pulse: near the expected one, or anywhere in the first
            const reach = before ? period * 0.15 : period * 0.5;
            let top = -Infinity, at = t;
            for (let i = Math.max(0, Math.floor(t - reach)); i <= Math.min(x.length - 1, t + reach); i++) if (x[i] > top) { top = x[i]; at = i; }
            if (!r.at.length || at > r.at[r.at.length - 1] + period * 0.4) t = at;
        }
        r.at.push(t); r.period.push(period); r.voiced.push(voiced);
        before = voiced;
        t += period;
    }
    return r;
}

export function shift(x: Samples, rate: number, s: Shift, p: Pulses = pulses(x, rate)): Samples {
    const y = new Float32Array(Math.max(1, Math.round(x.length / s.speed))), sum = new Float32Array(y.length);
    if (!p.at.length) return y;
    const body = 2 ** (-s.size / 24), higher = 2 ** (s.pitch / 12);
    // The usual note of this voice
    const notes = p.period.filter((_, k) => p.voiced[k]).sort((a, b) => a - b), usual = notes[notes.length >> 1] ?? 0, flat = s.flat ?? 0;
    let i = 0, last = -1, seed = 7;
    for (let t = 0; t < y.length;) {
        const want = t * s.speed;
        while (i + 1 < p.at.length && Math.abs(p.at[i + 1] - want) <= Math.abs(p.at[i] - want)) i++;
        const period = p.period[i], voiced = p.voiced[i];
        // The same breath twice in a row would hum
        if (!voiced && i === last) seed = (seed * 16807) % 2147483647;
        const from = p.at[i] + (!voiced && i === last ? ((seed / 2147483647) - 0.5) * period : 0);
        last = i;
        const half = period / (voiced ? body : 1), step = voiced ? body : 1, start = Math.max(0, Math.ceil(t - half)), end = Math.min(y.length - 1, Math.floor(t + half));
        for (let k = start; k <= end; k++) {
            const w = 0.5 + 0.5 * Math.cos(Math.PI * (k - t) / half), at = from + (k - t) * step, j = Math.floor(at);
            if (j >= 0 && j + 1 < x.length) y[k] += w * (x[j] + (x[j + 1] - x[j]) * (at - j));
            sum[k] += w;
        }
        const sway = 2 ** (((s.tremble ?? 0) * Math.sin(2 * Math.PI * (s.rate ?? 6) * t / rate) + (s.climb ?? 0) * (t / y.length - 0.5)) / 12);
        t += Math.max(12, voiced ? period * (flat ? (usual / period) ** flat : 1) / (higher * sway) : period);
    }
    for (let k = 0; k < y.length; k++) if (sum[k] > 1) y[k] /= sum[k];
    return y;
}
