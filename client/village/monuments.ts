/** The pictures of the other bank (rive.ts), pixel by pixel like those of the village (sprites.ts) */
import type { ExpansionId } from '../../shared/cards/expansions';
import type { Theme } from '../fx/themes';
import { castFigure, floats } from './cast';
import { castOf } from './casting';
import type { Folk } from './rive';
import { bubble, dim, lit, sprite, type Put } from './sprites';
import { keep, pane, roof, stones, teeth, wall } from './sprites';

const WOOD = '#6b4527', PLANK = '#8a6038', STONE = '#9a968f', SAND = '#dcc08c', GOLD = '#ecc04c', RED = '#a24a35', SLATE = '#56647a', THATCH = '#bf9648';
export const flag = (r: Put, x: number, y: number, c: string, h = 14) => { r(x, y, 1, h, WOOD); r(x + 1, y + 1, 7, 4, c); r(x + 1, y + 3, 5, 2, dim(c, 0.25)); };
export const arch = (r: Put, x: number, y: number, w: number, h: number, c: string) => { r(x + 1, y, w - 2, 1, c); r(x, y + 1, w, h - 1, c); };
export const column = (r: Put, x: number, y: number, h: number, c = '#e6dcc4') => { r(x, y, 4, h, c); r(x + 3, y, 1, h, dim(c, 0.2)); r(x - 1, y, 6, 1, c); r(x - 1, y + h - 1, 6, 1, dim(c, 0.12)); };
export const dome = (r: Put, cx: number, y: number, w: number, h: number, c: string) => { for (let i = 0; i < h; i++) { const k = Math.round((w / 2) * Math.sqrt(1 - ((h - i - 0.5) / h) ** 2)); r(cx - k, y + i, k * 2, 1, c); r(cx - k, y + i, Math.max(1, k >> 1), 1, lit(c, 0.3)); r(cx + (k >> 1), y + i, k - (k >> 1), 1, dim(c, 0.18)); } };
export const barrel = (r: Put, x: number, y: number) => { r(x, y, 7, 8, '#94663a'); r(x, y + 2, 7, 1, '#5b4a3e'); r(x, y + 5, 7, 1, '#5b4a3e'); r(x + 5, y, 2, 8, '#7a522c'); };
const sail = (r: Put, x: number, y: number, w: number, h: number, c: string) => { for (let i = 0; i < h; i++) { const b = Math.round(Math.sin(((i + 0.5) / h) * Math.PI) * 3); r(x + b, y + i, w, 1, i % 6 === 5 ? dim(c, 0.12) : c); r(x + b + w - 2, y + i, 2, 1, dim(c, 0.18)); } r(x - 1, y, w + 2, 1, WOOD); };
const hull = (r: Put, x: number, y: number, w: number, c: string) => { for (let i = 0; i < 10; i++) r(x + i * 0.8, y + i, w - i * 1.6, 1, i % 3 === 2 ? dim(c, 0.25) : c); r(x - 2, y - 1, w + 4, 2, lit(c, 0.22)); r(x - 2, y - 6, 12, 6, c); r(x - 2, y - 7, 12, 1, lit(c, 0.25)); for (let i = 0; i < 4; i++) r(x + 14 + i * 8, y + 3, 3, 3, '#2a1f22'); };

