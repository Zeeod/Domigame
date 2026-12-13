/**
 * "Signaler cette image": a small flag at the bottom right of a card seen big. It opens a short list of
 * problems (and an optional comment), sent to the server so that the image can be redone.
 */
import React, { useEffect, useState } from 'react';
import { IMAGE_PROBLEMS } from '../../shared/imageProblems';
import './ImageReport.css';

export type SendImageReport = (data: { cardId: string; problem: string; comment: string }) => Promise<{ success: boolean; error?: string }>;

export const ImageReport: React.FC<{ cardId: string; send?: SendImageReport }> = ({ cardId, send }) => {
    const [open, setOpen] = useState(false);
    const [problem, setProblem] = useState<string | null>(null);
    const [comment, setComment] = useState('');
    const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | string>('idle');

    // Another card: start again
    useEffect(() => { setOpen(false); setProblem(null); setComment(''); setStatus('idle'); }, [cardId]);

    if (!send) return null;
    const stop = (e: React.SyntheticEvent) => e.stopPropagation();

    const submit = async () => {
        if (!problem) return;
        setStatus('sending');
        const r = await send({ cardId, problem, comment });
        setStatus(r.success ? 'sent' : (r.error || "L'envoi a échoué."));
    };

    return (
        <div className="image-report" onClick={stop} onMouseDown={stop} onContextMenu={stop} onKeyDown={e => { if (e.key !== 'Escape') e.stopPropagation(); }}>
            {open && (
                <div className="image-report-panel" role="dialog" aria-label="Signaler cette image">
                    {status === 'sent' ? (
                        <div className="image-report-done">Merci, c'est noté : l'image sera revue.</div>
                    ) : (
                        <>
                            <div className="image-report-title">Qu'est-ce qui ne va pas avec cette image ?</div>
                            <div className="image-report-problems">
                                {Object.entries(IMAGE_PROBLEMS).map(([key, label]) => (
                                    <button key={key} type="button" className={problem === key ? 'selected' : ''} onClick={() => setProblem(key)}>
                                        {label}
                                    </button>
                                ))}
                            </div>
                            <textarea
                                value={comment}
                                maxLength={500}
                                rows={2}
                                placeholder="Précisez si vous voulez (facultatif)"
                                onChange={e => setComment(e.target.value)}
                            />
                            <div className="image-report-actions">
                                {status !== 'idle' && status !== 'sending' && <span className="image-report-error">{status}</span>}
                                <button type="button" onClick={() => setOpen(false)}>Annuler</button>
                                <button type="button" className="send" disabled={!problem || status === 'sending'} onClick={submit}>
                                    {status === 'sending' ? 'Envoi…' : 'Envoyer'}
                                </button>
                            </div>
                        </>
                    )}
                </div>
            )}
            <button type="button" className="image-report-flag" title="Signaler un problème avec l'image de cette carte" onClick={() => setOpen(o => !o)}>
                ⚑ Signaler l'image
            </button>
        </div>
    );
};
