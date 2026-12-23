/**
 * The particle stage: one transparent WebGL canvas (PixiJS) over the board. It never catches a click and
 * draws only while something moves. Loaded on demand by fx.ts, never imported directly (PixiJS is big).
 */
import { Application, Sprite, Texture } from 'pixi.js';

export type Tex = 'glow' | 'spark' | 'smoke' | 'ring' | 'rays' | 'hammer'
    | 'slash' | 'leaf' | 'coin' | 'drop' | 'page' | 'star' | 'shard' | 'flame' | 'bubble' | 'chip';

export interface ParticleOptions {
    x: number; y: number;
    /** Speed (px/s), pull (px/s²: gravity is ay), and how fast the speed is lost (1/s) */
    vx?: number; vy?: number; ax?: number; ay?: number; drag?: number;
    /** Life in ms, before it a wait */
    life: number; wait?: number;
    /** Size in px, at birth and at death */
    size: number; sizeEnd?: number;
    color: number; alpha?: number;
    /** Part of the life spent appearing (0..1) */
    fadeIn?: number;
    rotation?: number; spin?: number;
    /** Turns over like a tossed coin or a falling leaf (turns/s) */
    flip?: number;
    /** The picture points where it goes (sparks) */
    follow?: boolean;
    /** Light (adds up) or matter (smoke, dust) */
    light?: boolean;
}

/** `born`: when it was asked for (performance.now) */
interface Particle extends ParticleOptions { sprite: Sprite; born: number; t: number }
interface Actor { sprite: Sprite; born: number; ms: number; update: (s: Sprite, k: number) => void }

const MAX_PARTICLES = 900;

function draw(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void): Texture {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    paint(canvas.getContext('2d')!);
    return Texture.from(canvas);
}

function radial(c: CanvasRenderingContext2D, x: number, y: number, r: number, stops: [number, number][]) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    for (const [at, a] of stops) g.addColorStop(at, `rgba(255,255,255,${a})`);
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
}

