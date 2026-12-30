/** Draws the other bank (rive.ts), on the same canvas and under the same sky as the village (draw.ts) */
import { drawLot, eyes, glow, lanterns, heavens, lights, SNOWY, FERTILE, stander, type Look } from './draw';
import { H, seeded, W } from './engine';
import { drawFolk, menhirs, mermaid, MONUMENT, monument } from './monuments';
import { EAST, MONUMENTS, STONES, type Rive } from './rive';
import { bubble, load, sheet, tree } from './sprites';

const grounds = new Map<string, HTMLCanvasElement>();
function ground(snow: boolean): HTMLCanvasElement {
    const known = grounds.get(String(snow));
    if (known) return known;
    const c = sheet(W, H), g = c.getContext('2d')!, q = seeded(23), P = snow ? SNOWY : FERTILE;
    const r = (x: number, y: number, w: number, h: number, k: string) => { g.fillStyle = k; g.fillRect(x | 0, y | 0, w, h); };
    for (let x = 0; x < W; x++) {
        r(x, 30 + Math.sin(x * 0.017 + 4) * 8 + Math.sin(x * 0.06) * 2, 1, H, P.hill);
        r(x, 42 + Math.sin(x * 0.02 + 3) * 5, 1, H, P.hill2);
        r(x, 52 + Math.trunc(Math.sin(x * 0.03 + 1) * 2), 1, H, P.grass);
    }
    for (let i = 0; i < 1300; i++) { const x = q() * W, y = 56 + q() * (H - 56), k = q(); if (k < 0.55) { r(x, y, 2, 1, P.tuft); r(x + 1, y - 1, 1, 1, P.tuft); } else if (k < 0.95) r(x, y, 3, 1, P.light); else if (!snow) r(x, y, 1, 1, ['#eadf9a', '#e7e3ee', '#d88f7d'][i % 3]); }
    const road = (pts: [number, number][], w: number) => {
        for (let i = 0; i < pts.length - 1; i++) {
            const [a, b] = pts[i], [d, e] = pts[i + 1], L = Math.hypot(d - a, e - b);
            for (let s = 0; s < L; s++) { const x = a + ((d - a) * s) / L, y = b + ((e - b) * s) / L + Math.sin((a + s) * 0.05) * 1.5, k = w + ((q() * 2) | 0); r(x - 1, y - k / 2, 2, k, P.road); if (q() < 0.12) r(x, y - k / 2 + q() * k, 2, 1, P.road2); }
        }
    };
    road([[84, 124], [250, 126], [480, 124]], 8);
    road([[210, 126], [206, 180], [120, 222]], 5); road([[206, 180], [302, 226]], 4); road([[390, 126], [392, 180], [386, 226]], 5); road([[392, 190], [472, 224]], 4);
    for (let y = 50; y < H; y++) { const e = (EAST - 6 + Math.sin(y * 0.045) * 7) | 0; r(e, y, 3, 1, snow ? '#e9eef2' : '#d3bd84'); r(0, y, e, 1, '#4f8bb0'); r(e - 2, y, 2, 1, '#74abc6'); }
    r(0, 119, 96, 10, '#8d6038');
    for (let x = 1; x < 96; x += 4) r(x, 119, 1, 10, '#6b4527');
    r(0, 118, 96, 1, '#b98a55'); r(0, 129, 96, 1, '#4a2f1d');
    grounds.set(String(snow), c);
    return c;
}
const TREES: [number, number][] = [[112, 66], [198, 62], [292, 60], [386, 62], [470, 66], [104, 232], [206, 236], [302, 238], [392, 240], [476, 178], [112, 168], [230, 158]];

