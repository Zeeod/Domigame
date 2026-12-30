/**
 * The vines of the medieval table (computer), or what stands for them in the place (ornes.ts): chains, ropes, brambles…
 * They run between the columns and the table, around the cards in play,
 * between the log and the chat; and the flags: the banners of the players beside the Kingdom, bunting above. They follow the real place of the zones, and never take a click.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { vine, vineSvg, winding, type Point } from './vine';
import { ORNES, type Look } from './ornes';
import { bunting, Gonfanon, type Bearer } from './Drapeaux';
import './Lianes.css';

interface Box { left: number; right: number; top: number; bottom: number; width: number }
interface Zones { w: number; h: number; left: number; right: number; play: Box; bar: Box; log?: Box; chat?: Box; top: { y: number; taken: Box[] }; kingdom?: { l: number; r: number; t: number; b: number } }

function measure(layer: HTMLElement | null): Zones | null {
    if (!layer?.offsetWidth) return null;
    // On a small screen the whole page is zoomed: the places on screen are brought back to the units of the layer
    const own = layer.getBoundingClientRect(), k = own.width / layer.offsetWidth || 1;
    const box = (el: Element): Box => {
        const r = el.getBoundingClientRect();
        return { left: (r.left - own.left) / k, right: (r.right - own.left) / k, top: (r.top - own.top) / k, bottom: (r.bottom - own.top) / k, width: r.width / k };
    };
    const rect = (selector: string) => { const el = document.querySelector(`.board-layout ${selector}`); return el ? box(el) : undefined; };
    const left = rect('.layout-col-left'), right = rect('.layout-col-right'), play = rect('.zone-12-play-area'), bar = rect('.action-bar-v3') ?? rect('.action-bar-zone');
    if (!left?.width || !right?.width || !play?.width || !bar) return null;
    const cards = Array.from(document.querySelectorAll('.board-layout .kingdom-with-side-supply .card-frame'), box).filter(r => r.width);
    return {
        w: layer.offsetWidth, h: layer.offsetHeight, left: left.right, right: right.left, play, bar, log: rect('.zone-15-log'), chat: rect('.room-chat'),
        top: { y: rect('.center-header')?.top ?? 0, taken: Array.from(document.querySelectorAll('.board-layout .center-header .opponent-game-state, .board-layout .zone-5-trash'), box) },
        kingdom: cards.length ? { l: Math.min(...cards.map(r => r.left)), r: Math.max(...cards.map(r => r.right)), t: Math.min(...cards.map(r => r.top)), b: Math.max(...cards.map(r => r.bottom)) } : undefined,
    };
}

/** A curled shoot, for a room of 80 px beside its root */
const SHOOT: Point[] = [[0, 0], [26, -30], [58, -40], [72, -66], [57, -83], [47, -68]];
const SHOOT_ROOM = 86;

