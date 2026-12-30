/**
 * The ornaments of each place (fx/scenes.ts): what climbs along the columns, what blooms on it, what hangs above the table,
 * the braid of the windows and the pattern of the columns. Only drawings: every place has the same pieces at the same places.
 *
 * Leaves and shoots: from (0, 0) to about (1, 0), enlarged to the size of a leaf. Blooms: around (0, 0), radius 10.
 * Hangings: from their cord at (0, 0), about 22 px down.
 */
import type { Scene } from '../fx/scenes';

export type Look = 'fleuri' | Scene;
export interface Orne {
    /** What runs along the path; w: its width */
    stem: (d: string, w: number) => string;
    /** Pieces threaded on the path, every so many pixels */
    beat?: { every: number; draw: (i: number) => string };
    leaves: string[];
    /** Room between two leaves (1: as on the first vines) */
    gap?: number;
    shoot?: string;
    blooms: string[];
    cord: { colour: string; width?: number; knot: [string, string]; web?: string };
    hangings: string[];
    /** Hangings that give light: their rank, and the colour */
    glow?: { of: number[]; colour: string; y: number };
    /** Edge, ground, then the four lozenges of the braid */
    galon: [string, string, string, string, string, string];
    /** Two colours of the illuminated initials */
    initial: [string, string];
    /** Tile behind the columns: width, height, lines */
    ground: [number, number, string];
}

const p = (d: string, fill: string, more = '') => `<path d="${d}" fill="${fill}"${more}/>`;
const line = (d: string, colour: string, w: number, more = '') => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${more}/>`;
const dot = (x: number, y: number, r: number, fill: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const around = (n: number, f: (i: number) => string, from = 0) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${from + (360 / n) * i})">${f(i)}</g>`).join('');
const at = (x: number, y: number, k: number, svg: string, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${k})">${svg}</g>`;
const plain = (colour: string) => (d: string, w: number) => line(d, colour, w);
/** A rope: its edge, its body, its strands */
const rope = (dark: string, light: string, strand: string, more = 1) => ({
    stem: (d: string, w: number) => line(d, dark, w * 1.9 * more) + line(d, light, w * 1.35 * more),
    beat: { every: 6, draw: () => line('M-1.8 2.2 1.8-2.2', strand, 1.3) },
});

// — Leaves ————————————————————————————————————————————————————————————————
const leaf = (light: string, dark: string) => p('M0 0C.2-.42.68-.44 1.05-.1.8.34.3.36 0 0Z', light) + p('M0 0C.35-.04.7-.08 1.05-.1.8.34.3.36 0 0Z', dark);
const ivy = (light: string, dark: string) => {
    const up = 'M0 0C.02-.16.1-.42.34-.5.4-.36.46-.3.56-.3.66-.24.84-.12 1.06 0Z', down = 'M0 0C.02.16.1.42.34.5.4.36.46.3.56.3.66.24.84.12 1.06 0Z';
    return p(up, light) + p(down, dark) + `<path d="M.04 0H.86M.22 0 .36-.3M.22 0 .36.3" stroke="${light}" stroke-width=".035" stroke-opacity=".7"/>`;
};
const oak = (light: string, dark: string) => p('M0 0C.1-.04.14-.2.27-.17.3-.36.46-.36.52-.23.6-.4.76-.34.78-.18.9-.22 1.04-.14 1.08 0Z', light) + p('M0 0C.1.04.14.2.27.17.3.36.46.36.52.23.6.4.76.34.78.18.9.22 1.04.14 1.08 0Z', dark) + `<path d="M0 0H.95" stroke="${dark}" stroke-width=".04"/>`;
const fern = (light: string, dark: string) => `<path d="M0 0Q.6-.12 1.35.02" fill="none" stroke="${dark}" stroke-width=".06"/>` + [0.18, 0.38, 0.58, 0.78, 0.96, 1.12].map((x, i) => {
    const s = 0.4 - i * 0.052;
    return p(`M${x}-.05q${s * 0.3}-${s} ${s * 0.8}-${s * 1.05}q.02 ${s * 0.75}-${s * 0.45} ${s * 1.05}Z`, light) + p(`M${x}-.03q${s * 0.3} ${s} ${s * 0.8} ${s * 1.05}q.02-${s * 0.75}-${s * 0.45}-${s * 1.05}Z`, dark);
}).join('');
const wheat = `<path d="M0 0Q.4-.05.62 0H1.5" fill="none" stroke="#b98a35" stroke-width=".06"/>` + [0.55, 0.75, 0.95, 1.15].map(x => p(`M${x} 0c.02-.2.16-.28.34-.3 0 .16-.12.3-.34.3Z`, '#f2cd6a') + p(`M${x} 0c.02.2.16.28.34.3 0-.16-.12-.3-.34-.3Z`, '#d6a23c')).join('') + p('M1.32 0c.06-.12.2-.12.34 0-.14.12-.28.12-.34 0Z', '#f2cd6a')
    + '<path d="M.8-.24 1.18-.46M1-.24 1.4-.42M.8.24 1.18.46M1 .24 1.4.42M1.6 0H1.95" stroke="#e8c465" stroke-width=".035"/>';
const quill = (light: string, dark: string) => p('M.1-.02C.3-.3.8-.34 1.4-.12L1.2-.08 1.3-.02C1 .2.4.24.1.02Z', light) + p('M.1 0C.5-.02 1-.05 1.4-.12L1.2-.08 1.3-.02C1 .2.4.24.1.02Z', dark) + `<path d="M-.1.02Q.6 0 1.3-.1" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width=".035"/>`;
const weed = (light: string, dark: string) => p('M0 0C.18-.34.34-.3.44-.12.56.06.7-.2.84-.24 1-.28 1.1-.14 1.3-.2 1.2.06 1.02-.02.9.08.76.24.6.26.44.14.3.04.14.16 0 0Z', light) + p('M0 0C.2-.08.34-.06.44.02.6.12.72 0 .9-.08 1.04-.14 1.16-.12 1.3-.2 1.2.06 1.02-.02.9.08.76.24.6.26.44.14.3.04.14.16 0 0Z', dark);
const pearls = (a: string, b: string) => line('M0 0Q.5-.16 1 .02', b, 0.06) + dot(0.3, -0.07, 0.11, a) + dot(0.58, -0.08, 0.13, b) + dot(0.9, 0, 0.15, a);
const acanthus = (light: string, dark: string) => p('M0 0C.1-.36.5-.6.92-.4 1.16-.26 1.1.04.88.04.74.04.7-.12.8-.18.64-.26.48-.08.4.12.26.2.1.16 0 0Z', light) + p('M0 0C.16-.14.36-.3.62-.32.5-.2.44-.04.4.12.26.2.1.16 0 0Z', dark);
const spark = '<path d="M.2 0H.62" stroke="#ff9a3d" stroke-width=".09" stroke-linecap="round"/>' + dot(0.86, 0, 0.07, '#ffd27a');

