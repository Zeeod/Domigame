/**
 * Card pictures that live: the fire flickers, the water ripples, leaves sway, smoke drifts… and the
 * picture has some depth when it is tilted. Nothing is prepared card by card: a shader finds the
 * flames, the water and the leaves by their colour, and the world of the card (themes.ts) says how much
 * of each. One hidden WebGL canvas draws every living picture, copied to the small canvas of each card.
 */
import type { Theme } from './themes';
import { THEME_COLOR } from './themes';

/** Specks in the air */
const enum Motes { None, Embers, Snow, Dust, Bubbles, Stars, Leaves }

interface Life { heat?: number; water?: number; wind?: number; fog?: number; motes?: Motes; many?: number; rays?: number; glint?: number }

const LIFE: Record<Theme, Life> = {
    forge: { heat: 1, motes: Motes.Embers, many: 1 },
    fire: { heat: 1, motes: Motes.Embers, many: 1, fog: 0.15 },
    siege: { heat: 0.8, motes: Motes.Embers, many: 0.7, fog: 0.35 },
    steel: { heat: 0.4, wind: 0.5, motes: Motes.Dust, many: 0.5, glint: 0.5 },
    sea: { water: 1, wind: 0.3, heat: 0.3, motes: Motes.Stars, many: 0.5 },
    ride: { wind: 1, motes: Motes.Dust, many: 1, heat: 0.3 },
    nature: { wind: 1, water: 0.6, motes: Motes.Leaves, many: 0.7, rays: 0.4 },
    village: { heat: 0.8, wind: 0.6, water: 0.5, motes: Motes.Dust, many: 0.6, rays: 0.35 },
    festive: { heat: 0.8, motes: Motes.Stars, many: 1, wind: 0.4 },
    build: { heat: 0.5, wind: 0.4, motes: Motes.Dust, many: 1, rays: 0.4 },
    stone: { heat: 0.4, water: 0.4, wind: 0.4, motes: Motes.Dust, many: 0.7, fog: 0.15 },
    scholar: { heat: 0.8, motes: Motes.Dust, many: 1, rays: 0.7 },
    craft: { heat: 0.7, motes: Motes.Dust, many: 0.8, rays: 0.4 },
    beast: { wind: 0.8, fog: 0.25, heat: 0.4, motes: Motes.Dust, many: 0.4 },
    ghost: { fog: 0.8, motes: Motes.Snow, many: 0.4, heat: 0.4 },
    shadow: { fog: 0.6, heat: 0.6 },
    royal: { heat: 0.6, motes: Motes.Dust, many: 0.6, rays: 0.6, glint: 0.5 },
    holy: { heat: 0.6, motes: Motes.Dust, many: 1, rays: 1 },
    magic: { heat: 0.4, motes: Motes.Stars, many: 1, fog: 0.25 },
    dark: { heat: 0.7, fog: 0.7, motes: Motes.Embers, many: 0.3 },
    brew: { heat: 0.7, fog: 0.55, motes: Motes.Bubbles, many: 0.8 },
    gold: { heat: 0.3, glint: 1, motes: Motes.Stars, many: 0.7 },
    ice: { water: 0.5, fog: 0.3, motes: Motes.Snow, many: 1, glint: 0.3 },
};