/** Width, height, lights at night (from the foot), drawing by level (1 to 3) */
export const MONUMENT: Record<ExpansionId, { w: number; h: number; lights?: [number, number, number][]; draw: (r: Put, l: number) => void }> = {
    base: { w: 66, h: 50, lights: [[25, -13, 14]], draw: (r, l) => {
        stones(r, 22, 34, 22, 15); r(24, 34, 18, 3, '#2d4a60'); r(22, 16, 2, 19, WOOD); r(42, 16, 2, 19, WOOD); roof(r, 16, 5, 34, 12, RED, 0.9); r(24, 21, 18, 2, PLANK); r(32, 23, 1, 7, '#d8c39a'); r(30, 29, 5, 5, '#94663a');
        r(58, 30, 1, 19, '#3b3f49'); r(56, 28, 5, 6, '#e9b955'); r(56, 27, 5, 1, '#3b3f49');
        if (l > 1) { barrel(r, 9, 41); barrel(r, 1, 41); barrel(r, 5, 33); }
        if (l > 2) { r(46, 43, 10, 6, '#4d7a3a'); ['#d9584f', '#ecd06a', '#e9e2f2'].forEach((c, i) => r(47 + i * 3, 41 + (i % 2), 2, 2, c)); flag(r, 32, -1, GOLD, 7); }
    } },
    intrigue: { w: 74, h: 58, lights: [[-14, -16, 13], [14, -16, 13]], draw: (r, l) => {
        wall(r, 6, 20, 62, 30, '#8f5a48'); r(4, 48, 66, 9, PLANK); r(4, 48, 66, 2, lit(PLANK, 0.25)); for (let i = 8; i < 70; i += 9) r(i, 50, 1, 7, WOOD);
        r(16, 24, 42, 24, '#2a1a2c'); r(16, 24, 42, 5, '#b8324a'); for (let i = 0; i < 42; i += 6) r(16 + i, 29, 4, 2, '#b8324a'); r(16, 24, 8, 24, '#b8324a'); r(18, 26, 2, 22, '#8a2238'); r(50, 24, 8, 24, '#b8324a'); r(53, 26, 2, 22, '#8a2238'); r(22, 38, 3, 2, GOLD); r(49, 38, 3, 2, GOLD);
        roof(r, 2, 8, 70, 13, '#6b3a55', 0.8);
        const mask = (x: number, y: number, c: string, sad: boolean) => { r(x, y, 9, 8, c); r(x + 1, y + 8, 7, 2, c); r(x + 1, y + 3, 2, 2, '#2a1a2c'); r(x + 6, y + 3, 2, 2, '#2a1a2c'); r(x + 2, y + 7, 5, 1, '#2a1a2c'); r(x + (sad ? 2 : 1), y + (sad ? 8 : 6), 1, 1, '#2a1a2c'); r(x + (sad ? 6 : 7), y + (sad ? 8 : 6), 1, 1, '#2a1a2c'); };
        mask(28, 10, '#f3e3bf', false); if (l > 1) mask(38, 11, '#c9d3e6', true);
        if (l > 2) { flag(r, 6, -1, '#b8324a'); flag(r, 66, -1, GOLD); r(30, 40, 4, 8, '#4d74a3'); r(30, 37, 4, 3, '#eabf95'); r(40, 40, 4, 8, '#ecd06a'); r(40, 37, 4, 3, '#eabf95'); }
    } },
    seaside: { w: 60, h: 62, lights: [[-24, -20, 13]], draw: (r, l) => {
        hull(r, 5, 46, 50, '#8d5f3a'); r(29, 4, 2, 41, WOOD); sail(r, 19, 9, 20, 13, '#f1ead8'); sail(r, 16, 25, 25, 16, '#f1ead8'); r(27, 30, 8, 2, '#c94f4f'); r(30, 27, 2, 8, '#c94f4f');
        if (l > 1) { r(49, 16, 1, 29, WOOD); sail(r, 44, 21, 11, 16, '#e2d8c0'); } if (l > 2) { r(10, 18, 1, 26, WOOD); sail(r, 5, 22, 10, 13, '#8fc1d6'); }
        r(29, -1, 1, 6, WOOD); r(31, 0, 8, 4, '#5d9cc0'); r(55, 42, 5, 2, WOOD);
    } },
    alchemy: { w: 64, h: 62, lights: [[-8, -14, 16], [16, -14, 20]], draw: (r, l) => {
        stones(r, 8, 32, 34, 29, '#8d86a0'); roof(r, 3, 14, 44, 19, '#4a6b62', 0.95); r(34, 6, 6, 18, STONE); r(33, 5, 8, 2, dim(STONE, 0.3)); arch(r, 20, 46, 9, 15, WOOD); pane(r, 13, 40, 4, 6); pane(r, 33, 40, 4, 6);
        r(50, 38, 4, 7, '#cfe8e2'); r(49, 37, 6, 1, '#cfe8e2'); for (let i = 0; i < 14; i++) { const w = 6 + Math.round(Math.sin((i / 13) * Math.PI) * 8); r(52 - (w >> 1), 45 + i, w, 1, i < 4 ? '#cfe8e2' : '#6fd07c'); } r(48, 50, 2, 5, '#c5f5cb'); r(46, 59, 13, 2, WOOD);
        if (l > 1) { keep(r, 0, 26, 10, 35, '#7d768f'); pane(r, 4, 34, 2, 5); } if (l > 2) { roof(r, -2, 8, 14, 19, '#6a4f8f', 0.4); dome(r, 25, 6, 12, 7, '#8fd0ea'); r(24, 12, 3, 3, WOOD); }
    } },
    prosperity: { w: 72, h: 60, lights: [[0, -12, 22]], draw: (r, l) => {
        r(4, 54, 64, 6, '#cfc4aa'); r(8, 51, 56, 3, '#e6dcc4'); r(12, 30, 48, 21, '#b9ad92'); [13, 23, 33 + 12, 55].forEach(x => column(r, x, 30, 21)); arch(r, 31, 36, 11, 15, '#4a2f1d'); r(33, 40, 7, 11, GOLD); r(36, 40, 1, 11, dim(GOLD, 0.35)); r(9, 25, 54, 5, '#e6dcc4'); r(9, 29, 54, 1, dim('#e6dcc4', 0.25));
        dome(r, 36, 8, l > 1 ? 34 : 24, 17, GOLD); r(35, 2, 2, 6, GOLD); r(33, 4, 6, 1, GOLD);
        if (l > 1) { r(2, 48, 9, 6, GOLD); r(4, 45, 5, 3, lit(GOLD, 0.4)); r(61, 48, 9, 6, GOLD); r(63, 45, 5, 3, lit(GOLD, 0.4)); } if (l > 2) { dome(r, 14, 17, 12, 8, GOLD); dome(r, 58, 17, 12, 8, GOLD); r(13, 13, 1, 4, GOLD); r(57, 13, 1, 4, GOLD); }
    } },
    cornucopia: { w: 72, h: 48, lights: [[18, -14, 16]], draw: (r, l) => {
        const pumpkin = (x: number, y: number, k: number) => { r(x + 2, y, k * 6 - 4, k * 5, '#e07f2e'); r(x, y + 2, k * 6, k * 5 - 4, '#e07f2e'); for (let i = 1; i < 3; i++) r(x + i * k * 2, y + 1, 1, k * 5 - 2, '#b85f1f'); r(x + 2, y + 2, k, k, '#f7a859'); r(x + k * 3 - 1, y - 3, 2, 4, '#4d7a3a'); };
        pumpkin(3, 26, 4); r(1, 46, 70, 2, '#a5814d');
        [['#d2503f', 38]].forEach(([c, x]) => { for (let i = 0; i < 14; i++) { const w = 6 + i * 2; r(+x + 16 - (w >> 1), 8 + i, w, 1, c as string); r(+x + 16 - (w >> 3), 8 + i, w >> 2, 1, '#f3e3bf'); } r(+x + 2, 22, 28, 24, '#f3e3bf'); for (let i = 0; i < 28; i += 8) r(+x + 2 + i, 22, 4, 24, c as string); arch(r, +x + 11, 30, 10, 16, '#4a2f1d'); }); flag(r, 53, -2, GOLD, 10);
        if (l > 1) { pumpkin(26, 36, 2); r(28, 24, 1, 8, '#a5814d'); r(26, 18, 5, 8, THATCH); } if (l > 2) { r(4, 12, 10, 12, THATCH); r(3, 15, 12, 6, lit(THATCH, 0.15)); r(17, 14, 9, 10, THATCH); r(16, 17, 11, 5, lit(THATCH, 0.15)); }
    } },
    guilds: { w: 68, h: 64, lights: [[-18, -12, 13], [18, -12, 13], [0, -30, 11]], draw: (r, l) => {
        stones(r, 6, 48, 56, 15, '#a59c8c'); wall(r, 4, 30, 60, 18); for (let i = 4; i < 64; i += 10) { r(i, 30, 1, 18, WOOD); r(i + 3, 34, 4, 5, '#3a4256'); } r(4, 38, 60, 1, WOOD); r(4, 47, 60, 2, WOOD); [10, 26, 42].forEach(x => arch(r, x + 2, 51, 11, 12, '#3a2a24')); roof(r, 0, 15, 68, 16, SLATE, 0.6);
        stones(r, 28, 10, 13, 22, '#b9b2a4'); r(31, 15, 7, 7, '#f6f1e2'); r(34, 16, 1, 3, '#2a1e22'); r(34, 18, 3, 1, '#2a1e22'); roof(r, 26, 0, 17, 11, '#8a5a3a', 0.7);
        if (l > 1) { r(12, 33, 7, 12, '#a4503f'); r(14, 36, 3, 4, GOLD); r(50, 33, 7, 12, '#3f6f9e'); r(52, 36, 3, 4, GOLD); } if (l > 2) { flag(r, 8, 8, '#5c8a4a'); flag(r, 58, 8, '#a4503f'); }
    } },
    hinterlands: { w: 72, h: 52, lights: [[0, -10, 16]], draw: (r, l) => {
        r(8, 24, 56, 27, SAND); r(52, 24, 12, 27, dim(SAND, 0.15)); teeth(r, 8, 22, 56, lit(SAND, 0.2)); r(26, 16, 20, 35, lit(SAND, 0.1)); teeth(r, 26, 14, 20, lit(SAND, 0.3)); arch(r, 31, 28, 10, 23, '#6b3f2a'); r(32, 26, 8, 2, '#3f8a8c'); [13, 53].forEach(x => arch(r, x, 34, 6, 8, '#4a2f1d'));
        if (l > 1) { dome(r, 14, 11, 14, 11, '#3f8a8c'); dome(r, 58, 11, 14, 11, '#3f8a8c'); r(13, 8, 2, 3, GOLD); r(57, 8, 2, 3, GOLD); }
        if (l > 2) { r(0, 24, 3, 27, '#8a6038'); [[-3, 21, 9], [0, 19, 6]].forEach(([x, y, w]) => r(x, y, w, 3, '#4d8a4a')); r(69, 24, 3, 27, '#8a6038'); r(64, 21, 8, 3, '#4d8a4a'); r(66, 19, 5, 3, '#5c9a55'); dome(r, 36, 2, 18, 12, '#d9704a'); }
    } },
    dark_ages: { w: 66, h: 56, draw: (r, l) => {
        const c = '#7f7a88'; stones(r, 6, 14, 18, 41, c); [[6, 10, 5], [14, 6, 4], [20, 12, 4]].forEach(([x, y, w]) => r(x, y, w, 8, c)); r(12, 20, 5, 8, '#2a2433'); arch(r, 11, 40, 8, 15, '#2a2433'); stones(r, 24, 38, 20, 17, dim(c, 0.08)); [[24, 34, 5], [34, 32, 4]].forEach(([x, y, w]) => r(x, y, w, 6, c)); r(46, 50, 7, 5, c); r(55, 52, 5, 3, dim(c, 0.2)); r(6, 24, 3, 14, '#4d6b4a'); r(24, 42, 6, 6, '#4d6b4a');
        r(15, 3, 5, 3, '#2a2433'); r(19, 2, 3, 2, '#2a2433'); r(22, 3, 1, 1, '#e0a030');
        if (l > 1) { stones(r, 46, 24, 13, 31, c); [[46, 20, 4], [54, 18, 5]].forEach(([x, y, w]) => r(x, y, w, 6, c)); r(50, 32, 4, 6, '#2a2433'); } if (l > 2) { r(28, 48, 9, 7, '#beb7a8'); r(30, 51, 2, 2, '#2a2433'); r(34, 51, 2, 2, '#2a2433'); r(62, 34, 2, 21, '#4a3a33'); r(58, 36, 5, 1, '#4a3a33'); r(60, 30, 1, 7, '#4a3a33'); }
    } },
    adventures: { w: 68, h: 54, lights: [[-14, -12, 14], [12, -12, 14], [29, -20, 13]], draw: (r, l) => {
        stones(r, 6, 38, 48, 15, '#a59c8c'); wall(r, 5, 24, 50, 15); [5, 21, 37, 54].forEach(x => r(x, 24, 1, 15, WOOD)); r(5, 31, 50, 1, WOOD); roof(r, 0, 6, 60, 19, '#8a4a34', 0.7); r(42, 0, 6, 12, STONE); pane(r, 11, 26, 4, 4); pane(r, 27, 26, 4, 4); pane(r, 43, 26, 4, 4); arch(r, 25, 41, 9, 12, WOOD); pane(r, 13, 43, 5, 5); pane(r, 42, 43, 5, 5);
        r(55, 26, 9, 1, WOOD); r(57, 27, 8, 8, '#4d7a3a'); r(59, 29, 4, 4, GOLD); r(62, 20, 3, 4, '#e9b955');
        if (l > 1) { r(56, 46, 11, 2, PLANK); r(57, 48, 1, 5, WOOD); r(65, 48, 1, 5, WOOD); r(59, 42, 3, 4, '#d9b45c'); } if (l > 2) { roof(r, 12, 1, 18, 12, '#a4583f', 0.8); pane(r, 19, 9, 4, 4); flag(r, 4, 2, '#5d9cc0', 12); }
    } },
    empires: { w: 74, h: 54, draw: (r, l) => {
        const c = '#ddd0b0', row = (y: number, x: number, w: number) => { r(x, y, w, 15, c); r(x + w - 8, y, 8, 15, dim(c, 0.14)); r(x - 1, y, w + 2, 2, lit(c, 0.3)); for (let i = 3; i < w - 6; i += 10) arch(r, x + i, y + 5, 6, 10, '#5a4a3f'); };
        row(38, 2, 70); if (l > 1) row(23, 6, 62); if (l > 2) row(8, l > 2 ? 10 : 30, 34); r(1, 52, 72, 2, dim(c, 0.3));
        const top = l > 2 ? 0 : l > 1 ? 10 : 25; flag(r, 16, top - 3, '#b3303a'); flag(r, l > 2 ? 38 : 54, top - 3, '#b3303a');
        if (l > 1) { r(30, 41, 14, 12, '#8a2a30'); r(35, 43, 4, 8, GOLD); }
    } },
    nocturne: { w: 66, h: 64, lights: [[-13, -26, 14], [6, -20, 14], [18, -36, 12]], draw: (r, l) => {
        const c = '#5a4f70'; wall(r, 8, 32, 40, 31, c); roof(r, 4, 14, 48, 19, '#3a3350', 0.85); for (let i = 36; i < 62; i += 5) r(8, i, 40, 1, dim(c, 0.18)); [14, 34].forEach(x => { r(x, 36, 6, 8, '#f0c860'); r(x + 2, 36, 1, 8, '#3a3350'); r(x, 40, 6, 1, '#3a3350'); }); arch(r, 24, 48, 9, 15, '#2a2038'); r(30, 55, 1, 2, GOLD);
        wall(r, 46, 22, 13, 41, dim(c, 0.08)); roof(r, 43, 3, 19, 20, '#3a3350', 0.48); r(51, 28, 3, 6, '#f0c860');
        if (l > 1) { r(2, 40, 2, 23, '#3c3040'); r(-1, 42, 4, 1, '#3c3040'); r(3, 46, 4, 1, '#3c3040'); r(1, 36, 1, 5, '#3c3040'); [[60, 56], [64, 58]].forEach(([x, y]) => { r(x, y, 3, 63 - y, '#8f8a9c'); }); } if (l > 2) { wall(r, 14, 8, 9, 16, c); roof(r, 11, -2, 15, 11, '#3a3350', 0.55); r(17, 13, 3, 4, '#f0c860'); }
    } },
    renaissance: { w: 68, h: 60, lights: [[-12, -14, 14], [14, -14, 14]], draw: (r, l) => {
        const c = '#e2c9a0'; r(8, 30, 52, 29, c); r(50, 30, 10, 29, dim(c, 0.15)); r(6, 28, 56, 3, lit(c, 0.35)); r(6, 57, 56, 2, dim(c, 0.3)); [14, 30, 46].forEach((x, i) => { arch(r, x, 38, 9, i === 1 ? 19 : 11, i === 1 ? WOOD : '#3a4a60'); r(x - 1, 36, 11, 1, dim(c, 0.3)); });
        dome(r, 34, 8, l > 1 ? 36 : 28, 20, '#c8603a'); for (const x of [26, 34, 42]) r(x, 12, 1, 16, '#efe2c4'); r(31, 3, 6, 6, '#efe2c4'); r(33, 0, 2, 3, GOLD);
        if (l > 1) { r(2, 36, 5, 23, c); r(1, 34, 7, 2, lit(c, 0.3)); r(3, 28, 3, 6, '#7fa08c'); } if (l > 2) { r(61, 36, 5, 23, c); r(60, 34, 7, 2, lit(c, 0.3)); r(62, 28, 3, 6, '#7fa08c'); r(9, 45, 2, 6, '#7fa08c'); }
    } },
    menagerie: { w: 72, h: 46, lights: [[-20, -10, 13]], draw: (r, l) => {
        wall(r, 4, 20, 36, 25, '#a4583f'); for (let i = 8; i < 40; i += 5) r(i, 20, 1, 25, dim('#a4583f', 0.2)); roof(r, 0, 4, 44, 17, '#6b4a3a', 0.8); r(17, 24, 11, 21, '#3a261b'); r(17, 24, 11, 1, '#f3e3bf'); r(17, 34, 11, 1, '#f3e3bf'); r(20, 11, 5, 5, '#3a261b');
        r(42, 32, 30, 1, '#a57a46'); r(42, 38, 30, 1, '#8a6238'); for (let i = 42; i < 72; i += 7) r(i, 29, 2, 16, '#7a5533');
        if (l > 1) { r(46, 20, 1, 9, WOOD); r(44, 14, 6, 6, PLANK); r(46, 16, 2, 2, '#2a1e22'); r(56, 40, 12, 5, THATCH); } if (l > 2) { roof(r, 48, 8, 24, 9, THATCH, 0.9); r(50, 17, 2, 12, WOOD); r(68, 17, 2, 12, WOOD); }
    } },
    allies: { w: 72, h: 50, lights: [[0, -6, 24]], draw: (r, l) => {
        const tent = (x: number, y: number, w: number, a: string, b: string) => { const h = Math.round(w * 0.72); for (let i = 0; i < h; i++) { const k = Math.round((i / h) * w); r(x + ((w - k) >> 1), y + i, Math.max(1, k), 1, a); r(x + (w >> 1), y + i, Math.max(1, k >> 2), 1, b); r(x + ((w - k) >> 1), y + i, Math.max(1, k >> 3), 1, b); } r(x + (w >> 1) - 2, y + h - 9, 5, 9, '#3a261b'); };
        tent(0, 26, 30, '#5d86b8', '#f1e6cc'); tent(42, 26, 30, '#c0544a', '#f1e6cc'); flag(r, 15, 14, '#5d86b8', 13); flag(r, 57, 14, '#c0544a', 13); r(31, 44, 10, 3, PLANK); r(33, 47, 6, 2, WOOD);
        if (l > 1) { tent(22, 14, 28, '#5c8a4a', '#f1e6cc'); flag(r, 36, 2, '#5c8a4a', 13); r(31, 44, 10, 3, PLANK); } if (l > 2) [[2, '#ecd06a'], [66, '#8a6bab']].forEach(([x, c]) => { r(+x, 4, 1, 45, WOOD); r(+x - 2, 5, 6, 14, c as string); r(+x - 1, 9, 4, 4, '#f6f1e2'); });
    } },
    plunder: { w: 62, h: 62, lights: [[-26, -20, 13]], draw: (r, l) => {
        hull(r, 5, 46, 52, '#5b3a34'); r(29, 3, 2, 42, '#3f2a22'); sail(r, 18, 10, 22, 13, '#33303f'); sail(r, 15, 26, 27, 15, '#33303f'); r(27, 29, 7, 5, '#e9e2d2'); r(28, 31, 2, 2, '#33303f'); r(31, 31, 2, 2, '#33303f'); r(28, 34, 5, 2, '#e9e2d2'); r(24, 37, 13, 1, '#e9e2d2');
        if (l > 1) { r(50, 16, 1, 29, '#3f2a22'); sail(r, 45, 21, 11, 16, '#8a2a30'); } if (l > 2) { r(10, 18, 1, 26, '#3f2a22'); sail(r, 5, 22, 10, 13, '#8a2a30'); r(20, 42, 8, 4, GOLD); r(22, 40, 4, 2, lit(GOLD, 0.4)); }
        r(29, -1, 1, 5, WOOD); r(31, 0, 8, 5, '#1f1c26'); r(34, 1, 2, 2, '#e9e2d2');
    } },
    rising_sun: { w: 70, h: 64, lights: [[-6, -10, 14], [10, -10, 14]], draw: (r, l) => {
        const floors = l + 1, roofs = (x: number, y: number, w: number) => { for (let i = 0; i < 6; i++) { const k = w - (5 - i) * 4; r(x + ((w - k) >> 1), y + i, k, 1, i === 5 ? '#2f4a4a' : i % 2 ? '#3f6a66' : '#4a7a74'); } r(x - 2, y + 3, 3, 2, '#4a7a74'); r(x + w - 1, y + 3, 3, 2, '#4a7a74'); };
        for (let f = 0; f < floors; f++) { const w = 38 - f * 6, x = 30 - (w >> 1), y = 48 - f * 14; r(x + 3, y + 6, w - 6, 9, f % 2 ? '#c84a3f' : '#d2563f'); for (let i = x + 6; i < x + w - 5; i += 6) r(i, y + 7, 3, 7, '#fff0dc'); r(x + 3, y + 6, w - 6, 1, '#7a2a28'); roofs(x - 3, y, w + 6); }
        r(29, 48 - floors * 14 + 8, 2, 7, GOLD); r(8, 62, 44, 2, '#8f8b86'); arch(r, 27, 54, 6, 8, '#4a2024');
        r(60, 42, 3, 21, '#5a3d3a'); r(54, 30, 15, 12, '#f2a3bb'); r(51, 34, 19, 7, '#f7bfd0'); r(56, 27, 9, 5, '#f7bfd0'); r(55, 38, 6, 3, '#e07f9c');
        if (l > 2) { r(2, 44, 2, 19, '#c84a3f'); r(14, 44, 2, 19, '#c84a3f'); r(-1, 42, 20, 3, '#c84a3f'); r(1, 48, 16, 2, '#a83a34'); }
    } },
    promos: { w: 60, h: 64, lights: [[0, -20, 20]], draw: (r, l) => {
        const cs = ['#d2503f', '#f3e3bf', '#4f86b4', '#ecc04c']; for (let i = 0; i < 36; i++) { const k = i < 22 ? Math.round(19 * Math.sqrt(1 - ((22 - i) / 23) ** 2)) : Math.round(19 - (i - 22) * 0.95); for (let j = 0; j < 6; j++) r(30 - k + Math.round((j * k * 2) / 6), i, Math.ceil((k * 2) / 6), 1, l > 1 ? cs[j % 4] : cs[j % 2]); r(30 + k - 3, i, 3, 1, '#00000030'); }
        r(23, 36, 1, 12, '#d8c39a'); r(36, 36, 1, 12, '#d8c39a'); r(28, 38, 4, 3, '#ffb347'); r(21, 48, 18, 10, '#a57a46'); for (let i = 21; i < 39; i += 4) r(i, 49, 1, 9, '#7a5533'); r(20, 47, 20, 2, '#c99a5c'); r(18, 52, 3, 5, '#d8c39a'); r(39, 52, 3, 5, '#d8c39a');
        if (l > 2) { for (let i = 0; i < 40; i += 5) r(10 + i, 20 + Math.round(Math.sin((i / 40) * 3.14) * 5), 3, 3, i % 2 ? GOLD : '#fff'); }
    } },
};
export const monument = (of: ExpansionId, level: number) => { const m = MONUMENT[of]; return sprite(`rive-${of}${level}`, m.w + 4, m.h + 3, r => m.draw((x, y, w, h, c) => r(Math.round(x) + 2, Math.round(y) + 3, Math.round(w), h, c), level)); };
export const menhirs = () => sprite('menhirs', 34, 18, r => { const s = (x: number, y: number, w: number, h: number) => { r(x + 1, y, w - 2, 1, STONE); r(x, y + 1, w, h - 1, STONE); r(x, y + 1, 1, h - 1, lit(STONE, 0.35)); r(x + w - 2, y + 1, 2, h - 1, dim(STONE, 0.25)); r(x, y + h - 2, 3, 2, '#5c8a4a'); }; s(0, 6, 6, 11); s(9, 1, 6, 15); s(19, 0, 6, 16); s(28, 7, 6, 10); r(8, 0, 18, 3, lit(STONE, 0.1)); });
export const mermaid = () => sprite('mermaid', 20, 22, r => { r(5, 3, 8, 8, '#c8603a'); r(7, 4, 5, 5, '#eabf95'); r(11, 6, 1, 1, '#2a1e22'); r(6, 9, 6, 6, '#eabf95'); r(6, 10, 6, 2, '#b58ae6'); r(12, 9, 4, 1, '#eabf95'); r(16, 6, 1, 4, '#eabf95'); r(5, 15, 8, 7, '#3fa08c'); r(5, 15, 8, 1, '#7fd6bd'); r(4, 10, 2, 7, '#c8603a'); r(7, 1, 4, 2, GOLD); });

