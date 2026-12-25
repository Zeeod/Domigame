/** The creatures of the surprises: silhouettes that cross the scenery (or the page) once, then leave */
import { rand } from '../fx/fx';

const NS = 'http://www.w3.org/2000/svg';
const DARK = '#0d0c10';

/** Each drawn around its middle, in px, looking to the right */
const WING = 'M0 0C-5-8-13-10-23-5-14-6-6-3 0 3 6-3 14-6 23-5 13-10 5-8 0 0Z';
const DRAW: Record<string, string> = {
    oiseau: `<path class="bat" d="${WING}"/>`,
    chauve: '<path class="bat" d="M0-3 2.5-8 3.5-3C9-9 17-10 25-4 20-4 18 0 17 4 14 1 11 1 9 6 6 3 3 4 0 9-3 4-6 3-9 6-11 1-14 1-17 4-18 0-20-4-25-4-17-10-9-9-3.5-3L-2.5-8Z"/>',
    faucon: '<path d="M0-5C2-10 3-10 4-5 14-10 28-10 42-1 31-4 22-1 14 1 10 3 6 4 4 5L7 15 0 11-7 15-4 5C-6 4-10 3-14 1-22-1-31-4-42-1-28-10-14-10-4-5-3-10-2-10 0-5Z"/>',
    souris: '<path d="M-13 5C-14-2-7-6 1-5 3-9 9-8 8-4 12-3 15 0 18 3 16 6 12 7 8 7H-9C-12 7-13 6-13 5Z"/><path d="M-12 5C-19 7-22 0-30 3" fill="none" stroke="#d9a59a" stroke-width="1.6" stroke-linecap="round"/><ellipse cx="4.5" cy="-5" rx="3" ry="2.7" fill="#d9a59a"/><circle cx="13" cy="0" r="1.1" fill="#120d0a"/><path d="M-9 5C-9 0-4-1 0 1" fill="none" stroke="#000" stroke-opacity=".25"/>',
    poisson: '<path d="M22 0C15-8 2-9-9-2L-21-9C-18-3-18 3-21 9L-9 2C2 9 15 8 22 0Z"/>',
};

export interface Spot { layer: HTMLElement; x: number; y: number; w: number; h: number }

/** From the screen to the units of the layer (on a small screen the whole page is zoomed) */
export function spot(layer: HTMLElement, clientX: number, clientY: number): Spot {
    const r = layer.getBoundingClientRect(), k = r.width / layer.offsetWidth || 1;
    return { layer, x: (clientX - r.left) / k, y: (clientY - r.top) / k, w: layer.offsetWidth, h: layer.offsetHeight };
}

function put(layer: HTMLElement, inner: string, color = DARK, opacity = 0.88): { el: HTMLElement; svg: SVGSVGElement } {
    const el = document.createElement('div'), svg = document.createElementNS(NS, 'svg');
    el.className = 'bete';
    el.style.color = color;
    el.style.opacity = String(opacity);
    svg.setAttribute('width', '1');
    svg.setAttribute('height', '1');
    svg.setAttribute('fill', 'currentColor');
    svg.innerHTML = inner;
    el.append(svg);
    layer.append(el);
    return { el, svg };
}
const over = (a: Animation, el: HTMLElement) => { a.onfinish = a.oncancel = () => el.remove(); };
const flap = (svg: SVGElement, ms: number, low = -0.5) =>
    svg.querySelector('.bat')?.animate([{ transform: 'scaleY(1)' }, { transform: `scaleY(${low})` }, { transform: 'scaleY(1)' }], { duration: ms, iterations: Infinity, easing: 'ease-in-out', delay: -rand(0, ms) });
const at = (x: number, y: number, scale = 1, turn = 0, sx = 1) => `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${turn}deg) scale(${(scale * sx).toFixed(2)}, ${scale.toFixed(2)})`;