const VERT = `#version 300 es
in vec2 p; out vec2 uv;
void main() { uv = vec2(p.x, 1. - p.y); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

const FRAG = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D img;
uniform vec4 crop;      // offset, size of the part of the picture that is seen
uniform float t, ratio;
uniform vec2 tilt;
uniform vec4 a;         // heat, water, wind, fog
uniform vec4 b;         // motes: kind, number; rays, glint
uniform vec3 tint;

float hash(vec2 q) { q = fract(q * vec2(123.34, 456.21)); q += dot(q, q + 45.32); return fract(q.x * q.y); }
float noise(vec2 q) {
    vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 q) { return noise(q) * .55 + noise(q * 2.1 + 7.) * .3 + noise(q * 4.3 + 3.) * .15; }
vec3 pic(vec2 q) { return texture(img, crop.xy + clamp(q, 0., 1.) * crop.zw).rgb; }
vec3 soft(vec2 q) { return textureLod(img, crop.xy + clamp(q, 0., 1.) * crop.zw, 4.5).rgb; }
float flame(vec3 c) { return smoothstep(.55, .9, c.r) * smoothstep(.22, .5, c.r - c.b) * smoothstep(.02, .25, c.g - c.b); }
float blue(vec3 c) { return smoothstep(.02, .18, c.b - c.r); }
float green(vec3 c) { return smoothstep(.0, .12, c.g - max(c.r * .95, c.b)); }

/** Specks: a grid of cells, each with its own speck, moving as a whole */
float specks(vec2 q, float cells, vec2 speed, float size, float seed) {
    q = q * vec2(ratio, 1.) * cells + speed * t;
    vec2 id = floor(q), f = fract(q) - .5;
    float h = hash(id + seed);
    if (h > b.y * .55) return 0.;
    vec2 c = vec2(hash(id + seed + 1.7), hash(id + seed + 9.1)) * .6 - .3;
    c.x += sin(t * (1. + h * 2.) + h * 40.) * .15;
    float blink = .55 + .45 * sin(t * (2. + 5. * h) + h * 60.);
    return smoothstep(size, size * .1, length(f - c)) * blink;
}

void main() {
    // The middle of the picture is near, its edges are far: a little depth when it is tilted
    vec2 m = uv - vec2(.5, .56);
    float near = exp(-dot(m, m) * 5.) * .75 + uv.y * .25;
    vec2 q = (uv - .5) / 1.09 + .5 + tilt * (near - .35) * .055;

    vec2 d = vec2(0.);
    vec3 under = soft(q + vec2(0., .07));
    float hot = max(flame(soft(q)), flame(under)) * a.x;
    d += hot * (vec2(noise(q * vec2(16., 8.) + vec2(0., t * 2.6)), noise(q * vec2(14., 7.) + vec2(9., t * 2.2))) - .5) * vec2(.016, .012);
    vec3 s = soft(q);
    float wet = blue(s) * smoothstep(.3, .65, uv.y) * a.y;
    d += wet * vec2(sin(q.y * 70. + t * 2.1 + noise(q * 9.) * 5.) * .0045, sin(q.x * 32. + t * 1.4) * .0025);
    float leaf = green(s) * a.z;
    d += leaf * vec2(sin(t * 1.3 + q.x * 7. + q.y * 5.) + .5 * sin(t * 2.9 + q.x * 19.), .4 * sin(t * 1.7 + q.x * 11.)) * .0032;

    vec3 c = pic(q + d);
    // Firelight
    float fl = noise(vec2(t * 4.5, 1.)) * .6 + noise(vec2(t * 11., 5.)) * .4 - .45;
    c += c * flame(c) * (noise(vec2(q.x * 6., t * 5. + q.y * 5.)) - .25) * 1.1 * a.x;
    c *= 1. + (flame(soft(q)) * .5 + .08) * fl * .8 * a.x;
    // Light on the water
    c += wet * pow(noise(q * vec2(26., 60.) + vec2(t * .8, t * 1.5)), 6.) * 1.3 * vec3(.8, .95, 1.);
    // Smoke, mist
    float mist = smoothstep(.35, .85, fbm(vec2(q.x * 2.6 - t * .09, q.y * 3.2 + t * .05))) * smoothstep(-.1, .9, uv.y) * a.w;
    c = mix(c, mix(tint, vec3(.8), .35) * (.35 + .5 * dot(c, vec3(.33))), mist * .6);
    // Sunbeams from the top left
    float beam = smoothstep(.45, .9, noise(vec2((uv.x + uv.y * .7) * 7. - t * .12, t * .15))) * (1. - uv.y * .8) * smoothstep(1.3, .2, uv.x);
    c += beam * b.z * .33 * vec3(1., .92, .7) * (.4 + dot(c, vec3(.33)));
    // A gleam crossing
    float g = fract(t * .16) * 3.4 - 1.;
    c += b.w * smoothstep(.16, 0., abs(uv.x * .8 + uv.y * .5 - g)) * (.12 + .75 * smoothstep(.35, .9, dot(c, vec3(.33)))) * vec3(1., .95, .8) * .7;

    float kind = b.x, k = 0.; vec3 kc = vec3(1.);
    vec2 w = uv + tilt * .03;
    if (kind == 1.) { k = specks(w, 9., vec2(.25, 1.5), .09, 1.) + specks(w, 14., vec2(-.3, 2.2), .1, 2.) * .7; kc = vec3(1., .55, .15) * 1.4; }
    else if (kind == 2.) { k = specks(w, 9., vec2(.2, -1.), .13, 1.) * .8 + specks(w, 15., vec2(.3, -1.2), .14, 2.) * .5; kc = vec3(.92, .97, 1.); }
    else if (kind == 3.) { k = (specks(w, 8., vec2(-.12, .1), .07, 1.) + specks(w, 13., vec2(.1, .14), .08, 2.)) * .55; kc = vec3(1., .9, .65); }
    else if (kind == 4.) { k = specks(w, 9., vec2(0., .8), .13, 1.) * .6 + specks(w, 14., vec2(0., 1.3), .12, 2.) * .5; kc = mix(tint, vec3(1.), .3); }
    else if (kind == 5.) { k = pow(specks(w, 8., vec2(.02, .04), .12, 1.), 1.5) + pow(specks(w, 13., vec2(-.03, .03), .12, 2.), 1.5); kc = mix(tint, vec3(1.), .55) * 1.2; }
    else if (kind == 6.) { k = specks(w, 7., vec2(.7, -.6), .1, 1.) * .8 + specks(w, 11., vec2(.9, -.8), .1, 2.) * .5; kc = vec3(.85, .85, .35); }
    c += k * kc;
    o = vec4(c, 1.);
}`;

