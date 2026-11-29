/**
 * SideSupplyBar - Displays non-purchaseable piles (Ruins, Spoils, Madman, Mercenary)
 */

import React from 'react';
import { CardRegistry } from '../../shared/cards/index';
import { useCardInspect } from '../context/CardInspectContext';
import './SideSupplyBar.css';

interface NonSupplyPile {
    cardId: string;
    count: number;
    isMixed?: boolean;
    topCardId?: string;
}

interface SideSupplyBarProps {
    nonSupply: Record<string, NonSupplyPile>;
    /** Supply pile ids: tells which card set a pile aside (Ferryman) */
    supplyIds?: string[];
}

/** Kingdom-type piles set aside by a card in the Supply (shown under the name) */
const SET_ASIDE_BY: { card: string; label: string; test: (id: string) => boolean }[] = [
    { card: 'ferryman', label: 'Passeur', test: id => !!CardRegistry.get(id)?.types?.some(t => String(t).toLowerCase() === 'action' || String(t).toLowerCase() === 'treasure') && !['horse', 'spoils', 'madman', 'mercenary'].includes(id) && !id.startsWith('ruin') },
];

// French names for non-supply piles
const PILE_NAMES: Record<string, string> = {
    ruins: 'Ruines',
    spoils: 'Butins',
    madman: 'Fous',
    mercenary: 'Mercenaires',
    loot_pile: 'Butins de pillage',
    loot: 'Butins de pillage',
};

export const SideSupplyBar: React.FC<SideSupplyBarProps> = ({ nonSupply, supplyIds = [] }) => {
    const { setHovered, clearHovered, setZoomed } = useCardInspect();

    const piles = Object.entries(nonSupply);

    if (piles.length === 0) {
        return null;
    }

    return (
        <div className="side-supply-bar">
            <div className="side-supply-title" title="Piles hors Réserve : on ne peut pas les acheter">Hors Réserve</div>
            {piles.map(([pileId, pile]) => {
                // Use topCardId for mixed piles (like Ruins), otherwise use the pile's cardId
                const displayCardId = pile.topCardId || pile.cardId;
                const cardDef = CardRegistry.get(displayCardId);
                const pileName = PILE_NAMES[pileId] || cardDef?.name || pileId;
                const origin = SET_ASIDE_BY.find(o => supplyIds.includes(o.card) && o.test(displayCardId));

                return (
                    <div
                        key={pileId}
                        className={`side-supply-pile ${pile.count === 0 ? 'empty' : ''}`}
                        onMouseEnter={(e) => setHovered(displayCardId, e.clientX, e.clientY)}
                        onMouseMove={(e) => setHovered(displayCardId, e.clientX, e.clientY)}
                        onMouseLeave={clearHovered}
                        onClick={() => setZoomed(displayCardId)}
                        title={origin ? `${pileName} : mise de côté pour le ${origin.label}` : `${pileName} : pile hors Réserve`}
                    >
                        <div className="side-supply-icon">
                            {getPileIcon(pileId)}
                        </div>
                        <div className="side-supply-name">{pileName}</div>
                        {origin && <div className="side-supply-origin">pour {origin.label}</div>}
                        <div className="side-supply-count">{pile.count}</div>
                    </div>
                );
            })}
        </div>
    );
};

function getPileIcon(pileId: string): string {
    switch (pileId) {
        case 'ruins': return '🏚️';
        case 'spoils': return '💰';
        case 'madman': return '🤪';
        case 'mercenary': return '⚔️';
        case 'loot_pile': case 'loot': return '🏴‍☠️';
        case 'horse': return '🐴';
        case 'will_o_wisp': return '✨';
        case 'imp': return '😈';
        case 'ghost': return '👻';
        case 'bat': return '🦇';
        case 'wish': return '🧞';
        case 'zombie_apprentice': case 'zombie_mason': case 'zombie_spy': return '🧟';
        default: return '📦';
    }
}
