/**
 * The place behind the table, alive: one shader over a painted picture that never moves nor bends, as in a
 * fixed shot. Only what moves in the real world does: flames and the light they throw, water, mist,
 * embers. What is touched answers.
 * Its flames are pointed out by hand in fx/scenes.ts: walls lit by a fire look too much like fire.
 */
export interface SceneLight { x: number; y: number; /** Half height of the flame, share of the picture's height */ size: number; big: boolean }
export interface SceneLife {
    /** 0..1: how much of each */
    mist?: number; rays?: number; embers?: number;
}
export interface SceneSource {
    image: string;
    life: SceneLife;
    lights?: SceneLight[];
    /** Its waters: outlines in the picture, x and y one after the other (0..1) */
    water?: number[][];
    /** Its open sky, outlined the same way: the clouds drift across it */
    sky?: number[][];
    /** Filmed fire on black, for the great fires */
    fire?: string;
}
export type SceneEvent = 'flare' | 'gust' | 'dark' | 'glory' | 'wave';
export type Touched = 'fire' | 'candle-out' | 'candle-lit' | 'water' | 'air';

const MAX_LIGHTS = 10, MAX_RIPPLES = 5;

const VERT = `#version 300 es
in vec2 p; out vec2 uv;
void main() { uv = vec2(p.x, 1. - p.y); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

const FRAG = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D img, fire, pool;
uniform vec4 crop;           // part of the picture that is seen: offset, size
uniform float t, ratio, own; // seconds, shape of the canvas, shape of the picture
uniform vec4 has;            // light of the day, fire film, top of the water, number of lights
uniform vec4 lifeA;          // -, -, mist, rays
uniform vec4 lifeB;          // -, embers, -, night
uniform vec4 mood;           // flare, gust, dark, glory
uniform vec4 L[${MAX_LIGHTS}];  // x, y, size, 0 candle / 1 great fire
uniform float on[${MAX_LIGHTS}];
uniform vec4 R[${MAX_RIPPLES}]; // x, y, age, strength

float hash(vec2 q) { q = fract(q * vec2(123.34, 456.21)); q += dot(q, q + 45.32); return fract(q.x * q.y); }
float noise(vec2 q) {
    vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 q) { return noise(q) * .5 + noise(q * 2.1 + 7.) * .3 + noise(q * 4.3 + 3.) * .2; }
vec3 soft(vec2 q) { return textureLod(img, clamp(q, 0., 1.), 4.5).rgb; }
float grey(vec3 c) { return dot(c, vec3(.3, .59, .11)); }
float specks(vec2 q, float cells, vec2 speed, float size, float many, float seed) {
    q = q * vec2(ratio, 1.) * cells + speed * t;
    vec2 id = floor(q), f = fract(q) - .5;
    float h = hash(id + seed);
    if (h > many) return 0.;
    vec2 c = vec2(hash(id + seed + 1.7), hash(id + seed + 9.1)) * .6 - .3;
    c.x += sin(t * (1. + h * 2.) + h * 40.) * .15;
    return smoothstep(size, size * .1, length(f - c)) * (.55 + .45 * sin(t * (2. + 5. * h) + h * 60.));
}

void main() {
    vec2 q = crop.xy + uv * crop.zw;

    vec3 s = soft(q);
    int n = int(has.w);
    // Hot air over the great fires
    vec2 w = vec2(0.);
    for (int i = 0; i < n; i++) if (L[i].w > .5) {
        vec2 v = (q - L[i].xy) * vec2(own, 1.) / L[i].z;
        float hot = smoothstep(1.5, .2, abs(v.x)) * smoothstep(-4., -.5, v.y) * smoothstep(1., .2, v.y) * on[i];
        w += hot * (vec2(noise(q * vec2(46., 24.) + vec2(0., t * 2.6)), noise(q * vec2(40., 22.) + vec2(9., t * 2.2))) - .5) * .0045 * (1. + mood.x);
    } else {
        // A painted candle flame sways and stretches from its wick
        vec2 v = (q - L[i].xy) * vec2(own, 1.) / L[i].z;
        float k = float(i) * 7.3, near = smoothstep(2.2, .7, length(v * vec2(1.2, .8))) * clamp(.75 - v.y * .5, 0., 1.4) * on[i];
        float sway = noise(vec2(t * 1.7, k)) * .7 + noise(vec2(t * 5.3, k + 5.)) * .3 - .5;
        w += near * L[i].z * vec2(sway * (.75 + mood.y * 1.8) / own, (noise(vec2(t * 3.1, k + 9.)) - .5) * .55);
    }
    // Water: ripples flatter and slower far away
    float wet = texture(pool, q).r, near_ = clamp((q.y - has.z) / (1. - has.z), 0., 1.);
    float fine = mix(260., 64., sqrt(near_));
    w += wet * vec2(noise(vec2(q.x * 14. + t * .25, q.y * fine - t * 1.1)) - .5, (noise(vec2(q.x * 22. - t * .3, q.y * fine * .8 - t * .9)) - .5) * .8) * mix(.0016, .0062, near_) * (1. + mood.y);
    float ring = 0.;
    for (int i = 0; i < ${MAX_RIPPLES}; i++) if (R[i].w > 0.) {
        vec2 v = (q - R[i].xy) * vec2(own, 2.6);
        float r = length(v), wave = sin((r - R[i].z * .16) * 120.) * exp(-pow((r - R[i].z * .16) * 16., 2.)) * exp(-R[i].z * 1.1) * R[i].w;
        w += normalize(v + 1e-5) * wave * .006 * wet;
        ring += wave * wet;
    }
    vec3 c = texture(img, clamp(q + w, 0., 1.)).rgb;
    // Clouds: two drifting copies of the sky, each faded out while it jumps back; what is not sky stays put
    float sky = texture(pool, q).g;
    if (sky > .01) {
        vec2 a = vec2(fract(t * .055), 0.), b = vec2(fract(t * .055 + .5), 0.);
        vec2 qa = q - (a - vec2(.5, 0.)) * .02, qb = q - (b - vec2(.5, 0.)) * .02;
        vec3 ca = mix(c, texture(img, clamp(qa, 0., 1.)).rgb, texture(pool, qa).g), cb = mix(c, texture(img, clamp(qb, 0., 1.)).rgb, texture(pool, qb).g);
        c = mix(c, mix(ca, cb, smoothstep(0., 1., abs(a.x * 2. - 1.))), sky);
    }

    // Light: the place goes darker, its flames give it back
    float dark = clamp(lifeB.w + mood.z * .6, 0., 1.);
    vec3 glow = vec3(0.);
    for (int i = 0; i < n; i++) {
        vec2 v = (q - L[i].xy) * vec2(own, 1.);
        float r = length(v), k = float(i) * 7.3, big = L[i].w;
        float beat = noise(vec2(t * 3.2, k)) * .6 + noise(vec2(t * 8.5, k + 3.)) * .4;
        float reach = big > .5 ? .5 : .13 + L[i].z * 2.;
        float lit = on[i] * (.62 + .62 * beat) * (1. + mood.x * (big > .5 ? .9 : .35));
        glow += vec3(1., .56, .22) * lit * exp(-r * r / (reach * reach)) * (big > .5 ? 1. : .62);
        // Blown out: only the wick is left
        vec2 e = v / (L[i].z * vec2(1.15, 1.7)) + vec2(0., .1);
        float out_ = (1. - on[i]) * smoothstep(1.7, .5, length(e));
        c = mix(c, min(c * .3, vec3(.12, .1, .1)) , out_);
        c *= 1. - (1. - on[i]) * .55 * exp(-r * r / (reach * reach * .5));
        // Filmed flames, over the painted ones
        if (big > .5 && has.y > .5) {
            vec2 f = vec2(v.x / (L[i].z * 2.7) + .5, (v.y - L[i].z) / (L[i].z * 2.9) + 1.);
            if (f.x > 0. && f.x < 1. && f.y > 0. && f.y < 1.) {
                // A small fire shows a smaller part of the film: its tongues keep their thickness
                float part = mix(.5, 1., smoothstep(.03, .1, L[i].z)), side = fract(k * .37) * (1. - part);
                vec3 m = texture(fire, vec2(f.x * part + side, 1. - (1. - f.y) * part)).rgb;
                // Wide at the logs, pointed at the top, with a ragged edge
                float half_ = mix(.1, .46, smoothstep(0., .75, f.y)) + (noise(vec2(f.x * 5. + k, f.y * 5. + t * 2.4)) - .5) * .16;
                float shape = smoothstep(half_, half_ * .45, abs(f.x - .5)) * smoothstep(.02, .4, f.y) * smoothstep(1., .82, f.y) * on[i];
                // The painted flame steps back behind the filmed one
                c = mix(c, vec3(.2, .055, .012) + c * vec3(.2, .1, .04), shape * smoothstep(.35, .8, c.r));
                m = (pow(m, vec3(1.15)) * 1.75 + vec3(.26, .075, .01) * smoothstep(.3, .95, f.y)) * (1. + .4 * mood.x) * shape;
                c = 1. - (1. - min(c, 1.)) * exp(-m * 1.25);
            }
        }
    }
    // (the painting already holds the light of its flames: only what beats is added)
    glow = glow / (1. + glow * .8);
    c *= mix(vec3(has.x), vec3(.2, .25, .42), dark) + glow * (.5 + dark * .45);
    c += glow * glow * .03;

    // Light on the water
    c += wet * smoothstep(.62, .95, noise(vec2(q.x * 26. + t * .3, q.y * fine * 1.3 - t * 1.2))) * smoothstep(.12, .7, grey(s)) * c * .4;
    c += ring * .1;
    // Mist, thicker far away and low
    float mist = smoothstep(.32, .85, fbm(vec2(q.x * 3.4 - t * .05 - mood.y * .3, q.y * 5. + t * .02))) * smoothstep(.15, .85, q.y) * (1.25 - q.y * .6) * lifeA.z;
    c = mix(c, vec3(.55, .6, .68) * (.22 + .6 * grey(s)) + glow * .12, mist * .6);
    // Sunbeams from the top
    float beam = smoothstep(.4, .95, noise(vec2((q.x + q.y * .55) * 9. - t * .05, t * .09))) * (1. - q.y * .8);
    c += beam * (lifeA.w * (1. - dark) * .3 + mood.w * .5) * vec3(1., .88, .62) * (.25 + grey(c));

    // In the air: embers over the fires
    float up = 0.;
    for (int i = 0; i < n; i++) if (L[i].w > .5) {
        vec2 v = (q - L[i].xy) * vec2(own, 1.);
        up = max(up, on[i] * smoothstep(.2 + mood.x * .2, 0., abs(v.x)) * smoothstep(.05, -.05, v.y) * smoothstep(-.62, -.1, v.y));
    }
    float e = specks(uv, 16., vec2(.3, 2.4), .07, .3 + mood.x * .5, 4.) + specks(uv, 26., vec2(-.5, 3.4), .08, .3 + mood.x * .5, 5.) * .7;
    c += e * up * lifeB.y * vec3(1.6, .75, .2);
    o = vec4(c, 1.);
}`;

