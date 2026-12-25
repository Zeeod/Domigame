/**
 * A card seen big on a phone (tap in the Supply, long press anywhere), with the button that buys or chooses it.
 */
import React from 'react';
import ReactDOM from 'react-dom';
import { useCardInspect } from '../context/CardInspectContext';
import { CardFrame } from './CardFrame';
import { LOOKED_AT } from './FilmArt';
import { FitToBox } from './FitToBox';
import { sourcesOf } from '../utils/gameCatalog';
import { CardRegistry } from '../../shared/cards';
import { EXPANSION_LABELS, getCardExpansion } from '../../shared/cards/expansions';
import { ImageReport, SendImageReport } from './ImageReport';
import { CardVoices } from './CardVoices';

export const PhoneCardView: React.FC<{ reportImage?: SendImageReport }> = ({ reportImage }) => {
    const { zoomedCardId, zoomedOrigin, zoomedAction, setZoomed, clearZoomed } = useCardInspect();
    if (!zoomedCardId) return null;
    const def = CardRegistry.get(zoomedCardId);
    const origin = zoomedOrigin && CardRegistry.get(zoomedOrigin.cardId) ? [{ cardId: zoomedOrigin.cardId, label: zoomedOrigin.label || 'Placée ici par' }] : sourcesOf(zoomedCardId);
    const linked = [
        ...origin.map(o => ({ id: o.cardId, label: o.label })),
        ...CardRegistry.getRelatedCardIds(zoomedCardId).map(id => ({ id, label: 'Carte liée' })),
    ].filter((c, i, all) => CardRegistry.get(c.id) && all.findIndex(o => o.id === c.id) === i).slice(0, 4);

    return ReactDOM.createPortal(
        <div className="phone-card-view" onClick={clearZoomed} onContextMenu={e => e.preventDefault()}>
            <FitToBox className="phone-card-main" maxScale={3.4} key={zoomedCardId}>
                <div onClick={e => e.stopPropagation()}><CardFrame cardId={zoomedCardId} variant="full" showCost fitText alive film={LOOKED_AT} /></div>
            </FitToBox>
            <div className="phone-card-side">
                {def && <div className="phone-card-set">{EXPANSION_LABELS[getCardExpansion(def)]}</div>}
                {linked.length > 0 && (
                    <div className="phone-card-linked">
                        {linked.map(c => (
                            <div key={c.id} className="phone-card-link" onClick={e => { e.stopPropagation(); setZoomed(c.id); }}>
                                <CardFrame cardId={c.id} variant="mini" showCost />
                                <span>{c.label}</span>
                            </div>
                        ))}
                    </div>
                )}
                <div className="phone-card-buttons">
                    <button className="phone-card-close" onClick={e => { e.stopPropagation(); clearZoomed(); }}>Fermer</button>
                    {zoomedAction && (
                        <button className="phone-card-action" onClick={e => { e.stopPropagation(); clearZoomed(); zoomedAction.run(); }}>{zoomedAction.label}</button>
                    )}
                </div>
            </div>
            <CardVoices cardId={zoomedCardId} folded key={`voix-${zoomedCardId}`} />
            <ImageReport cardId={zoomedCardId} send={reportImage} />
        </div>,
        document.body
    );
};
