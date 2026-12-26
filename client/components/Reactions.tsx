/** Quick reactions (shared/reactions.ts): the button and its choices, and the bubbles next to the players' names */
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { REACTIONS, reactionById } from '../../shared/reactions';
import { useDevice } from '../utils/device';
import { soundManager } from '../managers/SoundManager';
import './Reactions.css';
import { Icone } from './Icone';

export interface ReactionSeen { key: number; playerId: string; id?: string; /** What a bot says (server/BotTalk.ts) */ text?: string }

export const ReactionButton: React.FC<{ onReact: (id: string) => void }> = ({ onReact }) => {
    const [at, setAt] = useState<{ left: number; bottom?: number; top?: number } | null>(null);
    const ref = useRef<HTMLButtonElement>(null);
    // Phone: the row of my name is too short, the button goes on the board itself
    const phone = useDevice() !== 'desktop';
    const [board, setBoard] = useState<Element | null>(null);
    useEffect(() => setBoard(document.querySelector('.board-layout')), []);
    useEffect(() => {
        if (!at) return;
        const close = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest?.('.reaction-menu, .reaction-button')) setAt(null); };
        window.addEventListener('pointerdown', close);
        return () => window.removeEventListener('pointerdown', close);
    }, [at]);
    const toggle = (e: React.MouseEvent) => {
        e.stopPropagation();
        const r = ref.current!.getBoundingClientRect();
        // On a phone there is no room above the button: beside it
        if (phone) return setAt(a => (a ? null : { left: r.right + 8, top: 8 }));
        setAt(a => (a ? null : { left: Math.max(8, Math.min(r.left - 20, window.innerWidth - 300)), bottom: window.innerHeight - r.top + 8 }));
    };
    const button = (
        <button ref={ref} className="reaction-button" onClick={toggle} title="Réagir" aria-label="Réagir" aria-expanded={!!at}><Icone name="plume" simple="💬" /></button>
    );
    return <>
        {phone ? board && createPortal(button, board) : button}
        {at && createPortal(
            // Drawn elsewhere, but its clicks still go up to the row of my name, which opens my deck
            <div className="reaction-menu" style={at} role="menu" onClick={e => e.stopPropagation()}>
                {REACTIONS.map(r => (
                    <button key={r.id} role="menuitem" onClick={() => { onReact(r.id); setAt(null); }}><span>{r.emoji}</span>{r.text}</button>
                ))}
            </div>, document.body)}
    </>;
};

interface Bubble extends ReactionSeen { x: number; y: number; up: boolean }

export const ReactionBubbles: React.FC<{ last: ReactionSeen | null; myPlayerId: string | null }> = ({ last, myPlayerId }) => {
    const [bubbles, setBubbles] = useState<Bubble[]>([]);
    useEffect(() => {
        if (!last) return;
        const el = last.playerId === myPlayerId ? document.querySelector('.my-profile-item') : document.querySelector(`[data-player-id="${CSS.escape(last.playerId)}"]`);
        const r = el?.getBoundingClientRect();
        if (!r?.width) return;
        const up = r.top > window.innerHeight / 2;
        // One bubble per player: the new one replaces the former
        setBubbles(list => [...list.filter(b => b.playerId !== last.playerId), {
            ...last, up, x: Math.max(last.text ? 150 : 80, Math.min(window.innerWidth - (last.text ? 150 : 80), r.left + Math.min(r.width / 2, 90))), y: up ? r.top - 6 : r.bottom + 6,
        }]);
        if (last.id) soundManager.playNamed(`react_${last.id}`, 0.45);
        const t = setTimeout(() => setBubbles(list => list.filter(b => b.key !== last.key)), last.text ? 5200 : 2800);
        return () => { if (!document.body.contains(el)) clearTimeout(t); };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [last?.key]);
    return createPortal(
        <div className="reaction-layer" aria-live="polite">
            <AnimatePresence>
                {bubbles.map(b => {
                    const r = b.text ? { emoji: '', text: b.text } : reactionById(b.id);
                    return r && (
                        <motion.div key={b.key} className={`reaction-bubble ${b.up ? 'up' : 'down'}${b.text ? ' said' : ''}`} style={{ left: b.x, top: b.y }}
                            initial={{ opacity: 0, scale: 0.4, x: '-50%', y: b.up ? '-80%' : '-20%' }}
                            animate={{ opacity: 1, scale: 1, x: '-50%', y: b.up ? '-100%' : '0%' }}
                            exit={{ opacity: 0, scale: 0.7, transition: { duration: 0.18 } }}
                            transition={{ type: 'spring', stiffness: 420, damping: 18 }}>
                            {r.emoji && <span>{r.emoji}</span>}{r.text}
                        </motion.div>
                    );
                })}
            </AnimatePresence>
        </div>, document.body);
};