const load = (src: string) => new Promise<HTMLImageElement>((ok, ko) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => ko(new Error(src));
    i.src = src;
});

export class SceneStage {
    /** The place shown now: the moods of the game reach it from anywhere */
    static current: SceneStage | null = null;

    private gl: WebGL2RenderingContext;
    private at: Record<string, WebGLUniformLocation | null> = {};
    private films: { video: HTMLVideoElement; tex: WebGLTexture; unit: number; ready: boolean }[] = [];
    private lights: (SceneLight & { on: number; wanted: number; back: number })[] = [];
    private ripples: { x: number; y: number; at: number; k: number }[] = [];
    private mood = { flare: 0, gust: 0, dark: 0, glory: 0 };
    private darkUntil = 0;
    private raf = 0;
    private last = 0;
    private slow = 0;
    private start = performance.now();
    private own = 16 / 9;
    private pool: { data: Uint8ClampedArray; w: number; h: number } | null = null;
    private waterTop = 0.99;
    private dead = false;
    /** 0 day, 1 night */
    night = 0;

    static async create(canvas: HTMLCanvasElement, source: SceneSource, light: boolean, onSlow: () => void): Promise<SceneStage> {
        return new SceneStage(canvas, source, light, onSlow, await load(source.image));
    }

    private constructor(private canvas: HTMLCanvasElement, private source: SceneSource, private light: boolean, private onSlow: () => void, img: HTMLImageElement) {
        const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
        if (!gl) throw new Error('WebGL2 absent');
        this.gl = gl;
        const program = gl.createProgram()!;
        for (const [type, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
            const sh = gl.createShader(type)!;
            gl.shaderSource(sh, code);
            gl.compileShader(sh);
            if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || 'shader');
            gl.attachShader(program, sh);
        }
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'programme');
        gl.useProgram(program);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
        const p = gl.getAttribLocation(program, 'p');
        gl.enableVertexAttribArray(p);
        gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
        for (const u of ['img', 'fire', 'pool', 'crop', 't', 'ratio', 'own', 'has', 'lifeA', 'lifeB', 'mood', 'L', 'on', 'R']) this.at[u] = gl.getUniformLocation(program, u);
        ['img', 'fire', 'pool'].forEach((u, i) => gl.uniform1i(this.at[u], i));

