/**
 * Flowering vines, drawn from a line of points: stem, leaves, tendrils and heraldic roses.
 * Always the same drawing for the same seed. Gives pieces of SVG.
 */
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
}
export interface Vine { stem: string; leaves: string; roses: string[] }

const LEAVES = [['#58b57e', '#3a8f62'], ['#43a070', '#2c7b57'], ['#83c98b', '#55a46d']];
const PETALS = [['#ea5b74', '#b9364f'], ['#fbeed2', '#dcc391'], ['#f4b942', '#cb8a1d']];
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

const leafAt = (x: number, y: number, angle: number, size: number, [light, dark]: string[]) =>
    `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(angle)}) scale(${n(size)})"><path d="M0 0C.2-.42.68-.44 1.05-.1.8.34.3.36 0 0Z" fill="${light}"/><path d="M0 0C.35-.04.7-.08 1.05-.1.8.34.3.36 0 0Z" fill="${dark}"/></g>`;

const tendril = (x: number, y: number, angle: number, size: number, side: number) =>
    `<path transform="translate(${n(x)} ${n(y)}) rotate(${n(angle)}) scale(${n(size)} ${n(size * side)})" d="M0 0C.5-.1 1.1-.3 1.2-.8 1.25-1.2.75-1.3.65-.95.6-.75.85-.65.95-.8" fill="none" stroke="#43a070" stroke-width="1.8" vector-effect="non-scaling-stroke" stroke-linecap="round"/>`;

/** The rose of the heralds: five petals, five sepals, a golden heart */
function rose(x: number, y: number, radius: number, turn: number, [light, dark]: string[]) {
    const five = (f: (a: number) => string) => [0, 72, 144, 216, 288].map(f).join('');
    return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(turn)}) scale(${(radius / 10).toFixed(2)})"><g class="rose">`
        + five(a => `<path transform="rotate(${a + 36})" d="M0-4 2.4-10.5 0-13-2.4-10.5Z" fill="#3a8f62"/>`)
        + five(a => `<g transform="rotate(${a})"><path d="M0 0C-7-3-6.5-11-1.8-10.8-.8-10.7-.3-10.2 0-9.6.3-10.2.8-10.7 1.8-10.8 6.5-11 7-3 0 0Z" fill="${light}" stroke="${dark}" stroke-width=".7"/><path d="M0-2V-6.5" stroke="${dark}" stroke-width=".9" stroke-linecap="round"/></g>`)
        + '<circle r="3" fill="#f4b942" stroke="#b87a16" stroke-width=".7"/></g></g>';
}

export function vine(points: Point[], { seed = 1, stem = 3, leaf = 16, fade, roses = [] }: VineOptions = {}): Vine {
    const rnd = random(seed), { d, length, point } = curve(points);
    let stems = `<path d="${d}" fill="none" stroke="#2c7b57" stroke-width="${stem}" stroke-linecap="round"/>`, leaves = '', side = 1;
    for (let s = 6, i = 0; s < length - 4; i++, side = -side) {
        const q = point(s), k = fade ? 1 - 0.6 * s / length : 1;
        if (i % 4 === 3) stems += tendril(q.x, q.y, q.angle + side * 35, leaf * 1.05 * k, side);
        else leaves += leafAt(q.x, q.y, q.angle + side * (38 + rnd() * 30), leaf * k * (0.75 + rnd() * 0.5), LEAVES[Math.floor(rnd() * LEAVES.length)]);
        s += leaf * (0.62 + rnd() * 0.3);
    }
    return {
        stem: stems, leaves,
        roses: roses.map(([u, r], i) => { const q = point(u * length); return rose(q.x, q.y, r, rnd() * 72, PETALS[(i + seed) % PETALS.length]); }),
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
