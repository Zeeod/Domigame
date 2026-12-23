/**
 * What is seen when a card lands on the table, one effect per world (client/fx/themes.ts).
 * All are under a second and leave from the edges of the card, so that its picture stays readable.
 * `power`: 1 for a card simply played, more when it was slammed.
 */
import { fx, rand } from './fx';
import type { Tex } from './stage';
import { THEME_COLOR, type Theme } from './themes';

export interface Point { x: number; y: number }

// ------------------------------------------------------------------------------------ building blocks

export const flash = (at: Point, size: number, color: number, life = 260, alpha = 1) =>
    fx.one('glow', { ...at, life, size, sizeEnd: size * 1.5, color, alpha });

const ring = (at: Point, from: number, to: number, color: number, life = 480, alpha = 0.7) =>
    fx.one('ring', { ...at, life, size: from, sizeEnd: to, color, alpha });

export function sparks(at: Point, n: number, colors: number[], speed: number, gravity = 900) {
    fx.emit('spark', n, i => {
        const a = rand(-Math.PI, 0) + rand(-0.25, 0.25), v = rand(speed * 0.35, speed);
        return {
            x: at.x, y: at.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ay: gravity, drag: 0.7,
            life: rand(380, 900), size: rand(12, 30), sizeEnd: 4, color: colors[i % colors.length], follow: true,
        };
    });
}

/** Dust pushed sideways from under the card */
export function dust(at: Point, width: number, n: number, color = 0xb9a78c, alpha = 0.5) {
    const h = width * 1.4;
    fx.emit('smoke', n, i => {
        const side = i % 2 ? 1 : -1;
        return {
            x: at.x + side * rand(width * 0.2, width * 0.5), y: at.y + h * rand(0.3, 0.5),
            vx: side * rand(60, 260), vy: rand(-70, 10), drag: 3,
            life: rand(450, 850), size: rand(24, 46), sizeEnd: rand(80, 130),
            color, alpha, rotation: rand(0, 6), spin: rand(-1, 1), light: false,
        };
    });
}

/** A point on the edge of the card, and the way out from there */
function edge(at: Point, width: number) {
    const h = width * 1.4, t = rand(0, 2 * (width + h));
    const p = t < width ? [t - width / 2, -h / 2] : t < width + h ? [width / 2, t - width - h / 2]
        : t < 2 * width + h ? [width * 1.5 + h - t, h / 2] : [-width / 2, 1.5 * h + 2 * width - t];
    const d = Math.hypot(p[0], p[1]) || 1;
    return { x: at.x + p[0], y: at.y + p[1], ux: p[0] / d, uy: p[1] / d };
}

interface Scatter {
    speed: [number, number]; size: [number, number]; life: [number, number]; colors: number[];
    up?: number; gravity?: number; drag?: number; spin?: number; flip?: number; follow?: boolean; light?: boolean;
    grow?: number; alpha?: number; wait?: number; fadeIn?: number;
}
/** Things thrown out from the edges of the card */
function scatter(tex: Tex, at: Point, width: number, n: number, s: Scatter) {
    const k = width / 92;
    fx.emit(tex, n, i => {
        const e = edge(at, width), v = rand(...s.speed) * k, size = rand(...s.size) * k;
        return {
            x: e.x, y: e.y, vx: e.ux * v, vy: e.uy * v - (s.up ?? 0) * k, ay: (s.gravity ?? 0) * k, drag: s.drag ?? 1,
            life: rand(...s.life), wait: rand(0, s.wait ?? 0), size, sizeEnd: size * (s.grow ?? 0.6), color: s.colors[i % s.colors.length],
            alpha: s.alpha ?? 1, fadeIn: s.fadeIn ?? 0.05, rotation: rand(0, 6.28), spin: rand(-1, 1) * (s.spin ?? 0),
            flip: s.flip ? rand(0.5, 1) * s.flip : undefined, follow: s.follow, light: s.light ?? false,
        };
    });
}

/** Things rising from the bottom of the card */
function rise(tex: Tex, at: Point, width: number, n: number, s: Scatter) {
    const k = width / 92;
    fx.emit(tex, n, i => {
        const size = rand(...s.size) * k;
        return {
            x: at.x + rand(-0.55, 0.55) * width, y: at.y + rand(0.1, 0.7) * width, vx: rand(-18, 18) * k, vy: -rand(...s.speed) * k,
            ay: (s.gravity ?? 0) * k, drag: s.drag ?? 0.3, life: rand(...s.life), wait: rand(0, s.wait ?? 180), size, sizeEnd: size * (s.grow ?? 0.5),
            color: s.colors[i % s.colors.length], alpha: s.alpha ?? 1, fadeIn: s.fadeIn ?? 0.2, spin: rand(-1, 1) * (s.spin ?? 0),
            rotation: s.spin ? rand(0, 6.28) : 0, flip: s.flip ? rand(0.5, 1) * s.flip : undefined, light: s.light ?? true,
        };
    });
}