        this.own = img.naturalWidth / img.naturalHeight;
        this.texture(0, img, true);
        this.texture(1, null, false);

        // The waters (red) and the sky (green), drawn as a soft-edged mask
        const mask = document.createElement('canvas');
        const w = mask.width = 420, h = mask.height = Math.round(420 / this.own);
        const ctx = mask.getContext('2d', { willReadFrequently: true })!;
        ctx.fillRect(0, 0, w, h);
        ctx.filter = 'blur(1.5px)';
        ctx.fillStyle = '#f00';
        for (const outline of source.water ?? []) {
            ctx.beginPath();
            for (let i = 0; i < outline.length; i += 2) ctx.lineTo(outline[i] * w, outline[i + 1] * h);
            ctx.fill();
            this.waterTop = Math.min(this.waterTop, ...outline.filter((_, i) => i % 2));
        }
        ctx.filter = 'blur(3px)';
        ctx.fillStyle = '#0f0';
        for (const outline of source.sky ?? []) {
            ctx.beginPath();
            for (let i = 0; i < outline.length; i += 2) ctx.lineTo(outline[i] * w, outline[i + 1] * h);
            ctx.fill();
        }
        this.texture(2, mask, false);
        this.pool = { data: ctx.getImageData(0, 0, w, h).data, w, h };
        this.lights = (this.source.lights ?? []).slice(0, MAX_LIGHTS).map(l => ({ ...l, on: 1, wanted: 1, back: 0 }));
        if (source.fire && this.lights.some(l => l.big)) this.film(source.fire, 1);

