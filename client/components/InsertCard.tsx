/**
 * InsertCard - put a card anywhere in your deck (Secret Passage…).
 * The deck is shown as a row of card backs, the top on the left. Between two cards, a slot:
 * click it (or drag the slider for big decks) and the card slides in there at once. Validate.
 */
import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { CardFrame } from './CardFrame';
import './ReorderCards.css';
import './InsertCard.css';

interface InsertCardProps {
    cardId?: string;
    deckCount: number;
    /** Position chosen: 0 = on top of the deck, deckCount = at the bottom */
    onConfirm: (index: number) => void;
}

const MAX_SHOWN = 14;

export const InsertCard: React.FC<InsertCardProps> = ({ cardId, deckCount, onConfirm }) => {
    const [pos, setPos] = useState(0);
    const positions = deckCount + 1;
    // Big deck: the backs overlap more so the row keeps its width
    const overlap = deckCount > 10 ? -46 : deckCount > 6 ? -34 : -20;
    const shown = Math.min(deckCount, MAX_SHOWN);

    const label = pos === 0 ? 'Sur le dessus : piochée en premier'
        : pos === deckCount ? 'Tout en dessous de la pioche'
            : `Après ${pos} carte${pos > 1 ? 's' : ''} (${pos + 1}ᵉ piochée)`;

    // The row: slot, back, slot, back… (for a big deck, the middle backs are not all drawn)
    const backIndexes = deckCount <= MAX_SHOWN
        ? Array.from({ length: deckCount }, (_, i) => i)
        : [...Array.from({ length: shown - 2 }, (_, i) => i), deckCount - 2, deckCount - 1];

    const slot = (index: number) => (
        <button
            key={`slot-${index}`}
            className={`insert-slot ${pos === index ? 'active' : ''}`}
            onClick={() => setPos(index)}
            title={index === 0 ? 'Sur le dessus' : index === deckCount ? 'En dessous' : `Position ${index + 1}`}
        >
            {pos === index && cardId && (
                <motion.div layoutId="insert-card" className="insert-card-preview" transition={{ type: 'spring', stiffness: 500, damping: 36 }}>
                    <CardFrame cardId={cardId} variant="full" showCost={false} />
                </motion.div>
            )}
        </button>
    );

    return (
        <div className="insert-card">
            <div className="reorder-axis insert-axis">
                <span className="reorder-axis-top">▲ Dessus de la pioche</span>
                <span className="reorder-axis-line" />
                <span className="reorder-axis-deep">dessous ▼</span>
            </div>

            <div className="insert-row">
                {slot(0)}
                {backIndexes.map((bi, k) => (
                    <React.Fragment key={bi}>
                        {deckCount > MAX_SHOWN && k === shown - 2 && <span className="insert-gap-dots">…</span>}
                        <div className="insert-back" style={{ marginLeft: k === 0 ? 0 : overlap }} />
                        {slot(bi + 1)}
                    </React.Fragment>
                ))}
            </div>

            {deckCount > 6 && (
                <input
                    className="insert-slider"
                    type="range"
                    min={0}
                    max={deckCount}
                    value={pos}
                    onChange={e => setPos(Number(e.target.value))}
                />
            )}

            <div className="insert-label">{label}</div>

            <motion.button
                className="confirm-btn-medieval"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onConfirm(Math.min(pos, positions - 1))}
            >
                Placer ici
            </motion.button>
        </div>
    );
};
