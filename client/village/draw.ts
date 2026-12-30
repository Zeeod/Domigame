/** Draws a village (engine.ts) on a small canvas: 480 × 240 pixels, enlarged by the page without smoothing */
import { DECO_SPOTS, FIRE, H, LAMPS, QUARRY, SCARECROW, SHORE, SIZE, skyBody, seeded, W, type Man, type Village } from './engine';
import { drawFolk } from './monuments';
import { lot as picture } from './lots';
import type { Lot } from './places';
import { guards, prowls } from './rencontres';
import type { Folk } from './rive';
import { BUILD, bubble, crown, DECOR, dog, dragon, egg, frog, ghost, hen, lit, load, man, mix, mole, pig, quarry, scaffold, scarecrow, serpent, sheep, sheet, site, sprite, stump, tree, type Pose } from './sprites';

export interface Look { colour: string; day: number; snow?: boolean; selected?: Man | null }
export const FERTILE = { hill: '#6f8f86', hill2: '#5f8b56', grass: '#6f9c4d', tuft: '#628e45', light: '#7dab56', road: '#c2a573', road2: '#ab8e5e', road3: '#dcc595' };
export const SNOWY: typeof FERTILE = { hill: '#a9b8c6', hill2: '#c5d1dc', grass: '#dde5ec', tuft: '#c3cfda', light: '#eef3f7', road: '#b9a98f', road2: '#a29479', road3: '#d7ccb8' };

const grounds = new Map<string, HTMLCanvasElement>();
function ground(snow: boolean): HTMLCanvasElement {
    const known = grounds.get(String(snow));
    if (known) return known;
    const c = sheet(W, H), g = c.getContext('2d')!, q = seeded(11), P = snow ? SNOWY : FERTILE;
    const r = (x: number, y: number, w: number, h: number, k: string) => { g.fillStyle = k; g.fillRect(x | 0, y | 0, w, h); };
    for (let x = 0; x < W; x++) {
        r(x, 34 + Math.sin(x * 0.021) * 7 + Math.sin(x * 0.05 + 2) * 3, 1, H, P.hill);
        r(x, 43 + Math.sin(x * 0.016 + 1) * 5, 1, H, P.hill2);
        r(x, 53 + Math.trunc(Math.sin(x * 0.03) * 2), 1, H, P.grass);
    }
    for (let i = 0; i < 1300; i++) {
        const x = q() * W, y = 57 + q() * (H - 57), k = q();
        if (k < 0.55) { r(x, y, 2, 1, P.tuft); r(x + 1, y - 1, 1, 1, P.tuft); } else if (k < 0.95) r(x, y, 3, 1, P.light); else if (!snow) r(x, y, 1, 1, ['#eadf9a', '#e7e3ee', '#d88f7d'][i % 3]);
    }
    const road = (pts: [number, number][], w: number) => {
        for (let i = 0; i < pts.length - 1; i++) {
            const [a, b] = pts[i], [d, e] = pts[i + 1], L = Math.hypot(d - a, e - b);
            for (let s = 0; s < L; s++) {
                const x = a + ((d - a) * s) / L, y = b + ((e - b) * s) / L + Math.sin((a + s) * 0.06) * 1.5, k = w + ((q() * 2) | 0);
                r(x - 1, y - k / 2, 2, k, P.road);
                if (q() < 0.12) r(x, y - k / 2 + q() * k, 2, 1, P.road2);
                if (q() < 0.05) r(x, y - k / 2 + q() * k, 1, 1, P.road3);
            }
        }
    };
    road([[0, 118], [130, 124], [240, 128], [340, 132], [440, 124]], 7);
    road([[240, 90], [241, 130], [228, 164], [240, 240]], 7);
    road([[56, 140], [72, 122]], 4);
    road([[340, 132], [404, 116], [414, 100]], 4);
    road([[232, 176], [330, 182], [436, 170]], 4);
    for (let y = -10; y < 11; y++) for (let x = -30; x < 31; x++) if ((x * x) / 900 + (y * y) / 110 < 1 && q() < 0.96) r(240 + x, 130 + y, 1, 1, (x + y * 3) % 6 === 0 ? P.road2 : P.road);
    for (let y = 50; y < H; y++) { const e = (SHORE + 6 + Math.sin(y * 0.05) * 6) | 0; r(e - 3, y, 3, 1, snow ? '#e9eef2' : '#d3bd84'); r(e, y, W, 1, '#4f8bb0'); r(e, y, 2, 1, '#74abc6'); }
    r(432, 119, 48, 10, '#8d6038');
    for (let x = 433; x < 480; x += 4) r(x, 119, 1, 10, '#6b4527');
    r(432, 118, 48, 1, '#b98a55'); r(432, 129, 48, 1, '#4a2f1d');
    grounds.set(String(snow), c);
    return c;
}

