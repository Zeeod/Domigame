/** Home page: who plays here, with their coats of arms, the most wins first. The details are in the statistics */
import React, { useEffect, useState } from 'react';
import type { HomePlayer } from '../../shared/stats';
import { api, MEMBER_CHANGED } from '../hooks/useMember';
import { useDevice } from '../utils/device';
import { PlayerArms } from './Blason';
import { withIcons } from './Icone';
import './HomePlayers.css';

const MEDALS = ['🥇', '🥈', '🥉'];
const some = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;

export const HomePlayers: React.FC<{ /** Read again when this changes */ seen: string; onStats: () => void }> = ({ seen, onStats }) => {
    const [players, setPlayers] = useState<HomePlayer[]>([]);
    const phone = useDevice() !== 'desktop';
    useEffect(() => {
        let stale = false;
        const read = () => { api<{ players: HomePlayer[] }>('/players').then(r => { if (!stale) setPlayers(r.players); }).catch(() => undefined); };
        read();
        window.addEventListener(MEMBER_CHANGED, read);
        return () => { stale = true; window.removeEventListener(MEMBER_CHANGED, read); };
    }, [seen]);
    if (!players.length) return null;

    const ranked = players.map((p, i) => ({ ...p, rank: i + 1 })).filter(p => p.games), others = players.filter(p => !p.games);
    const most = phone ? 3 : 5, top = ranked.slice(0, most), mine = ranked.slice(most).find(p => p.me);
    const guests = phone ? 5 : 6;
    return (
        <div className="open-rooms home-players">
            <div className="open-rooms-title">{ranked.length ? 'Classement' : 'Les joueurs'}<button onClick={onStats}>Tout voir</button></div>
            {[...top, ...(mine ? [mine] : [])].map(p => (
                <div key={p.name} className={`home-player${p.me ? ' me' : ''}`}>
                    <span className="home-rank">{withIcons(MEDALS[p.rank - 1] ?? String(p.rank))}</span>
                    <PlayerArms name={p.name} arms={p.blason} size={30} />
                    <b>{p.name}</b>
                    <small>{some(p.wins, 'victoire')}<i>{some(p.games, 'partie')}</i></small>
                </div>
            ))}
            {!!others.length && (
                <div className="home-guests">
                    {others.slice(0, guests).map(p => <div key={p.name} title={`${p.name} : pas encore de partie entre amis`}><PlayerArms name={p.name} arms={p.blason} size={30} /><span>{p.name}</span></div>)}
                    {others.length > guests && <small>+ {others.length - guests}</small>}
                </div>
            )}
        </div>
    );
};
