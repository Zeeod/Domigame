/**
 * The staging of the signature cards. A card shown this way is lifted big in front of the board, then
 * slammed where it goes (HeroCard in AnimationDirector); `onImpact` runs at that moment.
 * Positions are in screen pixels.
 */
import { soundManager } from '../managers/SoundManager';
import { fx, rand } from './fx';

export interface Point { x: number; y: number }
export interface Timing { lift: number; hold: number; slam: number }

export interface ImpactContext {
    at: Point;
    /** Width of the card on the table */
    width: number;
    /** Players hit by an attack */
    targets: { at: Point; onHit: () => void }[];
    /** Less than 1: things are going fast, everything is shorter */
    pace: number;
    later: (ms: number, run: () => void) => void;
}

export interface Recipe {
    on: 'play' | 'gain';
    glow: string;
    timing: Timing;
    /** While the card is held up */
    onHold?: (at: Point, width: number, ms: number) => void;
    onImpact: (c: ImpactContext) => void;
    /** Time between the impact and the moment the targets are hit */
    hitAfter?: number;
    /** How hard the table shakes (px) */
    shake: number;
}

// ------------------------------------------------------------------------------------ building blocks

/** Dust pushed sideways from under the card, and a ring of light */
export function slamDust(at: Point, width: number, color: number) {
    const h = width * 1.4;
    fx.emit('smoke', 26, i => {
        const side = i % 2 ? 1 : -1;
        return {
            x: at.x + side * rand(width * 0.2, width * 0.5), y: at.y + h * rand(0.3, 0.5),
            vx: side * rand(60, 260), vy: rand(-70, 10), drag: 3,
            life: rand(450, 850), size: rand(24, 46), sizeEnd: rand(80, 130),
            color: 0xb9a78c, alpha: 0.5, rotation: rand(0, 6), spin: rand(-1, 1), light: false,
        };
    });
    fx.one('ring', { x: at.x, y: at.y, life: 420, size: width * 0.7, sizeEnd: width * 3.4, color, alpha: 0.75 });
}

function sparks(at: Point, n: number, colors: number[], speed: number, gravity = 900) {
    fx.emit('spark', n, i => {
        const a = rand(-Math.PI, 0) + rand(-0.25, 0.25), v = rand(speed * 0.35, speed);
        return {
            x: at.x, y: at.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ay: gravity, drag: 0.7,
            life: rand(380, 900), size: rand(12, 30), sizeEnd: 4, color: colors[i % colors.length], follow: true,
        };
    });
}

const flash = (at: Point, size: number, color: number, life = 260, alpha = 1) =>
    fx.one('glow', { ...at, life, size, sizeEnd: size * 1.5, color, alpha });

// ------------------------------------------------------------------------------------ the three cards

/** Forgeron: a hammer strikes the card twice, sparks fly and fall */
function hammerStrikes({ at, width, pace, later }: ImpactContext) {
    const swing = 250 * pace;
    const size = width * 1.75;
    [0, 1].forEach(n => later(n * 330 * pace, () => {
        const last = n === 1;
        // The head falls on the card; the handle's end stays on its right
        fx.actor('hammer', swing + 170 * pace, false, (s, k) => {
            const t = k * (swing + 170 * pace);
            const down = Math.min(1, t / swing);
            const back = Math.max(0, (t - swing) / (170 * pace));
            s.anchor.set(0.95, 0.5);
            s.scale.set(size / s.texture.width);
            s.position.set(at.x + size * 0.76, at.y - width * 0.12);
            s.rotation = 1.35 * (1 - down * down * down) + 0.35 * Math.sin(back * Math.PI * 0.5);
            s.alpha = Math.min(1, down * 5) * (last ? 1 - back : 1 - back * 0.5);
        });
        later(swing, () => {
            const hit = { x: at.x, y: at.y + width * 0.12 };
            soundManager.play('fx_hammer', last ? 0.6 : 0.45);
            flash(hit, width * (last ? 2.6 : 1.8), 0xffb347);
            flash(hit, width * 0.9, 0xffffff, 140);
            sparks(hit, last ? 75 : 45, [0xfff1c0, 0xffc04d, 0xff8a1f], last ? 760 : 560);
            // Embers floating up
            if (last) fx.emit('glow', 18, () => ({
                x: hit.x + rand(-width, width) * 0.5, y: hit.y + rand(-20, 40), vx: rand(-20, 20), vy: rand(-90, -30),
                life: rand(700, 1300), size: rand(5, 11), sizeEnd: 2, color: 0xff7a1a, fadeIn: 0.15,
            }));
        });
    }));
}