/* The people sent by the cards: 9 pixels wide, a hat and something in the hand say what they do */
const SKIN = ['#eabf95', '#d9a377', '#a8714b', '#f0cba6'], HAIR = ['#5a3823', '#2f2622', '#c18b45', '#8b4a2a', '#b8b2a8'];
interface Dress { c: string; robe?: boolean; hat?: (r: Put) => void; hand?: (r: Put) => void; skin?: string }
const pole = (r: Put, c = PLANK) => r(13, 5, 1, 14, c);
const DRESS: Partial<Record<Theme, Dress>> = {
    forge: { c: '#7a4a34', hat: r => r(4, 5, 7, 2, '#a4503f'), hand: r => { r(12, 9, 1, 6, PLANK); r(11, 7, 4, 3, '#aab0bd'); } },
    steel: { c: '#9aa6b8', hat: r => { r(4, 4, 7, 4, '#c3cbd8'); r(8, 6, 3, 1, '#2a1e22'); r(5, 1, 3, 3, '#b3303a'); }, hand: r => { r(13, 3, 1, 9, '#dde4ec'); r(12, 11, 3, 1, GOLD); } },
    fire: { c: '#a4402f', hat: r => { r(4, 4, 7, 3, '#7a2a24'); r(3, 6, 2, 4, '#7a2a24'); }, hand: r => { pole(r); r(12, 2, 3, 3, '#ff9a3d'); r(13, 1, 1, 2, '#ffe08a'); } },
    siege: { c: '#6d6a5a', hat: r => r(4, 4, 7, 3, '#8a8f9a'), hand: r => { r(11, 9, 5, 7, '#a4503f'); r(13, 11, 1, 3, GOLD); } },
    sea: { c: '#e8e4d8', hat: r => { r(4, 4, 7, 2, '#c94f4f'); r(3, 5, 1, 3, '#c94f4f'); }, hand: r => { r(5, 12, 6, 1, '#4d74a3'); r(5, 14, 6, 1, '#4d74a3'); r(12, 11, 3, 3, '#c9a36b'); } },
    nature: { c: '#5c8a4a', hat: r => { r(2, 5, 11, 1, '#d8b35c'); r(5, 3, 5, 2, '#d8b35c'); }, hand: r => { pole(r); r(11, 4, 5, 1, '#aab0bd'); r(11, 2, 1, 2, '#aab0bd'); r(13, 2, 1, 2, '#aab0bd'); r(15, 2, 1, 2, '#aab0bd'); } },
    village: { c: '#c08e3c', hat: r => r(4, 4, 7, 2, '#7a4a34'), hand: r => { r(11, 13, 5, 4, '#a57a46'); r(12, 11, 3, 2, '#d9584f'); } },
    festive: { c: '#c94f8a', hat: r => { r(4, 4, 7, 2, '#ecd06a'); r(3, 2, 3, 3, '#c94f8a'); r(9, 2, 3, 3, '#4f8a88'); r(2, 3, 1, 1, GOLD); r(12, 3, 1, 1, GOLD); }, hand: r => { r(5, 11, 3, 6, '#4f8a88'); r(12, 7, 3, 3, '#ecd06a'); r(13, 10, 1, 4, PLANK); } },
    build: { c: '#b07a48', hat: r => r(4, 4, 7, 2, '#ecd06a'), hand: r => { r(12, 9, 1, 6, PLANK); r(11, 8, 4, 2, '#aab0bd'); } },
    stone: { c: '#7f8a94', hat: r => r(4, 4, 7, 2, '#5a5f6a'), hand: r => { r(13, 7, 1, 9, PLANK); r(11, 6, 5, 1, '#aab0bd'); } },
    scholar: { c: '#3f5078', robe: true, hat: r => { r(4, 4, 7, 2, '#3a2a4a'); r(3, 3, 9, 1, '#3a2a4a'); }, hand: r => { r(11, 11, 5, 4, '#a4503f'); r(12, 11, 3, 3, '#f6ead0'); } },
    craft: { c: '#4f8a88', hat: r => { r(4, 5, 7, 1, '#7a4a34'); r(8, 5, 3, 2, '#8fd0ea'); }, hand: r => { r(12, 10, 3, 3, GOLD); r(13, 11, 1, 1, '#7a5320'); } },
    shadow: { c: '#3a3648', robe: true, hat: r => { r(4, 3, 7, 3, '#2a2636'); r(3, 5, 3, 5, '#2a2636'); }, hand: r => { r(12, 11, 3, 1, '#dde4ec'); } },
    royal: { c: '#a4304a', robe: true, hat: r => { r(4, 4, 7, 2, GOLD); r(4, 2, 1, 2, GOLD); r(7, 2, 1, 2, GOLD); r(10, 2, 1, 2, GOLD); }, hand: r => { r(4, 10, 7, 2, '#f6f1e2'); pole(r, GOLD); r(12, 4, 3, 2, GOLD); } },
    holy: { c: '#efe6d2', robe: true, hat: r => { r(5, 1, 5, 5, '#efe6d2'); r(7, 1, 1, 5, GOLD); }, hand: r => { pole(r, GOLD); r(12, 5, 3, 1, GOLD); r(7, 11, 1, 6, GOLD); } },
    magic: { c: '#6a55a8', robe: true, hat: r => { r(3, 5, 9, 1, '#4a3a86'); r(5, 3, 5, 2, '#4a3a86'); r(6, 0, 3, 3, '#4a3a86'); r(7, 3, 1, 1, GOLD); }, hand: r => { pole(r); r(12, 3, 3, 3, '#8fe0ff'); } },
    dark: { c: '#33283f', robe: true, skin: '#a8c07a', hat: r => { r(2, 5, 11, 1, '#241b2e'); r(5, 3, 5, 2, '#241b2e'); r(6, 0, 3, 3, '#241b2e'); r(5, 4, 5, 1, '#8a4fa8'); }, hand: r => { pole(r); r(12, 16, 3, 4, THATCH); } },
    brew: { c: '#4a7a5a', robe: true, hat: r => r(4, 4, 7, 2, '#8a5a3a'), hand: r => { r(13, 9, 1, 2, '#cfe8e2'); r(12, 11, 3, 4, '#6fd07c'); } },
    gold: { c: '#3f6b4a', robe: true, hat: r => { r(3, 4, 9, 2, '#a4503f'); r(5, 2, 5, 2, '#a4503f'); r(10, 1, 1, 3, '#f6f1e2'); }, hand: r => { r(11, 12, 4, 4, '#b98a4e'); r(12, 11, 2, 1, GOLD); r(4, 11, 7, 1, GOLD); } },
};
const cat = (n: number) => sprite(`chat${n}`, 13, 11, r => { const c = '#33303f'; r(2, 5, 8, 4, c); r(8, 2, 4, 5, c); r(8, 1, 1, 1, c); r(11, 1, 1, 1, c); r(10, 4, 1, 1, '#b9e04a'); r(0, n ? 1 : 2, 1, 5, c); r(1, 5, 1, 1, c); r(3 - n, 9, 1, 2, c); r(8 + n, 9, 1, 2, c); });
const spook = () => sprite('revenant', 14, 17, r => { r(3, 0, 8, 2, '#dfe8f5'); r(1, 2, 12, 12, '#dfe8f5'); [1, 5, 9].forEach(x => r(x, 14, 3, 3, '#dfe8f5')); r(7, 5, 2, 3, '#2a2a44'); r(10, 5, 2, 3, '#2a2a44'); });
const snowman = () => sprite('bonhomme', 13, 18, r => { r(2, 9, 9, 8, '#f2f6fa'); r(1, 11, 11, 5, '#f2f6fa'); r(3, 3, 7, 6, '#f2f6fa'); r(3, 1, 7, 2, '#3a3648'); r(5, -1, 4, 3, '#3a3648'); r(7, 5, 1, 1, '#2a1e22'); r(9, 6, 3, 1, '#e0802e'); r(3, 8, 7, 2, '#c94f4f'); });
const rider = (n: number, look: number) => sprite(`cavalier${n}${look % 12}`, 23, 24, r => { const c = ['#8a5a3a', '#5a4236', '#c9b79a'][look % 3]; r(4, 12, 13, 6, c); r(15, 7, 4, 7, c); r(17, 7, 5, 4, c); r(15, 6, 1, 8, '#2f2622'); r(20, 8, 1, 1, '#1a1626'); r(2, 12, 2, 7, '#2f2622'); r(5 - n, 18, 2, 5, c); r(9 + n, 18, 2, 4, c); r(13 + n, 18, 2, 5, c); r(8, 11, 6, 2, '#a4503f'); r(8, 5, 5, 7, ['#4d74a3', '#5c8a4a', '#8a6bab', '#c08e3c'][look % 4]); r(9, 0, 5, 5, SKIN[look % 4]); r(8, 0, 6, 2, HAIR[look % 5]); r(12, 2, 1, 1, '#2a1e22'); });
export function figure(theme: Theme, look: number, step: number): HTMLCanvasElement {
    const n = step & 1;
    if (theme === 'ride') return rider(n, look);
    if (theme === 'beast') return cat(n);
    if (theme === 'ghost') return spook();
    if (theme === 'ice') return snowman();
    const d = DRESS[theme] ?? DRESS.village!;
    return sprite(`rive-${theme}${look % 20}${n}`, 17, 21, r => {
        r(5, 6, 6, 5, d.skin ?? SKIN[look % 4]); r(4, 6, 2, 3, HAIR[look % 5]); r(9, 8, 1, 1, '#2a1e22');
        r(4, 11, 7, d.robe ? 8 : 5, d.c); r(4, 11, 1, d.robe ? 8 : 5, dim(d.c, 0.25)); r(11, 12, 2, 2, d.c);
        if (d.robe) { r(4 - n, 18, 8, 2, dim(d.c, 0.12)); } else { r(4, 15, 7, 1, dim(d.c, 0.5)); r(5 - n, 16, 2, 4, '#4a3a33'); r(8 + n, 16, 2, n ? 3 : 4, '#4a3a33'); }
        d.hat?.(r); d.hand?.(r);
    });
}

