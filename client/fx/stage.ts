/**
 * The particle stage: one transparent WebGL canvas (PixiJS) over the board. It never catches a click and
 * draws only while something moves. Loaded on demand by fx.ts, never imported directly (PixiJS is big).
 */
import { Application, Sprite, Texture } from 'pixi.js';

export type Tex = 'glow' | 'spark' | 'smoke' | 'ring' | 'rays' | 'hammer';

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
        ring: draw(256, 256, c => radial(c, 128, 128, 128, [[0, 0], [0.7, 0], [0.86, 0.9], [0.92, 0.5], [1, 0]])),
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
            s.scale.set((p.size + ((p.sizeEnd ?? 0) - p.size) * k) / s.texture.width);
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