const TOOL: Record<string, string> = { stone: 'pick', wood: 'axe', field: 'hoe', build: 'hammer', forge: 'hammer', fish: 'rod', rest: '' };
let shade: HTMLCanvasElement | null = null;

/** A picture standing on (x, y) */
export const stander = (g: CanvasRenderingContext2D) => {
    return (s: HTMLCanvasElement, x: number, y: number, face = 1) => {
        if (face === 1) { g.drawImage(s, (x - s.width / 2) | 0, (y - s.height + 1) | 0); return; }
        g.save(); g.translate(x | 0, 0); g.scale(-1, 1); g.drawImage(s, (-s.width / 2) | 0, (y - s.height + 1) | 0); g.restore();
    };
};
/** The place of a card, that springs up when it is new */
export function drawLot(g: CanvasRenderingContext2D, o: Lot, t: number): void {
    const s = picture(o.place, o.card), k = o.pop ? Math.sin(o.pop * Math.PI) * 0.16 : 0, w = (s.width * (1 - k * 0.5)) | 0, h = (s.height * (1 + k)) | 0;
    const R = (x: number, y: number, a: number, b: number, c: string) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, a, b); };
    R(o.x - 18, o.y - 1, 38, 3, '#1a163044');
    g.drawImage(s, (o.x + 4 - w / 2) | 0, (o.y - h + 2) | 0, w, h);
    if (o.place.kind === 'mill') for (let q = 0; q < 4; q++) { const e = t * 0.9 + (q * Math.PI) / 2; for (let i = 2; i < 14; i++) { R(o.x - 1 + Math.cos(e) * i, o.y - 24 + Math.sin(e) * i, 1, 1, '#5d4026'); if (i > 4) R(o.x - 1 + Math.cos(e) * i - Math.sin(e), o.y - 24 + Math.sin(e) * i + Math.cos(e), 2, 2, '#efe5cd'); } }
    if (o.place.more.includes('smoke')) for (let i = 0; i < 3; i++) { const a = (t * 0.35 + i / 3) % 1; R(o.x + 7 + a * 5, o.y - 38 - a * 12, 2 + a * 2, 2 + a * 2, `rgba(225,222,215,${0.6 - a * 0.6})`); }
}
const DARK = new Set(['field', 'garden', 'road', 'grove', 'bridge', 'statue', 'cave', 'well']);
/** At night: a light at the door */
export const glow = (lots: Lot[]): Lamp[] => lots.filter(o => !DARK.has(o.place.kind)).map(o => (o.place.kind === 'lighthouse' ? [o.x - 4, o.y - 30, 34, false] : [o.x - 4, o.y - 8, 17, false]));
/** At night: the guards carry a light, and those who prowl have eyes that shine */
export const lanterns = (folk: Folk[]): Lamp[] => folk.filter(f => guards(f.card)).map(f => [f.x + f.face * 6, f.y - 8, 20, false]);
export function eyes(g: CanvasRenderingContext2D, folk: Folk[]): void {
    g.fillStyle = '#ffe27a';
    for (const f of folk) if (prowls(f.card)) { g.fillRect((f.x + f.face * 2) | 0, (f.y - 12) | 0, 1, 1); g.fillRect((f.x + f.face * 4) | 0, (f.y - 12) | 0, 1, 1); }
}
/** The sky of the hour, for a time t of the clouds */
export function heavens(g: CanvasRenderingContext2D, t: number, d: number): void {
    const R = (x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, w, h); };
    const sky = d < 0.15 ? mix('#e9b48c', '#9cc7de', d / 0.15) : d < 0.6 ? '#9cc7de' : d < 0.8 ? mix('#9cc7de', '#e08a5a', (d - 0.6) / 0.2) : mix('#e08a5a', '#222b4e', Math.min(1, (d - 0.8) / 0.08));
    R(0, 0, W, 60, sky); R(0, 22, W, 14, lit(sky, 0.25));
    const body = skyBody(d);
    if (body.moon) { for (let i = 0; i < 34; i++) R((i * 137) % W, (i * 53) % 30, 1, 1, '#fff'); R(body.x - 4, body.y - 5, 8, 10, '#f1efdc'); R(body.x - 5, body.y - 4, 10, 8, '#f1efdc'); R(body.x - 2, body.y - 2, 2, 2, '#d5d2bd'); R(body.x + 1, body.y + 1, 2, 1, '#d5d2bd'); }
    else { R(body.x - 4, body.y - 5, 8, 10, '#fff3c4'); R(body.x - 5, body.y - 4, 10, 8, '#fff3c4'); }
    for (let i = 0; i < 4; i++) { const x = (((t * 1.5 + i * 140) % (W + 60)) | 0) - 40, y = 7 + ((i * 5) % 14); R(x, y + 2, 30, 3, '#ffffffb0'); R(x + 6, y, 14, 2, '#ffffffb0'); }
}