const ORB_MS = 520;
const CHARGE_MS = 330;

/** Sorcière: violet smoke gathers over the card, then a spell flies to each opponent */
function witchSpell({ at, width, pace, targets, later }: ImpactContext) {
    const charge = CHARGE_MS * pace, fly = ORB_MS * pace;
    const from = { x: at.x, y: at.y - width * 0.25 };
    soundManager.play('fx_spell', 0.5);
    fx.emit('smoke', 34, i => ({
        x: at.x + rand(-width, width) * 0.55, y: at.y + rand(-0.2, 0.7) * width, vx: rand(-25, 25), vy: rand(-130, -40), drag: 0.6,
        life: rand(800, 1500), wait: rand(0, 200), size: rand(28, 50), sizeEnd: rand(90, 150),
        color: i % 3 ? 0x7c2fd0 : 0x2f8f4a, alpha: 0.42, fadeIn: 0.25, rotation: rand(0, 6), spin: rand(-0.8, 0.8), light: false,
    }));
    // Light drawn in towards the card
    fx.emit('spark', 32, () => {
        const a = rand(0, Math.PI * 2), d = rand(0.9, 1.6) * width, t = charge / 1000;
        return {
            x: from.x + Math.cos(a) * d, y: from.y + Math.sin(a) * d, vx: -Math.cos(a) * d / t, vy: -Math.sin(a) * d / t,
            life: charge, size: 22, sizeEnd: 8, color: 0xc77dff, fadeIn: 0.4, follow: true,
        };
    });
    fx.one('glow', { ...from, life: charge * 1.4, size: 20, sizeEnd: width * 1.7, color: 0x9b3dff, fadeIn: 0.7 });

    later(charge, () => {
        if (targets.length) soundManager.play('fx_orb', 0.45);
        targets.forEach((target, i) => {
            const to = target.at;
            const bend = (i % 2 ? -1 : 1) * Math.min(160, Math.abs(to.y - from.y) * 0.45 + 30);
            const mid = { x: (from.x + to.x) / 2 + bend, y: (from.y + to.y) / 2 };
            let last = from;
            fx.actor('glow', fly, true, (s, k) => {
                const e = k * k * (1.6 - 0.6 * k); // slow, then fast
                const q = 1 - e;
                const p = { x: q * q * from.x + 2 * q * e * mid.x + e * e * to.x, y: q * q * from.y + 2 * q * e * mid.y + e * e * to.y };
                s.position.set(p.x, p.y);
                s.tint = 0xe0b3ff;
                s.scale.set((width * (0.85 + 0.15 * Math.sin(k * 40))) / s.texture.width);
                s.alpha = 1;
                if (k > 0) for (let j = 0; j < 2; j++) {
                    const f = Math.random();
                    fx.one('glow', {
                        x: last.x + (p.x - last.x) * f + rand(-5, 5), y: last.y + (p.y - last.y) * f + rand(-5, 5),
                        vx: rand(-25, 25), vy: rand(-25, 25), life: rand(220, 480), size: width * rand(0.2, 0.42), sizeEnd: 4, alpha: 0.6,
                        color: Math.random() < 0.25 ? 0x55e07a : 0x8a2be2,
                    });
                }
                last = p;
            });
        });
        // Not tied to the picture: the hit happens even without WebGL
        later(fly, () => targets.forEach(({ at: to, onHit }) => {
            flash(to, 170, 0xb45cff, 320);
            fx.one('ring', { ...to, life: 480, size: 30, sizeEnd: 230, color: 0xb45cff });
            sparks(to, 36, [0xd9a6ff, 0x9b3dff, 0x55e07a], 420, 500);
            fx.emit('smoke', 12, () => ({
                x: to.x + rand(-30, 30), y: to.y + rand(-15, 25), vx: rand(-40, 40), vy: rand(-60, 10), drag: 1,
                life: rand(600, 1100), size: 30, sizeEnd: 100, color: 0x5b1d9c, alpha: 0.45, rotation: rand(0, 6), light: false,
            }));
            soundManager.play('fx_orb_hit', 0.55);
            onHit();
        }));
    });
}

