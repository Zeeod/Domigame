/** The challenge of the week (server/Challenge.ts): its Kingdom, its ranking, and the button to take it up */
import React, { useEffect, useState } from 'react';
import { CardStrip } from './CardFrame';
import { PlayerArms } from './Blason';
import { Modal } from './Souvenirs';
import { CardChip } from './KingdomExtras';
import { api } from '../hooks/useMember';
import './Challenge.css';
import { Icone, withIcons } from './Icone';

interface Row { name: string; me: boolean; won: boolean; margin: number; score: number; turns: number; tries: number; blason?: any }
interface View { week: string; endsAt: number; cards: string[]; landscapes: string[]; ranking: Row[]; lastWinner?: string }

function left(ms: number): string {
    const h = Math.max(0, Math.floor(ms / 3_600_000)), d = Math.floor(h / 24);
    return d > 0 ? `encore ${d} jour${d > 1 ? 's' : ''}` : h > 0 ? `encore ${h} h` : 'derniers instants';
}

export const ChallengeModal: React.FC<{ onStart: () => void; onClose: () => void }> = ({ onStart, onClose }) => {
    const [view, setView] = useState<View | null>(null);
    const [error, setError] = useState('');
    useEffect(() => { api('/challenge').then(setView).catch(e => setError(e.message)); }, []);
    return (
        <Modal title="Le défi de la semaine" onClose={onClose}>
            {error && <div className="kx-empty">{error}</div>}
            {view && <>
                <div className="kx-hint">Le même royaume pour tout le monde, seul contre un bot. Recommencez autant que vous voulez : votre meilleur essai compte. Fin lundi, {left(view.endsAt - Date.now())}.</div>
                <div className="ch-body">
                    <section>
                        <h4>Le royaume</h4>
                        <div className="ch-cards">{view.cards.map(c => <CardStrip key={c} cardId={c} />)}{view.landscapes.map(c => <CardChip key={c} id={c} kind="landscape" />)}</div>
                    </section>
                    <section>
                        <h4>Le classement</h4>
                        {view.ranking.length ? (
                            <table className="stat-table"><thead><tr><th /><th>Joueur</th><th>Écart</th><th>Score</th><th>Tours</th><th>Essais</th></tr></thead>
                                <tbody>{view.ranking.map((r, i) => (
                                    <tr key={r.name} className={r.me ? 'me' : ''}><td>{withIcons(r.won ? ['🥇', '🥈', '🥉'][i] ?? i + 1 : i + 1)}</td><td><PlayerArms name={r.name} arms={r.blason} size={22} /> {r.name}</td>
                                        <td className={r.won ? 'ch-won' : 'ch-lost'}>{r.margin > 0 ? '+' : ''}{r.margin}</td><td>{r.score}</td><td>{r.turns}</td><td>{r.tries}</td></tr>))}</tbody></table>
                        ) : <p>Personne ne l’a encore relevé. À vous l’honneur !</p>}
                        {view.lastWinner && <p className="ch-last"><Icone name="couronne" simple="🏆" /> La semaine dernière : <b>{view.lastWinner}</b></p>}
                        <button className="ch-start" onClick={onStart}>Relever le défi</button>
                    </section>
                </div>
            </>}
        </Modal>
    );
};
