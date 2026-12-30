/** The pictures of the village: every one is drawn here, pixel by pixel, once, then outlined like in old games */
import type { BuildingKind, DecorKind } from '../../shared/village';
import type { Icon, Load } from './engine';

export type Put = (x: number, y: number, w: number, h: number, c: string) => void;
export const mix = (a: string, b: string, t: number) => { const p = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
export const lit = (c: string, t: number) => mix(c, '#fff2d0', t);
export const dim = (c: string, t: number) => mix(c, '#1a1626', t);
export const sheet = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

const cache = new Map<string, HTMLCanvasElement>();
export function sprite(key: string, w: number, h: number, draw: (r: Put) => void, outline = true): HTMLCanvasElement {
    const known = cache.get(key);
    if (known) return known;
    const c = sheet(w + 2, h + 2), g = c.getContext('2d', { willReadFrequently: true })!, W = w + 2, H = h + 2;
    g.translate(1, 1);
    draw((x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(x, y, ww, hh); });
    if (outline) {
        const d = g.getImageData(0, 0, W, H), full = new Uint8Array(W * H);
        for (let i = 0; i < full.length; i++) full[i] = d.data[i * 4 + 3] > 120 ? 1 : 0;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const i = y * W + x;
            if (!full[i] && ((x && full[i - 1]) || (x < W - 1 && full[i + 1]) || (y && full[i - W]) || (y < H - 1 && full[i + W]))) d.data.set([36, 26, 34, 255], i * 4);
        }
        g.putImageData(d, 0, 0);
    }
    cache.set(key, c);
    return c;
}

const WALL = '#d8c39a', WOOD = '#6b4527', STONE = '#9a968f', RED = '#a24a35', SLATE = '#56647a', THATCH = '#bf9648', PANE = '#3a4256';
export function roof(r: Put, x: number, y: number, w: number, h: number, col: string, slope = 1) {
    for (let i = 0; i < h; i++) {
        const ins = Math.max(0, Math.round((h - 1 - i) * slope)), ww = w - ins * 2;
        if (ww < 1) continue;
        r(x + ins, y + i, ww, 1, i % 4 < 2 ? col : dim(col, 0.13));
        for (let k = ((i >> 1) % 2) * 2; k < ww; k += 4) if (i % 2) r(x + ins + k, y + i, 1, 1, dim(col, 0.3));
        r(x + ins, y + i, 1, 1, lit(col, 0.35));
    }
    r(x, y + h - 1, w, 1, dim(col, 0.42));
}
export const wall = (r: Put, x: number, y: number, w: number, h: number, col = WALL) => { r(x, y, w, h, col); r(x + w - 3, y, 3, h, dim(col, 0.16)); r(x, y, w, 1, dim(col, 0.38)); };
export const pane = (r: Put, x: number, y: number, w = 3, h = 4) => { r(x - 1, y - 1, w + 2, h + 2, WOOD); r(x, y, w, h, PANE); r(x, y, 1, 1, '#7d8ba6'); };
export const teeth = (r: Put, x: number, y: number, w: number, c: string) => { for (let i = 0; i < w; i += 4) r(x + i, y, Math.min(2, w - i), 2, c); };
export function stones(r: Put, x: number, y: number, w: number, h: number, c = STONE) {
    r(x, y, w, h, c); r(x + w - Math.ceil(w / 4), y, Math.ceil(w / 4), h, dim(c, 0.2)); r(x, y, 1, h, lit(c, 0.3));
    for (let j = 2; j < h; j += 4) for (let i = ((j >> 2) % 2) * 3 + 2; i < w - 2; i += 7) r(x + i, y + j, 3, 1, dim(c, 0.17));
}
export const keep = (r: Put, x: number, y: number, w: number, h: number, c = STONE) => { stones(r, x, y + 2, w, h - 2, c); r(x - 1, y + 2, w + 2, 2, lit(c, 0.12)); teeth(r, x - 1, y, w + 2, lit(c, 0.12)); };

