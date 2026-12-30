/** The end of the game: the villages of everybody, side by side, still alive */
import React, { useEffect } from 'react';
import { useVillages, villageOfPlayer, visit } from './store';
import { VillageCanvas } from './VillageCanvas';
import './Village.css';

export const VillagesEnd: React.FC<{ players: { id: string; name: string; color: string }[] }> = ({ players }) => {
    useVillages();
    useEffect(() => { void visit(); }, []);
    return (
        <div className="villages-end">
            {players.map(p => { const v = villageOfPlayer(p.id); return (
                <figure key={p.id}>
                    {v ? <VillageCanvas village={v} colour={p.color} day={0.45} fps={14} /> : <div className="none">Pas de village</div>}
                    <figcaption><b style={{ color: p.color }}>{p.name}</b>{v && <span>{v.men.filter(m => !m.guest).length} habitants, {v.b.filter(b => b.p >= 1).length + v.lots.length + v.far.lots.length} bâtiments</span>}</figcaption>
                </figure>
            ); })}
        </div>
    );
};
