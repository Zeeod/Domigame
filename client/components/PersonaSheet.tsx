/** The whole card of the historical figure a bot is named after: key dates and all the "Did you know?" */
import React from 'react';
import type { HistoricalPersona } from '../../shared/data/historicalPersonas';
import { lifeOf } from '../../shared/data/personaLives';
import { Modal } from './Souvenirs';

/** French punctuation never goes alone to the next line */
const tidy = (s: string) => s.replace(/ ([»?!:;])/g, '\u00a0$1').replace(/« /g, '«\u00a0');

const PersonaSheet: React.FC<{ persona: HistoricalPersona; onClose: () => void }> = ({ persona, onClose }) => {
    const life = lifeOf(persona.name);
    return (
        <Modal title={persona.name} onClose={onClose}>
            <div className="persona-sheet">
                <div className="persona-meta">{persona.era} · {persona.years}</div>
                <p className="persona-desc">{tidy(persona.description)}</p>
                <div className="persona-sheet-columns">
                    {life && (
                        <section>
                            <h4>Sa vie en quelques dates</h4>
                            <dl>{life.dates.map(([when, what], i) => <div key={i}><dt>{when}</dt><dd>{tidy(what)}</dd></div>)}</dl>
                        </section>
                    )}
                    <section>
                        <h4>Le saviez-vous ?</h4>
                        <ul>{[...(persona.facts ?? []), ...(life?.facts ?? [])].map((f, i) => <li key={i}>{tidy(f)}</li>)}</ul>
                    </section>
                </div>
            </div>
        </Modal>
    );
};
export default PersonaSheet;