/** A blade passing over the card */
function slash(at: Point, width: number, angle: number, color: number, wait = 0, shift = 0) {
    const size = width * 2.3, px = -Math.sin(angle) * shift, py = Math.cos(angle) * shift;
    const life = 300 + wait;
    fx.actor('slash', life, true, (s, k) => {
        const t = Math.max(0, (k * life - wait) / 300), go = 1 - (1 - t) ** 3;
        s.position.set(at.x + px + Math.cos(angle) * size * (go - 0.8) * 0.45, at.y + py + Math.sin(angle) * size * (go - 0.8) * 0.45);
        s.rotation = angle;
        s.tint = color;
        s.scale.set(size / s.texture.width, (size * 0.9) / s.texture.width);
        s.alpha = t <= 0 ? 0 : Math.min(1, t * 8) * (1 - t) * 1.6;
    });
}

/** Rays of light turning behind the card */
function rays(at: Point, width: number, color: number, ms: number, alpha = 0.55) {
    fx.actor('rays', ms, true, (s, k) => {
        s.position.set(at.x, at.y);
        s.tint = color;
        s.scale.set((width * 3 * (0.6 + 0.4 * Math.min(1, k * 3))) / s.texture.width);
        s.rotation = k * 0.7;
        s.alpha = Math.min(1, k * 5) * (1 - k) * alpha;
    });
}

// ------------------------------------------------------------------------------------ the worlds

type Effect = (at: Point, w: number, power: number, color: number) => void;