/** Someone sent by a card, where he stands: his own character, or an inhabitant of its world */
export function drawFolk(g: CanvasRenderingContext2D, at: (s: HTMLCanvasElement, x: number, y: number, face?: number) => void, f: Folk, t: number): void {
    const c = castOf(f.card), step = f.w > 0 ? 0 : f.step | 0, s = c ? castFigure(c, f.card, f.look, step) : figure(f.theme, f.look, step), ghost = f.theme === 'ghost' && (!c || c.hat === '=ghost' || c.hat === '=wisp');
    const up = floats(c) || (!c && f.theme === 'ghost') ? Math.round(Math.sin(t * 2 + f.x) * 2) + (c?.hat === '=bat' || c?.hat === '=magpie' ? 12 : 4) : 0;
    g.fillStyle = '#1a163055'; g.fillRect((f.x - 4) | 0, (f.y - 1) | 0, 9, 2);
    if (ghost) g.globalAlpha = 0.8;
    if (c?.more.includes('big')) { const w = (s.width * 1.45) | 0, h = (s.height * 1.45) | 0; g.save(); g.translate(f.x | 0, 0); g.scale(f.face, 1); g.drawImage(s, (-w / 2) | 0, (f.y - h + 1) | 0, w, h); g.restore(); } else at(s, f.x, f.y - up, f.face);
    g.globalAlpha = 1;
    if (f.say > 0) at(bubble((['heart', 'note', 'house'] as const)[f.look % 3]), f.x + 8, f.y - 18);
}
