import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { PublicGameState } from '../../shared/types/SerializedState';
import { KingdomHelper, KingdomCardGroup } from '../utils/KingdomHelper';
import { CardFrame } from './CardFrame';
import { FitToBox } from './FitToBox';
import './KingdomOverviewModal.css';

interface KingdomOverviewModalProps {
    isOpen: boolean;
    onClose: () => void;
    gameState: PublicGameState;
}

/**
 * KingdomOverviewModal - A full-screen overlay displaying all cards in the current game.
 * Organized by category and sorted by cost then name.
 */
export const KingdomOverviewModal: React.FC<KingdomOverviewModalProps> = ({ isOpen, onClose, gameState }) => {
    // Aggregate cards from game state
    const allGroups = useMemo(() => KingdomHelper.getAllGameCards(gameState), [gameState]);
    const pages = useMemo(() => [...new Set(allGroups.map(g => g.page))], [allGroups]);
    const [page, setPage] = useState<string>('Tout');
    useEffect(() => { if (isOpen) setPage('Tout'); }, [isOpen]);
    const cardGroups = page === 'Tout' || !pages.includes(page as any) ? allGroups : allGroups.filter(g => g.page === page);

    // Many cards: the sections sit side by side on a wider sheet, so that everything stays as big as possible
    const dense = cardGroups.reduce((n, g) => n + g.cards.length, 0) > 24;

    return (
        <AnimatePresence>
            {isOpen && (
                <div className="kingdom-modal-container">
                    {/* Backdrop */}
                    <motion.div
                        className="kingdom-modal-backdrop"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                    />

                    {/* Content */}
                    <motion.div
                        className="kingdom-modal-content"
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                    >
                        <div className="kingdom-modal-header">
                            <div className="header-decoration left" />
                            <h2 className="kingdom-modal-title">RÉSUMÉ DU ROYAUME</h2>
                            <div className="header-decoration right" />
                            <button className="kingdom-modal-close" onClick={onClose} title="Fermer">
                                &times;
                            </button>
                        </div>

                        {pages.length > 1 && (
                            <div className="kingdom-tabs">
                                {['Tout', ...pages].map(p => (
                                    <button key={p} className={p === page ? 'active' : ''} onClick={() => setPage(p)}>{p}</button>
                                ))}
                            </div>
                        )}
                        <div className="kingdom-modal-body">
                            {/* Everything at once: the cards are scaled down to fit, no scrolling */}
                            <FitToBox className="kingdom-overview-fit" key={page}><div className="kingdom-overview-content" style={dense ? { width: 2300 } : undefined}>
                            {cardGroups.map((group: KingdomCardGroup) => (
                                <div key={group.title} className={`kingdom-section ${!dense && group.cards.length > 6 ? 'wide' : ''}`}>
                                    <div className="section-header">
                                        <h3 className="section-title">{group.title}</h3>
                                        <div className="section-line" />
                                    </div>
                                    <div className="kingdom-card-grid">
                                        {group.cards.map(({ card, copies, note }) => (
                                            <div key={card.id} className="kingdom-card-item">
                                                <CardFrame
                                                    cardId={card.id}
                                                    variant="full"
                                                    showCount={false}
                                                />
                                                {copies && <span className="kingdom-card-copies">×{copies}</span>}
                                                {note && <span className="kingdom-card-note">{note}</span>}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                            </div></FitToBox>
                        </div>

                        <div className="kingdom-modal-footer">
                            <button className="kingdom-footer-close-btn" onClick={onClose}>
                                RETOUR AU JEU
                            </button>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
};