function makeTextures(): Record<Tex, Texture> {
    return {
        glow: draw(64, 64, c => radial(c, 32, 32, 32, [[0, 1], [0.25, 0.75], [0.6, 0.18], [1, 0]])),
        spark: draw(64, 16, c => {
            c.scale(1, 0.25);
            radial(c, 32, 32, 32, [[0, 1], [0.35, 0.9], [1, 0]]);
        }),
        smoke: draw(128, 128, c => {
            for (let i = 0; i < 14; i++) {
                const a = (i / 14) * Math.PI * 2, d = 12 + (i * 7) % 22;
                radial(c, 64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 26 + (i * 5) % 10, [[0, 0.22], [0.5, 0.12], [1, 0]]);
            }
        }),
        ring: draw(256, 256, c => radial(c, 128, 128, 128, [[0, 0], [0.8, 0], [0.915, 0.95], [0.94, 0.6], [1, 0]])),
        rays: draw(512, 512, c => {
            c.translate(256, 256);
            for (let i = 0; i < 16; i++) {
                const g = c.createLinearGradient(0, 0, 256, 0);
                g.addColorStop(0, 'rgba(255,255,255,0.75)');
                g.addColorStop(1, 'rgba(255,255,255,0)');
                c.fillStyle = g;
                const half = i % 2 ? 0.05 : 0.1;
                c.beginPath();
                c.moveTo(0, 0);
                c.lineTo(256, -256 * half); c.lineTo(256, 256 * half);
                c.fill();
                c.rotate((Math.PI * 2) / 16);
            }
        }),
        // The handle's end is on the right, the head on the left: it turns around the handle's end
        hammer: draw(320, 150, c => {
            const wood = c.createLinearGradient(0, 62, 0, 88);
            wood.addColorStop(0, '#a8713c'); wood.addColorStop(0.5, '#7a4a22'); wood.addColorStop(1, '#4a2a12');
            c.fillStyle = wood;
            c.beginPath(); c.roundRect(60, 63, 250, 24, 10); c.fill();
            c.fillStyle = '#3a2312';
            for (let i = 0; i < 5; i++) c.fillRect(236 + i * 13, 62, 6, 26);
            const iron = c.createLinearGradient(20, 0, 92, 0);
            iron.addColorStop(0, '#59616b'); iron.addColorStop(0.3, '#d5dce3'); iron.addColorStop(0.55, '#8a939d'); iron.addColorStop(1, '#3a4047');
            c.fillStyle = iron;
            c.beginPath(); c.roundRect(22, 12, 70, 126, 9); c.fill();
            c.fillStyle = 'rgba(0,0,0,0.28)';
            c.fillRect(22, 32, 70, 5); c.fillRect(22, 113, 70, 5);
            c.fillStyle = 'rgba(255,190,90,0.55)';
            c.fillRect(24, 131, 66, 6);
        }),
        // A blade's trail: thin at both ends, one sharp edge
        slash: draw(256, 64, c => {
            const g = c.createLinearGradient(0, 0, 256, 0);
            g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.7, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,255,255,0.2)');
            c.fillStyle = g;
            c.beginPath(); c.moveTo(0, 44); c.quadraticCurveTo(140, 4, 256, 32); c.quadraticCurveTo(140, 26, 0, 44); c.fill();
        }),
        leaf: draw(48, 32, c => {
            c.fillStyle = '#fff';
            c.beginPath(); c.moveTo(2, 16); c.quadraticCurveTo(22, -8, 46, 16); c.quadraticCurveTo(22, 40, 2, 16); c.fill();
            c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 2;
            c.beginPath(); c.moveTo(2, 16); c.lineTo(44, 16); c.stroke();
        }),
        coin: draw(64, 64, c => {
            const g = c.createLinearGradient(8, 4, 56, 60);
            g.addColorStop(0, '#fff3b0'); g.addColorStop(0.45, '#f2bf3a'); g.addColorStop(1, '#9a6410');
            c.fillStyle = g; c.beginPath(); c.arc(32, 32, 30, 0, 7); c.fill();
            c.strokeStyle = '#7d4f0c'; c.lineWidth = 3; c.beginPath(); c.arc(32, 32, 22, 0, 7); c.stroke();
            c.strokeStyle = '#ffeaa0'; c.lineWidth = 2; c.beginPath(); c.arc(32, 32, 28, 2.6, 5); c.stroke();
            c.fillStyle = '#8f5c10'; c.beginPath();
            c.moveTo(20, 40); c.lineTo(18, 24); c.lineTo(26, 31); c.lineTo(32, 20); c.lineTo(38, 31); c.lineTo(46, 24); c.lineTo(44, 40); c.fill();
        }),
        // Points to the right: with `follow` it flies tip first
        drop: draw(48, 24, c => {
            const g = c.createLinearGradient(0, 0, 48, 0);
            g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,1)');
            c.fillStyle = g;
            c.beginPath(); c.moveTo(0, 12); c.quadraticCurveTo(26, 0, 38, 2); c.arc(37, 12, 10, -1.57, 1.57); c.quadraticCurveTo(26, 24, 0, 12); c.fill();
        }),
        page: draw(48, 60, c => {
            c.fillStyle = '#fffaf0'; c.fillRect(2, 2, 44, 56);
            c.fillStyle = 'rgba(70,45,20,0.55)';
            for (let i = 0; i < 7; i++) c.fillRect(8, 10 + i * 7, i % 3 === 2 ? 20 : 32, 2);
        }),
        star: draw(64, 64, c => {
            radial(c, 32, 32, 18, [[0, 1], [1, 0]]);
            c.fillStyle = '#fff';
            c.beginPath();
            for (let i = 0; i < 8; i++) {
                const a = (i * Math.PI) / 4, r = i % 2 ? 5 : 31;
                c.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r);
            }
            c.fill();
        }),
        shard: draw(40, 24, c => {
            const g = c.createLinearGradient(0, 0, 40, 24);
            g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0.35)');
            c.fillStyle = g;
            c.beginPath(); c.moveTo(0, 14); c.lineTo(14, 1); c.lineTo(39, 9); c.lineTo(20, 23); c.fill();
        }),
        // A soft tongue of fire, wide at the bottom and pointed at the top
        flame: draw(64, 96, c => {
            for (let i = 0; i < 9; i++) {
                const k = i / 8, w = 26 * (1 - k * 0.75), top = 4 + k * 30;
                c.fillStyle = `rgba(255,255,255,${0.07 + k * 0.1})`;
                c.beginPath(); c.moveTo(36, top);
                c.bezierCurveTo(38 + w * 0.4, 40, 32 + w * 1.25, 62, 32 + w * 0.7, 80);
                c.quadraticCurveTo(32, 94 - k * 8, 32 - w * 0.7, 80);
                c.bezierCurveTo(32 - w * 1.25, 60, 30 - w * 0.1, 44, 36, top);
                c.fill();
            }
        }),
        bubble: draw(48, 48, c => {
            radial(c, 24, 24, 23, [[0, 0.08], [0.75, 0.2], [0.92, 0.9], [1, 0]]);
            radial(c, 16, 15, 6, [[0, 1], [1, 0]]);
        }),
        chip: draw(48, 14, c => {
            c.fillStyle = '#fff';
            c.beginPath(); c.moveTo(0, 8); c.lineTo(9, 1); c.lineTo(44, 3); c.lineTo(48, 9); c.lineTo(30, 13); c.fill();
            c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(6, 8, 36, 2);
        }),
    };
}

