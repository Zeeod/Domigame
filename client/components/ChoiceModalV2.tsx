import React from 'react';
import { isPhone } from '../utils/device';
import { SelectionOverlay } from './SelectionOverlay';
import { SmartCardOverlay, mapDecisionToOverlayProps } from './SmartCardOverlay';
import { UniversalOverlay } from './UniversalOverlay';
import { CardFrame } from './CardFrame';
import { CardRegistry } from '../../shared/cards/index';
import { SentryOverlay } from './SentryOverlay';
import './ChoiceModal.css';
import { withIcons } from './Icone';
import { ChoiceVeil } from './ChoiceVeil';

// Reuse existing interfaces or define new ones compatible with GameState
interface CardData {
    id: string;
    instanceId: string;
    name: string;
}

/** The card an option speaks of ("Complot"), when there is only one of that name: shown as a card */
let byName: Map<string, string | null> | undefined;
function cardOfOption(label: string): string | undefined {
    if (CardRegistry.get(label)) return label;
    if (!byName) {
        byName = new Map();
        for (const c of Object.values(CardRegistry.getAll()))
            if (!c.types.some(t => ['EVENT', 'PROJECT', 'LANDMARK', 'WAY', 'TRAIT', 'PROPHECY', 'ALLY', 'BOON', 'HEX', 'STATE', 'ARTIFACT'].includes(t))) byName.set(c.name, byName.has(c.name) ? null : c.id);
    }
    return byName.get(label) ?? undefined;
}

interface PendingChoice {
    id: string;
    playerId: string;
    type: string;
    message: string;
    min?: number;
    max?: number;
    options?: any[];
    context?: any;
    cards?: CardData[];
    constraints?: any;
}

interface SupplyPile {
    cardId: string;
    count: number;
    topCardId?: string;
}

interface ChoiceModalProps {
    choice: PendingChoice;
    hand: CardData[];
    discard: CardData[];
    revealed: CardData[];
    supply: Record<string, SupplyPile>;
    onChoose: (choiceId: string, payload: any) => void;
}