export function draw(g: CanvasRenderingContext2D, v: Village, { colour, day: d, snow = false, selected }: Look): void {
    g.imageSmoothingEnabled = false;
    const R = (x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, w, h); };
    const at = stander(g);
    heavens(g, v.t, d);
    for (const p of v.passing) if (p.k === 'dragon') { const k = p.t / p.life; g.drawImage(dragon((p.t * 4) % 2 | 0), (-70 + k * (W + 140)) | 0, (4 + Math.sin(k * 9) * 5) | 0); if (k > 0.45 && k < 0.6) for (let i = 0; i < 9; i++) R(-8 + k * (W + 140) + i * 3, 17 + Math.sin(k * 9) * 5 - (i % 3), 2 + i / 2, 2 + i / 2, i % 2 ? '#ffb347' : '#e0702f'); }
    g.drawImage(ground(snow), 0, 0);
    for (let i = 0; i < 20; i++) { const y = 58 + (((i * 41 + v.t * 4) % (H - 62)) | 0); if (y < 115 || y > 131) R(453 + ((i * 17) % 22), y, 5, 1, '#8dbfd6'); }

    for (const f of v.fields) {
        R(f.x - 18, f.y - 16, 36, 18, '#7a5535');
        for (let j = 0; j < 4; j++) { R(f.x - 18, f.y - 13 + j * 4, 36, 1, '#64432a'); const h = 1 + Math.round(f.g * 4); for (let i = 0; i < 12; i++) R(f.x - 17 + i * 3, f.y - 13 + j * 4 - h, f.g > 0.5 ? 2 : 1, h, f.g > 0.7 ? ((i + j) % 2 ? '#dcb04c' : '#c79a3c') : '#7ea64a'); }
    }

    /* Everything that stands, from the farthest to the nearest */
    const L: [number, () => void][] = [];
    v.trees.forEach(t => L.push([t.y, () => { if (t.cut) at(stump(), t.x, t.y); else at(tree(t.v, snow), t.x, t.y); }]));
    L.push([QUARRY[1], () => at(quarry(), QUARRY[0], QUARRY[1])]);
    L.push([SCARECROW[1], () => at(scarecrow(v.scare ? 1 + ((v.scare * 5) % 2 | 0) : 0), SCARECROW[0], SCARECROW[1] - (v.scare ? (v.scare * 5) % 2 | 0 : 0), v.scare && (v.scare % 1 > 0.5) ? -1 : 1)]);
    for (const b of v.b) L.push([b.k === 'dock' ? 60 : b.y, () => {
        const raw = b.p < 1, [w, h] = raw ? [30, 26] : SIZE[b.k], x = b.x + (b.k === 'dock' && !raw ? 12 : 0);
        const s = raw ? site(Math.min(2, (b.p * 3) | 0)) : sprite(`${b.k}${b.l}-${b.v % 4}-${b.k === 'castle' ? colour : ''}`, w, h, r => BUILD[b.k].draw(r, b.l, b.v, colour));
        const q = b.pop ? Math.sin(b.pop * Math.PI) * 0.12 : 0, sw = (s.width * (1 - q * 0.5)) | 0, sh = (s.height * (1 + q)) | 0, foot = b.k === 'castle' && !raw ? (b.l > 3 ? w : b.l > 1 ? 72 : 34) : w;
        if (b.k !== 'dock' && b.k !== 'pen') R(b.x - foot / 2 + 2, b.y - 2, foot + 3, 4, '#1a163044');
        g.drawImage(s, (x - sw / 2) | 0, (b.y - sh + 1) | 0, sw, sh);
        if (raw && b.k === 'dock') g.globalAlpha = 1;
        if (b.k === 'mill' && !raw) sails(b.x, b.y - 27);
        if (b.k === 'pen' && !raw) [[-12, 0.7], [4, 1.1], [15, 0.5]].forEach(([o, k], i) => at(sheep(Math.sin(v.t * k + i) > 0.3 ? 1 : 0), b.x + o + Math.sin(v.t * 0.2 * k + i * 2) * 4, b.y - 6 + (i % 2) * 3, i % 2 ? -1 : 1));
        if (b.up !== undefined) at(scaffold(), b.x, b.y);
        if (raw || b.up !== undefined) { R(b.x - 14, b.y + 3, 28, 4, '#1a1626'); R(b.x - 13, b.y + 4, 26 * (b.up ?? b.p), 2, '#e7c768'); }
    }]);
    function sails(cx: number, cy: number) {
        const a = v.t * 0.9 + (v.wild ? (6 - v.wild) * (6 - v.wild) * 1.3 : 0);
        for (let k = 0; k < 4; k++) { const e = a + (k * Math.PI) / 2; for (let i = 2; i < 17; i++) { const x = cx + Math.cos(e) * i, y = cy + Math.sin(e) * i; R(x, y, 1, 1, '#5d4026'); if (i > 5) for (let n = 1; n < 4; n++) R(x - Math.sin(e) * n, y + Math.cos(e) * n, 1, 1, '#efe5cd'); } }
    }
    for (const k of v.deco) {
        const t = DECOR[k], s = () => sprite(k, t.w, t.h, t.draw);
        if (k === 'lamps') { LAMPS.forEach(([x, y]) => L.push([y, () => at(s(), x, y)])); continue; }
        const [x, y] = DECO_SPOTS[k];
        L.push([y, () => { at(s(), x, y); if (k === 'fountain') for (let i = 0; i < 4; i++) { const a = (v.t * 1.6 + i / 4) % 1; R(x + (i % 2 ? 1 : -1) * (2 + a * 5), y - 15 + a * a * 9, 1, 1, '#cfeaf5'); } }]);
    }
    if (d > 0.7) L.push([FIRE[1] + 1, () => { const f = (v.t * 8) | 0; R(FIRE[0] - 4, FIRE[1] - 1, 9, 2, '#5d4026'); R(FIRE[0] - 2, FIRE[1] - 7 + (f % 2), 5, 6 - (f % 2), '#e0702f'); R(FIRE[0] - 1 + (f % 2), FIRE[1] - 4, 3, 3, '#ffd36b'); }]);
    v.hens.forEach(h => L.push([h.y, () => at(hen(h.w > 0 && (v.t * 2 + h.colour) % 2 < 1, h.colour), h.x, h.y - Math.sin(h.hop * 6.3) * 6, h.face)]));
    L.push([v.dog.y, () => at(dog(v.dog.moving ? (v.dog.step | 0) % 2 : 0), v.dog.x, v.dog.y, v.dog.face)]);
    for (const o of v.lots) L.push([o.y, () => drawLot(g, o, v.t)]);
    const strolling = v.visitors.filter(f => !f.home);
    for (const f of strolling) L.push([f.y, () => drawFolk(g, at, f, v.t)]);
    const thief = v.raider;
    if (thief) L.push([thief.y, () => { drawFolk(g, at, thief, v.t); if (v.raid?.loot) at(load(v.raid.loot.of), thief.x, thief.y - 21); }]);
    for (const m of v.men) if (m.st !== 'home') L.push([m.held ? 999 : m.y, () => person(m)]);
    function person(m: Man) {
        const f = (m.step | 0) % 2, moving = m.st === 'go' && m.path.length > 0, swims = m.st === 'swim';
        const pose: Pose = m.held ? 'carry' : swims ? 'swim' : m.load ? (moving && f ? 'carry2' : 'carry') : moving ? (f ? 'walk1' : 'walk2') : m.st === 'work' ? (m.job === 'fish' ? 'fish' : f ? 'up' : 'down') : m.st === 'dance' ? (f ? 'carry' : 'carry2') : m.st === 'sit' ? 'sit' : 'stand';
        const x = m.x | 0, y = (m.y - (m.held ? 6 : m.st === 'dance' && f ? 2 : 0) + (swims ? 5 : m.st === 'sit' ? 2 : 0)) | 0, face = m.st === 'work' && m.job === 'fish' ? 1 : m.face;
        if (swims) R(x - 7, y - 7, 14, 1, '#b7dcea'); else R(x - 4, m.y - 1, 8, 2, '#1a163055');
        const s = man(m.look, pose, TOOL[m.job]);
        g.save(); g.translate(x, y); g.scale(face, 1); g.drawImage(s, -8, -17, s.width, s.height); g.restore();
        if (swims) R(x - 6, y - 8, 12, 9, '#4f8bb0');
        if (m.load) at(load(m.load, m.load === 'food' && m.amount === 2 && (m.job === 'fish' || !v.ready('mill'))), x, y - 15, face);
        if (m.crown) at(crown(), x + face, y - 14);
        if (m.st === 'work' && m.job === 'fish') { const b = Math.sin(v.t * 3) > 0 ? 1 : 0; for (let i = 0; i < 7; i++) R(x + 9 + i / 2, y - 11 + i * 2, 1, 1, '#e8e4d8'); R(x + 12, y + 2 + b, 2, 2, '#c94f4f'); }
        if (m === selected) { const k = Math.sin(v.t * 6) > 0 ? 1 : 0; R(x - 2, y - 26 - k, 5, 1, '#fff'); R(x - 1, y - 25 - k, 3, 1, '#fff'); R(x, y - 24 - k, 1, 1, '#fff'); } else if (m.say) at(bubble(m.say.icon), x + 7, y - 15);
    }
    for (const p of v.passing) {
        const k = p.t / p.life, rise = Math.min(1, p.t * 2, (p.life - p.t) * 2);
        if (p.k === 'egg') L.push([p.y + 1, () => { at(egg(), p.x, p.y + 1); if ((p.t * 5) % 2 < 1) { R(p.x + 5, p.y - 8, 1, 3, '#fff6c9'); R(p.x + 4, p.y - 7, 3, 1, '#fff6c9'); } }]);
        if (p.k === 'mole') L.push([p.y + 2, () => { const s = mole(), h = Math.max(2, (s.height * rise) | 0); g.drawImage(s, 0, 0, s.width, h, (p.x - 7) | 0, (p.y - h + 3) | 0, s.width, h); }]);
        if (p.k === 'frog') L.push([p.y + 40, () => { const j = Math.abs(Math.sin(p.t * 3)); at(frog(j > 0.2), p.x + 4 + k * 60, p.y + 6 + k * 20 - j * 12); }]);
        if (p.k === 'serpent') L.push([p.y, () => { const s = serpent(), h = Math.max(1, (s.height * rise) | 0), y = p.y + Math.sin(p.t * 3) * 1.5; g.drawImage(s, 0, 0, s.width, h, (p.x - 14) | 0, (y - h) | 0, s.width, h); R(p.x - 13, y, 26, 1, '#b7dcea'); }]);
        if (p.k === 'pig') L.push([190, () => { const to = 130, go = k < 0.4 ? k / 0.4 : k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1; at(pig((p.t * 7) % 2 | 0), -8 + go * to, 158 + go * 24 + (k > 0.4 && k < 0.6 ? 0 : Math.abs(Math.sin(p.t * 9)) * -2), k > 0.5 ? -1 : 1); }]);
        if (p.k === 'splash') L.push([p.y + 9, () => { for (let i = 0; i < 9; i++) R(p.x + (i - 4) * (2 + k * 4), p.y - Math.sin(k * 3.1) * (12 - Math.abs(i - 4) * 2), 2, 2, '#d9eef6'); }]);
        if (p.k === 'coins') L.push([p.y + 1, () => { for (let i = 0; i < 10; i++) { const a = Math.min(1, Math.max(0, p.t * 1.4 - i * 0.12)); if (a > 0) R(p.x - 12 + i * 2.6, p.y - 18 + a * a * 18, 2, 2, i % 2 ? '#f3cc4c' : '#dba93a'); } }]);
    }
    L.sort((a, b) => a[0] - b[0]).forEach(o => o[1]());
    v.puffs.forEach(p => { const s = (2 + p.a) | 0; R(p.x, p.y, s, s, `rgba(225,222,215,${0.55 - p.a * 0.18})`); });

    const n = Math.max(0, Math.min(1, (d - 0.68) / 0.17));
    const out = thief ? [...strolling, thief] : strolling;
    if (n > 0) night(g, v, n, out);
    if (n > 0.5) eyes(g, out);
    for (const p of v.passing) if (p.k === 'ghost') { g.globalAlpha = Math.min(0.85, p.t, p.life - p.t); at(ghost(), p.x + Math.sin(p.t * 1.6) * 26, p.y - p.t * 2 + Math.sin(p.t * 3) * 3); g.globalAlpha = 1; }
}

