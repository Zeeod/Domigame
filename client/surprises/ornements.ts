/** The ornaments never take a click (so that the cards behind them stay playable): they are found by their place on the screen */
export type Ornament = 'ribbon' | 'flag' | 'rose' | 'banner' | 'arms' | 'vine';

const inside = (el: Element, x: number, y: number, more = 0) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && x >= r.left - more && x <= r.right + more && y >= r.top - more && y <= r.bottom + more;
};
const KINDS: [Ornament, string, number][] = [['ribbon', '.board-layout .play-area-owner', 2], ['flag', '.lianes .fanion', 2], ['rose', '.lianes .rose', 1], ['banner', '.lianes .gonfanon', 0], ['arms', '.play-area-arms .blason', 0]];

export function ornamentAt(x: number, y: number): { kind: Ornament; el: Element } | null {
    for (const [kind, selector, more] of KINDS) for (const el of document.querySelectorAll(selector)) if (inside(el, x, y, more)) return { kind, el };
    const vines = document.querySelector('.lianes');
    if (vines) for (const side of ['left', 'right'] as const) {
        const r = document.querySelector(`.board-layout .layout-col-${side}`)?.getBoundingClientRect();
        if (r?.width && Math.abs(x - (side === 'left' ? r.right : r.left)) < 11) return { kind: 'vine', el: vines };
    }
    return null;
}