export const ChoiceModalV2: React.FC<ChoiceModalProps> = ({
    choice,
    hand,
    discard,
    revealed,
    supply,
    onChoose
}) => {
    const type = choice.type;
    // Choices of several options (Pawn: choose two): picked first, then confirmed
    const [picked, setPicked] = React.useState<number[]>([]);
    React.useEffect(() => setPicked([]), [choice?.id]);
    const optMax: number = choice.constraints?.max ?? 1;
    const optMin: number = choice.constraints?.min ?? optMax;

    // Helpers
    const handleOption = (index: number) => {
        if (optMax <= 1) {
            onChoose(choice.id, { type: 'OPTION', optionIndex: index });
            return;
        }
        setPicked(prev => prev.includes(index) ? prev.filter(i => i !== index)
            : prev.length >= optMax ? prev : [...prev, index].sort((a, b) => a - b));
    };

    const handleSupplyChoice = (cardId: string) => {
        onChoose(choice.id, { type: 'SUPPLY', cardId });
    };

    const handleUniversalConfirm = (selectedIds: string[]) => {
        if (type === 'REORDER') {
            onChoose(choice.id, { type: 'REORDER_IDS', order: selectedIds });
        } else {
            onChoose(choice.id, { type: 'CARDS', cardInstanceIds: selectedIds });
        }
    };

    const handleSentryConfirm = (payload: { trash: string[], discard: string[], reorder: string[] }) => {
        onChoose(choice.id, {
            type: 'SENTRY_DECISION',
            ...payload
        });
    };

    const handleCompositeConfirm = (result: any) => {
        onChoose(choice.id, result);
    };

    // --- UNIVERSAL CARD SELECTION (CHOOSE_CARDS, SELECT_CARDS, ZONE_SEARCH, REORDER) ---
    const isUniversalSelection =
        type === 'CHOOSE_CARDS' ||
        type === 'SELECT_CARDS' ||
        type === 'ZONE_SEARCH' ||
        type === 'REORDER';

    if (isUniversalSelection) {
        const mapToInstance = (c: CardData) => ({ id: c.id, instanceId: c.instanceId });
        return (
            <SelectionOverlay
                decision={choice as any}
                playerHand={hand.map(mapToInstance) as any}
                playerDiscard={discard.map(mapToInstance) as any}
                revealedCards={revealed.map(mapToInstance) as any}
                onConfirm={handleUniversalConfirm}
            />
        );
    }

    // --- COMPOSITE FILTER (SmartCardOverlay - multi-bucket drag & drop) ---
    if (type === 'COMPOSITE_FILTER') {
        const overlayProps = mapDecisionToOverlayProps(choice as any, null as any);
        if (overlayProps) {
            return (
                <div className="choice-modal-overlay">
                    <SmartCardOverlay
                        {...overlayProps}
                        onConfirm={handleCompositeConfirm}
                    />
                </div>
            );
        }
    }

    // --- SENTRY (SENTRY_INTERACTION) ---
    if (type === 'SENTRY_INTERACTION') {
        const mapToInstance = (c: CardData) => ({ id: c.id, instanceId: c.instanceId });
        const sentryCards = (choice.context?.cards || choice.cards || revealed).map(mapToInstance);
        return (
            <div className="choice-modal-overlay">
                <SentryOverlay
                    cards={sentryCards as any}
                    onComplete={handleSentryConfirm}
                />
            </div>
        );
    }

    // --- DECK INSERTION (UniversalOverlay INSERT mode) ---
    if (type === 'DECK_INSERTION') {
        const mapToInstance = (c: CardData) => ({ id: c.id, instanceId: c.instanceId });
        const cardToInsert = choice.context?.card
            ? mapToInstance(choice.context.card)
            : null;
        const deckCount = choice.context?.deckCount ?? 0;

        return (
            <div className="choice-modal-overlay">
                <div className="choice-modal">
                    <div className="choice-header">
                        <h2>{choice.message || 'Où insérer la carte ?'}</h2>
                    </div>
                    <UniversalOverlay
                        mode="INSERT"
                        title={choice.message || 'Insertion dans la pioche'}
                        cardToInsert={cardToInsert as any}
                        deckCount={deckCount}
                        onConfirmInsert={(index) => {
                            onChoose(choice.id, { type: 'INSERT_AT', index });
                        }}
                    />
                </div>
            </div>
        );
    }

    // --- YES/NO (YES_NO prompt type) ---
    if (type === 'YES_NO') {
        return (
            <ChoiceVeil choiceId={choice.id} message={choice.message || 'Nommez une carte'}>
                <div className="choice-modal yes-no-modal">
                    <div className="choice-header">
                        <h2>{withIcons(choice.message)}</h2>
                    </div>
                    <div className="choice-options-list yes-no-options">
                        <button
                            className="option-button medieval yes-btn"
                            onClick={() => onChoose(choice.id, { type: 'YES_NO', value: true })}
                        >
                            Oui
                        </button>
                        <button
                            className="option-button medieval no-btn"
                            onClick={() => onChoose(choice.id, { type: 'YES_NO', value: false })}
                        >
                            Non
                        </button>
                    </div>
                </div>
            </ChoiceVeil>
        );
    }

    // --- CONFIRM (acknowledge) ---
    if (type === 'CONFIRM') {
        return (
            <ChoiceVeil choiceId={choice.id} message={choice.message || 'Nommez une carte'}>
                <div className="choice-modal confirm-modal">
                    <div className="choice-header">
                        <h2>{withIcons(choice.message)}</h2>
                    </div>
                    <div className="choice-options-list">
                        <button
                            className="option-button medieval"
                            onClick={() => onChoose(choice.id, { type: 'CONFIRM' })}
                        >
                            OK
                        </button>
                    </div>
                </div>
            </ChoiceVeil>
        );
    }

    // --- NAME_CARD (type a card name) ---
    if (type === 'NAME_CARD') {
        return (
            <NameCardModal known={knownCards(supply, hand, discard)}
                choice={choice}
                onChoose={onChoose}
            />
        );
    }

    // --- SELECT_OPTION / CHOOSE_OPTION ---
    // An icon for each option, from what it gives (cards, actions, coins…)
    function optionIcon(label: string): string {
        const t = (label || '').toLowerCase();
        if (/^(non|ne rien|aucun|passer|refuser)/.test(t)) return '✖';
        if (/^oui|^accepter/.test(t)) return '✔';
        if (t.includes('carte') && /\+\s*\d/.test(t) && !t.includes('action') && !t.includes('achat')) return '🃏';
        if (t.includes('action') && /\+/.test(t) && !t.includes('carte')) return '⚡';
        if (t.includes('achat') && /\+/.test(t)) return '🛒';
        if (t.includes('💰') || t.includes('pièce')) return '🪙';
        if (t.includes('écart')) return '🗑️';
        if (t.includes('défauss')) return '♻️';
        if (t.includes('villageois')) return '👥';
        if (t.includes('coffre')) return '💰';
        if (t.includes('faveur')) return '🤝';
        if (t.includes('dette')) return '⬡';
        if (t.includes('malédiction')) return '💀';
        if (t.includes('pioche')) return '📚';
        if (t.includes('main')) return '✋';
        if (t.includes('reçoi') || t.includes('recev') || t.includes('gagn')) return '📥';
        if (t.includes('pv') || t.includes('victoire')) return '🏆';
        return '✦';
    }

    const isOption = type === 'SELECT_OPTION' || choice.context?.specialAction === 'CHOOSE_OPTION';
    if (isOption) {
        return (
            <ChoiceVeil choiceId={choice.id} message={choice.message || 'Nommez une carte'}>
                <div className="choice-modal option-selection-modal">
                    <div className="choice-header">
                        <h2>{withIcons(choice.message)}</h2>
                    </div>
                    <div className="choice-options-list">
                        {(choice.options || []).map((opt: any, idx: number) => {
                            const label = typeof opt === 'string' ? opt : opt.label;
                            const optionCard = cardOfOption(label);

                            return (
                                <div key={idx} className="option-item" onClick={() => handleOption(idx)}>
                                    {optionCard ? (
                                        <CardFrame
                                            cardId={optionCard}
                                            variant="mini"
                                            selected={picked.includes(idx)}
                                            isSelectable={true}
                                        />
                                    ) : (
                                        <button className={`option-tile ${picked.includes(idx) ? 'picked' : ''}`}>
                                            <span className="option-tile-icon" aria-hidden="true">{withIcons(optionIcon(label))}</span>
                                            <span className="option-tile-label">{withIcons(label)}</span>
                                            {picked.includes(idx) && <span className="option-tile-check">{optMax > 1 ? picked.indexOf(idx) + 1 : '✓'}</span>}
                                        </button>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                    {optMax > 1 && (
                        <div className="option-confirm-row">
                            <button
                                className="option-button medieval option-confirm"
                                disabled={picked.length < optMin}
                                onClick={() => onChoose(choice.id, { type: 'OPTIONS', optionIndices: picked })}
                            >
                                Valider ({picked.length}/{optMax})
                            </button>
                        </div>
                    )}
                </div>
            </ChoiceVeil>
        );
    }

    // --- SELECT_SUPPLY ---
    if (type === 'SELECT_SUPPLY') {
        return (
            <ChoiceVeil choiceId={choice.id} message={choice.message || 'Nommez une carte'}>
                <div className="choice-modal supply-selection-modal">
                    <div className="choice-header">
                        <h2>{withIcons(choice.message)}</h2>
                    </div>
                    <div className="choice-supply-grid">
                        {Object.entries(supply)
                            .filter(([_, pile]) => pile.count > 0)
                            .map(([cardId, pile]) => (
                                <div key={cardId} className="supply-option-wrapper">
                                    <CardFrame
                                        cardId={pile.topCardId || cardId}
                                        variant="mini"
                                        showCost={true}
                                        count={pile.count}
                                        showCount={true}
                                        isSelectable={true}
                                        onClick={() => handleSupplyChoice(cardId)}
                                    />
                                </div>
                            ))
                        }
                    </div>
                </div>
            </ChoiceVeil>
        );
    }

    // Fallback: unknown type - show a diagnostic message in dev
    if (process.env.NODE_ENV === 'development') {
        console.warn(`[ChoiceModalV2] Unhandled choice type: "${type}"`, choice);
    }

    return null;
};

/** The cards of this game, by price: one tap names them (typing is only needed for another card) */
function knownCards(supply: Record<string, SupplyPile>, hand: CardData[], discard: CardData[]): string[] {
    const ids = new Set<string>();
    for (const [pileId, pile] of Object.entries(supply || {})) {
        const mixed = CardRegistry.get(pileId)?.mixedPile?.cards;
        if (mixed?.length) mixed.forEach(id => ids.add(id)); else ids.add(pile.topCardId || pileId);
    }
    [...(hand || []), ...(discard || [])].forEach(c => ids.add(c.id));
    return [...ids].filter(id => CardRegistry.get(id)).sort((a, b) => (CardRegistry.get(b)!.cost ?? 0) - (CardRegistry.get(a)!.cost ?? 0) || CardRegistry.get(a)!.name.localeCompare(CardRegistry.get(b)!.name, 'fr'));
}

// --- Sub-component for NAME_CARD ---
const NameCardModal: React.FC<{ choice: any; known: string[]; onChoose: (id: string, payload: any) => void }> = ({ choice, known, onChoose }) => {
    const [query, setQuery] = React.useState('');
    const [suggestions, setSuggestions] = React.useState<string[]>([]);

    const handleInput = (val: string) => {
        setQuery(val);
        if (val.length < 2) {
            setSuggestions([]);
            return;
        }
        const lower = val.toLowerCase();
        // Search CardRegistry for matching cards
        const allIds: string[] = (CardRegistry as any).getAllIds?.() ?? [];
        const matches = allIds
            .filter((id: string) => {
                const def = CardRegistry.get(id);
                return def?.name?.toLowerCase().includes(lower);
            })
            .slice(0, 8);
        setSuggestions(matches);
    };

    const confirm = (cardId: string) => {
        onChoose(choice.id, { type: 'NAMED_CARD', cardId });
    };

    return (
        <ChoiceVeil choiceId={choice.id} message={choice.message || 'Nommez une carte'}>
            <div className="choice-modal name-card-modal">
                <div className="choice-header">
                    <h2>{withIcons(choice.message || 'Nommez une carte')}</h2>
                </div>
                <div className="name-card-input-area">
                    <input
                        autoFocus={!isPhone()}
                        type="text"
                        className="name-card-input"
                        placeholder="Touchez une carte, ou tapez un autre nom…"
                        value={query}
                        onChange={(e) => handleInput(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && suggestions.length > 0) confirm(suggestions[0]);
                        }}
                    />
                    {suggestions.length > 0 && (
                        <div className="name-card-suggestions">
                            {suggestions.map(id => {
                                const def = CardRegistry.get(id);
                                return (
                                    <div
                                        key={id}
                                        className="name-card-suggestion-item"
                                        onClick={() => confirm(id)}
                                    >
                                        <CardFrame cardId={id} variant="mini" isSelectable />
                                        <span>{def?.name}</span>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
                {suggestions.length === 0 && (
                    <div className="name-card-known">
                        {known.map(id => (
                            <CardFrame key={id} cardId={id} variant="mini" showCost isSelectable onClick={() => confirm(id)} />
                        ))}
                    </div>
                )}
            </div>
        </ChoiceVeil>
    );
};