// — Blooms ————————————————————————————————————————————————————————————————
/** The rose of the heralds: five petals, five sepals, a golden heart */
export const rose = (light: string, dark: string, sepal = '#3a8f62', heart = '#f4b942', rim = '#b87a16') =>
    around(5, () => p('M0-4 2.4-10.5 0-13-2.4-10.5Z', sepal), 36)
    + around(5, () => p('M0 0C-7-3-6.5-11-1.8-10.8-.8-10.7-.3-10.2 0-9.6.3-10.2.8-10.7 1.8-10.8 6.5-11 7-3 0 0Z', light, ` stroke="${dark}" stroke-width=".7"`) + `<path d="M0-2V-6.5" stroke="${dark}" stroke-width=".7" stroke-opacity=".7"/>`)
    + `<circle r="3" fill="${heart}" stroke="${rim}" stroke-width=".7"/>`;
const blossom = (light: string, dark: string) => around(5, () => p('M0 0C-6-3-6.2-9.4-2.6-11L0-8.8 2.6-11C6.2-9.4 6-3 0 0Z', light, ` stroke="${dark}" stroke-width=".5"`) + line('M0-1.5V-5', '#d8547f', 0.5) + dot(0, -5.4, 0.75, '#f7d873')) + dot(0, 0, 1.7, '#d8547f');
const daisy = (petal: string, heart: string) => around(10, () => p('M0-2C-2.4-5-2.2-10 0-10.4 2.2-10 2.4-5 0-2Z', petal)) + `<circle r="3.2" fill="${heart}" stroke="#a86a14" stroke-width=".6"/>`;
const hop = p('M0-11C5-9 8.4-3 7 3 5.6 8 2.6 11 0 12.6-2.6 11-5.6 8-7 3-8.4-3-5-9 0-11Z', '#7da63a')
    + [[-3.6, -5], [3.6, -5], [0, -3], [-4.6, 0], [4.6, 0], [0, 2.6], [-3, 5.4], [3, 5.4], [0, 8.4]].map(([x, y], i) => `<path d="M${x - 3.4} ${y - 3}Q${x} ${y - 5} ${x + 3.4} ${y - 3}Q${x + 3} ${y + 2} ${x} ${y + 4}Q${x - 3} ${y + 2} ${x - 3.4} ${y - 3}Z" fill="${i % 2 ? '#a9cc55' : '#c0db6d'}" stroke="#6f9433" stroke-width=".5"/>`).join('') + p('M-5-10C-2-13 2-13 5-10 2-8-2-8-5-10Z', '#4f8a3c');
const mug = p('M6-3H10.5C12-3 12.6-1 12.4 2 12.2 5 11 7 9 7H6V4.4H8.6C9.6 4.4 9.8-.4 8.8-.4H6Z', '#8a5a2b') + p('M-7-6H7V9.4C7 10.4 6 11 5 11H-5C-6 11-7 10.4-7 9.4Z', '#b87d42') + p('M2-6H7V9.4C7 10.4 6 11 5 11H2Z', '#96612f') + p('M-7-2.4H7V-.2H-7ZM-7 6H7V8.2H-7Z', '#d9b45c')
    + p('M-8.6-6C-9.6-9-6.6-11-4.4-9.8-3-12.6 1.4-12.6 2.6-10 5-11.6 9-9.6 8-6 8.2-3.6 5.4-3.4 4.6-5 3.4-3.2.4-3.2-.6-5-2-3-5-3-5.6-4.8-7-3.6-8.6-4.4-8.6-6Z', '#fff5df');