const EFFECTS: Record<Theme, Effect> = {
    forge(at, w, p) {
        const low = { x: at.x, y: at.y + w * 0.45 };
        flash(low, w * 1.5, 0xffb347);
        sparks(low, 32 * p, [0xfff1c0, 0xffc04d, 0xff8a1f], 560);
        rise('glow', at, w, 12 * p, { speed: [40, 110], size: [5, 11], life: [600, 1100], colors: [0xff7a1a] });
    },
    steel(at, w, p) {
        slash(at, w, -0.65, 0xeaf4ff);
        slash(at, w, Math.PI + 0.65, 0xbcd6ff, 90);
        fx.emit('spark', 16 * p, i => ({
            x: at.x + rand(-6, 6), y: at.y + rand(-6, 6), vx: (i % 2 ? 1 : -1) * rand(120, 420), vy: rand(-320, 120), ay: 700, drag: 1,
            wait: 90, life: rand(260, 560), size: rand(12, 26), sizeEnd: 3, color: i % 3 ? 0xffffff : 0xffd9a0, follow: true,
        }));
    },
    fire(at, w, p) {
        flash({ x: at.x, y: at.y + w * 0.4 }, w * 1.9, 0xff5a1a, 420, 0.8);
        rise('flame', at, w, 24 * p, { speed: [70, 190], size: [20, 46], life: [340, 700], colors: [0xffc45c, 0xff7a1c, 0xff4310], alpha: 0.9, grow: 0.25 });
        rise('glow', at, w, 14 * p, { speed: [90, 210], size: [4, 9], life: [600, 1100], colors: [0xffa43d], wait: 260 });
    },
    siege(at, w, p) {
        flash(at, w * 2.6, 0xffa24d, 300);
        flash(at, w * 1.2, 0xffffff, 130);
        ring(at, w * 0.6, w * 3.6, 0xffc28a, 460);
        dust(at, w, 16 * p, 0x8d7b66, 0.55);
        scatter('shard', at, w, 16 * p, { speed: [160, 420], size: [8, 19], life: [450, 850], colors: [0x8c8174, 0x6d6256, 0xb09c86], up: 140, gravity: 950, spin: 9 });
    },
    sea(at, w, p) {
        ring({ x: at.x, y: at.y + w * 0.3 }, w * 0.8, w * 2.8, 0x8ed8ff, 700, 0.55);
        ring({ x: at.x, y: at.y + w * 0.3 }, w * 0.5, w * 2, 0xffffff, 520, 0.4);
        scatter('drop', at, w, 30 * p, { speed: [60, 190], size: [9, 22], life: [420, 800], colors: [0x9fe0ff, 0x4db8ff, 0xffffff], up: 170, gravity: 720, follow: true, light: true, drag: 0.4, alpha: 0.9 });
        rise('bubble', at, w, 8 * p, { speed: [30, 80], size: [7, 15], life: [600, 1000], colors: [0xcdf0ff], grow: 1.3 });
    },
    ride(at, w, p) {
        dust(at, w, 18 * p, 0xc9ad7f, 0.45);
        // Wind streaks passing by
        fx.emit('spark', 14 * p, () => ({
            x: at.x - w * rand(0.7, 1.6), y: at.y + rand(-0.7, 0.7) * w, vx: rand(420, 820), vy: rand(-14, 14), drag: 1.4,
            wait: rand(0, 160), life: rand(260, 480), size: rand(36, 84), sizeEnd: 20, color: 0xf3dfb5, alpha: 0.5, fadeIn: 0.3, follow: true,
        }));
    },
    nature(at, w, p) {
        fx.emit('leaf', 22 * p, i => {
            const e = edge(at, w), v = rand(60, 170);
            return {
                x: e.x, y: e.y, vx: e.ux * v - e.uy * 70, vy: e.uy * v + e.ux * 70 - 50, ay: 90, ax: rand(-60, 60), drag: 1.3,
                life: rand(700, 1250), size: rand(9, 18), sizeEnd: 8, color: [0x86c94a, 0x5da13a, 0xd6b13c, 0xc97a2e][i % 4],
                rotation: rand(0, 6), spin: rand(-4, 4), flip: rand(0.6, 1.5), light: false,
            };
        });
        rise('glow', at, w, 10 * p, { speed: [15, 50], size: [4, 9], life: [700, 1200], colors: [0xd9ff9a] });
    },
    village(at, w, p) {
        flash(at, w * 2, 0xffb45c, 520, 0.55);
        rise('glow', at, w, 16 * p, { speed: [30, 90], size: [7, 15], life: [700, 1200], colors: [0xffd28a, 0xffb454, 0xfff0c9], alpha: 0.9 });
        dust(at, w, 8 * p, 0xc9b28f, 0.3);
    },
    festive(at, w, p) {
        scatter('chip', at, w, 40 * p, { speed: [110, 330], size: [8, 15], life: [800, 1400], colors: [0xff5a7a, 0xffd23f, 0x4fc3ff, 0x7ee081, 0xc58bff], up: 190, gravity: 380, drag: 1.7, spin: 7, flip: 2.4 });
        flash(at, w * 1.8, 0xffd9f0, 320, 0.7);
    },
    build(at, w, p) {
        scatter('chip', at, w, 22 * p, { speed: [90, 280], size: [12, 26], life: [420, 800], colors: [0xc98d4c, 0xa86f35, 0xe6bd84], up: 130, gravity: 820, spin: 8 });
        dust(at, w, 12 * p, 0xd2b48a, 0.4);
    },
    stone(at, w, p) {
        dust(at, w, 18 * p, 0xa39b8e, 0.55);
        scatter('shard', at, w, 18 * p, { speed: [60, 230], size: [9, 22], life: [450, 850], colors: [0x9b9488, 0x77706a, 0xc2bbad], up: 110, gravity: 1050, spin: 6 });
    },
    scholar(at, w, p) {
        scatter('page', at, w, 11 * p, { speed: [70, 190], size: [15, 25], life: [750, 1250], colors: [0xffffff, 0xf3e3c0], up: 70, gravity: 80, drag: 1.7, spin: 2, flip: 1, grow: 0.85, alpha: 0.95 });
        rise('glow', at, w, 10 * p, { speed: [20, 60], size: [4, 8], life: [600, 1000], colors: [0xffe9b0] });
    },
    craft(at, w, p) {
        ring(at, w * 0.7, w * 2.1, 0xe5b95f, 420, 0.5);
        scatter('spark', at, w, 20 * p, { speed: [120, 300], size: [10, 20], life: [260, 520], colors: [0xffe2a0, 0xd8a24a], follow: true, light: true, gravity: 300 });
        scatter('star', at, w, 6 * p, { speed: [10, 40], size: [14, 24], life: [350, 650], colors: [0xfff0c4], light: true, wait: 200, fadeIn: 0.4 });
    },
    beast(at, w, p) {
        // Three claws
        [-1, 0, 1].forEach(i => slash(at, w, 1.05, i ? 0xff5a4d : 0xffb09a, 25 * (i + 1), i * w * 0.24));
        dust(at, w, 10 * p, 0x7a5a48, 0.45);
        flash(at, w * 1.7, 0xff3b2e, 300, 0.55);
    },
    ghost(at, w, p) {
        rise('smoke', at, w, 18 * p, { speed: [40, 120], size: [22, 40], life: [800, 1400], colors: [0x9fe8e0, 0xcfeeff, 0x6fb5c9], alpha: 0.32, grow: 2.6, spin: 0.8, fadeIn: 0.35 });
        rise('glow', at, w, 8 * p, { speed: [30, 80], size: [9, 18], life: [800, 1300], colors: [0xc9fff5], alpha: 0.7 });
    },
    shadow(at, w, p) {
        scatter('smoke', at, w, 22 * p, { speed: [20, 90], size: [30, 54], life: [600, 1050], colors: [0x1c1830, 0x322a4d], alpha: 0.6, grow: 2, spin: 0.8, drag: 1.6 });
        // The glint of a hidden blade
        slash(at, w, -0.35, 0xdcd6ff, 160);
    },
    royal(at, w, p) {
        rays(at, w, 0xffd45e, 850);
        ring(at, w * 0.7, w * 2.7, 0xffe08a, 560);
        scatter('star', at, w, 16 * p, { speed: [40, 150], size: [10, 23], life: [550, 1050], colors: [0xfff0b0, 0xffd45e], light: true, up: 40, gravity: 90, wait: 140, spin: 1.5 });
    },
    holy(at, w, p) {
        // A shaft of light falls on the card
        fx.actor('glow', 800, true, (s, k) => {
            s.position.set(at.x, at.y - w * 0.5);
            s.tint = 0xfff2c4;
            s.scale.set((w * (0.7 + 0.8 * Math.min(1, k * 4))) / s.texture.width, (w * 4.6) / s.texture.width);
            s.alpha = Math.min(1, k * 6) * (1 - k) * 0.75;
        });
        rise('glow', at, w, 18 * p, { speed: [25, 85], size: [4, 10], life: [700, 1250], colors: [0xffffff, 0xffeeb0] });
    },
    magic(at, w, p) {
        ring(at, w * 0.6, w * 2.5, 0x7cc7ff, 560);
        flash(at, w * 1.8, 0x5aa9ff, 380, 0.6);
        // Stars turning around the card
        fx.emit('star', 22 * p, i => {
            const a = (i / 22) * Math.PI * 2, d = w * rand(0.75, 1.05), v = rand(130, 220);
            return {
                x: at.x + Math.cos(a) * d, y: at.y + Math.sin(a) * d, vx: -Math.sin(a) * v, vy: Math.cos(a) * v,
                ax: -Math.cos(a) * 260, ay: -Math.sin(a) * 260, life: rand(450, 950), wait: i * 9, size: rand(10, 24), sizeEnd: 3,
                color: [0xbfe6ff, 0x7cc7ff, 0xe3c4ff][i % 3], spin: rand(-3, 3), fadeIn: 0.15,
            };
        });
    },
    dark(at, w, p) {
        rise('smoke', at, w, 18 * p, { speed: [40, 130], size: [26, 46], life: [700, 1300], colors: [0x7c2fd0, 0x4a1a8a, 0x2f8f4a], alpha: 0.42, grow: 2.4, spin: 0.8, light: false });
        ring(at, w * 2.6, w * 0.6, 0xa855f7, 420, 0.6);
        scatter('spark', at, w, 14 * p, { speed: [60, 180], size: [10, 22], life: [400, 800], colors: [0xc77dff, 0x55e07a], light: true, follow: true, up: 60 });
    },
    brew(at, w, p) {
        rise('bubble', at, w, 24 * p, { speed: [50, 150], size: [7, 20], life: [500, 1100], colors: [0x8df0ab, 0x5fe08a, 0xd9ffd9], grow: 1.25, wait: 300 });
        rise('smoke', at, w, 9 * p, { speed: [40, 90], size: [24, 40], life: [700, 1200], colors: [0x5fe08a], alpha: 0.25, grow: 2.4, spin: 0.6 });
    },
    gold(at, w, p) {
        const k = w / 92;
        fx.emit('coin', 9 * p, () => ({
            x: at.x + rand(-0.3, 0.3) * w, y: at.y - w * 0.2, vx: rand(-170, 170) * k, vy: rand(-430, -240) * k, ay: 1150 * k,
            life: rand(600, 850), wait: rand(0, 90), size: rand(13, 20) * k, sizeEnd: 12 * k, color: 0xffffff, flip: rand(1.6, 3.2), light: false,
        }));
        scatter('star', at, w, 8 * p, { speed: [10, 50], size: [12, 24], life: [320, 700], colors: [0xfff3c0], light: true, wait: 260, fadeIn: 0.4 });
        flash(at, w * 1.5, 0xffc53d, 320, 0.6);
    },
    ice(at, w, p) {
        ring(at, w * 0.6, w * 2.6, 0xd8f4ff, 480);
        scatter('shard', at, w, 20 * p, { speed: [90, 280], size: [9, 22], life: [420, 800], colors: [0xe8fbff, 0xa8e2ff], light: true, up: 70, gravity: 560, spin: 5 });
        rise('glow', at, w, 14 * p, { speed: [-40, -10], size: [4, 8], life: [800, 1300], colors: [0xffffff], drag: 0.2 });
    },
};

