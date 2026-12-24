/** "Votre deck": every card you own, wherever it is, by kind. Nothing here tells what is on top of the draw pile. */
import React from 'react';
import { CardRegistry } from '../../shared/cards';
import { CardFrame } from './CardFrame';
import { Modal } from './Souvenirs';
import './DeckPanel.css';

type Kind = 'action' | 'treasure' | 'victory' | 'curse' | 'other';
/** In the order shown. A card of two kinds is counted once, in the first that fits */
const KINDS: { id: Kind; one: string; many: string; types: string[] }[] = [
    { id: 'action', one: 'Action', many: 'Actions', types: ['ACTION'] },
    { id: 'treasure', one: 'Trésor', many: 'Trésors', types: ['TREASURE'] },
    { id: 'victory', one: 'Victoire', many: 'Victoires', types: ['VICTORY'] },
    { id: 'curse', one: 'Malédiction', many: 'Malédictions', types: ['CURSE'] },
    { id: 'other', one: 'Autre', many: 'Autres', types: [] }
];

export interface DeckGroup { kind: Kind; label: string; total: number; cards: { cardId: string; count: number }[] }

export function groupDeck(owned: Record<string, number>): DeckGroup[] {
    const groups = new Map<Kind, DeckGroup['cards']>();
    for (const [cardId, count] of Object.entries(owned)) {
        const types = (CardRegistry.get(cardId)?.types ?? []) as string[];
        const kind = (KINDS.find(k => k.types.some(t => types.includes(t))) ?? KINDS[KINDS.length - 1]).id;
        groups.set(kind, [...(groups.get(kind) ?? []), { cardId, count }]);
    }
    return KINDS.filter(k => groups.has(k.id)).map(k => {
        const cards = groups.get(k.id)!.sort((a, b) => b.count - a.count || a.cardId.localeCompare(b.cardId));
        const total = cards.reduce((n, c) => n + c.count, 0);
        return { kind: k.id, label: total > 1 ? k.many : k.one, total, cards };
    });
}

export const DeckPanel: React.FC<{ owned: Record<string, number>; onClose: () => void }> = ({ owned, onClose }) => {
    const groups = groupDeck(owned);
    const total = groups.reduce((n, g) => n + g.total, 0);
    return (
        <Modal title={`Votre deck : ${total} carte${total > 1 ? 's' : ''}`} onClose={onClose}>
            <div className="deck-panel">
                <div className="deck-bar" aria-hidden="true">
                    {groups.map(g => <i key={g.kind} className={`deck-${g.kind}`} style={{ flexGrow: g.total }} />)}
                </div>
                <div className="deck-groups">
                    {groups.map(g => (
                        <section key={g.kind} className={`deck-${g.kind}`}>
                            <h4><i />{g.total} {g.label}</h4>
                            <div className="deck-cards">
                                {g.cards.map(c => <CardFrame key={c.cardId} cardId={c.cardId} variant="mini" count={c.count} showCount showCost />)}
                            </div>
                        </section>
                    ))}
                </div>
            </div>
        </Modal>
    );
};
