/**
 * ReorderCards - put cards back on the deck in the order of your choice.
 *
 * Read from left to right: the leftmost card is the one drawn first. A card is picked up with the
 * mouse and follows it exactly; the others slide aside to make room; releasing drops it in place.
 * The small arrows under each card move it one place. Only the card itself moves: no box around it.
 */
import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { CardFrame } from './CardFrame';
import './ReorderCards.css';

interface Item { id: string; instanceId: string }

interface ReorderCardsProps {
    cards: Item[];
    /** Called with the instance ids, the card drawn first first */
    onConfirm: (topFirst: string[]) => void;
}

const ORDINAL = (i: number) => (i === 0 ? '1ʳᵉ piochée' : `${i + 1}ᵉ`);

/** The board is scaled to fit the screen: screen pixels → board pixels */
const boardScale = () => !document.querySelector('.board-layout') ? 1 : parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--layout-scale')) || 1;

export const ReorderCards: React.FC<ReorderCardsProps> = ({ cards, onConfirm }) => {
    const [items, setItems] = useState<Item[]>(cards);
    useEffect(() => { setItems(cards); }, [cards.map(c => c.instanceId).join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

    // Drag state: the card held, where its slots are, how far the mouse moved
    const [held, setHeld] = useState<string | null>(null);
    const [dx, setDx] = useState(0);
    const drag = useRef<{ id: string; startX: number; slots: number[]; startIndex: number } | null>(null);
    const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

    const move = (from: number, to: number) => {
        if (to < 0 || to >= items.length) return;
        const next = [...items];
        const [it] = next.splice(from, 1);
        next.splice(to, 0, it);
        setItems(next);
    };

    const onPointerDown = (e: React.PointerEvent, id: string) => {
        if (e.button !== 0) return;
        try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* no capture: moves still reach the card */ }
        const k = boardScale();
        // Centres of the slots, in board pixels, as laid out now
        const slots = items.map(it => {
            const r = cardRefs.current[it.instanceId]?.getBoundingClientRect();
            return r ? (r.left + r.width / 2) / k : 0;
        });
        drag.current = { id, startX: e.clientX / k, slots, startIndex: items.findIndex(i => i.instanceId === id) };
        setHeld(id);
        setDx(0);
    };

    const onPointerMove = (e: React.PointerEvent) => {
        const d = drag.current;
        if (!d) return;
        const k = boardScale();
        const pointer = e.clientX / k;
        const centre = d.slots[d.startIndex] + (pointer - d.startX);
        // The slot whose centre is nearest to the card's centre
        let target = 0;
        d.slots.forEach((s, i) => { if (Math.abs(s - centre) < Math.abs(d.slots[target] - centre)) target = i; });
        const current = items.findIndex(i => i.instanceId === d.id);
        if (target !== current) move(current, target);
        // The held card stays under the mouse, measured from its (new) slot
        setDx(centre - d.slots[target]);
    };

    const endDrag = () => {
        drag.current = null;
        setHeld(null);
        setDx(0);
    };

    // Many cards: they overlap a little so the row stays inside the window
    const gap = items.length > 6 ? -28 : items.length > 4 ? 0 : 14;

    return (
        <div className="reorder-cards">
            <div className="reorder-axis">
                <span className="reorder-axis-top">▲ Dessus de la pioche</span>
                <span className="reorder-axis-line" />
                <span className="reorder-axis-deep">plus profond ▼</span>
            </div>

            <div className="reorder-row" style={{ gap }}>
                {items.map((item, i) => {
                    const isHeld = held === item.instanceId;
                    return (
                        <motion.div
                            key={item.instanceId}
                            layout={!isHeld}
                            transition={{ type: 'spring', stiffness: 520, damping: 40 }}
                            className={`reorder-card ${isHeld ? 'is-dragging' : ''}`}
                            style={{ zIndex: isHeld ? 50 : i }}
                        >
                            <div
                                ref={el => { cardRefs.current[item.instanceId] = el; }}
                                className="reorder-card-face"
                                style={{ transform: isHeld ? `translateX(${dx}px) translateY(-10px) scale(1.07) rotate(-2deg)` : undefined }}
                                onPointerDown={e => onPointerDown(e, item.instanceId)}
                                onPointerMove={onPointerMove}
                                onPointerUp={endDrag}
                                onPointerCancel={endDrag}
                                onLostPointerCapture={endDrag}
                            >
                                <CardFrame cardId={item.id} variant="full" showCost={true} />
                            </div>
                            <div className="reorder-card-foot">
                                <button className="reorder-arrow" disabled={i === 0} onClick={() => move(i, i - 1)} title="Plus tôt (vers le dessus)">◀</button>
                                <span className={`reorder-rank ${i === 0 ? 'first' : ''}`}>{ORDINAL(i)}</span>
                                <button className="reorder-arrow" disabled={i === items.length - 1} onClick={() => move(i, i + 1)} title="Plus tard (plus profond)">▶</button>
                            </div>
                        </motion.div>
                    );
                })}
            </div>

            <div className="reorder-help">Faites glisser les cartes, ou utilisez les flèches. La carte de gauche sera piochée en premier.</div>

            <motion.button
                className="confirm-btn-medieval reorder-confirm"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onConfirm(items.map(c => c.instanceId))}
            >
                Valider l'ordre
            </motion.button>
        </div>
    );
};