export function drawRive(g: CanvasRenderingContext2D, v: Rive, { day: d, snow = false, mine = true }: Look & { mine?: boolean }): void {
    g.imageSmoothingEnabled = false;
    const R = (x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, w, h); };
    const at = stander(g);
    heavens(g, v.t, d);
    g.drawImage(ground(snow), 0, 0);
    for (let i = 0; i < 26; i++) { const y = 58 + (((i * 41 + v.t * 4) % (H - 62)) | 0); if (y < 114 || y > 131) R(4 + ((i * 29) % 70), y, 5, 1, '#8dbfd6'); }
    const L: [number, () => void][] = [];
    TREES.forEach(([x, y], i) => L.push([y, () => at(tree(i, snow), x, y)]));
    L.push([STONES[1], () => at(menhirs(), ...STONES)]);
    for (const m of v.marks) L.push([m.y, () => {
        const s = monument(m.of, m.level), k = m.pop ? Math.sin(m.pop * Math.PI) * 0.14 : 0, w = (s.width * (1 - k * 0.5)) | 0, h = (s.height * (1 + k)) | 0, ship = m.x < EAST, bob = ship ? Math.round(Math.sin(v.t * 1.4 + m.y) * 1.2) : 0;
        const fly = m.of === 'promos' ? Math.round(3 + Math.sin(v.t * 0.7) * 3) : 0;
        if (ship) R(m.x - 28, m.y - 1, 56, 2, '#b7dcea'); else R(m.x - s.width / 2 + 5, m.y - 2, s.width - 8, 4, '#1a163044');
        g.drawImage(s, (m.x - w / 2) | 0, (m.y - h + 1 + bob - fly) | 0, w, h);
        if (ship) { R(m.x - 26, m.y - 2, 52, 3, '#4f8bb0'); R(m.x - 24 + (v.t * 5 % 6), m.y - 2, 12, 1, '#b7dcea'); }
        life(m.of, m.x, m.y, m.level);
        // Something to pick up
        if (mine && v.full(m)) { const up = Math.round(Math.sin(v.t * 3 + m.x) * 1.5); R(m.x - 8, m.y - s.height - 12 + up, 17, 11, '#1a1626'); R(m.x - 7, m.y - s.height - 11 + up, 15, 9, '#f6f1e4'); R(m.x - 1, m.y - s.height - 1 + up, 3, 2, '#f6f1e4'); at(load(MONUMENTS[m.of].gives), m.x + 1, m.y - s.height - 3 + up); }
        if (m.cheer > 0) { const c = MONUMENTS[m.of].colours, t = 2.6 - m.cheer; for (let i = 0; i < 26; i++) { const a = i * 2.4, sp = 12 + (i % 5) * 7, tt = Math.max(0, t - (i % 3) * 0.35), y = m.y - 46 - Math.sin(a) * sp * tt + 11 * tt * tt; if (tt > 0 && tt < 1.7) R(m.x + Math.cos(a) * sp * tt, y, 2, 2, c[i % c.length]); } }
    }]);
    /** What moves in some of them */
    function life(of: string, x: number, y: number, l: number) {
        const t = v.t;
        if (of === 'alchemy') for (let i = 0; i < 4; i++) { const a = (t * 0.5 + i / 4) % 1; R(x + 18 + Math.sin(i * 3 + t * 2) * 3, y - 26 - a * 26, a > 0.6 ? 2 : 3, a > 0.6 ? 2 : 3, i % 2 ? '#7fe08a' : '#b5f0bb'); }
        if (of === 'nocturne' || of === 'dark_ages') for (let i = 0; i < l + 1; i++) { const a = t * 0.8 + i * 2.1, bx = x + Math.cos(a) * (22 + i * 5), by = y - 58 + Math.sin(a * 1.7) * 9, f = (t * 8 + i) & 1; R(bx, by, 2, 2, '#2a2433'); R(bx - 3, by - (f ? 1 : -1), 3, 1, '#2a2433'); R(bx + 2, by - (f ? 1 : -1), 3, 1, '#2a2433'); }
        if (of === 'rising_sun') for (let i = 0; i < 5; i++) { const a = (t * 0.16 + i / 5) % 1; R(x + 26 - a * 34 + Math.sin(t + i) * 3, y - 30 + a * 32, 2, 1, '#f7bfd0'); }
        if (of === 'renaissance') { const a = t * 0.35, bx = x + Math.sin(a) * 30, by = y - 62 + Math.sin(a * 2.3) * 4, f = Math.sin(t * 6) > 0 ? 1 : 0; R(bx - 9, by - f, 18, 2, '#efe2c4'); R(bx - 6, by + 1 - f, 12, 1, '#c9b58a'); R(bx - 1, by + 1, 3, 4, '#8a5a3a'); }
        if (of === 'allies' || of === 'adventures') { const f = (t * 8) & 1, fx = of === 'allies' ? x : x - 32; R(fx - 3, y - 1, 7, 2, '#5d4026'); R(fx - 1, y - 6 + f, 4, 5 - f, '#e0702f'); R(fx, y - 4, 2, 3, '#ffd36b'); }
        if (of === 'menagerie') for (let i = 0; i < l; i++) { const hx = x + 12 + i * 8 + Math.sin(t * 0.4 + i) * 3, c = ['#8a5a3a', '#c9b79a', '#4a3a33'][i]; R(hx, y - 11, 8, 4, c); R(hx + 7, y - 15 + (Math.sin(t + i * 2) > 0.5 ? 3 : 0), 3, 5, c); R(hx + 1, y - 7, 1, 4, c); R(hx + 6, y - 7, 1, 4, c); }
        if (of === 'intrigue' && l > 2) R(x - 6 + Math.sin(t * 3) * 2, y - 20, 1, 1, '#ecd06a');
        if (of === 'prosperity') { const a = (t * 0.6) % 3; if (a < 1) { R(x - 6 + a * 12, y - 47 + a * 5, 1, 5, '#fff'); R(x - 8 + a * 12, y - 45 + a * 5, 5, 1, '#fff'); } }
    }
    for (const o of v.lots) L.push([o.y, () => drawLot(g, o, v.t)]);
    for (const f of v.folk) if (f.here === undefined && !f.home) L.push([f.y, () => drawFolk(g, at, f, v.t)]);
    const s = v.scene;
    if (s && s.on > 0) L.push([s.a.y + 0.5, () => {
        if (s.k === 'voleur') { for (let i = 0; i < 4; i++) { const k = (s.on * 1.3 + i / 4) % 1; R(s.a.x - s.a.face * (6 + k * 16), s.a.y - 9 + k * k * 9, 2, 2, '#f3cc4c'); } }
        if (s.k === 'serenade') for (let i = 0; i < 3; i++) { const k = (s.on * 0.5 + i / 3) % 1, x = s.a.x + 8 + Math.sin(k * 9 + i) * 4, y = s.a.y - 18 - k * 16; R(x, y, 1, 4, '#2a2036'); R(x + 1, y, 2, 1, '#2a2036'); R(x - 1, y + 3, 2, 2, '#2a2036'); }
        if (s.k === 'recette') {
            const x = (s.a.x + s.b.x) / 2, y = s.a.y + 2, c = ['#6fd07c', '#e06fc0', '#6fc0e0', '#f0c040'][((s.on * 0.7) | 0) % 4];
            R(x - 5, y - 6, 11, 6, '#2f2a3a'); R(x - 6, y - 7, 13, 2, c); R(x - 4, y, 2, 1, '#e0702f'); R(x + 1, y, 3, 1, '#ffd36b');
            for (let i = 0; i < 7; i++) { const k = (s.on * 0.6 + i / 7) % 1; R(x - 4 + Math.sin(i * 5 + s.on) * 5, y - 9 - k * 22, k > 0.6 ? 2 : 3, k > 0.6 ? 2 : 3, c); }
        }
        if (s.k === 'course') for (const f of [s.a, s.b]) for (let i = 0; i < 4; i++) R(f.x - f.face * (10 + i * 4), f.y - 1 - ((s.on * 9 + i) % 3), 2, 1, '#d8c39a');
        if (s.k === 'exorcisme') for (let i = 0; i < 6; i++) { const z = s.on * 4 + i * 1.05; R(s.b.x + Math.cos(z) * 11, s.b.y - 11 + Math.sin(z) * 9, 1, 2, '#fff2a8'); }
    }]);
    for (const p of v.passing) {
        const rise = Math.min(1, p.t * 2, (p.life - p.t) * 2);
        if (p.k === 'sirene') L.push([p.y, () => { const s = mermaid(), h = Math.max(1, (s.height * rise) | 0), y = p.y + Math.sin(p.t * 3) * 1.5; g.drawImage(s, 0, 0, s.width, h, (p.x - 10) | 0, (y - h) | 0, s.width, h); R(p.x - 11, y, 22, 1, '#b7dcea'); if (p.t > 1) at(bubble('note'), p.x + 13 + Math.sin(p.t * 2) * 3, p.y - 18 - (p.t * 4) % 8); }]);
        if (p.k === 'fees') L.push([p.y + 30, () => { for (let i = 0; i < 9; i++) { const a = p.t * 1.7 + (i * 6.28) / 9, x = p.x + Math.cos(a) * 24 * rise, y = p.y - 10 + Math.sin(a) * 9 * rise - Math.abs(Math.sin(p.t * 3 + i)) * 6; R(x, y, 2, 3, ['#ffe08a', '#bfe8ff', '#f7bfd0'][i % 3]); R(x - 2, y, 2, 1, '#ffffffc0'); R(x + 2, y, 2, 1, '#ffffffc0'); } }]);
    }
    L.sort((a, b) => a[0] - b[0]).forEach(o => o[1]());
    const n = Math.max(0, Math.min(1, (d - 0.68) / 0.17));
    const out = v.folk.filter(f => f.here === undefined && !f.home);
    if (n > 0) lights(g, [...lanterns(out), ...glow(v.lots), ...v.marks.flatMap(m => (MONUMENT[m.of].lights ?? []).map(([x, y, s]) => [m.x + x, m.y + y, s, s < 16] as [number, number, number, boolean]))]
        .concat(v.passing.filter(p => p.k === 'fees').map(p => [p.x, p.y - 10, 34, false])), n);
    if (n > 0.5) eyes(g, out);
}