export const themeEffect = (theme: Theme, at: Point, width: number, power = 1) => EFFECTS[theme](at, width, power, THEME_COLOR[theme]);

/** The first image of a thrown attack; the others are balls of light */
const HEAD: Partial<Record<Theme, Tex>> = { steel: 'slash', ice: 'shard', gold: 'coin', scholar: 'page', build: 'chip', siege: 'flame', fire: 'flame' };

/** Something flies from `from` to `to`, leaving a trail. `side` bends the path one way or the other */
export function projectile(theme: Theme, from: Point, to: Point, width: number, ms: number, side: 1 | -1) {
    const color = THEME_COLOR[theme], tex = HEAD[theme] ?? 'glow';
    const bend = side * Math.min(130, Math.abs(to.y - from.y) * 0.35 + 20);
    const mid = { x: (from.x + to.x) / 2 + bend, y: (from.y + to.y) / 2 };
    let last = from;
    fx.actor(tex, ms, tex === 'glow' || tex === 'slash' || tex === 'flame', (s, k) => {
        const e = k * k * (1.6 - 0.6 * k), q = 1 - e; // slow, then fast
        const p = { x: q * q * from.x + 2 * q * e * mid.x + e * e * to.x, y: q * q * from.y + 2 * q * e * mid.y + e * e * to.y };
        s.position.set(p.x, p.y);
        s.tint = tex === 'coin' ? 0xffffff : color;
        s.rotation = tex === 'flame' ? Math.atan2(p.y - last.y, p.x - last.x) - Math.PI / 2 + Math.PI : tex === 'glow' ? 0
            : tex === 'slash' ? Math.atan2(to.y - from.y, to.x - from.x) : k * 14;
        s.scale.set((width * (tex === 'glow' ? 0.8 : tex === 'slash' ? 1.3 : 0.42)) / s.texture.width);
        if (k > 0) for (let j = 0; j < 2; j++) {
            const f = Math.random();
            fx.one('glow', {
                x: last.x + (p.x - last.x) * f + rand(-4, 4), y: last.y + (p.y - last.y) * f + rand(-4, 4), vx: rand(-20, 20), vy: rand(-20, 20),
                life: rand(180, 400), size: width * rand(0.16, 0.34), sizeEnd: 3, alpha: 0.5, color,
            });
        }
        last = p;
    });
}