const ember = '<circle r="11" fill="#ff7a2a" fill-opacity=".2"/><circle r="7.4" fill="#ff7a2a" fill-opacity=".35"/>' + p('M0-10.5C1.6-6.4 6.6-4.6 6.2 1.6 6 6 3 8.4 0 8.4S-6 6-6.2 1.6C-6.4-2-4-3.6-3.4-6-2.2-5-1.6-4-1.4-3-.6-5-.6-8 0-10.5Z', '#f0641e') + p('M.4-4C1-1.4 3.8-.4 3.4 3 3.2 5.6 1.6 7 0 7S-3.2 5.6-3.4 3.2C-3.4 1.4-2 .4-1.6-1-.8-.4-.4 0-.2.6.4-.8.2-2.4.4-4Z', '#ffc14d');
const horseshoe = p('M-9-6C-10 4-5 11 0 11S10 4 9-6L8-10H4.4L5 -5.4C5.6 1.4 3 6 0 6S-5.6 1.4-5-5.4L-4.4-10H-8Z', '#aeb7c4') + p('M0 11C5 11 10 4 9-6L8-10H4.4L5-5.4C5.6 1.4 3 6 0 6Z', '#7f8997') + [[-7, -5], [-6.4, 1.4], [-3.4, 6.8], [7, -5], [6.4, 1.4], [3.4, 6.8]].map(([x, y]) => dot(x, y, 0.95, '#3a3f49')).join('');
const cog = around(8, () => p('M-2-8.4H2L1.5-11.4H-1.5Z', '#c08a4a')) + '<circle r="9" fill="#d3a05a"/><circle r="9" fill="none" stroke="#8f6330" stroke-width="1"/><circle r="4.4" fill="#8f6330"/><circle r="2.6" fill="#2b2a31"/>' + p('M-9 0A9 9 0 0 0 9 0Z', '#8f6330', ' fill-opacity=".25"');
const book = p('M0-5C-3-8-8-8-12-6.6V6.6C-8 5.4-3 5.6 0 8.4 3 5.6 8 5.4 12 6.6V-6.6C8-8 3-8 0-5Z', '#8c3b3b') + p('M0-4C-3-6.8-7.4-7-10.8-6V5C-7.4 4-3 4.4 0 7Z', '#f8edd0') + p('M0-4C3-6.8 7.4-7 10.8-6V5C7.4 4 3 4.4 0 7Z', '#e6d3a6') + line('M-8.6-3.4C-6-4-3.6-3.6-2-2.4M-8.6-.4C-6-1-3.6-.6-2 .6M-8.6 2.4C-6 1.8-3.6 2.2-2 3.4M8.6-3.4C6-4 3.6-3.6 2-2.4M8.6-.4C6-1 3.6-.6 2 .6M8.6 2.4C6 1.8 3.6 2.2 2 3.4', '#a98c5a', 0.8);
const seal = p('M-4 3-7.6 13.4-3.8 11.4-1.8 14.4 1 5ZM4 3 7.6 13.4 3.8 11.4 1.8 14.4-1 5Z', '#3f6fae') + p(`M0-10.4${Array.from({ length: 10 }, (_, i) => { const a = (i + 1) * Math.PI / 5 - Math.PI / 2, m = a - Math.PI / 10; return `Q${(Math.cos(m) * 11).toFixed(1)} ${(Math.sin(m) * 11).toFixed(1)} ${(Math.cos(a) * 9.4).toFixed(1)} ${(Math.sin(a) * 9.4).toFixed(1)}`; }).join('')}Z`, '#b3303a') + '<circle r="6.4" fill="#c9444c"/><circle r="6.4" fill="none" stroke="#8c1f2b" stroke-width=".8"/>' + p('M0-4.4 1.2-1.4 4.4-1.4 1.8.6 2.8 3.8 0 1.8-2.8 3.8-1.8.6-4.4-1.4-1.2-1.4Z', '#8c1f2b');
const lily = (light: string, dark: string) => p('M0-12C3.4-8 4-3 1.6 2.4H-1.6C-4-3-3.4-8 0-12Z', light) + p('M0-12C3.4-8 4-3 1.6 2.4H0Z', dark) + p('M-2 2.4C-3-2-6-6-9.4-4.6-12-3.2-11.4 1-8.4.8-8.8-1.4-6.6-2 -5.6 2.4Z', light) + p('M2 2.4C3-2 6-6 9.4-4.6 12-3.2 11.4 1 8.4.8 8.8-1.4 6.6-2 5.6 2.4Z', dark) + p('M-6 2.6H6V5.2H-6Z', '#fff1bf') + p('M-1.8 5.2H1.8L0 11.6ZM-5 5.2H-2.4C-2.4 8-4 9.6-6.4 9.6-5.2 8.4-5 7-5 5.2ZM5 5.2H2.4C2.4 8 4 9.6 6.4 9.6 5.2 8.4 5 7 5 5.2Z', light);
const skull = p('M0-10C6-10 9.4-6 9.4-1 9.4 2.4 7.4 4.6 5.4 5.4V9H-5.4V5.4C-7.4 4.6-9.4 2.4-9.4-1-9.4-6-6-10 0-10Z', '#e6e0d2') + p('M0-10C6-10 9.4-6 9.4-1 9.4 2.4 7.4 4.6 5.4 5.4V9H2C5 4 5-4 0-10Z', '#beb7a8') + '<ellipse cx="-3.7" cy="-.6" rx="2.6" ry="2.9" fill="#2a2536"/><ellipse cx="3.7" cy="-.6" rx="2.6" ry="2.9" fill="#2a2536"/>' + dot(-3.7, -0.4, 0.9, '#7fe3e8') + dot(3.7, -0.4, 0.9, '#7fe3e8') + p('M0 2.4 1.4 4.8H-1.4Z', '#2a2536') + line('M-2.6 6.4V8.8M0 6.4V8.8M2.6 6.4V8.8', '#8a8478', 0.8);
const scallop = p('M0 9C-3 9-3.6 7-3.4 6-8 4-11-1-10-5-8-9-4-10.6 0-10.6S8-9 10-5C11-1 8 4 3.4 6 3.6 7 3 9 0 9Z', '#f7c8a4') + p('M0 9C3 9 3.6 7 3.4 6 8 4 11-1 10-5 8-9 4-10.6 0-10.6Z', '#e9a884') + line('M0 6V-9.4M-1.4 5.8-5-8.4M1.4 5.8 5-8.4M-2.6 5-8.6-4.6M2.6 5 8.6-4.6', '#c97a5c', 0.8);
const starfish = around(5, () => p('M-3-2C-2.6-7-1.4-11 0-11.8 1.4-11 2.6-7 3-2L0 1Z', '#ee8650') + p('M0-11.8C1.4-11 2.6-7 3-2L0 1Z', '#d1653a') + dot(0, -8, 0.6, '#ffd9a8') + dot(0, -5.2, 0.8, '#ffd9a8')) + dot(0, 0, 1.4, '#ffd9a8');
const compass = '<circle r="10.6" fill="#1f3c5c"/><circle r="10.6" fill="none" stroke="#d9b45c" stroke-width="1.5"/>' + around(4, () => p('M0-7.4 1.6-1.6H-1.6Z', '#8fa9c4'), 45) + around(4, i => p('M0-10V0H-2.4Z', i ? '#f3e7c8' : '#e0574c') + p('M0-10V0H2.4Z', i ? '#cdb98c' : '#b43a38')) + dot(0, 0, 1.4, '#d9b45c');
const helm = around(8, () => p('M-.9-12.6H.9V-8H1.2V0H-1.2V-8H-.9Z', '#a8703a') + dot(0, -12.4, 1.3, '#d9b45c')) + '<circle r="7.6" fill="none" stroke="#7c4e25" stroke-width="3"/><circle r="7.6" fill="none" stroke="#c08a4e" stroke-width="1.4"/><circle r="3" fill="#d9b45c" stroke="#7c4e25" stroke-width=".8"/>';
const anchor = p('M-1.4-6H1.4V8.6C5 8 7.4 5.4 7.8 2L5.4 3.2 9.4-2.6 12.4 3.6 10 2.8C9.4 8 5.4 12 0 12.4-5.4 12-9.4 8-10 2.8L-12.4 3.6-9.4-2.6-5.4 3.2-7.8 2C-7.4 5.4-5 8-1.4 8.6Z', '#c3ccd8') + p('M0-6H1.4V8.6C5 8 7.4 5.4 7.8 2L5.4 3.2 9.4-2.6 12.4 3.6 10 2.8C9.4 8 5.4 12 0 12.4Z', '#8f9bab') + p('M-5-4.6H5V-2.4H-5Z', '#a8703a') + '<circle cy="-8.6" r="2.4" fill="none" stroke="#c3ccd8" stroke-width="1.6"/>';
const grapes = p('M-1-13H1V-7H-1Z', '#6b4a2a') + at(1, -9, 9, ivy('#8fbf5a', '#5f9440'), -18) + [[-5, -5.4], [0, -6], [5, -5.4], [-2.8, -1.4], [2.8, -1.4], [-5.8, -.6], [5.8, -.6], [0, 2.4], [-3.4, 4], [3.4, 4], [0, 7.6]].map(([x, y]) => dot(x, y, 3.1, '#7b3f8c') + dot(x - 0.9, y - 0.9, 1.1, '#b983c9')).join('');
const apple = p('M0-6C-3-9-10-7.6-9.6-.4-9.4 6-5 10.4-1.8 9.8-.6 9.4.6 9.4 1.8 9.8 5 10.4 9.4 6 9.6-.4 10-7.6 3-9 0-6Z', '#e0483e') + p('M0-6C3-9 10-7.6 9.6-.4 9.4 6 5 10.4 1.8 9.8 6 5 6-2 0-6Z', '#b72f34') + line('M0-6C0-8.6.6-10.4 2-12', '#6b4a2a', 1.4) + at(1.4, -9.6, 7, leaf('#83c98b', '#55a46d'), -12) + line('M-6.4-2C-6-4-5-5-3.8-5.2', '#ffb3a4', 1.3);
const shield = (a: string, b: string, metal: string) => p('M-9-10H9V-1C9 5.4 4.6 9.6 0 12-4.6 9.6-9 5.4-9-1Z', metal) + p('M-7.2-8.2H0V9.8C-4 7.6-7.2 4-7.2-1Z', a) + p('M7.2-8.2H0V9.8C4 7.6 7.2 4 7.2-1Z', b) + dot(0, 0, 2.6, metal);
const swords = [45, -45].map(a => `<g transform="rotate(${a})">` + p('M-1.3 5V-11L0-13.4 1.3-11V5Z', '#dde4ec') + p('M0 5V-13.4L1.3-11V5Z', '#a3afbd') + p('M-4.4 4.4H4.4V6.4H-4.4Z', '#d9b45c') + p('M-1 6.4H1V10H-1Z', '#6b3f2a') + dot(0, 11, 1.6, '#d9b45c') + '</g>').join('');
const lantern = (body: string, light: string) => line('M-3-9C-3-13 3-13 3-9', '#3b3f49', 1.2) + p('M-6-7.4 -3.6-10H3.6L6-7.4Z', body) + p('M-5-7.4H5V7H-5Z', light) + p('M-1.4 5C-3 1 0 0 0-4 2.4-1 2.6 3 1.4 5Z', '#fff3c4') + p('M-5.6-7.4H-4.2V7H-5.6ZM4.2-7.4H5.6V7H4.2ZM-.6-7.4H.6V-5H-.6Z', body) + p('M-6.4 7H6.4V9.4H-6.4Z', body);
const feathers = [-24, 0, 24].map((a, i) => `<g transform="rotate(${a})">` + p('M0-2C4 1 4.4 8 0 14-4.4 8-4 1 0-2Z', ['#c9573f', '#f2e3c4', '#3f8f8f'][i]) + p('M0-2C4 1 4.4 8 0 14Z', ['#96392c', '#d2b98a', '#2c6a6c'][i]) + line('M0-2V12', '#5a3b23', 0.6) + '</g>').join('') + '<circle cy="-5" r="5.4" fill="none" stroke="#8a5a2b" stroke-width="1.8"/>' + line('M-4-8 4-2M4-8-4-2M0-10V.4', '#e9d3a4', 0.6) + dot(0, -5, 1.4, '#3f8f8f');
const toadstool = p('M-3 0H3C3 4 3.6 8 4.6 10.4H-4.6C-3.6 8-3 4-3 0Z', '#f4ead2') + p('M.6 0H3C3 4 3.6 8 4.6 10.4H1Z', '#d6c5a0') + p('M-11 1C-11-6-6-11 0-11S11-6 11 1C7 3.6-7 3.6-11 1Z', '#d9443c') + p('M0-11C6-11 11-6 11 1 9 2.2 6 2.8 3 3 7-2 6-8 0-11Z', '#ad2d30') + dot(-5.4, -3, 1.8, '#fff5e2') + dot(0.4, -7, 1.6, '#fff5e2') + dot(5.6, -2.6, 1.5, '#fff5e2') + dot(-0.6, -0.8, 1.3, '#fff5e2');
const acorn = p('M-5.6-1C-5.6 6-2.4 9.4 0 12 2.4 9.4 5.6 6 5.6-1Z', '#c98f45') + p('M0-1V12C2.4 9.4 5.6 6 5.6-1Z', '#9f6a2e') + p('M-7-1C-7.4-6-3-8.4 0-8.4S7.4-6 7-1C4 .6-4 .6-7-1Z', '#7a5432') + line('M-4-6 4-1M0-8 6-3.6M4-6-4-1M0-8-6-3.6', '#5a3b23', 0.7) + line('M0-8.4V-12', '#5a3b23', 1.6);
const fan = [-78, -52, -26, 0, 26, 52, 78].map((a, i) => `<g transform="rotate(${a})">${p('M0 0-2.7-11.6Q0-13 2.7-11.6Z', i % 2 ? '#e8627d' : '#f6d9d0')}</g>`).join('') + dot(0, 0, 1.8, '#d9b45c');