/** Province: held up in turning rays of gold… */
function provinceRays(at: Point, width: number, ms: number) {
    [1, -1].forEach(dir => fx.actor('rays', ms, true, (s, k) => {
        s.position.set(at.x, at.y);
        s.tint = dir > 0 ? 0xffd45e : 0xff9d2e;
        s.scale.set((width * (dir > 0 ? 4.4 : 3.4) * (0.55 + 0.45 * Math.min(1, k * 3))) / s.texture.width);
        s.rotation = dir * k * 0.9;
        s.alpha = Math.min(1, k * 4) * Math.min(1, (1 - k) * 5) * 0.75;
    }));
    fx.one('glow', { ...at, life: ms, size: width * 1.5, sizeEnd: width * 3.4, color: 0xffb52e, alpha: 0.9, fadeIn: 0.3 });
    fx.emit('glow', 46, () => {
        const a = rand(0, Math.PI * 2);
        return {
            x: at.x + Math.cos(a) * width * rand(0.5, 1.1), y: at.y + Math.sin(a) * width * rand(0.6, 1.1),
            vx: Math.cos(a) * rand(10, 70), vy: Math.sin(a) * rand(10, 50) - 45, wait: rand(0, ms * 0.6),
            life: rand(500, 1000), size: rand(5, 13), sizeEnd: 2, color: 0xffe28a, fadeIn: 0.2,
        };
    });
}

/** …then dropped on the pile in a shower of gold */
function provinceImpact({ at, width }: ImpactContext) {
    soundManager.play('fx_gold_hit', 0.6);
    soundManager.play('province', 0.45);
    flash(at, width * 4, 0xffc53d, 380);
    flash(at, width * 1.5, 0xffffff, 180);
    fx.one('ring', { ...at, life: 700, size: 40, sizeEnd: width * 6.5, color: 0xffd45e });
    sparks(at, 95, [0xfff6d0, 0xffd45e, 0xffa81f], 900, 1000);
}

/** The cards with a staging of their own (the others keep the plain animations) */
export const RECIPES: Record<string, Recipe> = {
    smithy: { on: 'play', glow: '#ff9a3d', timing: { lift: 280, hold: 90, slam: 130 }, onImpact: hammerStrikes, shake: 5 },
    witch: { on: 'play', glow: '#a855f7', timing: { lift: 300, hold: 110, slam: 130 }, onImpact: witchSpell, hitAfter: CHARGE_MS + ORB_MS, shake: 5 },
    province: { on: 'gain', glow: '#ffd54a', timing: { lift: 430, hold: 620, slam: 190 }, onHold: provinceRays, onImpact: provinceImpact, shake: 8 },
};

export const recipeFor = (cardId: string, on: Recipe['on']): Recipe | undefined => {
    const r = Object.hasOwn(RECIPES, cardId) ? RECIPES[cardId] : undefined;
    return r?.on === on ? r : undefined;
};

/** Cards played one after the other: the staging gets shorter, down to half */
export function paceFor(sinceLastMs: number): number {
    return sinceLastMs < 900 ? 0.5 : sinceLastMs < 2200 ? 0.75 : 1;
}

let lastHeroAt = -Infinity;
/** The pace for a card shown now; `start` counts it as the last one shown */
export function currentPace(start = false): number {
    const now = performance.now();
    const pace = paceFor(now - lastHeroAt);
    if (start) lastHeroAt = now;
    return pace;
}

/** When the card lands, and when its targets are hit, in ms from the start */
export function schedule(r: Recipe, pace: number) {
    const { lift, hold, slam } = r.timing;
    const t = { lift: lift * pace, hold: hold * pace, slam: slam * pace };
    const impact = t.lift + t.hold + t.slam;
    return { ...t, impact, hit: impact + (r.hitAfter ?? 0) * pace };
}
