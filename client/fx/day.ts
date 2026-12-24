/** The time that passes during a game: from the morning to the night as its end comes closer, and the weather of the day */
type Piles = Record<string, { count: number }>;
export type Weather = 'clair' | 'pluie' | 'neige';

/** 0: the first morning, 1: the night of the last turns */
export function dayProgress(supply: Piles, round: number, players: number): number {
    const full = players <= 2 ? 8 : players >= 5 ? 15 : 12;
    const gone = Math.max(0, ...['province', 'colony'].filter(id => supply[id]).map(id => 1 - supply[id].count / full));
    const empty = Object.values(supply).filter(p => p.count === 0).length / 3;
    return Math.max(0, Math.min(1, Math.max(gone, empty * 0.95, (round - 1) / 26)));
}

type Rgba = [number, number, number, number];
function between(stops: [number, Rgba][], p: number): string {
    let i = stops.findIndex(([at]) => at >= p);
    if (i <= 0) i = i < 0 ? stops.length - 1 : 1;
    const [a, ca] = stops[i - 1], [b, cb] = stops[i];
    const k = Math.max(0, Math.min(1, (p - a) / (b - a)));
    const c = ca.map((v, j) => v + (cb[j] - v) * k);
    return `rgba(${c.slice(0, 3).map(Math.round).join(', ')}, ${c[3].toFixed(3)})`;
}
/** Over the scenery */
export const tint = (p: number) => between([[0, [255, 176, 120, 0.2]], [0.25, [255, 244, 220, 0.04]], [0.5, [255, 230, 180, 0.05]], [0.72, [255, 104, 30, 0.26]], [1, [10, 18, 66, 0.6]]], p);
export const skyTop = (p: number) => between([[0, [120, 150, 200, 1]], [0.25, [92, 158, 218, 1]], [0.5, [98, 152, 205, 1]], [0.72, [86, 66, 120, 1]], [1, [9, 14, 42, 1]]], p);
export const skyLow = (p: number) => between([[0, [250, 196, 150, 1]], [0.25, [196, 224, 240, 1]], [0.5, [232, 220, 190, 1]], [0.72, [246, 134, 62, 1]], [1, [34, 44, 92, 1]]], p);
/** Shade over the land, and how lit the windows are */
export const shade = (p: number) => between([[0, [70, 50, 80, 0.18]], [0.25, [0, 0, 0, 0]], [0.5, [0, 0, 0, 0]], [0.72, [60, 20, 40, 0.3]], [1, [6, 10, 38, 0.66]]], p);
export const lamps = (p: number) => Math.max(0, Math.min(1, (p - 0.55) / 0.25));
export const hourName = (p: number) => (p < 0.15 ? 'le matin' : p < 0.5 ? 'la journée' : p < 0.82 ? 'le soir' : 'la nuit');

/** Always the same for a game; it snows in the cold months */
export function weatherOf(gameId: string, month = new Date().getMonth()): Weather {
    let h = 0;
    for (const c of gameId) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const r = (h >>> 3) % 100;
    if (r >= 45) return 'clair';
    return month === 11 || month <= 1 ? (r < 35 ? 'neige' : 'pluie') : r < 8 ? 'neige' : 'pluie';
}