/** Size, lights (from the foot; the third number: a fire of that size), drawing by level */
export const BUILD: Record<BuildingKind, { lights: [number, number, number?][]; draw: (r: Put, level: number, v: number, flag: string) => void }> = {
    house: { lights: [[-8, -7], [6, -18]], draw: (r, _l, v) => { const c = [RED, THATCH, SLATE, '#8a5a3a'][v % 4]; wall(r, 3, 16, 22, 13); [3, 13, 24].forEach(x => r(x, 16, 1, 13, WOOD)); r(3, 22, 22, 1, WOOD); r(20, 1, 3, 8, STONE); r(20, 1, 3, 1, dim(STONE, 0.4)); roof(r, 0, 4, 28, 13, c, 0.62); pane(r, 6, 20); r(16, 21, 5, 8, WOOD); r(17, 22, 3, 7, '#8d6038'); r(19, 25, 1, 1, '#e6c65a'); } },
    manor: { lights: [[-9, -12], [-2, -12], [11, -12], [-19, -17], [17, -17]], draw: r => { wall(r, 8, 22, 34, 20, '#cfc0a4'); roof(r, 6, 8, 38, 15, SLATE, 0.55); keep(r, 0, 16, 10, 26); roof(r, -1, 3, 12, 14, SLATE, 0.42); keep(r, 36, 16, 10, 26); roof(r, 35, 3, 12, 14, SLATE, 0.42); pane(r, 13, 28); pane(r, 20, 28); pane(r, 33, 28); pane(r, 3, 22, 2, 5); pane(r, 40, 22, 2, 5); r(26, 33, 6, 9, WOOD); r(27, 34, 4, 8, '#7c5130'); } },
    castle: {
        lights: [[0, -41], [0, -28], [-27, -33], [27, -33]], draw: (r, l, _v, col) => {
            const c = '#a7a39a', flag = (x: number, y: number) => { r(x, y, 1, 12, WOOD); r(x + 1, y + 1, 7, 4, col); r(x + 1, y + 3, 5, 2, dim(col, 0.25)); };
            if (l > 3) { stones(r, 2, 68, 106, 18, dim(c, 0.1)); teeth(r, 2, 66, 106, c); }
            if (l > 4) { keep(r, 0, 54, 13, 32, c); keep(r, 97, 54, 13, 32, c); }
            if (l > 1) { keep(r, 20, 42, 17, 44, c); if (l > 5) roof(r, 18, 27, 21, 16, SLATE, 0.6); pane(r, 27, 50, 2, 6); }
            if (l > 2) { keep(r, 73, 42, 17, 44, c); if (l > 5) roof(r, 71, 27, 21, 16, SLATE, 0.6); pane(r, 80, 50, 2, 6); }
            const t = Math.max(18, 46 - l * 5);
            keep(r, 39, t, 32, 86 - t, c); pane(r, 54, 42, 3, 6); pane(r, 54, 56, 3, 5);
            r(48, 68, 14, 18, dim(c, 0.35)); r(49, 71, 12, 15, '#3a261b');
            for (let i = 50; i < 61; i += 3) r(i, 71, 1, 15, '#7a7068');
            for (let j = 74; j < 86; j += 4) r(49, j, 12, 1, '#7a7068');
            if (l > 3) { r(43, 46, 5, 14, col); r(63, 46, 5, 14, col); r(45, 50, 1, 5, '#efd98d'); r(65, 50, 1, 5, '#efd98d'); }
            flag(54, t - 12);
            if (l > 5) { flag(28, 16); flag(81, 16); }
        },
    },
    forge: { lights: [[-7, -6, 26]], draw: r => { stones(r, 3, 16, 34, 16, '#857d76'); roof(r, 0, 6, 40, 11, '#5b463c', 0.45); r(27, 0, 7, 12, STONE); r(27, 0, 7, 1, dim(STONE, 0.4)); r(6, 20, 13, 12, '#241a1c'); r(8, 26, 9, 6, '#d8622a'); r(10, 24, 5, 6, '#ffb347'); r(12, 27, 2, 4, '#fff0a8'); r(24, 26, 8, 2, '#454a55'); r(26, 28, 4, 4, '#353a44'); } },
    mill: { lights: [[0, -18]], draw: r => { for (let i = 0; i < 28; i++) { const w = 14 + (i >> 2); r(15 - (w >> 1), 16 + i, w, 1, i % 7 === 6 ? '#c4b391' : '#d9cba9'); r(15 + (w >> 1) - 3, 16 + i, 3, 1, '#b9a783'); } roof(r, 5, 4, 20, 13, THATCH, 0.72); pane(r, 14, 24); r(12, 34, 6, 10, WOOD); } },
    church: { lights: [[1, -11], [9, -11], [-14, -23]], draw: r => { stones(r, 14, 32, 30, 20, '#b9b2a4'); roof(r, 12, 20, 33, 13, SLATE, 0.5); stones(r, 2, 20, 13, 32, '#c4bdae'); roof(r, 0, 5, 17, 16, SLATE, 0.5); r(8, 0, 1, 6, '#e6c65a'); r(6, 2, 5, 1, '#e6c65a'); pane(r, 7, 26, 2, 6); pane(r, 22, 38, 2, 7); pane(r, 30, 38, 2, 7); r(6, 42, 6, 10, WOOD); } },
    market: { lights: [], draw: r => { ([['#b04a40', 0], ['#3f6f9e', 22]] as [string, number][]).forEach(([c, x]) => { r(x + 1, 8, 1, 12, WOOD); r(x + 18, 8, 1, 12, WOOD); r(x + 1, 13, 18, 4, '#8a6038'); for (let i = 0; i < 20; i += 4) { r(x + i, 2, 4, 6, i % 8 ? '#ece2cb' : c); r(x + i, 8, 3, 1, i % 8 ? '#cfc4aa' : dim(c, 0.2)); } ['#d3923a', '#8eab45', '#c25a44', '#e2c768'].forEach((k, i) => r(x + 3 + i * 4, 11, 3, 2, k)); }); } },
    tower: { lights: [[0, -26], [0, -14]], draw: r => { stones(r, 4, 22, 14, 32, '#7d748c'); r(2, 20, 18, 3, '#8f86a0'); roof(r, 1, 2, 20, 19, '#5c4a80', 0.52); pane(r, 10, 26, 2, 5); pane(r, 10, 38, 2, 4); r(8, 46, 6, 8, WOOD); r(10, 0, 2, 2, '#bfe6ff'); } },
    barn: { lights: [], draw: r => { r(3, 13, 28, 15, '#8d5f3a'); for (let i = 6; i < 31; i += 4) r(i, 13, 1, 15, '#744b2c'); roof(r, 0, 2, 34, 12, THATCH, 0.5); r(11, 17, 12, 11, '#4a2f1d'); r(13, 20, 8, 8, '#d5a945'); r(14, 19, 6, 2, '#e8c564'); } },
    dock: { lights: [[8, -10, 13]], draw: r => { r(0, 5, 34, 5, '#9a6b41'); for (let i = 2; i < 34; i += 4) r(i, 5, 1, 5, '#7a5231'); r(0, 5, 34, 1, '#bb8a57'); [4, 17, 30].forEach(x => r(x, 10, 2, 4, '#5a3b23')); r(24, 0, 1, 6, WOOD); r(23, 0, 3, 3, '#e9b955'); } },
    pen: { lights: [], draw: r => { r(1, 2, 48, 1, '#a57a46'); r(1, 5, 48, 1, '#8a6238'); for (let i = 0; i < 50; i += 7) r(i, 0, 2, 9, '#7a5533'); r(2, 14, 9, 5, '#6b4b30'); r(3, 13, 7, 3, '#d5a945'); r(1, 17, 48, 1, '#a57a46'); r(1, 20, 48, 1, '#8a6238'); for (let i = 0; i < 50; i += 7) r(i, 15, 2, 7, '#7a5533'); } },
};
export const site = (level: number) => sprite(`site${level}`, 30, 26, r => { r(2, 24, 26, 2, '#8b7355'); const h = [4, 9, 14][level]; stones(r, 5, 24 - h, 20, h, '#b7ab94'); [2, 14, 27].forEach(x => r(x, 4, 1, 22, '#a57a46')); r(1, 8, 28, 1, '#c09259'); r(1, 16, 28, 1, '#c09259'); });
export const scaffold = () => sprite('scaffold', 40, 50, r => { [0, 12, 25, 38].forEach(x => r(x, 0, 1, 50, '#a57a46')); [6, 20, 34].forEach(y => r(0, y, 40, 1, '#c09259')); }, false);

