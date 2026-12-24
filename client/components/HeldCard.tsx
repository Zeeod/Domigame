/**
 * The card held while it is dragged. It is drawn at the very top of the page, outside the windows: whatever
 * the zones cut or cover, it stays above everything, and exactly under the pointer (the board is scaled).
 */
import React, { useCallback, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { animate, motion, useMotionValue } from 'framer-motion';
import { CardFrame } from './CardFrame';
import './HeldCard.css';

interface Held { key: string; cardId: string; width: number; height: number; scale: number }

export function useHeldCard() {
    const [held, setHeld] = useState<Held | null>(null);
    const x = useMotionValue(0), y = useMotionValue(0);
    const from = useRef({ x: 0, y: 0 });
    const turn = useRef(0);

    /** Takes the card drawn by `el` in hand */
    const lift = useCallback((key: string, cardId: string, el: HTMLElement) => {
        const r = el.getBoundingClientRect();
        turn.current++;
        from.current = { x: r.left, y: r.top };
        x.stop(); y.stop();
        x.set(r.left); y.set(r.top);
        setHeld({ key, cardId, width: el.offsetWidth, height: el.offsetHeight, scale: r.width / (el.offsetWidth || 1) });
    }, [x, y]);

    /** Moves it, in screen pixels since it was taken */
    const moveBy = useCallback((dx: number, dy: number) => {
        x.set(from.current.x + dx);
        y.set(from.current.y + dy);
    }, [x, y]);

    /** Lets it go: at once, or gliding back to `to` (by default where it came from) */
    const release = useCallback((back = false, to?: { x: number; y: number }) => {
        const mine = ++turn.current;
        const end = () => { if (turn.current === mine) setHeld(null); };
        if (!back) return end();
        const goal = to ?? from.current;
        animate(y, goal.y, { duration: 0.18, ease: 'easeOut' });
        animate(x, goal.x, { duration: 0.18, ease: 'easeOut' }).then(end, end);
    }, [x, y]);

    const node = held && createPortal(
        <motion.div className="held-card" style={{ x, y, width: held.width, height: held.height, scale: held.scale, originX: 0, originY: 0 }}>
            <div className="held-card-lift"><CardFrame cardId={held.cardId} /></div>
        </motion.div>, document.body);

    return { heldKey: held?.key ?? null, lift, moveBy, release, node };
}
