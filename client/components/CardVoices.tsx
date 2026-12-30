/** A card seen big speaks; its other voices are listed there, to hear them, to give a ♥ to the best ones and to record new ones */
import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { hearVoice, removeRecording, setHeart, useMyRecordings, useVoices } from '../fx/voices';
import { soundManager } from '../managers/SoundManager';
import { openStudio } from './voiceStudioWindow';
import { onVoteRoom, voteRoom } from './voiceVoteRoom';
import './CardVoices.css';

export const CardVoices: React.FC<{ cardId: string; /** Phone: only a button at first */ folded?: boolean }> = ({ cardId, folded }) => {
    const { card, mine, all } = useVoices(cardId);
    const [open, setOpen] = useState(!folded);
    /** The voice about to be removed: asked twice */
    const [removing, setRemoving] = useState('');
    const [note, setNote] = useState('');
    const room = useSyncExternalStore(onVoteRoom, voteRoom);
    const propose = (id: string) => room?.ask(id).then(r => { setRemoving(''); setNote(r.success ? '' : r.error ?? 'Le vote n’a pas pu commencer.'); });
    const recorded = useMyRecordings().length;
    const speaks = !!card;
    useEffect(() => {
        if (speaks) hearVoice(cardId);
        return () => soundManager.hush();
    }, [cardId, speaks]);
    useEffect(() => { setRemoving(''); setNote(''); }, [cardId]);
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
                                    {v.own && <button type="button" className="card-voice-remove" onClick={() => openStudio(cardId, v.id)}>Retoucher</button>}
                                    {v.removable && (
                                        <button type="button" className={`card-voice-remove ${removing === v.id ? 'sure' : ''}`} aria-label={`Supprimer : ${v.name}`} title="Supprimer pour tout le monde"
                                            onBlur={() => setRemoving('')} onClick={() => { if (removing === v.id) removeRecording(v.id).catch(() => setRemoving('')); else setRemoving(v.id); }}>{removing === v.id ? 'Supprimer ?' : '✕'}</button>
                                    )}
                                    {v.by && !v.removable && room && (
                                        <button type="button" className={`card-voice-remove ${removing === v.id ? 'sure' : ''}`} aria-label={`Proposer de supprimer : ${v.name}`} title="Proposer de supprimer : les joueurs votent"
                                            onBlur={() => setRemoving('')} onClick={() => { if (removing === v.id) propose(v.id); else setRemoving(v.id); }}>{removing === v.id ? 'Faire voter ?' : '✕'}</button>
                                    )}
                                    <button type="button" className="card-voice-heart" aria-pressed={loved} aria-label={`J'aime : ${v.name}`} onClick={() => setHeart(cardId, v.id, !loved)}>
                                        {loved ? '♥' : '♡'}{n > 0 && <small>{n}</small>}
                                    </button>
                                </div>
                            );
                        })}
                    </div>}
                    {note && <p role="alert">{note}</p>}
                    {card && <p>{mine.length ? 'En jeu, vous entendez vos ♥.' : 'Donnez un ♥ : vous l’entendrez en jeu.'}</p>}
                    <div className="voice-recorder">
                        <button type="button" className="voice-record" onClick={() => openStudio(cardId)}><i aria-hidden="true" />Créer une voix</button>
                        {recorded > 0 && <button type="button" className="voice-mine" onClick={() => openStudio(cardId, undefined, true)}>Mes voix</button>}
                    </div>
                </div>
            )}
        </div>
    );
};
