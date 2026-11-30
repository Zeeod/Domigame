import React, { createContext, useContext, useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CardFrame } from '../components/CardFrame';
import { getPreferences } from '../utils/preferences';

interface FlyingCard {
    id: string; // Unique animation ID
    cardId: string;
    instanceId?: string; // For hiding the specific instance in hand
    startRect: DOMRect;
    target: 'discard' | 'deck' | 'hand' | 'trash';
    delay?: number;
}

interface GameAnimationsContextType {
    playGainAnimation: (cardId: string, instanceId: string | undefined, startRect: DOMRect, target?: 'discard' | 'deck' | 'hand' | 'trash', delayMs?: number) => void;
    playShuffleAnimation: (startRect: DOMRect, targetRect: DOMRect) => void;
    registerTarget: (name: string, element: HTMLElement | null) => void;
    hiddenIds: Set<string>; // IDs of cards currently animating
    /** Cards that have just arrived in the hand (lit for a moment) */
    freshIds: Set<string>;
}

/** A card drawn: slow enough to be read on its way */
const DRAW_MS = 620;

const GameAnimationsContext = createContext<GameAnimationsContextType | null>(null);

export const useGameAnimations = () => {
    const context = useContext(GameAnimationsContext);
    if (!context) throw new Error('useGameAnimations must be used within GameAnimationsProvider');
    return context;
};

export const GameAnimationsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [flyingCards, setFlyingCards] = useState<FlyingCard[]>([]);
    const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());
    const [freshIds, setFreshIds] = useState<Set<string>>(new Set());
    const light = (instanceId: string) => {
        setFreshIds(prev => new Set(prev).add(instanceId));
        setTimeout(() => setFreshIds(prev => { const next = new Set(prev); next.delete(instanceId); return next; }), 1300);
    };
    const targetsRef = useRef<Record<string, HTMLElement>>({});

    const registerTarget = useCallback((name: string, element: HTMLElement | null) => {
        if (element) {
            targetsRef.current[name] = element;
        } else {
            delete targetsRef.current[name];
        }
    }, []);

    const playGainAnimation = useCallback((cardId: string, instanceId: string | undefined, startRect: DOMRect, target: 'discard' | 'deck' | 'hand' | 'trash' = 'discard', delayMs = 0) => {
        const level = getPreferences().animations;
        if (level === 'off') return;
        if (level !== 'full') { if (instanceId && target === 'hand') light(instanceId); return; }
        const id = `fly-${Date.now()}-${Math.random()}`;
        setTimeout(() => setFlyingCards(prev => [...prev, { id, cardId, instanceId, startRect, target }]), delayMs);

        // Hide the card in destination if it has an instanceId (e.g. going to hand)
        if (instanceId && target === 'hand') {
            setHiddenIds(prev => {
                const next = new Set(prev);
                next.add(instanceId);
                return next;
            });
        }

        // Auto-remove after animation
        const duration = delayMs + (target === 'hand' ? DRAW_MS : 450) + 30; // Match animation duration
        setTimeout(() => {
            setFlyingCards(prev => prev.filter(c => c.id !== id));
            // Unhide
            if (instanceId && target === 'hand') {
                setHiddenIds(prev => {
                    const next = new Set(prev);
                    next.delete(instanceId);
                    return next;
                });
                light(instanceId);
            }
        }, duration);
    }, []);

    const playShuffleAnimation = useCallback((startRect: DOMRect) => {
        // Trigger a burst of cards flying from Discard to Deck
        if (getPreferences().animations === 'off') return;
        const count = 5;
        for (let i = 0; i < count; i++) {
            setTimeout(() => {
                const id = `shuffle-${Date.now()}-${i}`;
                // Use a generic card back or a specific card ID if available
                // Here we use 'copper' as a placeholder, but in a real shuffle it's face down anyway
                setFlyingCards(prev => [...prev, {
                    id,
                    cardId: 'copper', // Placeholder
                    startRect,
                    target: 'deck'
                }]);

                // Remove after animation
                setTimeout(() => {
                    setFlyingCards(prev => prev.filter(c => c.id !== id));
                }, 520);
            }, i * 70);
        }
    }, []);

    return (
        <GameAnimationsContext.Provider value={{ playGainAnimation, playShuffleAnimation, registerTarget, hiddenIds, freshIds }}>
            {children}
            <FlyingCardsLayer cards={flyingCards} targets={targetsRef.current} />
        </GameAnimationsContext.Provider>
    );
};