export const DECOR: Record<DecorKind, { w: number; h: number; draw: (r: Put) => void }> = {
    fountain: { w: 22, h: 16, draw: r => { r(1, 8, 20, 8, STONE); r(1, 14, 20, 2, dim(STONE, 0.3)); r(3, 9, 16, 3, '#5d9cc0'); r(9, 2, 4, 9, lit(STONE, 0.2)); r(7, 2, 8, 2, STONE); } },
    flowers: { w: 20, h: 7, draw: r => { r(0, 3, 20, 4, '#4d7a3a'); ['#d9584f', '#ecd06a', '#e9e2f2', '#c77fc0', '#d9584f', '#ecd06a'].forEach((c, i) => r(1 + i * 3, 2 + (i % 2), 2, 2, c)); } },
    statue: { w: 10, h: 22, draw: r => { r(0, 16, 10, 6, STONE); r(3, 5, 4, 11, lit(STONE, 0.25)); r(3, 1, 4, 4, lit(STONE, 0.35)); r(7, 6, 2, 2, STONE); r(8, 2, 1, 8, STONE); } },
    lamps: { w: 5, h: 15, draw: r => { r(2, 4, 1, 11, '#3b3f49'); r(1, 0, 3, 4, '#e9b955'); r(1, 0, 3, 1, '#3b3f49'); r(1, 14, 3, 1, '#3b3f49'); } },
    maypole: { w: 22, h: 34, draw: r => { r(10, 2, 2, 32, '#c9a779'); r(9, 0, 4, 3, '#d9584f'); ['#d9584f', '#ecd06a', '#5d9cc0', '#8fb65a'].forEach((c, i) => { for (let j = 0; j < 22; j++) r([10 - j * 0.45, 11 + j * 0.45, 10 - j * 0.2, 11 + j * 0.2][i] | 0, 4 + j, 1, 1, c); }); for (let i = 0; i < 5; i++) r(8 + i, 7, 1, 2, i % 2 ? '#e9e2f2' : '#c77fc0'); } },
};
export const tree = (v: number, snow: boolean) => sprite(`tree${v % 3}${snow}`, 18, 26, r => {
    const c = ['#3f6b3a', '#4b7a3d', '#375f41'][v % 3];
    r(8, 18, 3, 8, WOOD);
    if (v % 3 === 2) for (let i = 0; i < 20; i++) { const w = Math.max(2, ((i % 7) * 1.4 + 3 + i * 0.35) | 0); r(9 - (w >> 1), i, w, 1, snow && i % 7 < 2 ? '#e9eef4' : i % 7 === 6 ? dim(c, 0.3) : c); r(9 - (w >> 1), i, 1, 1, lit(c, 0.22)); }
    else { r(4, 2, 10, 16, c); r(2, 5, 14, 10, c); r(4, 3, 6, 4, lit(c, 0.17)); r(3, 6, 3, 4, lit(c, 0.17)); r(6, 13, 9, 4, dim(c, 0.25)); r(12, 8, 3, 3, dim(c, 0.18)); if (snow) { r(4, 2, 10, 2, '#e9eef4'); r(2, 5, 4, 2, '#dfe7ef'); r(11, 5, 4, 1, '#dfe7ef'); } }
});
export const stump = () => sprite('stump', 7, 5, r => { r(0, 1, 7, 4, WOOD); r(1, 0, 5, 2, '#d9b27c'); r(3, 0, 1, 1, '#a57a46'); });
export const quarry = () => sprite('quarry', 42, 26, r => { const c = '#8f8b86'; for (let i = 0; i < 24; i++) { const w = Math.min(42, 14 + i * 2 - (i % 5)); r(21 - (w >> 1), 2 + i, w, 1, i % 6 < 3 ? c : dim(c, 0.1)); r(21 - (w >> 1), 2 + i, 3, 1, lit(c, 0.25)); r(21 + (w >> 1) - 6, 2 + i, 6, 1, dim(c, 0.28)); } r(14, 14, 14, 12, dim(c, 0.4)); r(17, 17, 8, 9, dim(c, 0.6)); r(4, 22, 6, 4, lit(c, 0.2)); r(31, 21, 7, 5, lit(c, 0.12)); });
export const scarecrow = (dance: number) => sprite(`scare${dance}`, 15, 18, r => { r(7, 6, 1, 12, WOOD); r(1, dance === 1 ? 5 : dance === 2 ? 9 : 7, 6, 1, WOOD); r(8, dance === 1 ? 9 : dance === 2 ? 5 : 7, 6, 1, WOOD); r(4, 7, 7, 6, '#8a6bab'); r(5, 9, 2, 2, '#c9a24e'); r(5, 2, 5, 5, '#d9b57a'); r(3, 2, 9, 1, '#9b6b35'); r(5, 0, 5, 2, '#9b6b35'); r(6, 4, 1, 1, '#2a1e22'); r(8, 4, 1, 1, '#2a1e22'); });

