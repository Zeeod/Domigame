/**
 * WayPicker - Menagerie: play an Action card normally, or as one of the game's Ways.
 * A small bubble opens right above the card that was clicked (no big window): a gold button
 * "Jouer normalement", then one chip per Way (picture, name, what it does). Click outside or Esc: cancel.
 */
import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { CardRegistry } from '../../shared/cards';
import { cardImageUrl } from '../utils/cardImage';
import './WayPicker.css';

interface WayPickerProps {
    cardId: string;
    ways: string[];
    /** Card clicked, in screen pixels */
    anchor: DOMRect | null;
    onPlay: (wayId?: string) => void;
    onCancel: () => void;
}

const boardScale = () => !document.querySelector('.board-layout') ? 1 : parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--layout-scale')) || 1;

/** The Way's effect, short (its own text without "Au lieu de suivre les instructions…") */
function shortWay(wayId: string): string {
    const text = (CardRegistry.get(wayId) as any)?.description || '';
    return text.replace(/^[^:]*:\s*/, '').trim() || text;
}

export const WayPicker: React.FC<WayPickerProps> = ({ cardId, ways, anchor, onPlay, onCancel }) => {
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onCancel]);

    // Above the card (the picker lives inside the scaled board: board pixels)
    const k = boardScale();
    const W = 300;
    const boardW = window.innerWidth / k, boardH = window.innerHeight / k;
    const cx = anchor ? (anchor.left + anchor.width / 2) / k : boardW / 2;
    const left = Math.min(Math.max(8, cx - W / 2), boardW - W - 8);
    const bottom = anchor ? boardH - anchor.top / k + 12 : boardH / 2;
    const name = CardRegistry.get(cardId)?.name ?? cardId;

    return (
        <div className="way-picker-backdrop" onClick={onCancel}>
            <motion.div
                className="way-picker"
                style={{ left, bottom, width: W, ['--arrow-x' as any]: `${Math.min(Math.max(16, cx - left), W - 16)}px` }}
                initial={{ opacity: 0, y: 10, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                onClick={e => e.stopPropagation()}
            >
                <div className="way-picker-title">Jouer <strong>{name}</strong></div>
                <button className="way-picker-normal" onClick={() => onPlay()}>▶ Jouer normalement</button>
                <div className="way-picker-sep">ou en suivant une Voie</div>
                {ways.map(wayId => (
                    <button key={wayId} className="way-picker-way" onClick={() => onPlay(wayId)} title={(CardRegistry.get(wayId) as any)?.description}>
                        <span className="way-picker-thumb" style={{ backgroundImage: `url(${cardImageUrl(wayId)})` }} />
                        <span className="way-picker-text">
                            <span className="way-picker-name">{CardRegistry.get(wayId)?.name ?? wayId}</span>
                            <span className="way-picker-desc">{shortWay(wayId)}</span>
                        </span>
                    </button>
                ))}
            </motion.div>
        </div>
    );
};

/** "Voie du cheval" -> "Cheval": the chip has little room */
function wayShortName(wayId: string): string {
    const name = CardRegistry.get(wayId)?.name ?? wayId;
    const short = name.replace(/^Voie\s+(du|de la|de l'|des|de)\s*/i, '');
    return short.charAt(0).toUpperCase() + short.slice(1);
}

/**
 * On a computer: the Ways shown on an Action card of the hand when the mouse is over it.
 * A click on the card plays it normally, a click on a chip plays it as that Way.
 */
export const WayChips: React.FC<{ ways: string[]; onPlay: (wayId: string) => void }> = ({ ways, onPlay }) => (
    <div className="hand-way-chips" onClick={e => e.stopPropagation()}>
        {ways.map(wayId => (
            <button
                key={wayId}
                type="button"
                className="hand-way-chip"
                title={`Jouer en suivant la ${CardRegistry.get(wayId)?.name ?? wayId} : ${shortWay(wayId)}`}
                onClick={e => { e.stopPropagation(); onPlay(wayId); }}
            >
                <span className="hand-way-chip-thumb" style={{ backgroundImage: `url(${cardImageUrl(wayId)})` }} />
                <span className="hand-way-chip-name">{wayShortName(wayId)}</span>
            </button>
        ))}
    </div>
);
