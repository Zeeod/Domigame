/**
 * Behind a choice window. The table stays in sight and can be looked at: the log scrolls, a right-click shows a card.
 * "Voir la table" puts the window away until one comes back to it.
 */
import React, { useEffect, useState } from 'react';
import { withIcons } from './Icone';

export const ChoiceVeil: React.FC<{ choiceId: string; message: string; children: React.ReactNode }> = ({ choiceId, message, children }) => {
    const [away, setAway] = useState(false);
    useEffect(() => setAway(false), [choiceId]);
    if (away) return (
        <div className="choice-away">
            <span>{withIcons(message)}</span>
            <button type="button" onClick={() => setAway(false)}>Répondre</button>
        </div>
    );
    return (
        <div className="choice-modal-overlay see-through">
            {children}
            <button type="button" className="choice-look" onClick={() => setAway(true)}>Voir la table</button>
        </div>
    );
};