/** Evening, then night: the windows and the fires light the land around */
function night(g: CanvasRenderingContext2D, v: Village, n: number, out: Folk[]) {
    const pts: Lamp[] = lanterns(out);
    for (const b of v.b) if (b.p >= 1) for (const [x, y, fire] of BUILD[b.k].lights) if (b.k !== 'castle' || !((x < -5 && b.l < 2) || (x > 5 && b.l < 3))) if (b.k !== 'house' || y > -10) pts.push([b.x + x + (b.k === 'dock' ? 12 : 0), b.y + y, fire ?? 15, !fire]);
    pts.push(...glow(v.lots));
    pts.push([FIRE[0], FIRE[1] - 5, 34, false]);
    if (v.deco.includes('lamps')) LAMPS.forEach(([x, y]) => pts.push([x, y - 13, 22, false]));
    lights(g, pts, n);
}
/** x, y, size, and whether it is a window */
type Lamp = [number, number, number, boolean];
export function lights(g: CanvasRenderingContext2D, pts: Lamp[], n: number): void {
    shade ??= sheet(W, H);
    const k = shade.getContext('2d')!;
    k.globalCompositeOperation = 'source-over'; k.clearRect(0, 0, W, H); k.fillStyle = `rgba(22,26,66,${n * 0.6})`; k.fillRect(0, 0, W, H);
    k.globalCompositeOperation = 'destination-out';
    pts.forEach(([x, y, s]) => { for (const [z, a] of [[1, 0.14], [0.8, 0.16], [0.6, 0.2], [0.4, 0.3]]) { k.fillStyle = `rgba(0,0,0,${a})`; k.beginPath(); k.arc(x, y, s * z, 0, 7); k.fill(); } });
    g.drawImage(shade, 0, 0);
    g.globalCompositeOperation = 'lighter';
    pts.forEach(([x, y, s]) => { g.fillStyle = `rgba(255,110,40,${0.09 * n})`; g.beginPath(); g.arc(x, y, s * 0.75, 0, 7); g.fill(); });
    g.globalCompositeOperation = 'source-over';
    if (n > 0.35) { g.fillStyle = '#ffd77a'; pts.forEach(([x, y, , pane]) => pane && g.fillRect((x - 1) | 0, (y - 1) | 0, 2, 3)); }
}
