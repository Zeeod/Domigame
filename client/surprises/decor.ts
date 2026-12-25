/** What the places answer when one plays with them: a few surprises each, some only when one insists */
import type { Scene } from '../fx/scenes';
import type { SceneStage, Touched } from '../fx/sceneStage';
import { fx, rand } from '../fx/fx';
import { soundManager } from '../managers/SoundManager';
import * as betes from './betes';
import { find } from './carnet';
import { ornamentAt } from './ornements';

/** Whatever is not the bare table */
const BUSY = 'button, a, input, select, textarea, label, img, [role="button"], [data-card-id], [data-instance-id], .layout-col-left, .layout-col-right, '
    + '.action-bar-zone, [class*="card"], [class*="modal"], [class*="overlay"], [class*="popup"], [class*="window"]';

export function bare(target: EventTarget | null, board: Element): boolean {
    return target instanceof Element && board.contains(target) && !target.closest(BUSY);
}

/** Dark corners where nothing hides the scenery, far from each other */
function corners(s: betes.Spot, n: number): betes.Spot[] {
    const board = s.layer.closest('.board-layout'), r = s.layer.getBoundingClientRect(), out: betes.Spot[] = [];
    if (!board) return out;
    for (let i = 0; i < 260 && out.length < n; i++) {
        const x = r.left + rand(0.18, 0.84) * r.width, y = r.top + rand(0.06, 0.96) * r.height;
        const open = [[0, 0], [-24, 0], [24, 0], [0, -14], [0, 14]].every(([a, b]) => { const e = document.elementFromPoint(x + a, y + b); return bare(e, board) && !e!.closest('.zone-12-play-area'); });
        const p = betes.spot(s.layer, x, y);
        if (open && out.every(o => Math.hypot(o.x - p.x, o.y - p.y) > 90)) out.push(p);
    }
    return out;
}

/** Where one must touch: high up, on the ground, the fire, the water, or two candles blown out */
type Where = 'haut' | 'sol' | 'feu' | 'eau' | 'bougies';
interface Touch { s: betes.Spot; /** Above the cards, for what flies */ air: betes.Spot; /** On the screen, for the particles and the sounds */ x: number; y: number; stage: SceneStage }
interface Answer { id: string; where: Where; /** After so many touches in a row (1: at once) */ times?: number; go: (t: Touch) => void }

const later = (ms: number, f: () => void) => { setTimeout(f, ms); };
const world = (id: string, v = 0.3) => soundManager.playWorld(id, v);
/** Two sounds close to each other: playWorld keeps only the first */
const also = (id: string, v = 0.3) => { void soundManager.playNamed(id, v); };

const sparks = (x: number, y: number, n: number, power = 1, color = 0xffa040) => fx.emit('spark', n, () => ({
    x: x + rand(-8, 8), y: y + rand(-4, 4), vx: rand(-240, 240) * power, vy: rand(-430, -60) * power, ay: 620, drag: 0.8, life: rand(450, 1100), size: rand(8, 17), sizeEnd: 2, color, follow: true, light: true,
}));
const embers = (x: number, y: number, n: number, wide = 60) => fx.emit('glow', n, i => ({
    x: x + rand(-wide, wide), y: y + rand(-10, 20), vx: rand(-40, 40), vy: rand(-260, -90), ay: -20, drag: 0.35, wait: i * 22, life: rand(1400, 3000), size: rand(5, 11), sizeEnd: 0, color: 0xff8a30, light: true,
}));
const drops = (x: number, y: number, n = 16) => fx.emit('drop', n, () => ({
    x, y, vx: rand(-130, 130), vy: rand(-310, -120), ay: 760, life: rand(500, 900), size: rand(5, 10), sizeEnd: 3, color: 0xcfe9ff, alpha: 0.85, follow: true,
}));
const falling = (tex: 'leaf' | 'page', x: number, y: number, n: number, colors: number[], wide: number, size: [number, number]) => fx.emit(tex, n, i => ({
    x: x + rand(-wide, wide), y: y - rand(20, 90), vx: rand(-50, 50), vy: rand(20, 70), ay: 26, drag: 0.5, wait: i * 45, life: rand(2600, 4200), size: rand(...size), color: colors[i % colors.length], alpha: 0.95, fadeIn: 0.1,
    rotation: rand(0, 6), spin: rand(-1.2, 1.2), flip: rand(0.25, 0.7),
}));
const dust = (x: number, y: number, n = 6) => fx.emit('smoke', n, () => ({ x: x + rand(-14, 14), y, vx: rand(-30, 30), vy: rand(-26, -6), life: rand(700, 1300), size: 16, sizeEnd: 56, color: 0xb9ac98, alpha: 0.24 }));
/** A coin springs up, turns over and falls back */
const coin = (x: number, y: number) => {
    fx.emit('coin', 1, () => ({ x, y, vx: rand(-40, 40), vy: -420, ay: 900, life: 1050, size: 30, color: 0xffd45e, flip: 2.4 }));
    soundManager.play('coins', 0.35);
};

