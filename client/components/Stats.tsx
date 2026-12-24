/** Figures of the players: who wins the most, one's own card (against each friend, favourite cards), and the records */
import React, { useEffect, useMemo, useState } from 'react';
import { CardRegistry } from '../../shared/cards';
import { amongFriends, figures, records, type PlayerFigures, type StatGame } from '../../shared/stats';
import { api } from '../hooks/useMember';
import { Modal } from './Souvenirs';
import { PlayerArms } from './Blason';
import './Stats.css';
import { Icone, withIcons } from './Icone';

const day = (at: number) => new Date(at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
const MEDALS = ['🥇', '🥈', '🥉'];

const Sheet: React.FC<{ f: PlayerFigures }> = ({ f }) => {
    const tiles: [string, React.ReactNode][] = [
        ['Parties', f.games], ['Victoires', <>{f.wins} <small>({f.rate} %)</small></>], ['Score moyen', `${f.average} PV`], ['Meilleur score', `${f.best} PV`],
        ['Meilleur tour', f.bestTurn > 0 ? `+${f.bestTurn} PV` : '–'], ['Meilleure série', `${f.bestStreak} victoire${f.bestStreak > 1 ? 's' : ''}`],
        ['Actions jouées', f.actions || '–'], ['Temps de jeu', f.minutes ? `${Math.floor(f.minutes / 60)} h ${String(f.minutes % 60).padStart(2, '0')}` : '–'],
    ];
    return (
        <div className="stat-sheet">
            <div className="stat-tiles">{tiles.map(([k, v]) => <div key={k}><b>{v}</b><span>{k}</span></div>)}</div>
            <div className="stat-columns">
                <section>
                    <h4>Face à face</h4>
                    {f.versus.length ? f.versus.map(v => (
                        <div key={v.key} className="stat-versus">
                            <span>contre <b>{v.name}</b></span>
                            <span className="stat-duel"><i className="won">{v.won} gagnée{v.won > 1 ? 's' : ''}</i> · <i className="lost">{v.lost} perdue{v.lost > 1 ? 's' : ''}</i></span>
                        </div>
                    )) : <p>Aucune partie contre un ami.</p>}
                    <h4>Cartes préférées</h4>
                    {f.cards.length ? <div className="kx-chips">{f.cards.map(c => <span key={c.cardId} className="stat-card">{CardRegistry.get(c.cardId)?.name ?? c.cardId}</span>)}</div>
                        : <p>À découvrir après la prochaine partie.</p>}
                </section>
                <section>
                    <h4>Dernières parties</h4>
                    {f.last.map((g, i) => (
                        <div key={i} className={`stat-game ${g.won ? 'won' : ''}`}>
                            <span title={g.won ? 'Gagnée' : 'Perdue'}>{withIcons(g.won ? '🏆' : '·')}</span><b>{g.score} PV</b><span>contre {g.against.join(', ')}</span><small>{day(g.at)}</small>
                        </div>
                    ))}
                </section>
            </div>
        </div>
    );
};

export const StatsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
    const [data, setData] = useState<{ games: StatGame[]; me?: string } | null>(null);
    const [error, setError] = useState('');
    const [tab, setTab] = useState<'classement' | 'joueur' | 'records'>('classement');
    const [bots, setBots] = useState(false);
    const [who, setWho] = useState<string | null>(null);
    useEffect(() => { api('/stats').then(setData).catch(e => setError(e.message)); }, []);
    const games = useMemo(() => (bots ? data?.games ?? [] : amongFriends(data?.games ?? [])), [data, bots]);
    const list = useMemo(() => figures(games), [games]);
    const shown = list.find(f => f.key === (who ?? data?.me)) ?? list[0];
    return (
        <Modal title="Statistiques" onClose={onClose}>
            <div className="stat-bar">
                <div className="stat-tabs" role="tablist">
                    {([['classement', 'Classement'], ['joueur', 'Fiche joueur'], ['records', 'Records']] as const).map(([id, name]) => (
                        <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{name}</button>
                    ))}
                </div>
                <label><input type="checkbox" checked={bots} onChange={e => setBots(e.target.checked)} /> Compter les parties contre les bots</label>
            </div>
            <div className="stat-body">
                {error && <p>{error}</p>}
                {data && !games.length && <p>Aucune partie terminée pour l’instant.</p>}
                {tab === 'classement' && !!list.length && (
                    <table className="stat-table">
                        <thead><tr><th></th><th>Joueur</th><th>Parties</th><th>Victoires</th><th>Réussite</th><th>Score moyen</th><th>Record</th></tr></thead>
                        <tbody>
                            {list.map((f, i) => (
                                <tr key={f.key} className={f.key === data?.me ? 'me' : ''} onClick={() => { setWho(f.key); setTab('joueur'); }}>
                                    <td>{withIcons(MEDALS[i] ?? i + 1)}</td>
                                    <td><PlayerArms name={f.name} arms={f.blason} size={22} /> <button>{f.name}</button>{f.streak > 1 && <span title="Victoires d’affilée"> <Icone name="brasero" />{f.streak}</span>}</td>
                                    <td>{f.games}</td><td>{f.wins}</td>
                                    <td><span className="stat-rate"><i style={{ width: `${f.rate}%` }} /></span>{f.rate} %</td>
                                    <td>{f.average}</td><td>{f.best}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
                {tab === 'joueur' && shown && <>
                    <div className="stat-who">{list.map(f => <button key={f.key} aria-pressed={f === shown} onClick={() => setWho(f.key)}><PlayerArms name={f.name} arms={f.blason} size={18} /> {f.name}</button>)}</div>
                    <Sheet f={shown} />
                </>}
                {tab === 'records' && (
                    <div className="exploit-grid">
                        {records(games).map(r => (
                            <div key={r.title} className="exploit-cell mine"><span className="exploit-icon">{withIcons(r.icon)}</span><div><b>{r.title}</b><p>{r.value}</p><small>{r.who}, {day(r.at)}</small></div></div>
                        ))}
                    </div>
                )}
            </div>
        </Modal>
    );
};
