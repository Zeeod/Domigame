/** The short film of a finished game: its three or four decisive moments (shared/engine/Highlights.ts), about twenty seconds */
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import type { Highlight } from '../../shared/engine/Highlights';
import { CardRegistry } from '../../shared/cards';
import { CardFrame } from './CardFrame';
import { PlayerArms } from './Blason';
import { soundManager } from '../managers/SoundManager';
import { usePreference } from '../utils/preferences';
import './GameFilm.css';

export interface FilmPlayer { id: string; name: string; color: string; score: number; isWinner: boolean }
const INTRO = 2000, SCENE = 4400, END = 3400;

function telling(h: Highlight, who: (id?: string) => string): [string, string] {
    const card = h.cards[0] ? CardRegistry.get(h.cards[0])?.name ?? '' : '', pts = (n: number) => `${n} point${n > 1 ? 's' : ''}`;
    switch (h.kind) {
        case 'premiere': return [card === 'Colonie' ? 'La première Colonie' : 'La première Province', `${who(h.playerId)} ouvre la course.`];
        case 'coup': return ['Le grand coup', `${who(h.playerId)} gagne ${pts(h.value)} en un seul tour.`];
        case 'tempete': return ['La tempête', `${who(h.playerId)} joue ${h.value} cartes Action d’affilée.`];
        case 'attaque': return ['Le mauvais coup', `${who(h.playerId)} attaque${card ? ` avec ${card}` : ''} : ${who(h.victimId)} perd ${pts(h.value)}.`];
        case 'tete': return ['Le tournant', `${who(h.playerId)} prend la tête et ne la lâchera plus.`];
        case 'final': return ['La dernière carte', `${who(h.playerId)} met fin à la partie${card ? ` avec ${card}` : ''}.`];
    }
}

export const GameFilm: React.FC<{ moments: Highlight[]; players: FilmPlayer[]; onClose: () => void }> = ({ moments, players, onClose }) => {
    const [step, setStep] = useState(0); // 0: the title, then the scenes, then the end
    const still = usePreference('animations') === 'off';
    const last = moments.length + 1;
    useEffect(() => {
        const t = setTimeout(() => (step >= last ? onClose() : setStep(step + 1)), step === 0 ? INTRO : step >= last ? END : SCENE);
        const m = moments[step - 1];
        if (m) soundManager.play(m.kind === 'attaque' ? 'attack' : m.kind === 'premiere' || m.kind === 'coup' ? 'province' : 'fx_slam', 0.4);
        return () => clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [step]);
    useEffect(() => {
        const key = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
            if (e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); setStep(s => Math.min(last, s + 1)); }
        };
        window.addEventListener('keydown', key);
        return () => window.removeEventListener('keydown', key);
    }, [last, onClose]);

    const name = (id?: string) => players.find(p => p.id === id)?.name ?? '';
    const m = moments[step - 1];
    const winners = players.filter(p => p.isWinner);
    const best = m ? Math.max(1, ...Object.values(m.scores)) : 1;
    const enter = still ? {} : { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.45 } };
    return createPortal(
        <div className="film" role="dialog" aria-label="Le film de la partie" onClick={() => (step >= last ? onClose() : setStep(step + 1))}>
            <AnimatePresence mode="wait">
                {step === 0 && <motion.div key="title" className="film-title" {...enter}><small>Le film de la partie</small><h2>{players.map(p => p.name).join(' · ')}</h2></motion.div>}
                {m && (() => {
                    const [title, text] = telling(m, name), p = players.find(x => x.id === m.playerId);
                    return (
                        <motion.div key={step} className={`film-scene is-${m.kind}`} style={{ ['--pc' as any]: p?.color ?? '#d9b45a' }} {...enter}>
                            <motion.div className="film-cards" initial={still ? false : { scale: 1, rotate: -2 }} animate={{ scale: 1.1, rotate: 1 }} transition={{ duration: SCENE / 1000, ease: 'linear' }}>
                                {(m.cards.length ? m.cards : ['province']).map((c, i, all) => (
                                    <motion.div key={c} className="film-card" style={{ zIndex: 5 - i, ['--i' as any]: i - (all.length - 1) / 2 }}
                                        initial={still ? false : { y: 90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.1 + i * 0.16, type: 'spring', stiffness: 170, damping: 16 }}>
                                        <CardFrame cardId={c} variant="full" />
                                    </motion.div>
                                ))}
                            </motion.div>
                            <div className="film-words">
                                <span className="film-turn">{p && <PlayerArms id={p.id} name={p.name} size={34} />} Tour {m.turn}</span>
                                <h2>{title}</h2>
                                <p>{text}</p>
                                <div className="film-scores">{players.map(x => (
                                    <div key={x.id}><span style={{ color: x.color }}>{x.name}</span><i><motion.b style={{ background: x.color }} initial={still ? false : { width: 0 }} animate={{ width: `${Math.max(0, (m.scores[x.id] ?? 0) / best) * 100}%` }} transition={{ delay: 0.5, duration: 0.9 }} /></i><em>{m.scores[x.id] ?? 0}</em></div>
                                ))}</div>
                            </div>
                        </motion.div>
                    );
                })()}
                {step >= last && (
                    <motion.div key="end" className="film-title" {...enter}>
                        <div className="film-arms">{winners.map(w => <PlayerArms key={w.id} id={w.id} name={w.name} size={120} />)}</div>
                        <h2>{winners.map(w => w.name).join(' et ')}</h2><small>{winners.length > 1 ? 'se partagent la victoire' : `l’emporte avec ${winners[0]?.score ?? 0} PV`}</small>
                    </motion.div>
                )}
            </AnimatePresence>
            <div className="film-foot">{Array.from({ length: last + 1 }, (_, i) => <i key={i} className={i <= step ? 'on' : ''} />)}</div>
            <button className="film-close" onClick={e => { e.stopPropagation(); onClose(); }}>Passer ✕</button>
        </div>, document.body);
};