export class FxStage {
    private particles: Particle[] = [];
    private actors: Actor[] = [];
    private pool: Sprite[] = [];
    private running = false;

    private constructor(private app: Application, private textures: Record<Tex, Texture>) {}

    static async create(phone: boolean): Promise<FxStage> {
        const app = new Application();
        await app.init({
            backgroundAlpha: 0,
            resizeTo: window,
            autoStart: false,
            sharedTicker: false,
            preference: 'webgl',
            antialias: false,
            autoDensity: true,
            resolution: Math.min(window.devicePixelRatio || 1, phone ? 1 : 1.5),
        });
        app.canvas.className = 'fx-canvas';
        app.canvas.setAttribute('aria-hidden', 'true');
        document.body.appendChild(app.canvas);
        const stage = new FxStage(app, makeTextures());
        app.ticker.add(() => stage.tick(performance.now()));
        return stage;
    }

    destroy() {
        this.app.destroy({ removeView: true }, { children: true });
    }

    private take(tex: Tex, light: boolean): Sprite {
        const s = this.pool.pop() ?? new Sprite();
        s.texture = this.textures[tex];
        s.anchor.set(0.5);
        s.blendMode = light ? 'add' : 'normal';
        s.rotation = 0;
        s.tint = 0xffffff;
        s.scale.set(1);
        s.visible = true;
        this.app.stage.addChild(s);
        return s;
    }

    private give(s: Sprite) {
        this.app.stage.removeChild(s);
        this.pool.push(s);
    }

    private start() {
        if (this.running) return;
        this.running = true;
        this.app.start();
    }

    particle(tex: Tex, o: ParticleOptions) {
        if (this.particles.length >= MAX_PARTICLES) return;
        const sprite = this.take(tex, o.light !== false);
        sprite.tint = o.color;
        sprite.visible = false;
        this.particles.push({ ...o, sprite, born: performance.now(), t: 0 });
        this.start();
    }

    /** A picture moved by hand: `update` gets it with its progress (0..1) */
    actor(tex: Tex, ms: number, light: boolean, update: Actor['update']) {
        const sprite = this.take(tex, light);
        update(sprite, 0);
        this.actors.push({ sprite, born: performance.now(), ms, update });
        this.start();
    }

    /**
     * Everything follows the real time since it was asked for: after slow frames, or a page that was not
     * drawn for a while, the pictures are still with the sounds and the hits (timers), and old ones are gone.
     */
    private tick(now: number) {
        // Emitting from an actor adds particles: actors first
        this.actors = this.actors.filter(a => {
            const k = Math.min(1, (now - a.born) / a.ms);
            a.update(a.sprite, k);
            if (k < 1) return true;
            this.give(a.sprite);
            return false;
        });
        this.particles = this.particles.filter(p => {
            const t = now - p.born - (p.wait ?? 0);
            if (t < 0) return true;
            const dt = (t - p.t) / 1000;
            p.t = t;
            const k = p.t / p.life;
            if (k >= 1) { this.give(p.sprite); return false; }
            const keep = Math.max(0, 1 - (p.drag ?? 0) * dt);
            p.vx = ((p.vx ?? 0) + (p.ax ?? 0) * dt) * keep;
            p.vy = ((p.vy ?? 0) + (p.ay ?? 0) * dt) * keep;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            const s = p.sprite;
            s.visible = true;
            s.position.set(p.x, p.y);
            s.rotation = p.follow ? Math.atan2(p.vy, p.vx) : (p.rotation ?? 0) + (p.spin ?? 0) * (p.t / 1000);
            const scale = (p.size + ((p.sizeEnd ?? 0) - p.size) * k) / s.texture.width;
            s.scale.set(scale * (p.flip ? Math.cos(p.flip * Math.PI * 2 * (p.t / 1000)) : 1), scale);
            const fadeIn = p.fadeIn ?? 0;
            s.alpha = (p.alpha ?? 1) * (k < fadeIn ? k / fadeIn : 1 - (k - fadeIn) / (1 - fadeIn));
            return true;
        });
        if (!this.particles.length && !this.actors.length) {
            // This last frame is drawn empty, then the canvas sleeps
            this.running = false;
            this.app.render();
            this.app.stop();
        }
    }
}