/** A flock takes off from a point and scatters towards the sky */
export function flock(s: Spot, kind: 'oiseau' | 'chauve', count: number, size = 1) {
    for (let i = 0; i < count; i++) {
        const { el, svg } = put(s.layer, DRAW[kind], kind === 'oiseau' ? '#f4f1ea' : '#15111d');
        // Legible over light and dark cards alike
        el.style.filter = kind === 'oiseau' ? 'drop-shadow(0 2px 2px rgba(0, 0, 0, .55))' : 'drop-shadow(0 0 2px rgba(190, 170, 255, .75))';
        const side = i % 2 ? 1 : -1, k = size * rand(0.65, 1.15), x0 = s.x + rand(-40, 40), y0 = s.y + rand(-14, 14);
        const x1 = x0 + side * rand(s.w * 0.18, s.w * 0.5), y1 = y0 - rand(s.h * 0.2, s.h * 0.6), wild = kind === 'chauve' ? 46 : 16;
        flap(svg, kind === 'chauve' ? rand(150, 210) : rand(280, 420));
        over(el.animate([
            { transform: at(x0, y0, k * 0.5), opacity: 0 },
            { transform: at(x0 + (x1 - x0) * 0.2, y0 + (y1 - y0) * 0.3 + rand(-wild, wild), k), opacity: 0.9, offset: 0.18 },
            { transform: at(x0 + (x1 - x0) * 0.6, y0 + (y1 - y0) * 0.62 + rand(-wild, wild), k * 0.85), opacity: 0.85, offset: 0.6 },
            { transform: at(x1, y1, k * 0.45), opacity: 0 },
        ], { duration: rand(2300, 3600), delay: rand(0, 380), fill: 'backwards', easing: 'ease-out' }), el);
    }
}

/** Wings spread, it crosses the whole sky without a beat */
export function glide(s: Spot) {
    const { el } = put(s.layer, DRAW.faucon, '#2b2018', 0.95), way = s.x < s.w / 2 ? 1 : -1, x0 = way > 0 ? -60 : s.w + 60;
    el.style.filter = 'drop-shadow(0 0 1.5px rgba(255, 236, 200, .8)) drop-shadow(0 14px 8px rgba(0, 0, 0, .35))';
    over(el.animate([
        { transform: at(x0, s.y + 40, 0.8, -8 * way) }, { transform: at(s.x, s.y - 10, 1.5, 3 * way) }, { transform: at(s.w - x0, s.y - 130, 0.9, -10 * way) },
    ], { duration: 5200, easing: 'ease-in-out' }), el);
}

/** It runs, stops to sniff, then runs away */
export function mouse(s: Spot) {
    const { el, svg } = put(s.layer, DRAW.souris, '#b8aa9a', 1), way = s.x < s.w / 2 ? 1 : -1, y = Math.min(s.h - 16, s.y + 10), k = 1.7;
    svg.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-2px) rotate(-3deg)' }, { transform: 'translateY(0)' }], { duration: 130, iterations: Infinity });
    const x0 = s.x - way * 150;
    over(el.animate([
        { transform: at(x0, y, k, 0, way), opacity: 0 }, { transform: at(x0 + way * 24, y, k, 0, way), opacity: 0.95, offset: 0.06 },
        { transform: at(s.x, y, k, 0, way), offset: 0.28 }, { transform: at(s.x, y - 1, k, -7 * way, way), offset: 0.36 }, { transform: at(s.x, y, k, 0, way), offset: 0.5 },
        { transform: at(s.x + way * 260, y + 4, k, 0, way), opacity: 0.95, offset: 0.92 }, { transform: at(s.x + way * 300, y + 4, k, 0, way), opacity: 0 },
    ], { duration: 2400 }), el);
}

/** Two eyes open in the dark, blink, and close */
export function eyes(s: Spot, color: string, size = 1, slit = false) {
    const w = 5 * size, gap = 8 * size, pupil = slit ? `rx="${w * 0.18}" ry="${w * 0.8}"` : `rx="${w * 0.42}" ry="${w * 0.42}"`;
    const one = (x: number) => `<ellipse cx="${x}" rx="${w}" ry="${slit ? w * 0.8 : w}" fill="${color}"/><ellipse cx="${x}" ${pupil} fill="#0a0808"/>`;
    const { el, svg } = put(s.layer, one(-gap) + one(gap), color, 1);
    el.style.filter = `drop-shadow(0 0 ${6 * size}px ${color})`;
    el.style.transform = at(s.x, Math.max(20, Math.min(s.h - 20, s.y)));
    const open = 'scaleY(1)', shut = 'scaleY(0.04)';
    over(svg.animate([
        { transform: shut, opacity: 0 }, { transform: open, opacity: 1, offset: 0.1 }, { transform: open, offset: 0.4 }, { transform: shut, offset: 0.43 }, { transform: open, offset: 0.47 },
        { transform: open, offset: 0.66 }, { transform: shut, offset: 0.69 }, { transform: open, offset: 0.73 }, { transform: open, opacity: 1, offset: 0.92 }, { transform: shut, opacity: 0 },
    ], { duration: 3400, fill: 'backwards' }), el);
}