export const Lianes: React.FC<{
    /** Changes with each turn: the roses around the cards in play open again when it is mine */
    turn: string;
    mine: boolean;
    /** Changes when the zones may have moved */
    layout: string;
    /** Whose banners hang on the left and on the right */
    bearers: [Bearer?, Bearer?];
    look?: Look;
}> = ({ turn, mine, layout, bearers, look: place = 'fleuri' }) => {
    const orne = ORNES[place];
    const layer = useRef<HTMLDivElement>(null);
    const [zones, setZones] = useState<Zones | null>(null);

    useEffect(() => {
        let timer: ReturnType<typeof setTimeout>;
        let seen = '';
        const look = () => {
            const z = measure(layer.current);
            const key = JSON.stringify(z, (_, v) => (typeof v === 'number' ? Math.round(v) : v));
            if (key !== seen) { seen = key; setZones(z); }
        };
        const soon = () => { clearTimeout(timer); timer = setTimeout(look, 120); };
        look();
        // The Kingdom is scaled to its room after the first drawing
        const settled = setTimeout(look, 600);
        window.addEventListener('resize', soon);
        const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(soon) : null;
        for (const s of ['.layout-col-left', '.layout-col-right', '.zone-11-kingdom', '.zone-12-play-area', '.action-bar-zone', '.zone-15-log', '.room-chat']) {
            const el = document.querySelector(`.board-layout ${s}`);
            if (el) observer?.observe(el);
        }
        return () => { clearTimeout(timer); clearTimeout(settled); window.removeEventListener('resize', soon); observer?.disconnect(); };
    }, [layout]);

    const drawn = useMemo(() => {
        if (!zones) return null;
        const { h, left, right, play, bar, log, chat, kingdom, top } = zones;
        const still: string[] = [], roses: string[] = [];
        const add = (points: Point[], options: Parameters<typeof vine>[1]) => still.push(vineSvg(vine(points, { ...options, orne })));

        add(winding([left + 2, -10], [left + 2, h + 10], 52, 9, 7), { seed: 7, roses: [[0.3, 12], [0.64, 12]] });
        add(winding([right - 2, -10], [right - 2, h + 10], 52, 9, 12), { seed: 12, roses: [[0.13, 11], [0.44, 12], [0.83, 12]] });

        // Around the cards in play: from both sides, fading before the middle
        const reach = Math.min(262, play.width * 0.27), between = (play.bottom + bar.top) / 2;
        for (const [x, m, s] of [[left, 1, 21], [right, -1, 34]]) {
            const below = vine(winding([x, between + 4], [x + reach * m, between], 52, 5, s), { seed: s, stem: 2.4, leaf: 13, fade: true, roses: [[0.16, 10]], orne });
            const above = vine(winding([x, play.top - 2], [x + reach * 0.7 * m, play.top - 3], 46, 5, s + 1), { seed: s + 1, stem: 2.4, leaf: 13, fade: true, roses: [[0.36, 9]], orne });
            for (const v of [below, above]) { still.push(v.stem + v.leaves); roses.push(...v.roses); }
        }
        if (log && chat && chat.top > log.bottom - 2)
            add(winding([chat.left - 2, (log.bottom + chat.top) / 2], [chat.right + 2, (log.bottom + chat.top) / 2], 52, 6, 5), { seed: 5, leaf: 14, roses: [[0.5, 12]] });

        // Shoots beside the Kingdom, if it leaves them room
        const banners: { side: 0 | 1; x: number; y: number; width: number }[] = [];
        const shoots: { x: number; y: number; m: number; k: number; svg: string }[] = [];
        if (kingdom) for (const [x, m, room] of [[left, 1, kingdom.l - left], [right, -1, right - kingdom.r]]) {
            const k = Math.min(1, room / SHOOT_ROOM);
            if (k < 0.5) continue;
            shoots.push({ x, m, k, y: kingdom.t + (kingdom.b - kingdom.t) * 0.92, svg: vineSvg(vine(SHOOT, { seed: m > 0 ? 40 : 47, leaf: 14, fade: true, roses: [[0.42, 10]], orne })) });
            // The vine takes a dozen pixels; the banner hangs in the middle of the rest
            const width = Math.min(58, room - 26, (kingdom.b - kingdom.t) * 0.24);
            if (width >= 36) banners.push({ side: m > 0 ? 0 : 1, x: x + m * (12 + (room - 12) / 2) - width / 2, y: kingdom.t + 2, width });
        }

        // Bunting above the table, only where nothing is written
        const edges = [{ left: -Infinity, right: left + 14 }, ...top.taken.map(b => ({ left: b.left - 10, right: b.right + 10 })), { left: right - 14, right: Infinity }].sort((a, b) => a.left - b.left);
        let flags = '';
        for (let i = 1, end = edges[0].right; i < edges.length; end = Math.max(end, edges[i].right), i++)
            if (edges[i].left - end >= 70) flags += bunting(end, edges[i].left, top.y + 6, i * 2, orne);
        return { still: still.join(''), roses, shoots, banners, flags };
    }, [zones, orne]);
    // The lanterns and the embers of the cord breathe, in small layers of their own (the big drawing is never painted again)
    const lights = useMemo(() => (drawn && orne.glow ? [...drawn.flags.matchAll(/translate\(([-\d.]+) ([-\d.]+)\) rotate\([-\d.]+\)"><g class="fanion" data-couleur="(\d)"/g)].filter(m => orne.glow!.of.includes(+m[3])).map(m => ({ x: +m[1], y: +m[2] + orne.glow!.y })) : []), [drawn, orne]);

    return (
        <div className="lianes" aria-hidden="true" ref={layer}>
            {zones && drawn && <>
            {drawn.shoots.map((s, i) => (
                <div key={i} className="liane-pousse" style={{ left: s.x, top: s.y, scale: `${s.k * s.m} ${s.k}` }}>
                    <svg width="1" height="1" style={{ animationDelay: `${-i * 1.7}s` }} dangerouslySetInnerHTML={{ __html: s.svg }} />
                </div>
            ))}
            {drawn.banners.map(b => bearers[b.side] && (
                <div key={b.side} className="gonfanon-place" style={{ left: b.x, top: b.y }}><Gonfanon player={bearers[b.side]!} width={b.width} /></div>
            ))}
            <svg className="liane-fixe" width={zones.w} height={zones.h} dangerouslySetInnerHTML={{ __html: drawn.flags }} />
            {lights.map((l, i) => <i key={i} className="orne-lueur" style={{ left: l.x, top: l.y, background: `radial-gradient(closest-side, rgba(${orne.glow!.colour}, 0.6), rgba(${orne.glow!.colour}, 0.16) 50%, transparent)`, animationDelay: `${-i * 0.9}s` }} />)}
            <svg className="liane-fixe" width={zones.w} height={zones.h} dangerouslySetInnerHTML={{ __html: drawn.still }} />
            <svg key={turn} className={`liane-roses ${mine ? 'eclosion' : ''}`} width={zones.w} height={zones.h}>
                {drawn.roses.map((r, i) => <g key={i} style={{ animationDelay: `${i * 90}ms` }} dangerouslySetInnerHTML={{ __html: r }} />)}
            </svg>
            </>}
        </div>
    );
};
