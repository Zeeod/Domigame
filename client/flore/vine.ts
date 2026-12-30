/**
 * The vines of the place, drawn from a line of points: stem, leaves, shoots and blooms (ornes.ts says which).
 * Always the same drawing for the same seed. Gives pieces of SVG.
 */
import { ORNES, type Orne } from './ornes';

export type Point = [number, number];
export interface VineOptions {
    seed?: number;
    /** Width of the stem, length of a leaf */
    stem?: number;
    leaf?: number;
    /** Thinner towards the end */
    fade?: boolean;
    /** Place along the stem (0 to 1), radius */
    roses?: [number, number][];
    /** What it is made of: the roses of the medieval style unless told otherwise */
    orne?: Orne;
}
export interface Vine { stem: string; leaves: string; roses: string[] }

const n = (v: number) => String(Math.round(v * 10) / 10);

export function random(seed: number) {
    let s = (seed * 7919 + 13) % 2147483647;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** The curve through the points: its path, and the points along it */
function curve(p: Point[]) {
    let d = `M${n(p[0][0])} ${n(p[0][1])}`;
    const at: { x: number; y: number; s: number }[] = [{ x: p[0][0], y: p[0][1], s: 0 }];
    for (let i = 0; i < p.length - 1; i++) {
        const a = p[i - 1] ?? p[i], b = p[i], c = p[i + 1], e = p[i + 2] ?? c;
        const u: Point = [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6], v: Point = [c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6];
        d += `C${[...u, ...v, ...c].map(n).join(' ')}`;
        for (let k = 1; k <= 14; k++) {
            const t = k / 14, r = 1 - t;
            const [x, y] = [0, 1].map(j => r * r * r * b[j] + 3 * r * r * t * u[j] + 3 * r * t * t * v[j] + t * t * t * c[j]);
            const last = at[at.length - 1];
            at.push({ x, y, s: last.s + Math.hypot(x - last.x, y - last.y) });
        }
    }
    const length = at[at.length - 1].s;
    const point = (s: number) => {
        let i = 1;
        while (i < at.length - 1 && at[i].s < s) i++;
        const a = at[i - 1], b = at[i], k = b.s > a.s ? Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s))) : 0;
        return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, angle: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI };
    };
    return { d, length, point };
}

const put = (x: number, y: number, angle: number, size: number, drawing: string, side = 1) =>
    `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(angle)}) scale(${n(size)}${side < 0 ? ` ${n(-size)}` : ''})">${drawing}</g>`;

export function vine(points: Point[], { seed = 1, stem = 3, leaf = 16, fade, roses = [], orne = ORNES.fleuri }: VineOptions = {}): Vine {
    const rnd = random(seed), { d, length, point } = curve(points), { leaves: kinds, shoot, beat, gap = 1, blooms } = orne;
    let stems = orne.stem(d, stem), leaves = '', side = 1;
    if (beat) for (let s = beat.every / 2, i = 0; s < length; s += beat.every, i++) { const q = point(s); stems += put(q.x, q.y, q.angle, 1, beat.draw(i)); }
    for (let s = 6, i = 0; s < length - 4; i++, side = -side) {
        const q = point(s), k = fade ? 1 - 0.6 * s / length : 1;
        if (shoot && i % 4 === 3) stems += put(q.x, q.y, q.angle + side * 35, leaf * 1.05 * k, shoot, side);
        else leaves += put(q.x, q.y, q.angle + side * (38 + rnd() * 30), leaf * k * (0.75 + rnd() * 0.5), kinds[Math.floor(rnd() * kinds.length)]);
        s += leaf * gap * (0.62 + rnd() * 0.3);
    }
    return {
        stem: stems, leaves,
        // A rose may turn any way; a mug or an anchor stays upright, or nearly
        roses: roses.map(([u, r], i) => { const q = point(u * length); return `<g transform="translate(${n(q.x)} ${n(q.y)}) rotate(${n(orne === ORNES.fleuri ? rnd() * 72 : rnd() * 24 - 12)}) scale(${(r / 10).toFixed(2)})"><g class="rose">${blooms[(i + seed) % blooms.length]}</g></g>`; }),
    };
}

/** A line that winds from one point down (or across) to another */
export function winding(from: Point, to: Point, step: number, sway: number, seed = 1): Point[] {
    const rnd = random(seed), dx = to[0] - from[0], dy = to[1] - from[1], length = Math.hypot(dx, dy) || 1, count = Math.max(2, Math.round(length / step));
    return Array.from({ length: count + 1 }, (_, i) => {
        const t = i / count, off = i === 0 || i === count ? 0 : (i % 2 ? 1 : -1) * sway * (0.55 + rnd() * 0.6);
        return [from[0] + dx * t - dy / length * off, from[1] + dy * t + dx / length * off] as Point;
    });
}

export const vineSvg = (v: Vine) => v.stem + v.leaves + v.roses.join('');