/** Out of the water in an arc, and back into it. Calls back when it falls */
export function leap(s: Spot, splash: (x: number) => void) {
    const { el } = put(s.layer, DRAW.poisson + '<path d="M20 1C13 7 2 7-8 2 2 4 12 3 20 1Z" fill="#dfeaf0"/><circle cx="15" cy="-2" r="1.4" fill="#0b1218"/>', '#5f8aa3', 1), way = s.x < s.w / 2 ? 1 : -1, n = 12, reach = 150, high = 120;
    const a = el.animate(Array.from({ length: n + 1 }, (_, i) => {
        const t = i / n, x = s.x + way * reach * t, y = s.y - high * 4 * t * (1 - t), slope = Math.atan2(-high * 4 * (1 - 2 * t), reach) * 180 / Math.PI;
        return { transform: at(x, y, 1.7, slope * way, way), opacity: i === 0 || i === n ? 0 : 1 };
    }), { duration: 950 });
    a.onfinish = () => { el.remove(); splash(way * reach); };
}

/** Seen from above, under the water: orange and white, it winds along */
export function carp(s: Spot) {
    const { el, svg } = put(s.layer, `<g class="nage"><path d="M26 0C22-9 6-10-10-4L-28-10C-24-3-24 3-28 10L-10 4C6 10 22 9 26 0Z" fill="#e8632b"/>
        <path d="M16-7C10-10 2-9-3-6 0 0 6 4 13 7 19 5 18-3 16-7ZM-12-4L-28-10-24 0Z" fill="#fff1e0"/><path d="M8-8L2-17-3-8ZM8 8L2 17-3 8Z" fill="#f4a27a" opacity=".8"/></g>`, '#e8632b', 1);
    el.style.filter = 'drop-shadow(0 9px 5px rgba(0, 10, 20, .5))';
    const way = s.x < s.w / 2 ? 1 : -1, x0 = s.x - way * 130;
    svg.querySelector('.nage')?.animate([{ transform: 'skewY(-9deg)' }, { transform: 'skewY(9deg)' }, { transform: 'skewY(-9deg)' }], { duration: 760, iterations: Infinity, easing: 'ease-in-out' });
    over(el.animate([
        { transform: at(x0, s.y + 24, 2, -14 * way, way), opacity: 0 }, { transform: at(s.x - way * 40, s.y, 2, -8 * way, way), opacity: 1, offset: 0.25 },
        { transform: at(s.x + way * 90, s.y + 4, 2, 9 * way, way), opacity: 1, offset: 0.65 }, { transform: at(s.x + way * 240, s.y + 34, 2, 14 * way, way), opacity: 0 },
    ], { duration: 4600, easing: 'ease-in-out' }), el);
}

/** A shooting star: its head, and the trail behind it */
export function shootingStar(s: Spot) {
    const { el } = put(s.layer, '<defs><linearGradient id="traine"><stop stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient></defs><path d="M-190 0L0-1.6 3 0 0 1.600Z" fill="url(#traine)"/><circle r="2.6" fill="#fff"/>', '#fff', 1);
    el.style.filter = 'drop-shadow(0 0 7px #bcd6ff)';
    const way = s.x < s.w / 2 ? 1 : -1, turn = way > 0 ? 24 : 156, len = s.w * 0.45;
    over(el.animate([
        { transform: at(s.x - way * 60, s.y - 60, 0.3, turn), opacity: 0 }, { transform: at(s.x, s.y - 34, 1, turn), opacity: 1, offset: 0.2 }, { transform: at(s.x + way * len, s.y - 34 + len * 0.445, 0.7, turn), opacity: 0 },
    ], { duration: 1100, easing: 'ease-in' }), el);
}

