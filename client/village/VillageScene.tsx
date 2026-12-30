/**
 * The village of the player behind the played cards, and the button that opens it whole (VillageWindow.tsx).
 * It closes by itself when the game waits for the player.
 */
import React, { useEffect, useState } from 'react';
import type { Weather as Kind } from '../fx/day';
import { usePreference } from '../utils/preferences';
import { Weather } from '../components/Weather';
import { connected, enter, myVillage, useVillages } from './store';
import type { Village } from './engine';
import { RaidNote } from './RaidNote';
import { VillageCanvas } from './VillageCanvas';
import { VillageWindow } from './VillageWindow';
import './Village.css';

export interface Neighbour { id: string; name: string; color: string }
interface Props { me: string; game: string; owned: Record<string, number>; weather: Kind; players: Neighbour[]; awaited: string; behind: boolean }

/** The strip behind the cards shows a third of the village. The view goes down to a place that has just been raised, and to the others now and then */
const HIGH = 29, STAY = 9, EVERY = 45;
function useView(v: Village | null, moving: boolean): number {
    const [view, setView] = useState(HIGH);
    useEffect(() => {
        if (!v || !moving) { setView(HIGH); return; }
        const known = new Set(v.lots.filter(o => !o.pop).map(o => o.card));
        let until = 0, next = EVERY, n = 0, t = 0;
        const show = (y: number) => { setView(Math.round(Math.max(HIGH, Math.min(100, ((y - 62) / 152) * 100)))); until = t + STAY; next = until + EVERY; };
        const timer = setInterval(() => {
            t++;
            const fresh = v.lots.find(o => !known.has(o.card));
            if (fresh && t > until - 5) { known.add(fresh.card); show(fresh.y); } else if (t >= next && v.lots.length) show(v.lots[n++ % v.lots.length].y); else if (until && t >= until) { until = 0; setView(HIGH); }
        }, 1000);
        return () => clearInterval(timer);
    }, [v, moving]);
    return view;
}

export const VillageScene: React.FC<Props> = ({ me, game, owned, weather, players, awaited, behind }) => {
    useVillages();
    const still = usePreference('animations') !== 'full';
    const [open, setOpen] = useState(false);
    const cards = JSON.stringify(owned);
    const linked = connected();
    useEffect(() => { if (linked) enter(me, game, JSON.parse(cards)); }, [me, game, cards, linked]);
    useEffect(() => { if (awaited) setOpen(false); }, [awaited]);
    const v = myVillage(), colour = players.find(p => p.id === me)?.color ?? '#b3202c';
    const view = useView(v, behind && !open && !still);
    if (!v) return null;
    return (
        <>
            {behind && !open && (
                <aside className="village-scene" aria-hidden="true">
                    <VillageCanvas village={v} colour={colour} snow={weather === 'neige'} fps={14} still={still} style={{ objectPosition: `50% ${view}%` }} />
                    {!still && weather !== 'clair' && <Weather kind={weather} amount={0.5} />}
                </aside>
            )}
            <button type="button" className={`village-open${awaited ? '' : ' free'}`} onClick={() => setOpen(true)} title="Vos villageois vous attendent">Mon village</button>
            {!open && <RaidNote />}
            {open && <VillageWindow me={me} players={players} snow={weather === 'neige'} myTurn={!!awaited} onClose={() => setOpen(false)} />}
        </>
    );
};
