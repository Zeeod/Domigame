/** What friends keep of their games: the feat just done (a banner), the feats of everyone, and the kept Kingdoms */
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { CardRegistry } from '../../shared/cards';
import { EXPLOITS, exploitById } from '../../shared/exploits';
import { api } from '../hooks/useMember';
import { soundManager } from '../managers/SoundManager';
import { CardChip } from './KingdomExtras';
import './Souvenirs.css';
import { Icone, withIcons } from './Icone';

export interface ExploitSeen { key: number; playerId: string; id: string; name: string; color: string; first: boolean }

/** One at a time, a few seconds each */
export const ExploitToast: React.FC<{ queue: ExploitSeen[]; onDone: (key: number) => void }> = ({ queue, onDone }) => {
    const now = queue[0], e = now && exploitById(now.id);
    useEffect(() => {
        if (!now) return;
        soundManager.playNamed('exploit', 0.45);
        const t = setTimeout(() => onDone(now.key), 3600);
        return () => clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [now?.key]);
    return createPortal(
        <AnimatePresence>
            {now && e && (
                <motion.div key={now.key} className="exploit-toast" role="status" initial={{ opacity: 0, x: '-50%', y: -70 }} animate={{ opacity: 1, x: '-50%', y: 0 }}
                    exit={{ opacity: 0, x: '-50%', y: -50 }} transition={{ type: 'spring', stiffness: 260, damping: 22 }}>
                    <span className="exploit-icon">{withIcons(e.icon)}</span>
                    <span><b>{e.name}</b><small><i style={{ color: now.color }}>{now.name}</i> · {e.how}{now.first ? ' · première fois !' : ''}</small></span>
                </motion.div>
            )}
        </AnimatePresence>, document.body);
};

export const Modal: React.FC<{ title: string; onClose: () => void; children: React.ReactNode }> = ({ title, onClose, children }) => {
    useEffect(() => {
        const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', key);
        return () => window.removeEventListener('keydown', key);
    }, [onClose]);
    return createPortal(
        <div className="picker-overlay" onClick={onClose}>
            <div className="picker-modal kx-modal is-fitted" role="dialog" aria-label={title} onClick={e => e.stopPropagation()}>
                <div className="picker-header"><h3>{title}</h3><button className="close-btn" onClick={onClose} aria-label="Fermer">✕</button></div>
                {children}
            </div>
        </div>, document.body);
};

export const ExploitsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
    const [done, setDone] = useState<Record<string, { names: string[]; mine: number }> | null>(null);
    const [error, setError] = useState('');
    useEffect(() => { api('/exploits').then(r => setDone(r.exploits)).catch(e => setError(e.message)); }, []);
    return (
        <Modal title="Exploits" onClose={onClose}>
            <div className="kx-hint">{error || 'De petits défis, sans classement. Le jeu les remarque tout seul.'}</div>
            <div className="exploit-grid">
                {EXPLOITS.map(e => {
                    const d = done?.[e.id];
                    return (
                        <div key={e.id} className={`exploit-cell ${d?.mine ? 'mine' : ''}`}>
                            <span className="exploit-icon">{withIcons(e.icon)}</span>
                            <div><b>{e.name}{d && d.mine > 1 ? ` ×${d.mine}` : ''}</b><p>{e.how}</p>{!!d?.names.length && <small>Réussi par {d.names.join(', ')}</small>}</div>
                        </div>
                    );
                })}
            </div>
        </Modal>
    );
};

export interface KeptKingdom {
    id: number; name: string; by: string; mine: boolean; cards: string[]; landscapes: string[];
    bane?: string; druidBoons?: string[]; riverboatCard?: string; approachingArmyPile?: string; mouseCard?: string; traitTargets?: Record<string, string>;
}

export const KeptKingdomsModal: React.FC<{ readOnly: boolean; onChoose: (k: KeptKingdom) => void; onClose: () => void }> = ({ readOnly, onChoose, onClose }) => {
    const [list, setList] = useState<KeptKingdom[] | null>(null);
    const [error, setError] = useState('');
    const [sure, setSure] = useState<number | null>(null);
    useEffect(() => { api('/kingdoms').then(r => setList(r.kingdoms)).catch(e => setError(e.message)); }, []);
    const forget = (id: number) => {
        if (sure !== id) { setSure(id); return; }
        setSure(null);
        api('/kingdoms/forget', { id }).then(r => setList(r.kingdoms)).catch(e => setError(e.message));
    };
    return (
        <Modal title="Nos royaumes" onClose={onClose}>
            <div className="kx-hint">{error || 'Les royaumes gardés par vous et vos amis à la fin d’une partie. Clic droit (ou appui long) sur une carte pour la voir.'}</div>
            <div className="kx-list">
                {(list || []).map(k => (
                    <div key={k.id} className="kx-set">
                        <div className="kx-set-head">
                            <span className="kx-set-name">{k.name}</span>
                            <span className="kx-set-book">gardé par {k.by}</span>
                            {k.mine && <button className="kept-forget" onClick={() => forget(k.id)} onBlur={() => setSure(null)}>{sure === k.id ? 'Vraiment retirer ?' : 'Retirer'}</button>}
                            {!readOnly && <button className="kx-choose" onClick={() => onChoose(k)}>Choisir</button>}
                        </div>
                        <div className="kx-chips">
                            {k.landscapes.map(id => <CardChip key={id} id={id} kind="landscape" />)}
                            {[...k.cards].sort((a, b) => (CardRegistry.get(a)?.cost ?? 0) - (CardRegistry.get(b)?.cost ?? 0)).map(id => <CardChip key={id} id={id} />)}
                        </div>
                    </div>
                ))}
                {list?.length === 0 && <div className="kx-empty">Aucun royaume gardé pour l’instant. À la fin d’une partie, touchez « Garder ce royaume ».</div>}
            </div>
        </Modal>
    );
};

/** At the end of a game */
export const KeepKingdom: React.FC<{ keep: (name: string) => Promise<{ success: boolean; error?: string }> }> = ({ keep }) => {
    const [name, setName] = useState<string | null>(null);
    const [said, setSaid] = useState('');
    const [busy, setBusy] = useState(false);
    if (said) return <span className="keep-said" role="status">{said}</span>;
    if (name === null) return <button className="btn-premium btn-secondary-premium" onClick={() => setName('')}><Icone name="coeur" /> Garder ce royaume</button>;
    return (
        <form className="keep-form" onSubmit={async e => {
            e.preventDefault();
            setBusy(true);
            const r = await keep(name);
            setSaid(r.success ? 'Royaume gardé : il est dans « Nos royaumes »' : r.error || 'Le royaume n’a pas pu être gardé.');
        }}>
            <input value={name} onChange={e => setName(e.target.value)} maxLength={40} placeholder="Nom du royaume" aria-label="Nom du royaume" autoFocus />
            <button className="btn-premium" disabled={busy}>Garder</button>
        </form>
    );
};