// — What hangs above the table ————————————————————————————————————————————
/** A cloth on the cord: its shape, its colours, its charge */
const cloth = (shape: string, field: string, charge: string, colour: string) => p(shape, field) + p(charge, colour);
const flags = (colours: [string, string][]) => colours.map(([a, b], i) => cloth(i % 2 ? 'M-8 0H8V20L0 14-8 20Z' : 'M-8 0H8L0 21Z', a, i % 2 ? 'M-8 4.5H8V8H-8Z' : 'M0 2.5 3 6.5 0 10.5-3 6.5Z', b));
const string = (colour: string, l: number) => line(`M0 0V${l}`, colour, 1.2);
const signal = (a: string, b: string, kind: number) => p('M-9 1H9V16H-9Z', a) + p(['M-3 1H3V16H-3Z', 'M-9 1H9L-9 16Z', 'M-4.5 4.8H4.5V12.2H-4.5Z', 'M-9 1H0V8.5H-9ZM0 8.5H9V16H0Z', 'M-9 6H9V11H-9Z', 'M-9 1H-6L9 13.4V16H6L-9 3.6Z'][kind], b);

export const ORNES: Record<Look, Orne> = {
    fleuri: {
        stem: plain('#2c7b57'), leaves: [leaf('#58b57e', '#3a8f62'), leaf('#43a070', '#2c7b57'), leaf('#83c98b', '#55a46d')],
        shoot: line('M0 0C.5-.1 1.1-.3 1.2-.8 1.25-1.2.75-1.3.65-.95.6-.75.85-.65.95-.8', '#43a070', 0.11),
        blooms: [rose('#ea5b74', '#b9364f'), rose('#fbeed2', '#dcc391'), rose('#f4b942', '#cb8a1d')],
        cord: { colour: '#e0b95a', knot: ['#f4cf6a', '#a8761f'] },
        hangings: flags([['#c62b3a', '#f3c74f'], ['#f3c74f', '#1f5fb8'], ['#1f5fb8', '#f6f1e2'], ['#f6f1e2', '#c62b3a'], ['#1f8a52', '#f3c74f'], ['#7a3a94', '#f6f1e2']]),
        galon: ['#e3b23c', '#17204d', '#c62b3a', '#f6f1e2', '#1f8a52', '#f3c74f'], initial: ['#1f5fb8', '#c62b3a'],
        ground: [22, 38, 'M0 0 22 38M22 0 0 38'],
    },
    taverne: {
        stem: plain('#5c7a2e'), leaves: [ivy('#9cc057', '#6f9436'), ivy('#86ad48', '#5c822f'), wheat], gap: 1.15,
        shoot: line('M0 0C.5-.1 1-.4 1-.8 1-1.1.6-1.1.6-.85.6-.65.85-.6.9-.75', '#86ad48', 0.1),
        blooms: [hop, mug, hop], cord: { colour: '#b98a4e', width: 2.2, knot: ['#d9b45c', '#7c5320'] },
        hangings: [string('#8a6034', 6) + at(0, 15, 0.86, mug), string('#8a6034', 5) + at(0, 14, 0.8, hop), string('#8a6034', 6) + at(0, 15, 0.8, lantern('#4a3a2c', '#ffb84d')), string('#8a6034', 5) + at(0, 14, 0.8, hop), string('#8a6034', 6) + at(0, 15, 0.86, mug), string('#8a6034', 5) + at(-5, 5, 9, wheat, 70) + at(0, 5, 9, wheat, 90) + at(5, 5, 9, wheat, 110)],
        glow: { of: [2], colour: '255, 176, 84', y: 16 },
        galon: ['#c08a4e', '#3a2030', '#d99a3c', '#f2dcae', '#7da63a', '#b8503c'], initial: ['#8c3f2c', '#6f8f33'],
        ground: [64, 32, 'M0 .5H64M0 16.5H64M20 0V16M52 16V32M8 8q6-3 12 0M30 24q8-3 14 0'],
    },
    forge: {
        stem: d => line(d, '#17171b', 7), beat: { every: 11, draw: i => (i % 2 ? '<rect x="-7.4" y="-1.7" width="14.8" height="3.4" rx="1.7" fill="#a5aebb" stroke="#4a515d" stroke-width=".9"/>' : '<rect x="-7.4" y="-4.4" width="14.8" height="8.8" rx="4.4" fill="none" stroke="#4a515d" stroke-width="4"/><rect x="-7.4" y="-4.4" width="14.8" height="8.8" rx="4.4" fill="none" stroke="#8f99a8" stroke-width="2.4"/>') },
        leaves: [spark], gap: 2.6, blooms: [horseshoe, ember, cog],
        cord: { colour: '#7f8997', width: 2.6, knot: ['#a5aebb', '#3a3f49'] },
        hangings: [
            string('#7f8997', 5) + at(0, 14, 0.85, horseshoe),
            string('#7f8997', 4) + p('M-1.4 4H1.4V20H-1.4Z', '#a8703a') + p('M-7 15.6H5L7.4 17.4V21H-7Z', '#a5aebb') + p('M-7 18.4H7.4V21H-7Z', '#6d7684'),
            string('#7f8997', 6) + at(0, 14, 0.72, ember),
            string('#7f8997', 4) + '<circle cy="7.4" r="3.4" fill="none" stroke="#d3a05a" stroke-width="2"/>' + p('M-1.1 10.6H1.1V21.4H-1.1ZM1 16H4.6V18H1ZM1 19.4H4V21.4H1Z', '#d3a05a'),
            string('#7f8997', 5) + at(0, 14, 0.8, cog),
            string('#7f8997', 4) + line('M-2.4 4 1 12C3 15 3 18 .6 21M2.4 4-1 12C-3 15-3 18-.6 21', '#8f99a8', 1.9) + dot(0, 11, 1.3, '#4a515d'),
        ],
        glow: { of: [2], colour: '255, 120, 40', y: 14 },
        galon: ['#8f99a8', '#1b1b20', '#f0641e', '#a5aebb', '#d3a05a', '#5b6470'], initial: ['#4a515d', '#c4501c'],
        ground: [48, 48, 'M.5 0V48M0 .5H48M6 5a1.6 1.6 0 1 0 .1 0M42 5a1.6 1.6 0 1 0 .1 0M6 41a1.6 1.6 0 1 0 .1 0M42 41a1.6 1.6 0 1 0 .1 0'],
    },
    bibliotheque: {
        stem: (d, w) => line(d, '#8a6320', w * 1.25) + line(d, '#e2bd63', w * 0.7), leaves: [acanthus('#ecca78', '#b98a35'), acanthus('#ecca78', '#b98a35'), quill('#f7efdc', '#cdbb93')], gap: 1.35,
        shoot: line('M0 0C.5-.1 1.2-.2 1.2-.7 1.2-1.1.7-1.1.7-.8.7-.6.95-.6.95-.74', '#e2bd63', 0.1), blooms: [book, seal, book],
        cord: { colour: '#c9a24e', knot: ['#b3303a', '#6e1a24'] },
        hangings: [
            p('M-7.6 0H7.6V18C5 20-5 16-7.6 18Z', '#f6ead0') + line('M-4.6 4.4H4.6M-4.6 7.6H4.6M-4.6 10.8H2', '#a98c5a', 0.9) + dot(3.8, 14, 2, '#b3303a'),
            string('#c9a24e', 4) + at(0, 4, 13, quill('#8fb0dc', '#5a7fb4'), 90),
            string('#3b3f49', 5) + at(0, 14, 0.78, lantern('#8a6320', '#ffcf74')),
            string('#c9a24e', 5) + at(0, 13, 0.76, book),
            p('M-6 0H6V20L0 16.6-6 20Z', '#5c4a8a') + p('M0 0H6V20L0 16.6Z', '#453669') + at(0, 8, 0.4, lily('#f1cf72', '#d1a23f')),
            string('#c9a24e', 4) + at(0, 11, 0.7, seal),
        ],
        glow: { of: [2], colour: '255, 206, 116', y: 14 },
        galon: ['#c9a24e', '#2a2148', '#b3303a', '#f6ead0', '#5a7fb4', '#e2bd63'], initial: ['#5c4a8a', '#8c3b3b'],
        ground: [40, 56, 'M20 0C32 14 32 14 40 28 32 42 32 42 20 56 8 42 8 42 0 28 8 14 8 14 20 0ZM20 18c5 5 5 5 8 10-3 5-3 5-8 10-5-5-5-5-8-10 3-5 3-5 8-10Z'],
    },
    chateau: {
        stem: (d, w) => line(d, '#6e1a24', w * 2.1) + line(d, '#c62b3a', w * 1.5), beat: { every: 9, draw: () => line('M-2.6 2.6C-1 0 1 0 2.6-2.6', '#f1cf72', 1.7) },
        leaves: [acanthus('#f4d684', '#c9982f'), acanthus('#f4d684', '#c9982f'), pearls('#f6f1e2', '#e3b23c')], gap: 1.7,
        blooms: [lily('#f7d873', '#d1a23f'), rose('#d8344a', '#8f1c30', '#d1a23f'), lily('#f7d873', '#d1a23f')],
        cord: { colour: '#e0b95a', width: 2, knot: ['#f7d873', '#a8761f'] },
        hangings: [0, 1, 2, 3, 4, 5].map(i => { const [a, b] = [['#b3202c', '#8a1722'], ['#f0c850', '#cf9f2f'], ['#6b2145', '#4f1733']][i % 3]; return p('M-8.4 0H8.4V16L0 22-8.4 16Z', a) + p('M0 0H8.4V16L0 22Z', b) + line('M-8.4 16 0 22 8.4 16', '#f4cf6a', 1.4) + (i % 2 ? at(0, 9, 0.5, i % 3 === 1 ? lily('#b3202c', '#8a1722') : lily('#f7d873', '#d1a23f')) : p('M0 4 3.4 8.6 0 13.2-3.4 8.6Z', i % 3 === 1 ? '#b3202c' : '#f4cf6a')); }),
        galon: ['#f0c850', '#4a1420', '#f0c850', '#c62b3a', '#f6f1e2', '#8a3a5c'], initial: ['#b3202c', '#6b2145'],
        ground: [44, 44, 'M11 4c2 3 2 6 0 10-2-4-2-7 0-10M5 8c2-1 4 1 4.6 6M17 8c-2-1-4 1-4.6 6M7 14.5h8M33 26c2 3 2 6 0 10-2-4-2-7 0-10M27 30c2-1 4 1 4.6 6M39 30c-2-1-4 1-4.6 6M29 36.500h8'],
    },
    crypte: {
        stem: (d, w) => line(d, '#1b1722', w * 1.7) + line(d, '#75617c', w), beat: { every: 13, draw: i => p(i % 2 ? 'M-3.400 0-1.600-9 3.400 0Z' : 'M-3.400 0-1.600 9 3.400 0Z', '#8a7090') },
        leaves: [ivy('#6f9482', '#456355'), ivy('#5f858e', '#3a5761')], gap: 1.9,
        shoot: line('M0 0C.5-.1 1.2-.1 1.3-.6 1.3-1 .8-1 .8-.7', '#6d5a70', 0.11), blooms: [rose('#7a3a78', '#43204a', '#3b5449', '#d9c48a', '#7a6a3a'), skull, rose('#4a4458', '#26222f', '#3b5449', '#7fe3e8', '#3f8f94')],
        cord: { colour: '#aab4c4', width: 1.1, knot: ['#d6dce6', '#5a6474'], web: '#c3cddb' },
        hangings: [
            p('M0 4C2.4 1.600 5 3 10 1 9 4 9.600 6 11 9 7.600 7.400 5.600 8.400 4.400 11 3 9.400 1.400 10 0 13-1.400 10-3 9.400-4.400 11-5.600 8.400-7.600 7.400-11 9-9.600 6-9 4-10 1-5 3-2.400 1.600 0 4Z', '#4a3f5c') + dot(-1.4, 5.4, 0.8, '#ffb0a0') + dot(1.4, 5.4, 0.8, '#ffb0a0'),
            p('M-7 0H7L6 15 3.600 12 1.600 20-1 14-4 18-6 10Z', '#5a5670') + p('M0 0H7L6 15 3.600 12 1.600 20 0 16Z', '#454159') + at(0, 6.400, 0.32, skull),
            string('#5a6474', 5) + at(0, 14, 0.8, lantern('#2a2f3d', '#6fdbe4')),
            string('#aab4c4', 9) + dot(0, 13, 3.2, '#2a2433') + dot(0, 9.4, 1.8, '#2a2433') + line('M-2 12C-6 9-7 11-8 14M2 12C6 9 7 11 8 14M-2 14C-5 14-6 16-6 18M2 14C5 14 6 16 6 18', '#2a2433', 1.1) + dot(-0.8, 9, 0.5, '#ff8a7a') + dot(0.8, 9, 0.5, '#ff8a7a'),
            p('M-7 0H7L6 15 3.600 12 1.600 20-1 14-4 18-6 10Z', '#6b3f66') + p('M0 0H7L6 15 3.600 12 1.600 20 0 16Z', '#4f2c4e'),
            string('#5a6474', 5) + at(0, 13, 0.7, skull),
        ],
        glow: { of: [2], colour: '110, 220, 232', y: 14 },
        galon: ['#7d869a', '#1a1826', '#7a3a78', '#c3cddb', '#3f8f94', '#4a4458'], initial: ['#4a3f6b', '#2f6c74'],
        ground: [72, 40, 'M0 .5H72M0 20.500H72M18 0V20M54 0V20M36 20V40M71.500 20V40M22 4l4 5-2 4M60 30l5 3'],
    },
    port: {
        ...rope('#6b4a28', '#d8b47c', '#9a713f'), leaves: [weed('#5fae8c', '#37806a'), weed('#7dbf7f', '#4d9166'), pearls('#f3efe6', '#bcd9dc')], gap: 1.5,
        blooms: [scallop, starfish, scallop], cord: { colour: '#c9a36b', width: 2.2, knot: ['#e6c993', '#7c5a30'], web: '#a58a63' },
        hangings: [
            string('#9a713f', 4) + '<circle cy="12" r="7.600" fill="#3f9a9a" fill-opacity=".85"/>' + line('M-7 10Q0 14 7 10M0 4.400V19.600M-5.400 6.600Q-3 12-5.400 17.400M5.400 6.600Q3 12 5.400 17.400', '#d8b47c', 0.9) + dot(-2.8, 9, 1.6, '#c9f1ea'),
            string('#9a713f', 3) + p('M0 3C4.400 7 4.400 13 1 17L4 22H-4L-1 17C-4.400 13-4.400 7 0 3Z', '#a9c3d3') + p('M0 3C4.400 7 4.400 13 1 17L4 22H0Z', '#7597ac') + dot(-1.4, 7, 0.9, '#1c2b38') + line('M-2 10.600Q0 12 2 10.600M-2 13.400Q0 14.800 2 13.400', '#56788e', 0.7),
            string('#9a713f', 5) + at(0, 13, 0.76, starfish),
            string('#9a713f', 4) + '<circle cy="12" r="7.600" fill="#d9a441" fill-opacity=".88"/>' + line('M-7 10Q0 14 7 10M0 4.400V19.600M-5.400 6.600Q-3 12-5.400 17.400M5.400 6.600Q3 12 5.400 17.400', '#7c5a30', 0.9) + dot(-2.8, 9, 1.6, '#ffeebf'),
            string('#9a713f', 5) + at(0, 13, 0.76, scallop),
            string('#3b3f49', 5) + at(0, 14, 0.78, lantern('#3b4a52', '#ffc166')),
        ],
        glow: { of: [5], colour: '255, 190, 100', y: 14 },
        galon: ['#d8b47c', '#123038', '#ee8650', '#f3efe6', '#3f9a9a', '#7597ac'], initial: ['#22707a', '#c45f36'],
        ground: [56, 24, 'M0 12Q14 0 28 12T56 12M0 24Q14 12 28 24T56 24M0 0Q14-12 28 0T56 0'],
    },
    navire: {
        ...rope('#4a3420', '#e3cda0', '#a5834f', 1.15), leaves: [quill('#f4f1ea', '#b9c6d3'), pearls('#d9b45c', '#8a5a2b')], gap: 2.4,
        blooms: [helm, compass, anchor], cord: { colour: '#e3cda0', width: 2.4, knot: ['#b88446', '#5a3b1c'] },
        hangings: [signal('#1f5fb8', '#f6f1e2', 0), signal('#f3c74f', '#c62b3a', 1), signal('#f6f1e2', '#1f5fb8', 2), signal('#c62b3a', '#f6f1e2', 3), signal('#1a2740', '#f3c74f', 4), signal('#f6f1e2', '#c62b3a', 5)],
        galon: ['#d9b45c', '#152840', '#c62b3a', '#f6f1e2', '#1f5fb8', '#d9b45c'], initial: ['#23568c', '#a5382f'],
        ground: [44, 44, 'M0 0 44 44M44 0 0 44M16 22a6 6 0 1 0 12 0a6 6 0 1 0-12 0'],
    },
    marche: {
        stem: plain('#7a5a34'), leaves: [ivy('#8fbf5a', '#5f9440'), leaf('#a8cb62', '#74a043'), wheat], gap: 1.1,
        shoot: line('M0 0C.5-.1 1.1-.3 1.2-.8 1.25-1.2.75-1.3.65-.95.6-.75.85-.65.95-.8', '#8fbf5a', 0.1),
        blooms: [apple, grapes, daisy('#fff1cf', '#eba63a')], cord: { colour: '#d9a66a', width: 1.8, knot: ['#f0c98f', '#8a5a2b'] },
        hangings: ([['#d2503f', '#f8ecd2'], ['#3f8a8c', '#f8ecd2'], ['#e8a93c', '#f8ecd2'], ['#5f9440', '#f8ecd2'], ['#8a4a86', '#f8ecd2'], ['#e07a3f', '#f8ecd2']] as const).map(([a, b]) => p('M-10 0H10V13Q7.500 18 5 13 2.500 18 0 13-2.500 18-5 13-7.500 18-10 13Z', a) + p('M-5 0H0V13Q-2.500 18-5 13ZM5 0H10V13Q7.500 18 5 13Z', b) + p('M-10 0H10V2H-10Z', '#00000022')),
        galon: ['#e8a93c', '#232a4a', '#d2503f', '#f8ecd2', '#5f9440', '#8a4a86'], initial: ['#b9472f', '#4f8a3c'],
        ground: [48, 20, 'M8 0V20M24 0V20M40 0V20M12 0V20M28 0V20M44 0V20'],
    },
    remparts: {
        stem: plain('#6d4a34'), leaves: [ivy('#c9573f', '#8f3530'), ivy('#d98a3f', '#a55f2a'), ivy('#7d9a52', '#557038')], gap: 1.05,
        shoot: line('M0 0C.5-.1 1.1-.3 1.2-.8 1.25-1.2.75-1.3.65-.95', '#8a5a40', 0.09),
        blooms: [shield('#2f6ea5', '#f1e6cc', '#c3ccd8'), swords, shield('#b3303a', '#f0c850', '#c3ccd8')], cord: { colour: '#c3ccd8', width: 1.8, knot: ['#e2e8f0', '#6d7684'] },
        hangings: ([['#2f6ea5', '#235580', '#f1e6cc'], ['#f1e6cc', '#d3c29b', '#b3303a'], ['#b3303a', '#8c2029', '#f0c850'], ['#5d6b78', '#46525e', '#f1e6cc'], ['#f0c850', '#cf9f2f', '#2f6ea5'], ['#33604f', '#254a3c', '#f1e6cc']] as const).map(([a, b, c], i) => p('M-7.600 0H7.600L4 24 0 14-4 24Z', a) + p('M0 0H7.600L4 24 0 14Z', b) + (i % 2 ? p('M-7.200 3H7.200L6.700 6.400H-6.700Z', c) : p('M-1.200 2.400H1.200V5.200H4V7.600H1.200V12H-1.200V7.600H-4V5.200H-1.200Z', c))),
        galon: ['#aeb9c6', '#1e2a35', '#b3303a', '#f1e6cc', '#2f6ea5', '#d98a3f'], initial: ['#2f5f8c', '#a5382f'],
        ground: [48, 48, 'M0 .5H48M0 16.500H48M0 32.500H48M12 0V16M40 0V16M26 16V32M8 32V48M34 32V48'],
    },
    campement: {
        ...rope('#4a2f1c', '#a8743f', '#e0b878', 0.9), leaves: [quill('#f2e3c4', '#bfa677'), quill('#d9775a', '#a04a38'), pearls('#3f8f8f', '#e0b878'), quill('#6fb0ac', '#417f80')], gap: 1.45,
        blooms: [feathers, swords, feathers], cord: { colour: '#a8743f', width: 2.2, knot: ['#3f8f8f', '#1f5354'] },
        hangings: [
            string('#a8743f', 4) + at(0, 3, 15, quill('#f2e3c4', '#bfa677'), 90), string('#a8743f', 6) + at(0, 15, 0.8, lantern('#5a3b23', '#ff9f45')),
            string('#a8743f', 4) + dot(0, 5, 2.2, '#3f8f8f') + p('M-2.600 7H2.600C3 13 1.600 18-2 21.400-.6 16-2.200 12-2.600 7Z', '#f4ead2') + p('M.8 7H2.600C3 13 1.600 18-2 21.400 1 16 1.200 11 .8 7Z', '#cdbb93'),
            string('#a8743f', 4) + at(0, 3, 15, quill('#d9775a', '#a04a38'), 90), p('M-8 0H8L0 19Z', '#8a4a34') + p('M0 0H8L0 19Z', '#6e3826') + line('M-5 3.600 0 8 5 3.600M-3 7.600 0 11 3 7.600', '#f2e3c4', 1.2), string('#a8743f', 4) + dot(0, 5, 2.2, '#d9775a') + at(0, 7, 13, quill('#6fb0ac', '#417f80'), 90),
        ],
        glow: { of: [1], colour: '255, 150, 60', y: 15 },
        galon: ['#a8743f', '#142030', '#d9775a', '#f2e3c4', '#3f8f8f', '#e0b878'], initial: ['#a5472f', '#2c6a6c'],
        ground: [40, 32, 'M0 16 10 4 20 16 30 4 40 16M0 24 10 12 20 24 30 12 40 24'],
    },
    foret: {
        stem: (d, w) => line(d, '#4a3826', w * 1.5) + line(d, '#7a6040', w * 0.7), leaves: [fern('#6fae5a', '#467f43'), oak('#8fbf5a', '#5f9440'), fern('#8cc069', '#578c48'), ivy('#5aa06a', '#3a7a52')], gap: 1.35,
        shoot: line('M0 0C.3-.3 1-.4 1.1-.9 1.1-1.3.5-1.3.5-.95.5-.7.85-.7.85-.9', '#6fae5a', 0.12), blooms: [toadstool, daisy('#f4f7ff', '#f2c24a'), acorn],
        cord: { colour: '#6b8a48', width: 2.4, knot: ['#8fbf5a', '#3d5a2c'] },
        hangings: [
            at(0, 0, 21, oak('#d98a3f', '#a55f2a'), 90), string('#6b8a48', 5) + '<rect x="-5" y="7" width="10" height="13" rx="3.600" fill="#bfe8c8" fill-opacity=".4" stroke="#d6efd9" stroke-opacity=".8"/>' + p('M-4 5H4V7.600H-4Z', '#8a6034') + dot(-1.6, 12, 1.4, '#f6f58a') + dot(2, 16, 1.2, '#f6f58a') + dot(1.4, 10.6, 0.9, '#f6f58a'),
            at(0, 0, 20, oak('#8fbf5a', '#5f9440'), 90), string('#6b8a48', 5) + at(0, 13, 0.72, acorn), at(0, 0, 20, oak('#c9573f', '#8f3530'), 90), at(0, 0, 16, fern('#8cc069', '#578c48'), 90),
        ],
        glow: { of: [1], colour: '226, 240, 120', y: 13 },
        galon: ['#8fbf5a', '#14261f', '#d9443c', '#f4ead2', '#c98f45', '#5f9440'], initial: ['#33704a', '#9a5a2a'],
        ground: [52, 52, 'M8 40C10 26 22 18 36 18 34 32 22 40 8 40ZM8 40 30 22M34 8c1-5 5-7 10-7 0 5-4 8-10 7Z'],
    },
    jardin: {
        stem: (d, w) => line(d, '#4a2f33', w * 1.5) + line(d, '#7d5850', w * 0.7), leaves: [blossomPetal('#ffc9d8', '#f29ab4'), leaf('#9ccf8a', '#69a566'), blossomPetal('#ffe3ea', '#f7b6c8')], gap: 1.15,
        blooms: [blossom('#ffd3df', '#ec8fab'), blossom('#fff0f3', '#f2a9bd'), blossom('#ff9fba', '#d9648a')], cord: { colour: '#b3303a', width: 1.8, knot: ['#e2bd63', '#7a1f2c'] },
        hangings: [
            paper('#e8505b', '#bf3545'), string('#b3303a', 5) + at(0, 18, 0.86, fan), paper('#fff0dc', '#ecd0a8'), string('#b3303a', 5) + at(0, 13, 0.76, blossom('#ffd3df', '#ec8fab')), paper('#f2a33c', '#cf7d22'),
            string('#b3303a', 4) + p('M-5 9C-5 5 5 5 5 9V11H-5Z', '#7fc4c4') + p('M-6 11H6V12.200H-6Z', '#4f9696') + string('#b3303a', 14) + p('M-2.200 14.400H2.200V22H-2.200Z', '#fff0dc'),
        ],
        glow: { of: [0, 2, 4], colour: '255, 190, 130', y: 11 },
        galon: ['#e2bd63', '#3a1a2c', '#f29ab4', '#fff0f3', '#9ccf8a', '#d9648a'], initial: ['#b8406a', '#4f8a5c'],
        ground: [40, 20, 'M0 20a20 20 0 0 1 40 0M7 20a13 13 0 0 1 26 0M14 20a6 6 0 0 1 12 0M-20 10a20 20 0 0 1 40 0M20 10a20 20 0 0 1 40 0'],
    },
};
function blossomPetal(light: string, dark: string) { return p('M0 0C.1-.34.5-.5.9-.34L.8-.12 1-.02C.8.34.3.34 0 0Z', light) + p('M0 0C.4-.06.7-.08 1-.02.8.34.3.34 0 0Z', dark); }
function paper(light: string, dark: string) {
    return line('M0 0V3', '#5a2a30', 1.2) + p('M-3.600 3H3.600V4.800H-3.600ZM-3.600 18.200H3.600V20H-3.600Z', '#4a2f33') + p('M-3.600 4.800C-10 6-10 17-3.600 18.200H3.600C10 17 10 6 3.600 4.800Z', light) + p('M1 4.800H3.600C10 6 10 17 3.600 18.200H1C5 15 5 8 1 4.800Z', dark)
        + line('M-7.200 8.600H7.200M-8.200 11.500H8.200M-7.200 14.400H7.200', '#4a2f33', 0.5, ' stroke-opacity=".45"') + line('M0 20V24.600', '#e2bd63', 1.4);
}

/** On the page: the braid of the windows, the sprig and the stem of the log, the pattern of the columns (styles/herald-medieval.css) */
export const inCss = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg).replace(/%20/g, ' ').replace(/%3D/g, '=').replace(/%2F/g, '/').replace(/%3A/g, ':')}")`;
export const galon = ([edge, ground, a, b, c, d]: Orne['galon']) => `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="10" viewBox="0 0 48 10"><path d="M0 0H48V10H0Z" fill="${edge}"/><path d="M0 1.5H48V8.5H0Z" fill="${ground}"/>${[a, b, c, d].map((f, i) => `<path d="M${1 + i * 12} 5l5-3 5 3-5 3z" fill="${f}"/>`).join('')}</svg>`;
export const ground = ([w, h, d]: Orne['ground']) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><path d="${d}" fill="none" stroke="#fff" stroke-opacity=".05"/></svg>`;
