/**
 * The retrospective of a finished game: its three or four decisive moments (shared/engine/Highlights.ts), then the
 * favourite character of each player. The cards speak, with the voices heard during the game.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import type { Highlight } from '../../shared/engine/Highlights';
import { CardRegistry } from '../../shared/cards';
import { CardFrame } from './CardFrame';
import { PlayerArms } from './Blason';
import { soundManager } from '../managers/SoundManager';
import { lineOfCard, voicesOf } from '../fx/voices';
import { soundFor } from '../fx/themes';
import { usePreference } from '../utils/preferences';
import './GameFilm.css';

export interface FilmPlayer { id: string; name: string; color: string; score: number; isWinner: boolean; favorite?: { cardId: string; count: number }; deck?: { cardId: string; count: number }[] }
const INTRO = 2200, SCENE = 4400, END = 4200;
/** Before the first voice, between two, and after the last */
const HUSH = 800, BETWEEN = 350, AFTER = 1300;

export interface Scene { kind: Highlight['kind'] | 'vedette'; playerId: string; title: string; text: string; cards: string[]; turn?: number; scores?: Record<string, number> }

/** The moments, then a character for each player: their favourite card, or the one of their deck that has something to say */
export function scenesOf(moments: Highlight[], players: FilmPlayer[], speaks: (cardId: string) => boolean): Scene[] {
    const name = (id?: string) => players.find(p => p.id === id)?.name ?? '';
    const scenes: Scene[] = moments.map(h => { const [title, text] = telling(h, name); return { kind: h.kind, playerId: h.playerId, title, text, cards: h.cards.length ? h.cards : ['province'], turn: h.turn, scores: h.scores }; });
    const shown = new Set(scenes.flatMap(s => s.cards));
    for (const p of [...players].reverse().slice(-4)) {
        const own = [...(p.favorite ? [p.favorite] : []), ...[...(p.deck ?? [])].sort((a, b) => b.count - a.count)].filter(c => speaks(c.cardId));
        const c = own.find(x => !shown.has(x.cardId));
        if (!c) continue;
        shown.add(c.cardId);
        const card = CardRegistry.get(c.cardId)?.name ?? c.cardId;
        scenes.push({ kind: 'vedette', playerId: p.id, title: `La vedette de ${p.name}`, text: c === p.favorite ? (c.count > 1 ? `${card}, achetée ${c.count} fois.` : `${card}, la carte de cette partie.`) : `${card}, ${c.count > 1 ? `${c.count} exemplaires` : 'un exemplaire'} dans son deck.`, cards: [c.cardId] });
    }
    return scenes;
}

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
    // Made once: a voice recorded meanwhile does not change what is being told
    const { scenes, lines } = useMemo(() => {
        const all = scenesOf(moments, players, id => !!voicesOf(id));
        // Two of the cards shown may speak, one after the other
        return { scenes: all, lines: all.map(x => x.cards.map(card => ({ card, line: lineOfCard(card)! })).filter(l => l.line).slice(0, 2)) };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    const [speaking, setSpeaking] = useState(-1);
    const [step, setStep] = useState(0); // 0: the title, then the scenes, then the end
    const still = usePreference('animations') === 'off';
    const last = scenes.length + 1;
    useEffect(() => { lines.flat().forEach(l => soundManager.prepareVoice(l.line.url)); return () => soundManager.hush(); }, [lines]);
    useEffect(() => {
        const m = scenes[step - 1], said = lines[step - 1] ?? [], timers: number[] = [];
        const later = (ms: number, f: () => void) => timers.push(window.setTimeout(f, ms));
        soundManager.hush();
        setSpeaking(-1);
        let ms = HUSH;
        said.forEach((l, i) => { later(ms, () => { setSpeaking(i); soundManager.speak(l.line.url); }); ms += l.line.ms + BETWEEN; });
        later(step === 0 ? INTRO : step >= last ? END : Math.max(SCENE, said.length ? ms - BETWEEN + AFTER : 0), () => (step >= last ? onClose() : setStep(step + 1)));
        if (step === 0) soundManager.playNamed('royal', 0.35);
        else if (step >= last) soundManager.playNamed('react_bravo', 0.5);
        else if (m) {
            soundManager.play(m.kind === 'attaque' ? 'attack' : m.kind === 'premiere' || m.kind === 'coup' ? 'province' : m.kind === 'vedette' ? 'reveal' : 'fx_slam', 0.4);
            // A card without a voice: the sound of its world, as on the table
            if (!said.length) later(HUSH, () => soundManager.playWorld(soundFor(m.cards[0]), 0.5));
        }
        return () => timers.forEach(clearTimeout);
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

    const m = scenes[step - 1], said = lines[step - 1] ?? [], now = said[speaking];
    const winners = players.filter(p => p.isWinner);
    const best = m?.scores ? Math.max(1, ...Object.values(m.scores)) : 1;
    const enter = still ? {} : { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.45 } };
    return createPortal(
        <div className="film" role="dialog" aria-label="Rétrospective de la partie" onClick={() => (step >= last ? onClose() : setStep(step + 1))}>
            <AnimatePresence mode="wait">
                {step === 0 && <motion.div key="title" className="film-title" {...enter}><small>Rétrospective</small><h2>{players.map(p => p.name).join(' · ')}</h2></motion.div>}
                {m && (() => {
                    const p = players.find(x => x.id === m.playerId);
                    return (
                        <motion.div key={step} className={`film-scene is-${m.kind}`} style={{ ['--pc' as any]: p?.color ?? '#d9b45a' }} {...enter}>
                            <motion.div className="film-cards" initial={still ? false : { scale: 1, rotate: -2 }} animate={{ scale: 1.1, rotate: 1 }} transition={{ duration: SCENE / 1000, ease: 'linear' }}>
                                {m.cards.map((c, i, all) => (
                                    <motion.div key={c} className={`film-card ${now?.card === c ? 'speaks' : ''}`} style={{ zIndex: 5 - i, ['--i' as any]: i - (all.length - 1) / 2 }}
                                        initial={still ? false : { y: 90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.1 + i * 0.16, type: 'spring', stiffness: 170, damping: 16 }}>
                                        <CardFrame cardId={c} variant="full" />
                                    </motion.div>
                                ))}
                            </motion.div>
                            <div className="film-words">
                                <span className="film-turn">{p && <PlayerArms id={p.id} name={p.name} size={34} />} {m.turn ? `Tour ${m.turn}` : p?.name}</span>
                                <h2>{m.title}</h2>
                                <p>{m.text}</p>
                                <div className="film-line" aria-live="off">{now && <motion.span key={speaking} {...enter}><i className="film-voice" aria-hidden="true"><b /><b /><b /></i>{CardRegistry.get(now.card)?.name}{now.line.by ? <> · {now.line.name !== now.line.by ? `« ${now.line.name} », ` : ''}voix de {now.line.by}</> : null}</motion.span>}</div>
                                {m.scores && <div className="film-scores">{players.map(x => (
                                    <div key={x.id}><span style={{ color: x.color }}>{x.name}</span><i><motion.b style={{ background: x.color }} initial={still ? false : { width: 0 }} animate={{ width: `${Math.max(0, (m.scores![x.id] ?? 0) / best) * 100}%` }} transition={{ delay: 0.5, duration: 0.9 }} /></i><em>{m.scores![x.id] ?? 0}</em></div>
                                ))}</div>}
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
