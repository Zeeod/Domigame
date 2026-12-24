/**
 * PersonaTooltip - the card of the historical figure a bot is named after, shown when the mouse
 * is over the bot's name: who they were, when, and a few "Did you know?" facts to read while
 * the others play. Placed next to the name, always inside the screen.
 */
import React, { lazy, Suspense, useLayoutEffect, useRef, useState } from 'react';
import ReactDOM from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { HistoricalPersona, HISTORICAL_PERSONAS } from '../../shared/data/historicalPersonas';
import './PersonaTooltip.css';

const PersonaSheet = lazy(() => import('./PersonaSheet'));

/** The historical figure behind a bot's name (undefined for a human player) */
export function personaFor(name: string | undefined): HistoricalPersona | undefined {
    if (!name) return undefined;
    return HISTORICAL_PERSONAS.find(h => name === h.name) || HISTORICAL_PERSONAS.find(h => name.includes(h.name));
}

interface PersonaTooltipProps {
    persona: HistoricalPersona | undefined;
    children: React.ReactNode;
    /** Accent colour (the player's colour) */
    color?: string;
}

const WIDTH = 330;
const GAP = 12;

export const PersonaTooltip: React.FC<PersonaTooltipProps> = ({ persona, children, color }) => {
    const [anchor, setAnchor] = useState<DOMRect | null>(null);
    const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
    const [open, setOpen] = useState(false);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const cardRef = useRef<HTMLDivElement>(null);

    // Next to the name (right, or left when there is no room), kept inside the screen
    useLayoutEffect(() => {
        if (!anchor || !cardRef.current) return;
        const h = cardRef.current.offsetHeight;
        const vw = window.innerWidth, vh = window.innerHeight;
        let left = anchor.right + GAP;
        if (left + WIDTH > vw - 8) left = Math.max(8, anchor.left - GAP - WIDTH);
        let top = anchor.top + anchor.height / 2 - h / 2;
        top = Math.min(Math.max(8, top), vh - h - 8);
        setPos({ left, top });
    }, [anchor]);

    if (!persona) return <>{children}</>;

    return (
        <>
            <button
                type="button"
                ref={triggerRef}
                className="persona-trigger persona-open"
                aria-label={`${persona.name} : qui était-ce ?`}
                onClick={e => { e.stopPropagation(); setAnchor(null); setOpen(true); }}
                onMouseEnter={() => { setPos(null); setAnchor(triggerRef.current?.getBoundingClientRect() ?? null); }}
                onMouseLeave={() => { setAnchor(null); setPos(null); }}
            >
                {children}
                <span className="persona-hint" aria-hidden="true">ⓘ</span>
            </button>
            {open && <Suspense fallback={null}><PersonaSheet persona={persona} onClose={() => setOpen(false)} /></Suspense>}

            {ReactDOM.createPortal(
                <AnimatePresence>
                    {anchor && (
                        <motion.div
                            ref={cardRef}
                            className="persona-card"
                            style={{ left: pos?.left ?? -9999, top: pos?.top ?? 0, width: WIDTH, ['--accent' as any]: color || '#e0b84f' }}
                            initial={{ opacity: 0, scale: 0.96 }}
                            animate={{ opacity: pos ? 1 : 0, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.96 }}
                            transition={{ duration: 0.16, ease: 'easeOut' }}
                        >
                            <div className="persona-head">
                                <div className="persona-name">{persona.name}</div>
                                <div className="persona-meta">{persona.era} · {persona.years}</div>
                            </div>
                            <p className="persona-desc">{persona.description}</p>
                            {persona.facts && persona.facts.length > 0 && (
                                <div className="persona-facts">
                                    <div className="persona-facts-title">Le saviez-vous ?</div>
                                    <ul>
                                        {persona.facts.map((f, i) => <li key={i}>{f}</li>)}
                                    </ul>
                                </div>
                            )}
                            <div className="persona-foot">Cliquez sur le nom pour lire toute son histoire.</div>
                        </motion.div>
                    )}
                </AnimatePresence>,
                document.body
            )}
        </>
    );
};
