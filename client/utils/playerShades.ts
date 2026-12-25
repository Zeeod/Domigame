/**
 * The colour of a player as a background: two shades of it, dark enough for white text.
 * (medieval theme: panels, cards in play, log, chat)
 */
import type { CSSProperties } from 'react';

const rgbOf = (hex: string): number[] => {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
    return m ? [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)) : [127, 159, 209];
};
const luminance = (rgb: number[]) => {
    const [r, g, b] = rgb.map(v => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** Contrast of white text on a colour */
export const contrastWithWhite = (hex: string) => 1.05 / (luminance(rgbOf(hex)) + 0.05);

const toHsl = (hex: string): [number, number, number] => {
    const [r, g, b] = rgbOf(hex).map(v => v / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
    if (!d) return [220, 0, l];
    const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
};
const toHex = (h: number, s: number, l: number) => {
    const a = s * Math.min(l, 1 - l);
    const f = (n: number) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); };
    return `#${f(0)}${f(8)}${f(4)}`;
};

const known = new Map<string, [string, string]>();

/** [light, dark] */
export function playerShades(color: string): [string, string] {
    const seen = known.get(color);
    if (seen) return seen;
    let [h, s, l] = toHsl(color);
    // Dark yellow is khaki: towards amber on one side, towards green on the other
    if (h > 40 && h < 62) h = 36; else if (h >= 62 && h < 90) h = 92;
    // White and grey players: slate
    if (s < 0.3) { h = 215; s = 0.2; }
    // Large surfaces: a calm shade, the bright one stays for thin lines
    s = Math.min(s, 0.52);
    l = Math.min(l, 0.6);
    while (l > 0.1 && contrastWithWhite(toHex(h, s, l)) < 4.6) l -= 0.01;
    const shades: [string, string] = [toHex(h, s, l * 0.9), toHex(h, s, l * 0.55)];
    known.set(color, shades);
    return shades;
}

/** --pc, --pc1, --pc2 (or another prefix), to spread on a style */
export function shadeVars(color: string | undefined, prefix = 'pc'): CSSProperties {
    if (!color) return {};
    const [light, dark] = playerShades(color);
    return { [`--${prefix}`]: color, [`--${prefix}1`]: light, [`--${prefix}2`]: dark } as CSSProperties;
}
