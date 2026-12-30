/** A player proposes to remove a voice: a small window at the top, the game goes on behind it */
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CardRegistry } from '../../shared/cards';
import type { VoiceVoteView } from '../../shared/voiceVote';
import { hearVoice } from '../fx/voices';
import './VoiceVote.css';

export const VoiceVote: React.FC<{ vote: VoiceVoteView; players: { id: string; name: string }[]; me: string; onVote: (yes: boolean) => void }> = ({ vote, players, me, onVote }) => {
    const { voice, result } = vote;
    const [seconds, setSeconds] = useState(Math.ceil(vote.left / 1000));
    useEffect(() => {
        const end = Date.now() + vote.left;
        const tick = () => setSeconds(Math.max(0, Math.ceil((end - Date.now()) / 1000)));
        tick();
        const t = setInterval(tick, 500);
        return () => clearInterval(t);
    }, [vote]);
    const who = players.find(p => p.id === vote.requesterId)?.name ?? 'Un joueur', mine = vote.voters.includes(me), done = vote.answered.includes(me);
    const missing = vote.needed - vote.yes;
    // Once answered it does not hide the cards any longer: it comes back with the result. Those who only watch see the result too
    if (!result && vote.requesterId !== me && (done || !mine)) return null;
    return createPortal(
        <div className="voice-vote" role="dialog" aria-label="Vote pour supprimer une voix" onClick={e => e.stopPropagation()} onContextMenu={e => e.stopPropagation()}>
            <button type="button" className="voice-vote-play" aria-label="Écouter la voix" disabled={result === 'removed'} onClick={() => hearVoice(voice.cardId, voice.id)}>▶</button>
            <div className="voice-vote-text">
                <strong>{result === 'removed' ? `« ${voice.name} » est supprimée` : result === 'kept' ? `« ${voice.name} » reste dans le jeu` : `${vote.requesterId === me ? 'Vous proposez' : `${who} propose`} de supprimer « ${voice.name} »`}</strong>
                <span>{CardRegistry.get(voice.cardId)?.name ?? voice.cardId}{voice.by !== voice.name && ` · voix de ${voice.by}`}{result ? '' : ` · il manque ${missing} oui · ${seconds} s`}</span>
            </div>
            {!result && vote.requesterId !== me && <div className="voice-vote-choice">
                <button type="button" onClick={() => onVote(false)}>Garder</button>
                <button type="button" className="remove" onClick={() => onVote(true)}>Supprimer</button>
            </div>}
            {!result && vote.requesterId === me && <div className="voice-vote-choice"><button type="button" onClick={() => onVote(false)}>Annuler</button></div>}
        </div>, document.body);
};