// --- Layer Component ---
const FlyingCardsLayer: React.FC<{ cards: FlyingCard[]; targets: Record<string, HTMLElement> }> = ({ cards, targets }) => {
    return (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 9999, overflow: 'hidden' }}>
            <AnimatePresence>
                {cards.map(card => {
                    const targetEl = targets[card.target];
                    if (!targetEl) return null;

                    const endRect = targetEl.getBoundingClientRect();
                    if (card.target === 'hand') return <DrawnCard key={card.id} card={card} hand={targetEl} handRect={endRect} />;

                    // Logic for Arc:
                    // If going to hand, we want a nice arc upwards.
                    // Midpoint X is average. Midpoint Y is higher (smaller value) than both start and end.
                    const startX = card.startRect.left + card.startRect.width / 2;
                    const startY = card.startRect.top;
                    // Target center of the destination zone instead of left edge
                    const endX = endRect.left + endRect.width / 2 - card.startRect.width / 2;
                    const endY = endRect.top + endRect.height / 2 - card.startRect.height / 2;

                    // Calculate a control point for the arc
                    // A simple way is to use keyframes that overshoot Y constraints
                    // Let's just arc "up" by 150px relative to the highest point
                    const minY = Math.min(startY, endY);
                    const arcHeight = 60;
                    const midY = minY - arcHeight;

                    // Rotation logic: if coming from Deck/Trash (shuffled), flip it.
                    // Start face down (rotateY 180) -> End face up (rotateY 0)
                    const initialRotateY = 0;

                    return (
                        <motion.div
                            key={card.id}
                            initial={{
                                position: 'absolute',
                                left: startX,
                                top: startY,
                                width: card.startRect.width,
                                height: card.startRect.height,
                                opacity: 1,
                                scale: 1,
                                zIndex: 100,
                                rotateY: initialRotateY,
                                perspective: 1000
                            }}
                            animate={{
                                left: [startX, endX],
                                top: [startY, midY, endY], // Keyframes for Arc
                                width: endRect.width, // Try to match target width? Or keep fixed?
                                height: endRect.height,
                                scale: 1, // Stay full size
                                opacity: 1,
                                rotateY: 0
                            }}
                            transition={{
                                duration: 0.45,
                                ease: "easeInOut",
                                times: [0, 1] // Corresponding to the keyframes. For 3-point top, framer handles it.
                                // Actually for 3 points top: [0, 0.5, 1] is default
                            }}
                        // Remove exit animation to prevent ghosting or fading 
                        // The real card appears exactly when this disappears (controlled by parent timeout)
                        >
                            <CardFrame cardId={card.cardId} variant="full" showCost={false} />
                        </motion.div>
                    );
                })}
            </AnimatePresence>
        </div>
    );
};

/** A drawn card: face down on the deck, it turns over on its way to its own place in the hand */
const DrawnCard: React.FC<{ card: FlyingCard; hand: HTMLElement; handRect: DOMRect }> = ({ card, hand, handRect }) => {
    const [to] = useState(() => {
        const slot = hand.querySelector(`[data-card-id="${card.cardId}"]`)?.getBoundingClientRect();
        if (slot && slot.width > 0) return slot;
        const { width, height } = card.startRect;
        return new DOMRect(handRect.left + (handRect.width - width) / 2, handRect.top + (handRect.height - height) / 2, width, height);
    });
    const from = card.startRect;
    // The card has its final size; it starts as small as the deck
    const scale = from.width / to.width;
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    const t = { duration: DRAW_MS / 1000, ease: [0.3, 0.6, 0.3, 1] as any };
    return (
        <motion.div
            className="drawn-card"
            style={{ left: to.left, top: to.top, width: to.width, height: to.height }}
            initial={{ x: dx, y: dy, scale }}
            animate={{ x: 0, y: [dy, Math.min(dy, 0) - 40, 0], scale: [scale, 1.12, 1] }}
            transition={t}
        >
            <motion.div className="drawn-card-turn" initial={{ rotateY: 180 }} animate={{ rotateY: 0 }} transition={t}>
                <div className="drawn-card-face"><CardFrame cardId={card.cardId} variant="full" showCost={false} /></div>
                <div className="drawn-card-back" />
            </motion.div>
        </motion.div>
    );
};
