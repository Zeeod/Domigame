/** A card seen big speaks; its other voices are listed there, to hear them, to give a ♥ to the best ones and to record new ones */
import React, { useEffect, useState } from 'react';
import { hearVoice, removeRecording, setHeart, useVoices } from '../fx/voices';
import { soundManager } from '../managers/SoundManager';
import { VoiceRecorder } from './VoiceRecorder';
import './CardVoices.css';

export const CardVoices: React.FC<{ cardId: string; /** Phone: only a button at first */ folded?: boolean }> = ({ cardId, folded }) => {
    const { card, mine, all } = useVoices(cardId);
    const [open, setOpen] = useState(!folded);
    /** The voice about to be removed: asked twice */
    const [removing, setRemoving] = useState('');
    const speaks = !!card;
    useEffect(() => {
        if (speaks) hearVoice(cardId);
        return () => soundManager.hush();
    }, [cardId, speaks]);
    useEffect(() => setRemoving(''), [cardId]);
    const title = card?.kind === 'lieu' ? (card.voices.some(v => v.by) ? 'Ambiances et voix' : 'Ambiances') : 'Voix';
    return (
        <div className="card-voices" onClick={e => e.stopPropagation()} onKeyDown={e => { if (e.key !== 'Escape') e.stopPropagation(); }}>
            {folded && <button type="button" className="card-voices-toggle" aria-expanded={open} onClick={() => setOpen(o => !o)}>♪ {title}</button>}
            {open && (
                <div className="card-voices-panel" role="group" aria-label={title}>
                    {!folded && card && <div className="card-voices-title">{title}</div>}
                    {card && <div className="card-voices-list">
                        {card.voices.map(v => {
                            const loved = mine.includes(v.id), n = all[v.id] ?? 0;
                            return (
                                <div key={v.id} className={`card-voice ${loved ? 'loved' : ''}`}>
                                    <button type="button" className="card-voice-play" onClick={() => hearVoice(cardId, v.id)}><i aria-hidden="true">▶</i>{v.name}{v.by && v.by !== v.name && <small>{v.by}</small>}</button>
                                    {v.removable && (
                                        <button type="button" className={`card-voice-remove ${removing === v.id ? 'sure' : ''}`} aria-label={`Supprimer : ${v.name}`} title="Supprimer pour tout le monde"
                                            onBlur={() => setRemoving('')} onClick={() => { if (removing === v.id) removeRecording(v.id).catch(() => setRemoving('')); else setRemoving(v.id); }}>{removing === v.id ? 'Supprimer ?' : '✕'}</button>
                                    )}
                                    <button type="button" className="card-voice-heart" aria-pressed={loved} aria-label={`J'aime : ${v.name}`} onClick={() => setHeart(cardId, v.id, !loved)}>
                                        {loved ? '♥' : '♡'}{n > 0 && <small>{n}</small>}
                                    </button>
                                </div>
                            );
                        })}
                    </div>}
                    {card && <p>{mine.length ? 'En jeu, vous entendez vos ♥.' : 'Donnez un ♥ : vous l’entendrez en jeu.'}</p>}
                    <VoiceRecorder key={cardId} cardId={cardId} />
                </div>
            )}
        </div>
    );
};
