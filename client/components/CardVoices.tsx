/** A card seen big speaks; its other voices are listed there, to hear them and to give a ♥ to the best ones */
import React, { useEffect, useState } from 'react';
import { hearVoice, setHeart, useVoices } from '../fx/voices';
import { soundManager } from '../managers/SoundManager';
import './CardVoices.css';

export const CardVoices: React.FC<{ cardId: string; /** Phone: only a button at first */ folded?: boolean }> = ({ cardId, folded }) => {
    const { card, mine, all } = useVoices(cardId);
    const [open, setOpen] = useState(!folded);
    const speaks = !!card;
    useEffect(() => {
        if (speaks) hearVoice(cardId);
        return () => soundManager.hush();
    }, [cardId, speaks]);
    if (!card) return null;
    const title = card.kind === 'lieu' ? 'Ambiances' : 'Voix';
    return (
        <div className="card-voices" onClick={e => e.stopPropagation()}>
            {folded && <button type="button" className="card-voices-toggle" aria-expanded={open} onClick={() => setOpen(o => !o)}>♪ {title}</button>}
            {open && (
                <div className="card-voices-panel" role="group" aria-label={title}>
                    {!folded && <div className="card-voices-title">{title}</div>}
                    {card.voices.map(v => {
                        const loved = mine.includes(v.id), n = all[v.id] ?? 0;
                        return (
                            <div key={v.id} className={`card-voice ${loved ? 'loved' : ''}`}>
                                <button type="button" className="card-voice-play" onClick={() => hearVoice(cardId, v.id)}><i aria-hidden="true">▶</i>{v.name}</button>
                                <button type="button" className="card-voice-heart" aria-pressed={loved} aria-label={`J'aime : ${v.name}`} onClick={() => setHeart(cardId, v.id, !loved)}>
                                    {loved ? '♥' : '♡'}{n > 0 && <small>{n}</small>}
                                </button>
                            </div>
                        );
                    })}
                    <p>{mine.length ? 'En jeu, vous entendez vos ♥.' : 'Donnez un ♥ : vous l’entendrez en jeu.'}</p>
                </div>
            )}
        </div>
    );
};
