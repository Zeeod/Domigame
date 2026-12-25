/**
 * The staging of the signature cards. A card shown this way is lifted big in front of the board, then
 * slammed where it goes (HeroCard in AnimationDirector); `onImpact` runs at that moment.
 * Positions are in screen pixels.
 */
import { soundManager } from '../managers/SoundManager';
import { fx, rand } from './fx';
import { dust, flash, hitEffect, projectile, sparks, themeEffect, type Point } from './effects';
import { isBigPlay, soundFor, themeFor, THEME_COLOR, type Theme } from './themes';
import { CardRegistry } from '../../shared/cards';
import { THROW, WITCH } from '../../shared/rythme';
import { filmOf, type Film } from './films';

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
    /** The card is held up while its little film plays */
    film?: Film;
}

// ------------------------------------------------------------------------------------ building blocks

/** Dust pushed sideways from under the card, and a ring of light */
export function slamDust(at: Point, width: number, color: number) {
    dust(at, width, 26);
    fx.one('ring', { x: at.x, y: at.y, life: 420, size: width * 0.7, sizeEnd: width * 3.4, color, alpha: 0.75 });
}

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

const ORB_MS = WITCH.orb;
const CHARGE_MS = WITCH.charge;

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

// ------------------------------------------------------------------------------------ the other big cards

const THROW_AFTER = THROW.after;
const THROW_MS = THROW.flight;
/** Worlds whose attacks are spells; the others strike with a weapon */
const SPELLS = new Set<Theme>(['magic', 'dark', 'ghost', 'holy', 'brew', 'ice', 'fire']);

/** Any attack or expensive card: its world bursts out on the table, then an attack flies to each opponent */
function bigPlay(cardId: string): Recipe {
    const theme = themeFor(cardId);
    const spell = SPELLS.has(theme);
    const attack = !!CardRegistry.get(cardId)?.types?.includes('ATTACK');
    return {
        on: 'play',
        glow: `#${THEME_COLOR[theme].toString(16).padStart(6, '0')}`,
        timing: { lift: 230, hold: 110, slam: 120 },
        hitAfter: attack ? THROW_AFTER + THROW_MS : 0,
        shake: attack || theme === 'siege' ? 5 : 3,
        onImpact({ at, width, targets, pace, later }) {
            themeEffect(theme, at, width, 1.5);
            soundManager.playWorld(soundFor(cardId), 0.5);
            if (!targets.length) return;
            later(THROW_AFTER * pace, () => {
                if (spell) soundManager.play('fx_orb', 0.4);
                targets.forEach((t, i) => projectile(theme, at, t.at, width, THROW_MS * pace, i % 2 ? -1 : 1));
            });
            later((THROW_AFTER + THROW_MS) * pace, () => {
                soundManager.play(spell ? 'fx_orb_hit' : 'attack', 0.5);
                targets.forEach(t => { hitEffect(theme, t.at); t.onHit(); });
            });
        },
    };
}

/** The cards with a staging of their own */
export const RECIPES: Record<string, Recipe> = {
    smithy: { on: 'play', glow: '#ff9a3d', timing: { lift: 240, hold: 100, slam: 120 }, onImpact: hammerStrikes, shake: 5 },
    witch: { on: 'play', glow: '#a855f7', timing: { lift: 250, hold: 120, slam: 120 }, onImpact: witchSpell, hitAfter: CHARGE_MS + ORB_MS, shake: 5 },
    province: { on: 'gain', glow: '#ffd54a', timing: { lift: 430, hold: 620, slam: 190 }, onHold: provinceRays, onImpact: provinceImpact, shake: 8 },
    colony: { on: 'gain', glow: '#ffd54a', timing: { lift: 430, hold: 620, slam: 190 }, onHold: provinceRays, onImpact: provinceImpact, shake: 8 },
};

/** A card with its little film: it moves while it is held up. The film shows the blow, so the drawn one is left out */
function filmed(cardId: string, film: Film, r?: Recipe): Recipe {
    const color = THEME_COLOR[themeFor(cardId)];
    return {
        on: 'play',
        glow: r?.glow ?? `#${color.toString(16).padStart(6, '0')}`,
        timing: { lift: 240, hold: film.ms, slam: 120 },
        shake: 3,
        film,
        // An attack still throws its spell at the others
        hitAfter: r?.hitAfter,
        onImpact: r?.hitAfter ? r.onImpact : () => undefined,
    };
}

export const recipeFor = (cardId: string, on: Recipe['on']): Recipe | undefined => {
    const r = Object.hasOwn(RECIPES, cardId) ? RECIPES[cardId] : on === 'play' && isBigPlay(cardId) ? bigPlay(cardId) : undefined;
    const film = on === 'play' ? filmOf(cardId) : undefined;
    if (film) return filmed(cardId, film, r?.on === 'play' ? r : undefined);
    return r?.on === on ? r : undefined;
};

/** Cards played one after the other: the staging gets shorter, down to half */
export function paceFor(sinceLastMs: number): number {
    return sinceLastMs < 900 ? 0.5 : sinceLastMs < 2200 ? 0.75 : 1;
}

let lastHeroAt = -Infinity, lastPace = 1;
/** The pace for a card shown now; `start` counts it as the last one shown */
export function currentPace(start = false): number {
    const now = performance.now();
    // Asked again for the card that has just started (the cards it draws wait for its landing)
    if (!start && now - lastHeroAt < 60) return lastPace;
    const pace = paceFor(now - lastHeroAt);
    if (start) { lastHeroAt = now; lastPace = pace; }
    return pace;
}

/** Two blows when there is time to look, one when cards follow one another */
export const filmLoops = (pace: number): number => (pace < 1 ? 1 : 2);

/**
 * When the card lands, and when its targets are hit, in ms from the start. `felt`: when what it gives comes, at
 * the first blow of its film without waiting for the end, or else when it lands
 */
export function schedule(r: Recipe, pace: number) {
    const { lift, slam } = r.timing;
    const hold = r.timing.hold * (r.film ? filmLoops(pace) : 1);
    const t = { lift: lift * pace, hold: hold * pace, slam: slam * pace };
    const impact = t.lift + t.hold + t.slam;
    const felt = r.film?.hits.length ? t.lift + r.film.hits[0] * pace : impact;
    return { ...t, impact, felt, hit: impact + (r.hitAfter ?? 0) * pace };
}
