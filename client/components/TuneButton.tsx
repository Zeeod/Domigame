/** On the pages of the menu: what tune is playing, silence it, go to the next one, its volume */
import React, { useState } from 'react';
import { nextTune, useTunes } from '../fx/tunes';
import { useSound } from '../hooks/useSound';
import './TuneButton.css';

export const TuneButton: React.FC<{ over?: boolean; /** Phones: the note alone, laid in the page rather than over it */ inline?: boolean }> = ({ over, inline }) => {
    const { here, current } = useTunes();
    const { isMuted, volumes, setTune, setVolumes } = useSound();
    const [open, setOpen] = useState(false);
    if (!here.length) return null;
    const on = !isMuted && volumes.tune > 0;
    return (
        <div className={`tune-button${over ? ' is-over' : ''}${inline ? ' is-inline' : ''}${on ? ' is-on' : ''}`}>
            <button className="tune-toggle" aria-pressed={on} onClick={() => setTune(!on)} title={on ? 'Couper la musique' : 'Mettre la musique'} aria-label="Musique">♪</button>
            {on && !inline && <button className="tune-name" onClick={() => setOpen(!open)} title="Volume de la musique" aria-expanded={open}>{current?.name ?? 'Musique'}</button>}
            {on && !inline && open && <input type="range" min={0.05} max={1} step={0.05} value={volumes.tune} aria-label="Volume de la musique" onChange={e => setVolumes({ tune: parseFloat(e.target.value) })} />}
            {on && !inline && here.length > 1 && <button className="tune-next" onClick={nextTune} title="Morceau suivant" aria-label="Morceau suivant">⏭︎</button>}
        </div>
    );
};

/** In the options of a game: the tunes to hear while playing (none at first) */
export const GameTunes: React.FC<{ picked: string[]; onPick: (ids: string[]) => void }> = ({ picked, onPick }) => {
    const { tunes } = useTunes();
    if (!tunes.length) return null;
    return (
        <div className="options-row options-anim">
            <span>Musiques pendant la partie<small>Aucune au départ. Celles que vous cochez se suivent en boucle.</small></span>
            <div className="game-tunes">
                {tunes.map(t => (
                    <label key={t.id}>
                        <input type="checkbox" checked={picked.includes(t.id)} onChange={e => onPick(e.target.checked ? [...picked, t.id] : picked.filter(id => id !== t.id))} />
                        {t.name}
                    </label>
                ))}
            </div>
        </div>
    );
};