/** An attack arrives on a player */
export function hitEffect(theme: Theme, at: Point) {
    const color = THEME_COLOR[theme];
    flash(at, 150, color, 300);
    ring(at, 30, 220, color);
    sparks(at, 26, [0xffffff, color], 420, 600);
}

/** A card joins a pile: a short glint */
export function gainGlint(at: Point, width: number) {
    fx.emit('star', 7, () => ({
        x: at.x + rand(-0.5, 0.5) * width, y: at.y + rand(-0.6, 0.6) * width, life: rand(300, 600), wait: rand(0, 200),
        size: rand(10, 22), sizeEnd: 3, color: 0xfff0c4, fadeIn: 0.4, spin: rand(-1, 1),
    }));
    ring(at, width * 0.7, width * 1.9, 0xffe3a0, 380, 0.45);
}

/** A trashed card burns away */
export function burn(at: Point, width: number) {
    EFFECTS.fire(at, width, 1, 0);
    fx.emit('chip', 12, () => ({
        x: at.x + rand(-0.4, 0.4) * width, y: at.y + rand(-0.3, 0.4) * width, vx: rand(-50, 50), vy: rand(-150, -50), drag: 0.6,
        life: rand(700, 1300), size: rand(5, 11), sizeEnd: 3, color: 0x2a221c, spin: rand(-5, 5), flip: rand(0.5, 1.5), alpha: 0.85, light: false,
    }));
}