/* People: 8 pixels wide, 13 high */
const SKIN = ['#eabf95', '#d9a377', '#a8714b', '#f0cba6'], HAIR = ['#5a3823', '#2f2622', '#c18b45', '#8b4a2a', '#b8b2a8'], TUNIC = ['#4d74a3', '#a4503f', '#5c8a4a', '#8a6bab', '#c08e3c', '#4f8a88', '#96694a'];
export type Pose = 'stand' | 'walk1' | 'walk2' | 'up' | 'down' | 'carry' | 'carry2' | 'swim' | 'fish' | 'sit';
export const man = (look: number, pose: Pose, tool: string) => sprite(`man${look}-${pose}-${tool}`, 15, 16, r => {
    const s = SKIN[look % 4], h = HAIR[look % 5], t = TUNIC[look % 7], o = 3, legs = '#4a3a33', shoe = '#2f2526';
    r(o + 2, 3, 5, 5, s); r(o + 1, 2, 6, 2, h); r(o + 1, 3, 2, 4, h);
    if (look % 3 === 0) { r(o, 2, 8, 1, '#c9a24e'); r(o + 2, 0, 5, 2, '#d8b35c'); } else if (look % 3 === 1) { r(o + 1, 1, 6, 1, h); r(o + 1, 3, 2, 7, h); }
    r(o + 5, 5, 1, 1, '#2a1e22');
    if (pose === 'swim') { r(0, 8, 15, 8, '#00000000'); r(o + 6, 5, 3, 1, s); return; }
    r(o + 1, 8, 6, 5, t); r(o + 1, 8, 1, 5, dim(t, 0.2)); r(o + 1, 11, 6, 1, dim(t, 0.45));
    const leg = (x: number, hh: number) => { r(x, 13, 2, hh, legs); r(x, 12 + hh, 2, 1, shoe); };
    if (pose === 'walk1' || pose === 'carry') { leg(o + 1, 3); leg(o + 5, 2); } else if (pose === 'walk2' || pose === 'carry2') { leg(o + 2, 2); leg(o + 4, 3); } else if (pose === 'sit') r(o + 2, 13, 6, 2, legs); else { leg(o + 2, 3); leg(o + 4, 3); }
    const iron = tool === 'pick' ? '#aab0bd' : '#c3c7d0';
    if (pose === 'up') { r(o + 6, 6, 2, 2, s); r(o + 8, 2, 1, 5, '#8d6038'); if (tool === 'pick') r(o + 6, 1, 5, 1, iron); else r(o + 7, 1, 3, 2, iron); }
    else if (pose === 'down') { r(o + 6, 10, 3, 2, s); r(o + 8, 11, 2, 1, '#8d6038'); if (tool === 'pick') r(o + 10, 9, 1, 5, iron); else r(o + 9, 10, 2, 4, iron); }
    else if (pose === 'fish') { r(o + 6, 9, 2, 1, s); for (let i = 0; i < 5; i++) r(o + 7 + i, 8 - i, 1, 1, '#8d6038'); }
    else if (pose === 'carry' || pose === 'carry2') { r(o, 3, 1, 5, s); r(o + 7, 3, 1, 5, s); } else r(o + 6, 9, 1, 3, s);
});
export const load = (k: Load, fish = false) => sprite(`load${k}${fish}`, 9, 6, r => {
    if (fish) { r(1, 2, 6, 3, '#8fb3c9'); r(7, 1, 2, 2, '#6f94ad'); r(7, 4, 2, 2, '#6f94ad'); r(2, 3, 1, 1, '#1a1626'); }
    else if (k === 'food') { r(0, 1, 8, 4, '#dcb04c'); r(3, 0, 1, 5, '#a5622f'); r(6, 1, 1, 4, '#c79a3c'); }
    else if (k === 'wood') { r(0, 1, 9, 3, '#8d6038'); r(8, 1, 1, 3, '#d9b27c'); r(1, 4, 8, 1, '#6b4527'); }
    else if (k === 'stone') { r(1, 1, 6, 5, STONE); r(1, 1, 3, 2, lit(STONE, 0.3)); }
    else if (k === 'iron') { r(0, 2, 8, 3, '#8b93a3'); r(1, 1, 6, 1, '#c3c7d0'); }
    else { r(0, 1, 8, 5, '#a4503f'); r(3, 0, 2, 6, '#ecd06a'); r(0, 3, 8, 1, '#ecd06a'); }
});
export const crown = () => sprite('crown', 7, 4, r => { r(0, 1, 7, 3, '#f0c94a'); r(0, 0, 1, 1, '#f0c94a'); r(3, 0, 1, 1, '#f0c94a'); r(6, 0, 1, 1, '#f0c94a'); r(3, 2, 1, 1, '#c0392b'); });
export const hen = (peck: boolean, colour: number) => sprite(`hen${peck}${colour}`, 8, 7, r => { const c = ['#efe6d6', '#b8703c', '#6b4a3a'][colour % 3]; r(1, 2, 5, 3, c); r(0, 1, 2, 2, c); if (peck) { r(5, 3, 2, 2, c); r(7, 4, 1, 1, '#e0a030'); } else { r(5, 0, 2, 3, c); r(7, 1, 1, 1, '#e0a030'); r(5, 0, 1, 1, '#c0392b'); } r(3, 5, 1, 2, '#e0a030'); });
export const dog = (n: number) => sprite(`dog${n}`, 11, 8, r => { const c = '#a8743f'; r(1, 3, 7, 3, c); r(7, 1, 3, 3, c); r(10, 2, 1, 1, '#2a1e22'); r(7, 1, 1, 2, '#6f4a26'); r(0, n % 2 ? 1 : 2, 1, 2, c); r(2 - (n % 2), 6, 1, 2, c); r(7 + (n % 2), 6, 1, 2, c); r(2, 5, 4, 1, '#e4c79b'); });
export const sheep = (n: number) => sprite(`sheep${n}`, 10, 8, r => { r(1, 1, 7, 5, '#eee9dc'); r(2, 0, 5, 1, '#eee9dc'); r(1, 5, 7, 1, '#cfc8b6'); r(7, n ? 4 : 1, 3, 3, '#4a4040'); r(2, 6, 1, 2, '#4a4040'); r(6, 6, 1, 2, '#4a4040'); });
export const pig = (n: number) => sprite(`pig${n}`, 14, 9, r => { const c = '#e3a09a'; r(1, 1, 10, 6, c); r(10, 2, 3, 4, c); r(13, 3, 1, 2, '#c97a76'); r(10, 1, 1, 1, '#c97a76'); r(11, 3, 1, 1, '#2a1e22'); r(0, 1, 1, 2, '#c97a76'); r(2 + n, 7, 2, 2, '#c97a76'); r(9 - n, 7, 2, 2, '#c97a76'); r(1, 6, 9, 1, '#cf8984'); });
export const frog = (up: boolean) => sprite(`frog${up}`, 11, 9, r => { r(2, 4, 7, 4, '#6faa3f'); r(1, up ? 5 : 6, 9, 2, '#558a30'); r(3, 3, 2, 2, '#e9f0d0'); r(7, 3, 2, 2, '#e9f0d0'); r(4, 4, 1, 1, '#1a1626'); r(7, 4, 1, 1, '#1a1626'); r(3, 0, 5, 2, '#f0c94a'); r(3, 2, 5, 1, '#d9a92f'); });
export const mole = () => sprite('mole', 12, 11, r => { r(2, 3, 8, 7, '#5a4650'); r(4, 6, 4, 3, '#8a717a'); r(5, 6, 2, 1, '#e59a9a'); r(3, 5, 1, 1, '#fff'); r(8, 5, 1, 1, '#fff'); r(1, 1, 10, 3, '#e0b23a'); r(5, 0, 2, 2, '#fff6c9'); r(0, 9, 12, 2, '#7a5535'); });
export const ghost = () => sprite('ghost', 14, 17, r => { r(3, 0, 8, 2, '#dfe8f5'); r(1, 2, 12, 12, '#dfe8f5'); [1, 5, 9].forEach(x => r(x, 14, 3, 3, '#dfe8f5')); r(4, 5, 2, 3, '#2a2a44'); r(8, 5, 2, 3, '#2a2a44'); r(6, 10, 2, 2, '#2a2a44'); r(3, 0, 8, 1, '#f0c94a'); });
export const egg = () => sprite('egg', 7, 8, r => { r(2, 0, 3, 1, '#f3cc4c'); r(1, 1, 5, 6, '#f3cc4c'); r(0, 3, 7, 3, '#f3cc4c'); r(2, 7, 3, 1, '#c99a2c'); r(2, 2, 1, 2, '#fff6c9'); r(5, 3, 1, 3, '#c99a2c'); });
export const dragon = (n: number) => sprite(`dragon${n}`, 62, 34, r => {
    const c = '#7a3040', d = '#53202f';
    for (let i = 0; i < 20; i++) r(i, 17 + Math.round(Math.sin(i / 4) * 2), 1, 2 + (i >> 3), c);
    r(18, 15, 24, 7, c); r(20, 20, 20, 2, '#c98a5a'); for (let i = 0; i < 9; i++) r(41 + i, 15 - (i >> 1), 2, 5, c); r(49, 7, 9, 6, c); r(56, 9, 5, 3, c); r(52, 5, 2, 3, d); r(49, 5, 2, 3, d); r(54, 9, 1, 1, '#ffd36b'); r(0, 15, 3, 2, d);
    for (let i = 0; i < 16; i++) { const h = n ? 15 - i : i * 0.8; r(20 + i, n ? i : 20, 2, h + 1, i % 5 ? d : c); }
    r(24, 22, 3, 3, d); r(36, 22, 3, 3, d);
}, false);
export const serpent = () => sprite('serpent', 26, 24, r => { const c = '#3f8f7a', d = '#2c6a62'; r(4, 6, 6, 18, c); r(4, 6, 2, 18, d); r(3, 2, 12, 6, c); r(12, 4, 5, 4, c); r(8, 3, 2, 2, '#fff6c9'); r(9, 3, 1, 1, '#1a1626'); r(4, 0, 2, 3, '#e0b23a'); r(13, 7, 4, 1, '#1a1626'); r(17, 15, 8, 9, c); r(19, 13, 4, 2, c); r(17, 15, 2, 9, d); [18, 21].forEach(x => r(x, 11, 2, 2, '#e0b23a')); });
export const bubble = (icon: Icon) => sprite(`bubble${icon}`, 11, 12, r => {
    r(0, 0, 11, 9, '#f6f1e4'); r(3, 9, 3, 1, '#f6f1e4'); r(4, 10, 1, 1, '#f6f1e4');
    if (icon === 'heart') { r(2, 2, 3, 2, '#c94f4f'); r(6, 2, 3, 2, '#c94f4f'); r(2, 3, 7, 2, '#c94f4f'); r(3, 5, 5, 1, '#c94f4f'); r(4, 6, 3, 1, '#c94f4f'); r(5, 7, 1, 1, '#c94f4f'); }
    else if (icon === 'note') { r(4, 1, 1, 5, '#3f5f8f'); r(8, 1, 1, 4, '#3f5f8f'); r(4, 1, 5, 1, '#3f5f8f'); r(2, 5, 3, 2, '#3f5f8f'); r(6, 4, 3, 2, '#3f5f8f'); }
    else if (icon === 'sleep') { r(2, 2, 4, 1, '#54506e'); r(4, 3, 1, 1, '#54506e'); r(3, 4, 1, 1, '#54506e'); r(2, 5, 4, 1, '#54506e'); r(7, 4, 3, 1, '#54506e'); r(8, 5, 1, 1, '#54506e'); r(7, 6, 3, 1, '#54506e'); }
    else if (icon === 'stone') { r(3, 3, 5, 4, STONE); r(3, 3, 2, 2, lit(STONE, 0.3)); }
    else { r(3, 4, 5, 3, WALL); r(2, 3, 7, 1, RED); r(4, 2, 3, 1, RED); }
});