/** Two wings that open and close; it wanders off upwards */
export function butterfly(s: Spot, colors: [string, string], size = 1) {
    const wing = `<path d="M1 0C4-13 17-17 20-9 22-3 12 1 1 1 11 2 15 9 10 13 5 16 1 8 1 1Z" fill="${colors[0]}" stroke="#1b1420" stroke-width="1.3"/><circle cx="13" cy="-8" r="2.6" fill="${colors[1]}"/><circle cx="8" cy="8" r="1.8" fill="${colors[1]}"/>`;
    const { el, svg } = put(s.layer, `<g class="aile">${wing}</g><g transform="scale(-1 1)"><g class="aile">${wing}</g></g><path d="M0-6V10" stroke="#1b1420" stroke-width="2.4" stroke-linecap="round"/><path d="M0-6C-1-10-3-12-5-12M0-6C1-10 3-12 5-12" fill="none" stroke="#1b1420"/>`, '#1b1420', 1);
    svg.querySelectorAll('.aile').forEach(a => a.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0.15)' }, { transform: 'scaleX(1)' }], { duration: 300, iterations: Infinity, easing: 'ease-in-out' }));
    const way = s.x < s.w / 2 ? 1 : -1, steps = 9;
    over(el.animate(Array.from({ length: steps + 1 }, (_, i) => {
        const t = i / steps;
        return { transform: at(s.x + way * 330 * t + Math.sin(i * 2.1) * 26, s.y - 190 * t + Math.cos(i * 1.7) * 24 - 24, size, way * (12 + Math.sin(i) * 14)), opacity: i === 0 || i === steps ? 0 : 1, easing: 'ease-in-out' };
    }), { duration: 5200 }), el);
}

/** Round and round, then away */
export function bee(s: Spot) {
    const { el, svg } = put(s.layer, `<ellipse class="aile" cx="-1" cy="-6" rx="3.6" ry="6" fill="#eaf4ff" opacity=".8"/><ellipse rx="8" ry="5.5" fill="#f4b942"/><path d="M-3-5.200V5.200M1.5-5.500V5.5" stroke="#241708" stroke-width="2.4"/><circle cx="7" r="3.6" fill="#241708"/>`, '#241708', 1);
    svg.querySelector('.aile')?.animate([{ transform: 'scaleX(1) rotate(-18deg)' }, { transform: 'scaleX(.5) rotate(18deg)' }], { duration: 60, iterations: Infinity, direction: 'alternate' });
    const n = 24, way = s.x < s.w / 2 ? 1 : -1;
    over(el.animate(Array.from({ length: n + 1 }, (_, i) => {
        const t = i / n, a = t * Math.PI * 5, r = 34 * Math.sin(Math.min(1, t * 1.6) * Math.PI / 2), far = Math.max(0, t - 0.7) / 0.3;
        return { transform: at(s.x + Math.cos(a) * r * way + way * far * 380, s.y + Math.sin(a) * r * 0.7 - far * 130, 1.1, Math.sin(a) * 16, way), opacity: i === n ? 0 : 1 };
    }), { duration: 3600 }), el);
}

/** The snail that the copyists drew in the margins of their books: it crosses, and hides when it is touched */
export function snail(s: Spot, length: number) {
    const { el, svg } = put(s.layer, `<path class="corps" d="M-20 10C-13 6-6 7 2 6 10 5 13 1 15-7 16-11 22-11 23-6 24 1 20 10 12 10Z" fill="#e9c98f" stroke="#4a2c06" stroke-width="1.6" stroke-linejoin="round"/>
        <path class="cornes" d="M18-9L16-17M21-9L24-16" stroke="#4a2c06" stroke-width="1.7" stroke-linecap="round"/>
        <circle cx="-2" cy="-3" r="11.5" fill="#c62b3a" stroke="#4a2c06" stroke-width="1.6"/><path d="M-2-3C-2-5 1-5 1-2 1 1-5 2-6-3-6-8 2-10 5-4 6 2 1 5-4 5" fill="none" stroke="#f3c74f" stroke-width="2.2" stroke-linecap="round"/>`, '#4a2c06', 1);
    el.classList.add('se-touche');
    const walk = el.animate([
        { transform: at(s.x, s.y, 1), opacity: 0 }, { transform: at(s.x + length * 0.06, s.y, 1), opacity: 1, offset: 0.06 },
        { transform: at(s.x + length * 0.94, s.y, 1), opacity: 1, offset: 0.94 }, { transform: at(s.x + length, s.y, 1), opacity: 0 },
    ], { duration: 15_000 });
    over(walk, el);
    svg.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(1.08)' }, { transform: 'scaleX(1)' }], { duration: 900, iterations: Infinity, easing: 'ease-in-out' });
    el.addEventListener('click', e => {
        e.stopPropagation();
        if (walk.playState !== 'running') return;
        walk.pause();
        el.classList.add('cache');
        setTimeout(() => { el.classList.remove('cache'); walk.play(); }, 1500);
    });
}
