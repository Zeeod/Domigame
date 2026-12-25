/** Draws the small vines used by the style sheets: npx tsx tools/art/flore.ts */
import { writeFileSync } from 'node:fs';
import { vine, vineSvg, winding } from '../../client/flore/vine';

const save = (name: string, w: number, h: number, body: string) =>
    writeFileSync(`client/theme/${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>\n`);

// Along the lines of a turn in the log (repeats downwards)
save('tige', 22, 240, vineSvg(vine(winding([11, 0], [11, 240], 40, 4, 4), { seed: 4, stem: 2.2, leaf: 10 })));
// In the corner of a title
save('rameau', 160, 48, vineSvg(vine([[156, 28], [124, 15], [88, 30], [50, 19], [16, 28]], { seed: 8, leaf: 14, fade: true, roses: [[0.13, 13], [0.52, 9]] })));
// A braid of lozenges, along the windows (repeats sideways)
save('galon', 48, 10, '<path d="M0 0H48V10H0Z" fill="#e3b23c"/><path d="M0 1.5H48V8.5H0Z" fill="#17204d"/>'
    + ['#c62b3a', '#f6f1e2', '#1f8a52', '#f3c74f'].map((c, i) => `<path d="M${i * 12 + 1} 5l5-3 5 3-5 3z" fill="${c}"/>`).join(''));