const ANSWERS: Record<Scene, Answer[]> = {
    taverne: [
        { id: 'chopes', where: 'haut', go: t => {
            also('react_sante', 0.4);
            fx.emit('bubble', 16, i => ({ x: t.x + rand(-26, 26), y: t.y + rand(-6, 10), vx: rand(-24, 24), vy: rand(-90, -30), life: rand(700, 1500), wait: i * 26, size: rand(6, 15), color: 0xfff3d6, alpha: 0.8 }));
        } },
        { id: 'souris', where: 'sol', go: t => { betes.mouse(t.s); soundManager.play('click', 0.2); } },
        { id: 'salamandre', where: 'feu', times: 3, go: t => {
            world('fire', 0.5);
            // It climbs in a spiral above the logs
            fx.emit('flame', 70, i => {
                const a = i * 0.33, r = 14 + i * 0.75;
                return { x: t.x + Math.cos(a) * r, y: t.y - i * 3.4, vx: Math.cos(a) * 22, vy: -50, wait: i * 15, life: 760, size: 34 - i * 0.28, sizeEnd: 4, color: i % 3 ? 0xff7a1f : 0xffd070, light: true };
            });
        } },
    ],
    forge: [
        { id: 'outils', where: 'haut', go: t => { world('steel', 0.3); sparks(t.x, t.y, 9, 0.6, 0xdfeaff); } },
        { id: 'etincelle', where: 'sol', go: t => { soundManager.play('fx_hammer', 0.35); sparks(t.x, t.y, 26); } },
        { id: 'soufflet', where: 'sol', times: 4, go: t => { t.stage.feel('flare'); world('forge', 0.45); embers(t.x, t.y, 70, 200); } },
    ],
    bibliotheque: [
        { id: 'livre', where: 'haut', go: t => { world('scholar', 0.4); falling('page', t.x, t.y, 12, [0xf6ecd2, 0xe9dbb6], 40, [18, 32]); } },
        { id: 'chat', where: 'sol', go: t => { betes.eyes(t.s, '#b9e04a', 1, true); world('shadow', 0.2); } },
        { id: 'copiste', where: 'haut', times: 4, go: t => {
            world('ghost', 0.45);
            t.stage.feel('dark');
            fx.emit('smoke', 26, i => ({ x: t.x + Math.sin(i * 0.5) * 26, y: t.y + 40 - i * 5, vx: 34, vy: -16, wait: i * 34, life: 2600, size: 34, sizeEnd: 74, color: 0xbfe9e4, alpha: 0.24, fadeIn: 0.3, light: true }));
            falling('page', t.x + 60, t.y, 8, [0xe7f3ee], 90, [16, 26]);
        } },
    ],
    chateau: [
        { id: 'rosace', where: 'haut', go: t => {
            world('holy', 0.25);
            const glass = [0xff5a5a, 0x5a9bff, 0xffd45e, 0x6fe08a, 0xc07cff];
            fx.emit('glow', 20, i => ({ x: t.x + Math.cos(i * 0.314) * rand(20, 90), y: t.y + Math.sin(i * 0.314) * rand(20, 90), vx: rand(-9, 9), vy: rand(12, 34), wait: i * 40, life: rand(1500, 2700), size: rand(26, 58), color: glass[i % 5], alpha: 0.42, fadeIn: 0.35, light: true }));
        } },
        { id: 'piece', where: 'sol', go: t => { coin(t.x, t.y); later(980, () => soundManager.play('coins', 0.2)); } },
        { id: 'roi', where: 'haut', times: 4, go: t => {
            t.stage.feel('glory');
            world('royal', 0.45);
            later(500, () => also('festive', 0.3));
            fx.emit('star', 34, i => ({ x: t.x + rand(-150, 150), y: t.y - 60 + rand(-30, 30), vx: rand(-20, 20), vy: rand(20, 90), wait: i * 30, life: rand(1200, 2200), size: rand(8, 18), sizeEnd: 2, color: 0xffd45e, spin: rand(-2, 2), light: true }));
        } },
    ],
    crypte: [
        { id: 'chauves_souris', where: 'haut', go: t => { betes.flock(t.air, 'chauve', 9, 1.1); world('shadow', 0.3); } },
        { id: 'on_frappe', where: 'sol', go: t => {
            world('stone', 0.25);
            dust(t.x, t.y, 4);
            // … and from below, someone answers
            for (const ms of [1300, 1620, 1940]) later(ms, () => soundManager.play('fx_hammer', 0.09));
        } },
        { id: 'yeux', where: 'bougies', go: t => { corners(t.s, 7).forEach((c, i) => later(i * 230, () => betes.eyes(c, '#ffca4a', rand(0.6, 1)))); world('dark', 0.25); } },
    ],
    port: [
        { id: 'mouettes', where: 'haut', go: t => { betes.flock(t.air, 'oiseau', 6, 0.85); world('nature', 0.25); } },
        { id: 'poisson', where: 'eau', times: 2, go: t => { drops(t.x, t.y); betes.leap(t.s, dx => { drops(t.x + dx, t.y); world('sea', 0.2); }); } },
        { id: 'vague', where: 'eau', times: 6, go: t => { world('sea', 0.5); for (const ms of [0, 500, 1000]) later(ms, () => t.stage.feel('wave')); drops(t.x, t.y, 60); } },
    ],
    navire: [
        { id: 'vent', where: 'haut', go: t => {
            t.stage.feel('gust');
            soundManager.play('fx_whoosh', 0.3);
            fx.emit('drop', 26, () => ({ x: t.x - 220 + rand(-60, 60), y: t.y + rand(-90, 90), vx: rand(500, 900), vy: rand(-40, 60), life: rand(400, 800), size: rand(4, 9), color: 0xe6f4ff, alpha: 0.6, follow: true }));
        } },
        { id: 'roulis', where: 'sol', go: t => {
            world('sea', 0.4);
            t.s.layer.parentElement?.animate([{ transform: 'none' }, { transform: 'rotate(1.3deg) scale(1.045)', offset: 0.22 }, { transform: 'rotate(-1deg) scale(1.045)', offset: 0.55 }, { transform: 'rotate(0.4deg) scale(1.02)', offset: 0.8 }, { transform: 'none' }], { duration: 3400, easing: 'ease-in-out' });
        } },
        { id: 'terre', where: 'haut', times: 4, go: t => { betes.flock(t.air, 'oiseau', 12, 0.8); also('festive', 0.35); } },
    ],
    marche: [
        { id: 'pigeons', where: 'haut', go: t => { betes.flock(t.air, 'oiseau', 8, 0.7); world('village', 0.25); } },
        { id: 'pave', where: 'sol', go: t => { world('stone', 0.2); dust(t.x, t.y, 4); later(260, () => coin(t.x, t.y)); } },
        { id: 'cloche', where: 'haut', times: 4, go: t => { world('holy', 0.45); later(1500, () => also('holy', 0.35)); betes.flock(t.air, 'oiseau', 18, 0.7); } },
    ],
    remparts: [
        { id: 'faucon', where: 'haut', go: t => { betes.glide(t.air); soundManager.play('fx_whoosh', 0.14); } },
        { id: 'echo', where: 'sol', go: t => { world('stone', 0.4); dust(t.x, t.y); later(900, () => also('stone', 0.14)); later(1800, () => also('stone', 0.05)); } },
        { id: 'signal', where: 'feu', times: 3, go: t => {
            world('fire', 0.5);
            embers(t.x, t.y, 60, 30);
            // Another beacon answers from the mountains
            later(1500, () => fx.emit('glow', 1, () => ({ x: innerWidth * 0.3, y: innerHeight * 0.2, life: 2600, size: 70, sizeEnd: 40, color: 0xff9a3d, fadeIn: 0.3, light: true })));
        } },
    ],
    campement: [
        { id: 'etoile', where: 'haut', go: t => { betes.shootingStar(t.air); soundManager.play('fx_orb', 0.1); } },
        { id: 'rodeur', where: 'sol', go: t => { corners(t.s, 2).forEach((c, i) => later(i * 500, () => betes.eyes(c, '#ffb52e', 0.9))); world('beast', 0.18); } },
        { id: 'veillee', where: 'feu', times: 3, go: t => { world('fire', 0.4); later(350, () => also('village', 0.3)); embers(t.x, t.y, 90, 70); } },
    ],
    foret: [
        { id: 'hibou', where: 'haut', go: t => { betes.eyes(t.s, '#ffc93d', 1.5); world('nature', 0.25); } },
        { id: 'grenouille', where: 'eau', go: t => { drops(t.x, t.y, 10); world('frog', 0.4); } },
        { id: 'lucioles', where: 'haut', times: 4, go: t => {
            world('magic', 0.25);
            fx.emit('glow', 40, i => ({ x: t.x + rand(-220, 220), y: t.y + rand(-90, 130), vx: rand(-26, 26), vy: rand(-22, 12), wait: rand(0, 1500), life: rand(2200, 4600), size: rand(6, 13), sizeEnd: 3, color: i % 4 ? 0xd8ff6a : 0xfff2a0, fadeIn: 0.3, light: true }));
        } },
    ],
    jardin: [
        { id: 'petales', where: 'haut', go: t => { world('nature', 0.25); t.stage.feel('gust'); falling('leaf', t.x, t.y, 26, [0xffc4d8, 0xff9dbd, 0xffe3ec], 150, [9, 17]); } },
        { id: 'carpe', where: 'eau', go: t => { betes.carp(t.s); } },
        { id: 'soie', where: 'haut', times: 4, go: t => { betes.butterfly(t.air, ['#e86a9a', '#fff1c4'], 1.2); world('magic', 0.2); } },
    ],
};

