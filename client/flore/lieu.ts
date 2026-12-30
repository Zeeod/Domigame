/** The small ornaments of the page follow the place: braid of the windows, log, columns, initials (styles/herald-medieval.css) */
import { galon, ground, inCss, ORNES, type Look } from './ornes';
import { vine, vineSvg, winding } from './vine';

const sheet = (w: number, h: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
const made = new Map<Look, Record<string, string>>();
function vars(look: Look): Record<string, string> {
    const known = made.get(look);
    if (known) return known;
    const orne = ORNES[look], [w, h] = orne.ground;
    const v = {
        '--galon': inCss(galon(orne.galon)),
        // Along the lines of a turn in the log, and in the corner of its title (as in tools/art/flore.ts)
        '--tige': inCss(sheet(22, 240, vineSvg(vine(winding([11, 0], [11, 240], 40, 4, 4), { seed: 4, stem: 2.2, leaf: 10, orne })))),
        '--rameau': inCss(sheet(160, 48, vineSvg(vine([[156, 28], [124, 15], [88, 30], [50, 19], [16, 28]], { seed: 8, leaf: 14, fade: true, roses: [[0.13, 13], [0.52, 9]], orne })))),
        '--t-losange': `${inCss(ground(orne.ground))} 0 0 / ${w}px ${h}px`,
        '--orne-1': orne.initial[0], '--orne-2': orne.initial[1], '--orne-3': orne.initial[0], '--orne-or': orne.galon[0],
    };
    made.set(look, v);
    return v;
}

/** Called by the scenery; gives back what undoes it */
export function dress(look: Look, root: HTMLElement = document.documentElement): () => void {
    const v = vars(look);
    for (const [k, x] of Object.entries(v)) root.style.setProperty(k, x);
    return () => { for (const k of Object.keys(v)) root.style.removeProperty(k); };
}