        canvas.addEventListener('webglcontextlost', this.onLost);
        this.raf = requestAnimationFrame(this.frame);
        SceneStage.current = this;
        if (import.meta.env.DEV) (window as any).__scene = this;
    }

    private onLost = () => { this.canvas.style.opacity = '0'; this.dispose(); };

    private texture(unit: number, img: TexImageSource | null, mip: boolean): WebGLTexture {
        const gl = this.gl, tex = gl.createTexture()!;
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        if (img) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
        else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(3));
        if (mip) gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return tex;
    }

    private film(src: string, unit: number) {
        const video = document.createElement('video');
        Object.assign(video, { muted: true, loop: true, playsInline: true, preload: 'auto', src });
        const film = { video, tex: this.texture(unit, null, false), unit, ready: false };
        this.films.push(film);
        video.play().catch(() => undefined);
    }

    /** From the canvas to the picture */
    private crop(): [number, number, number, number] {
        const shape = this.canvas.width / this.canvas.height;
        return this.own > shape ? [(1 - shape / this.own) / 2, 0, shape / this.own, 1] : [0, (1 - this.own / shape) / 2, 1, this.own / shape];
    }
    private locate(clientX: number, clientY: number) {
        const r = this.canvas.getBoundingClientRect(), c = this.crop();
        const u = (clientX - r.left) / r.width, v = (clientY - r.top) / r.height;
        return { x: c[0] + u * c[2], y: c[1] + v * c[3] };
    }
    /** A flame under this point: its number, or -1 */
    flameAt(clientX: number, clientY: number): number {
        const p = this.locate(clientX, clientY);
        let best = -1, far = 1;
        this.lights.forEach((l, i) => {
            const d = Math.hypot((p.x - l.x) * this.own, p.y - l.y) / Math.max(0.035, l.size * 1.5);
            if (d < far) { far = d; best = i; }
        });
        return best;
    }

    touch(clientX: number, clientY: number): Touched {
        const i = this.flameAt(clientX, clientY), now = performance.now();
        if (i >= 0) {
            const l = this.lights[i];
            if (l.big) { this.mood.flare = 1.4; return 'fire'; }
            l.wanted = l.wanted ? 0 : 1;
            l.back = 0;
            return l.wanted ? 'candle-lit' : 'candle-out';
        }
        const p = this.locate(clientX, clientY);
        if (this.pool) {
            const { data, w, h } = this.pool;
            if (data[(Math.min(h - 1, (p.y * h) | 0) * w + Math.min(w - 1, (p.x * w) | 0)) * 4] > 128) {
                this.ripples = [...this.ripples, { ...p, at: now, k: 1 }].slice(-MAX_RIPPLES);
                return 'water';
            }
        }
        this.mood.gust = Math.max(this.mood.gust, 0.6);
        return 'air';
    }

    /** Where the fire of the place is on the screen, even when a panel hides it */
    get hearth(): { x: number; y: number } | null {
        const l = this.lights.find(one => one.big), r = this.canvas.getBoundingClientRect(), c = this.crop();
        return l ? { x: r.left + (l.x - c[0]) / c[2] * r.width, y: r.top + (l.y - c[1]) / c[3] * r.height } : null;
    }

    /** Candles blown out by hand */
    get candlesOut(): number { return this.lights.filter(l => !l.big && !l.wanted && !l.back).length; }

    /** What happens in the game is felt in the room */
    feel(event: SceneEvent) {
        const now = performance.now();
        if (event === 'flare') this.mood.flare = 1.2;
        else if (event === 'gust') this.mood.gust = 1;
        else if (event === 'glory') this.mood.glory = 1;
        else if (event === 'wave') this.ripples = Array.from({ length: 3 }, (_, i) => ({ x: 0.25 + Math.random() * 0.5, y: 0.7 + Math.random() * 0.25, at: now + i * 180, k: 1 }));
        else {
            // The candles go out, then light up again one by one
            this.darkUntil = now + 2600;
            this.lights.forEach((l, i) => { if (!l.big && l.wanted) { l.wanted = 0; l.back = now + 2600 + i * 350; } });
        }
    }

    private frame = (now: number) => {
        if (this.dead) return;
        this.raf = requestAnimationFrame(this.frame);
        const gap = now - this.last;
        if (document.hidden || gap < (this.light ? 48 : 30)) return;
        this.last = now;
        // A computer that cannot keep up: the still picture is enough
        if (gap < 1000) this.slow = Math.max(0, this.slow + (gap > (this.light ? 95 : 65) ? gap : -gap));
        if (this.slow > 5000) { this.canvas.style.opacity = '0'; this.dispose(); this.onSlow(); return; }

        const gl = this.gl, dt = Math.min(0.1, gap / 1000), t = (now - this.start) / 1000 + 20;
        const sharp = this.light ? 0.75 : Math.min(1.25, window.devicePixelRatio || 1);
        const w = Math.round(Math.min(this.light ? 720 : 1920, this.canvas.offsetWidth * sharp)), h = Math.round(w * this.canvas.offsetHeight / Math.max(1, this.canvas.offsetWidth));
        if (!w || !h) return;
        if (Math.abs(this.canvas.width - w) > 2 || Math.abs(this.canvas.height - h) > 2) { this.canvas.width = w; this.canvas.height = h; }
        gl.viewport(0, 0, w, h);

        for (const f of this.films) if (f.video.readyState >= 2) {
            gl.activeTexture(gl.TEXTURE0 + f.unit);
            gl.bindTexture(gl.TEXTURE_2D, f.tex);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, f.video);
            f.ready = true;
        }
        const m = this.mood, ease = (v: number, rate: number) => v * Math.exp(-dt * rate);
        m.flare = ease(m.flare, 1.1); m.gust = ease(m.gust, 0.8); m.glory = ease(m.glory, 0.7);
        m.dark += ((now < this.darkUntil ? 1 : 0) - m.dark) * Math.min(1, dt * 3);
        for (const l of this.lights) {
            if (l.back && now > l.back) { l.wanted = 1; l.back = 0; }
            l.on += (l.wanted - l.on) * Math.min(1, dt * 9);
        }
        const life = this.source.life, ready = (u: number) => (this.films.some(f => f.unit === u && f.ready) ? 1 : 0);
        const L = new Float32Array(MAX_LIGHTS * 4), on = new Float32Array(MAX_LIGHTS), R = new Float32Array(MAX_RIPPLES * 4);
        this.lights.forEach((l, i) => { L.set([l.x, l.y, l.size, l.big ? 1 : 0], i * 4); on[i] = l.on; });
        this.ripples = this.ripples.filter(r => now - r.at < 6000);
        this.ripples.forEach((r, i) => { if (now >= r.at) R.set([r.x, r.y, (now - r.at) / 1000, r.k], i * 4); });
        gl.uniform4f(this.at.crop, ...this.crop());
        gl.uniform1f(this.at.t, t);
        gl.uniform1f(this.at.ratio, w / h);
        gl.uniform1f(this.at.own, this.own);
        gl.uniform4f(this.at.has, this.lights.length ? 0.76 : 0.95, ready(1), this.waterTop, this.lights.length);
        gl.uniform4f(this.at.lifeA, 0, 0, life.mist ?? 0, life.rays ?? 0);
        gl.uniform4f(this.at.lifeB, 0, life.embers ?? 0, 0, this.night);
        gl.uniform4f(this.at.mood, m.flare, m.gust, m.dark, m.glory);
        gl.uniform4fv(this.at.L, L);
        gl.uniform1fv(this.at.on, on);
        gl.uniform4fv(this.at.R, R);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        this.canvas.style.opacity = '1';
    };

    dispose() {
        if (this.dead) return;
        this.dead = true;
        cancelAnimationFrame(this.raf);
        this.canvas.removeEventListener('webglcontextlost', this.onLost);
        for (const f of this.films) { f.video.pause(); f.video.removeAttribute('src'); f.video.load(); }
        this.gl.getExtension('WEBGL_lose_context')?.loseContext();
        if (SceneStage.current === this) SceneStage.current = null;
    }
}
