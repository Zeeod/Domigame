/**
 * SideSupplyBar - Piles outside the Supply (Spoils, Madman, Horses, Spirits, Travellers…):
 * a column on the left of the Kingdom. One or two piles: cards; more: name banners.
 */

import React from 'react';
import { CardRegistry } from '../../shared/cards/index';
import { CardFrame, CardStrip } from './CardFrame';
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

const isKingdomCard = (id: string) => CardRegistry.getKingdomCandidates().includes(id);

export const SideSupplyBar: React.FC<SideSupplyBarProps> = ({ nonSupply, supplyIds = [] }) => {
    const piles = Object.entries(nonSupply)
        .map(([pileId, pile]) => ({ pileId, count: pile.count, cardId: pile.topCardId && pile.topCardId !== 'back' ? pile.topCardId : pile.cardId }));
    if (piles.length === 0) return null;

    const asCards = piles.length <= 2;
    // A Kingdom pile here was set aside by the Ferryman
    const labelOf = (id: string) => (supplyIds.includes('ferryman') && isKingdomCard(id) ? 'Passeur' : undefined);

    return (
        <div className={`side-supply-bar ${asCards ? 'as-cards' : 'as-strips'}`} title="Piles hors Réserve : on ne peut pas les acheter">
            {/* Seven banners are as high as the Kingdom: beyond, a second column */}
            <div className="side-supply-piles" style={asCards ? undefined : { gridTemplateRows: `repeat(${Math.min(7, piles.length)}, 30px)` }}>
                {piles.map(p => asCards ? (
                    <CardFrame key={p.pileId} cardId={p.cardId} variant="mini" count={p.count} showCount showCost dimmed={p.count === 0} />
                ) : (
                    <CardStrip key={p.pileId} cardId={p.cardId} label={labelOf(p.cardId)} sourceId={labelOf(p.cardId) ? 'ferryman' : undefined} count={p.count} dimmed={p.count === 0} />
                ))}
            </div>
            <div className="side-supply-title">Hors Réserve</div>
        </div>
    );
};