/** Ids by place, for the test: each surprise of the notebook can be found, and the other way round */
export const answersOf = (scene: Scene) => ANSWERS[scene].map(a => a.id);

let count: { key: string; n: number; at: number } = { key: '', n: 0, at: 0 };
let busyUntil = 0;

/** The bare table was touched: `what` is what the scenery found there */
export function sceneTouched(scene: Scene, what: Touched, layer: HTMLElement, x: number, y: number, stage: SceneStage) {
    // A flower or a flag in front of the scenery answers for itself (Surprises.tsx)
    if (ornamentAt(x, y)) return;
    const s = betes.spot(layer, x, y), now = performance.now();
    const where: Where | null = what === 'fire' ? 'feu' : what === 'water' ? 'eau' : what === 'candle-out' ? (stage.candlesOut === 2 ? 'bougies' : null) : what === 'candle-lit' ? null : s.y > s.h * 0.62 ? 'sol' : 'haut';
    if (!where) return;
    const key = `${scene}-${where}`;
    count = count.key === key && now - count.at < 6000 ? { key, n: count.n + 1, at: now } : { key, n: 1, at: now };
    // Panels or cards may cover the fire: insisting on the ground wakes it too
    const hearth = where === 'sol' && count.n % 4 === 0 ? stage.hearth : null;
    const ember = hearth && ANSWERS[scene].find(a => a.where === 'feu');
    if (ember) stage.feel('flare');
    const here = ANSWERS[scene].filter(a => a.where === where).sort((a, b) => (b.times ?? 1) - (a.times ?? 1));
    // Insisting ends up giving the rarer one; it is not counted again before as many touches
    const answer = ember ?? here.find(a => (a.times ?? 1) > 1 && count.n % a.times! === 0) ?? here.find(a => (a.times ?? 1) === 1);
    if (!answer || (now < busyUntil && (answer.times ?? 1) === 1)) return;
    busyUntil = now + 900;
    const sky = document.querySelector<HTMLElement>('.surprises');
    answer.go({ s, air: sky ? betes.spot(sky, x, y) : s, ...(ember ? hearth! : { x, y }), stage });
    find(answer.id);
}
