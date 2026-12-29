/** The ornaments of the pages outside a game (medieval style): bunting, two banners, and vines climbing on the panels (alone on a phone, where the top is full). They never take a click */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Blason } from '../../shared/blason';
import { useDevice } from '../utils/device';
import { vine, vineSvg, winding } from './vine';
import { bunting, Gonfanon } from './Drapeaux';
import './Lianes.css';
import './OrneAccueil.css';

interface Panel { l: number; t: number; r: number; b: number }
const PANELS = '.join-screen .join-form, .join-screen .open-rooms, .lobby-main';

/** Two opposite corners of a panel in bloom; the middle stays clear */
function corners({ l, t, r, b }: Panel, seed: number): string {
    const w = r - l, h = b - t, up = Math.min(h * 0.62, 300), along = Math.min(w * 0.42, 260);
    const corner = (x: number, y: number, dy: number, dx: number, s: number) => vineSvg(vine(
        [...winding([x, y + dy], [x, y + Math.sign(dy) * 12], 44, 5, s), ...winding([x + Math.sign(dx) * 12, y], [x + dx, y], 44, 5, s + 1)],
        { seed: s, stem: 2.6, leaf: 14, roses: [[0.06, 8], [up / (up + along), 12], [0.95, 8]] },
    ));
    return corner(l, t, up, along, seed) + corner(r, b, -up, -along, seed + 4);
}

export const OrneAccueil: React.FC<{ name?: string; arms?: Blason; /** Changes when the panels do */ page: string }> = ({ name, arms, page }) => {
    const phone = useDevice() !== 'desktop';
    const layer = useRef<HTMLDivElement>(null);
    const [room, setRoom] = useState<{ w: number; panels: Panel[]; /** The lobby: its panel goes up to the top, the bunting stops before it */ end?: number }>({ w: 0, panels: [] });

    useEffect(() => {
        let seen: number[] = [], timer: ReturnType<typeof setTimeout>;
        const look = () => {
            const own = layer.current?.getBoundingClientRect();
            if (!own?.width) return;
            // The page may be zoomed: back to the units of the layer
            const k = own.width / layer.current!.offsetWidth;
            const panels = Array.from(document.querySelectorAll(phone ? '.join-screen .join-form, .join-screen .open-rooms' : PANELS), el => el.getBoundingClientRect()).filter(q => q.width)
                .map(q => ({ l: Math.round((q.left - own.left) / k), t: Math.round((q.top - own.top) / k), r: Math.round((q.right - own.left) / k), b: Math.round((q.bottom - own.top) / k) }));
            const next = { w: layer.current!.offsetWidth, panels, end: document.querySelector('.lobby-main') ? panels[0]?.l : undefined };
            const key = [next.w, next.end ?? -99, ...panels.flatMap(p => [p.l, p.t, p.r, p.b])];
            // One pixel is only a rounding, as after a scroll: not worth drawing again
            if (key.length !== seen.length || key.some((v, i) => Math.abs(v - seen[i]) > 1)) { seen = key; setRoom(next); }
        };
        const soon = () => { clearTimeout(timer); timer = setTimeout(look, 60); };
        look();
        // Again once the panels have risen into place
        const settled = setTimeout(look, 750);
        // A font or a message arriving late moves the panels without resizing them
        const again = setInterval(look, 1000);
        const sizes = typeof ResizeObserver === 'function' ? new ResizeObserver(soon) : null;
        document.querySelectorAll(PANELS).forEach(el => sizes?.observe(el));
        window.addEventListener('resize', soon);
        // On a phone the layer scrolls with the page: nothing to do while the finger moves
        if (!phone) window.addEventListener('scroll', look, true);
        return () => { clearTimeout(timer); clearTimeout(settled); clearInterval(again); sizes?.disconnect(); window.removeEventListener('resize', soon); window.removeEventListener('scroll', look, true); };
    }, [page, phone]);

    // The same object as long as nothing moves: a new one makes React paint the whole drawing again
    const drawn = useMemo(() => ({ __html: room.w ? (phone ? '' : bunting(74, room.end ? room.end - 14 : room.w - 74, 6)) + room.panels.map((p, i) => corners(p, 3 + i * 9)).join('') : '' }), [room, phone]);
    const bearer = { id: '', name: name || 'Dominion', color: '#1f5fb8' };
    return (
        <div className={`orne-accueil${phone ? ' in-page' : ''}`} ref={layer} aria-hidden="true">
            <svg className="liane-fixe" width="100%" height="100%" dangerouslySetInnerHTML={drawn} />
            {!phone && (['left', 'right'] as const).filter(side => side === 'left' || !room.end).map(side => <div key={side} className="orne-banniere" style={{ [side]: 14 }}><Gonfanon player={{ ...bearer, color: side === 'left' ? '#1f5fb8' : '#c62b3a' }} arms={arms} width={54} /></div>)}
        </div>
    );
};
