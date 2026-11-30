/**
 * "Signaler un bug" window, and the screen shown instead of a blank page when the display crashes.
 */
import React, { useEffect, useRef, useState } from 'react';
import { clientSnapshot, noteError, onOpenBugReport, openBugReport } from '../utils/bugReport';
import './BugReport.css';

export type SendReport = (data: { comment: string; client: unknown }) => Promise<{ success: boolean; error?: string }>;

export const BugReport: React.FC<{ gameState: any; send: SendReport }> = ({ gameState, send }) => {
    const [open, setOpen] = useState(false);
    const [comment, setComment] = useState('');
    const [status, setStatus] = useState<'edit' | 'sending' | 'sent'>('edit');
    const [error, setError] = useState<string | null>(null);
    const box = useRef<HTMLTextAreaElement>(null);

    useEffect(() => onOpenBugReport(() => { setOpen(true); setStatus('edit'); setError(null); }), []);
    useEffect(() => { if (open && status === 'edit') box.current?.focus(); }, [open, status]);
    useEffect(() => {
        if (status !== 'sent') return;
        const t = setTimeout(() => setOpen(false), 2200);
        return () => clearTimeout(t);
    }, [status]);

    if (!open) return null;

    const submit = async () => {
        setStatus('sending');
        setError(null);
        const r = await send({ comment, client: clientSnapshot(gameState) });
        if (r.success) { setStatus('sent'); setComment(''); }
        else { setStatus('edit'); setError(r.error || "Le signalement n'est pas parti."); }
    };

    return (
        <div className="bug-overlay" onMouseDown={e => { if (e.target === e.currentTarget) setOpen(false); }}>
            <div
                className="bug-box"
                role="dialog"
                aria-label="Signaler un bug"
                // The game's keyboard shortcuts must not react to what is typed here
                onKeyDown={e => {
                    e.stopPropagation();
                    if (e.key === 'Escape') setOpen(false);
                    if (e.key === 'Enter' && e.ctrlKey && status === 'edit' && comment.trim()) submit();
                }}
            >
                {status === 'sent' ? (
                    <div className="bug-sent"><span>✓</span>Merci, c'est envoyé !</div>
                ) : (
                    <>
                        <div className="bug-title">Signaler un bug</div>
                        <p className="bug-help">Décrivez ce qui s'est passé et ce que vous attendiez. La situation exacte de la partie est jointe automatiquement.</p>
                        <textarea
                            ref={box}
                            value={comment}
                            maxLength={1500}
                            placeholder="Ex. : j'ai joué Village et je n'ai pas pioché de carte."
                            onChange={e => setComment(e.target.value)}
                        />
                        {error && <div className="bug-error">{error}</div>}
                        <div className="bug-actions">
                            <button className="bug-cancel" onClick={() => setOpen(false)}>Annuler</button>
                            <button className="bug-send" onClick={submit} disabled={status === 'sending' || !comment.trim()}>
                                {status === 'sending' ? 'Envoi…' : 'Envoyer'}
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

/** A crash of the board used to leave a blank page: say so, report it, and let the player come back */
export class CrashScreen extends React.Component<{ send: SendReport; children: React.ReactNode }, { crashed: boolean }> {
    state = { crashed: false };

    static getDerivedStateFromError() { return { crashed: true }; }

    componentDidCatch(error: Error, info: React.ErrorInfo) {
        noteError(`AFFICHAGE : ${error.stack ?? error.message} ${info.componentStack ?? ''}`);
        this.props.send({ comment: `(automatique) L'affichage a planté : ${error.message}`, client: clientSnapshot(null) }).catch(() => undefined);
    }

    render() {
        if (!this.state.crashed) return this.props.children;
        return (
            <div className="crash-screen">
                <div className="bug-box">
                    <div className="bug-title">L'affichage a planté</div>
                    <p className="bug-help">La partie continue sur le serveur : rien n'est perdu. Le problème a été signalé.</p>
                    <div className="bug-actions">
                        <button className="bug-cancel" onClick={openBugReport}>Ajouter un commentaire</button>
                        <button className="bug-send" onClick={() => this.setState({ crashed: false })}>Revenir à la partie</button>
                    </div>
                </div>
            </div>
        );
    }
}