export interface LiveTarget {
    canvas: HTMLCanvasElement;
    img: HTMLImageElement;
    theme: Theme;
    /** Leans towards the pointer (a card held big or hovered) */
    follow: boolean;
}
interface Live extends LiveTarget { ctx: CanvasRenderingContext2D; start: number; x: number; y: number; sized: number; crop: [number, number, number, number] }

/** More than this many at once: the others stay still */
const MAX = 10;

class Studio {
    private gl: WebGL2RenderingContext;
    private at: Record<string, WebGLUniformLocation | null> = {};
    private textures = new Map<string, WebGLTexture>();
    private live = new Set<Live>();
    private raf = 0;
    private last = 0;
    private before = 0;
    private slow = 0;
    private mouse = { x: -1, y: -1 };
    lost = false;

    constructor() {
        const surface = document.createElement('canvas');
        const gl = surface.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: false, powerPreference: 'low-power' });
        if (!gl) throw new Error('WebGL2 absent');
        this.gl = gl;
        surface.addEventListener('webglcontextlost', () => { this.lost = true; this.live.forEach(l => { l.canvas.style.opacity = '0'; }); this.live.clear(); if (studio) studio = undefined; });
        const program = gl.createProgram()!;
        for (const [type, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
            const s = gl.createShader(type)!;
            gl.shaderSource(s, code);
            gl.compileShader(s);
            if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
            gl.attachShader(program, s);
        }
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'programme');
        gl.useProgram(program);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
        const p = gl.getAttribLocation(program, 'p');
        gl.enableVertexAttribArray(p);
        gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
        for (const u of ['crop', 't', 'ratio', 'tilt', 'a', 'b', 'tint']) this.at[u] = gl.getUniformLocation(program, u);
        window.addEventListener('pointermove', e => { this.mouse = { x: e.clientX, y: e.clientY }; }, { passive: true });
    }

    add(target: LiveTarget): () => void {
        const ctx = target.canvas.getContext('2d');
        if (!ctx || this.live.size >= MAX) return () => undefined;
        const l: Live = { ...target, ctx, start: performance.now() + Math.random() * -20000, x: 0, y: 0, sized: 0, crop: [0, 0, 1, 1] };
        this.live.add(l);
        if (!this.raf) this.raf = requestAnimationFrame(this.frame);
        return () => { this.live.delete(l); };
    }

    /** Everything still, until the page is opened again */
    private rest() {
        cancelAnimationFrame(this.raf);
        this.live.forEach(l => { l.canvas.style.opacity = '0'; });
        this.live.clear();
        this.gl.getExtension('WEBGL_lose_context')?.loseContext();
        studio = null;
    }

    private texture(img: HTMLImageElement): WebGLTexture {
        const gl = this.gl, key = img.src;
        let tex = this.textures.get(key);
        if (tex) { this.textures.delete(key); this.textures.set(key, tex); return tex; }
        tex = gl.createTexture()!;
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        this.textures.set(key, tex);
        // The oldest pictures leave the graphics card
        if (this.textures.size > MAX + 4) {
            const [old, t] = this.textures.entries().next().value!;
            gl.deleteTexture(t);
            this.textures.delete(old);
        }
        return tex;
    }

    /** Size on the screen (cards are scaled), and the part of the picture that object-fit: cover shows */
    private measure(l: Live, now: number) {
        if (l.sized && now - l.sized < 400) return;
        l.sized = now;
        const r = l.canvas.getBoundingClientRect();
        if (!r.width || !l.canvas.offsetHeight) return;
        const shape = l.canvas.offsetWidth / l.canvas.offsetHeight;
        const w = Math.min(900, Math.round(r.width * Math.min(2, window.devicePixelRatio || 1)));
        if (Math.abs(w - l.canvas.width) > l.canvas.width * 0.12 || l.canvas.width === 300) {
            l.canvas.width = w;
            l.canvas.height = Math.max(1, Math.round(w / shape));
        }
        const own = l.img.naturalWidth / l.img.naturalHeight;
        l.crop = own > shape ? [(1 - shape / own) / 2, 0, shape / own, 1] : [0, (1 - own / shape) / 2, 1, own / shape];
    }

    private frame = (now: number) => {
        this.raf = this.live.size ? requestAnimationFrame(this.frame) : 0;
        // A computer that cannot keep up (under 24 images a second for some 4 seconds): the pictures become still again
        const gap = now - this.before;
        this.before = now;
        if (gap < 1000) this.slow = Math.max(0, this.slow + (gap > 42 ? gap : -gap));
        if (this.slow > 4000) { this.rest(); return; }
        // Several small cards on the table: 30 images a second are enough
        if (document.hidden || (this.live.size > 1 && now - this.last < 30)) return;
        this.last = now;
        const gl = this.gl;
        for (const l of this.live) {
            if (!l.img.complete || !l.img.naturalWidth) continue;
            this.measure(l, now);
            const w = l.canvas.width, h = l.canvas.height, t = (now - l.start) / 1000;
            let tx = Math.sin(t * 0.55) * 0.35, ty = Math.cos(t * 0.42) * 0.25;
            if (l.follow && this.mouse.x >= 0) {
                const r = l.canvas.getBoundingClientRect();
                const mx = (this.mouse.x - r.left) / r.width * 2 - 1, my = (this.mouse.y - r.top) / r.height * 2 - 1;
                if (Math.abs(mx) < 2.5 && Math.abs(my) < 2.5) { tx = Math.max(-1, Math.min(1, mx)); ty = Math.max(-1, Math.min(1, my)); }
            }
            l.x += (tx - l.x) * 0.09;
            l.y += (ty - l.y) * 0.09;
            // Grows only: changing the size of a WebGL canvas is slow
            if (gl.canvas.width < w || gl.canvas.height < h) {
                gl.canvas.width = Math.max(gl.canvas.width, w);
                gl.canvas.height = Math.max(gl.canvas.height, h);
            }
            gl.viewport(0, 0, w, h);
            gl.bindTexture(gl.TEXTURE_2D, this.texture(l.img));
            const life = LIFE[l.theme], c = THEME_COLOR[l.theme];
            gl.uniform4f(this.at.crop, ...l.crop);
            gl.uniform1f(this.at.t, t);
            gl.uniform1f(this.at.ratio, w / h);
            gl.uniform2f(this.at.tilt, l.x, l.y);
            gl.uniform4f(this.at.a, life.heat ?? 0, life.water ?? 0, life.wind ?? 0, life.fog ?? 0);
            gl.uniform4f(this.at.b, life.motes ?? 0, life.many ?? 0, life.rays ?? 0, life.glint ?? 0);
            gl.uniform3f(this.at.tint, (c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            l.ctx.drawImage(gl.canvas as HTMLCanvasElement, 0, gl.canvas.height - h, w, h, 0, 0, w, h);
            l.canvas.style.opacity = '1';
        }
    };
}

let studio: Studio | null | undefined;

/** Brings a picture to life; the function returned stops it. Without WebGL the picture stays as it is */
export function animateArt(target: LiveTarget): () => void {
    if (studio === undefined) {
        try { studio = new Studio(); } catch (e) { console.warn('[fx] images animées indisponibles', e); studio = null; }
    }
    return studio ? studio.add(target) : () => undefined;
}
