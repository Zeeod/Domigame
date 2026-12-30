/**
 * Coming in (invitation, device link), inviting friends, and the owner's list of players.
 */
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { api, LinkLook, Member, MemberInfo } from '../hooks/useMember';
import { copyText, Link, linkUrl } from '../utils/links';
import { safeStorage } from '../utils/safeStorage';
import './Friends.css';
import { Icone } from './Icone';
import { openKeeper } from './voiceKeeperWindow';
import { BlasonWorkshop, PlayerArms } from './Blason';

// ---------------------------------------------------------------------------- Coming in

interface WelcomeProps {
    link: Link;
    look: LinkLook | null;
    /** This device is already someone's: the link would change that */
    member: Member | null;
    onEnter: (name: string, useDevice: boolean) => Promise<void>;
    onCancel?: () => void;
    children?: React.ReactNode;
}

export const Welcome: React.FC<WelcomeProps> = ({ link, look, member, onEnter, onCancel, children }) => {
    const [name, setName] = useState(() => safeStorage.get('dominion_player_name_pref') || '');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const go = async (device: boolean) => {
        setBusy(true);
        setError('');
        try { await onEnter(name, device); } catch (e: any) { setError(e.message); setBusy(false); }
    };
    if (!look) return <p className="connecting">Connexion...</p>;

    const may = !!look.invitedBy || look.known || !!link.proprietaire;
    return (
        <div className="join-form welcome">
            {link.appareil ? (
                look.device ? (
                    <>
                        <h2>Relier cet appareil</h2>
                        <p>Vous jouerez ici sous le nom <b>{look.device}</b>.{member && member.name !== look.device && <> Cet appareil est pour l’instant celui de <b>{member.name}</b>.</>}</p>
                        <button className="join-primary" disabled={busy} onClick={() => go(true)}>Continuer en tant que {look.device}</button>
                    </>
                ) : (
                    <>
                        <h2>Lien expiré</h2>
                        <p>Ce lien a déjà servi ou n’est plus valable. Demandez-en un autre.</p>
                    </>
                )
            ) : may ? (
                <form onSubmit={e => { e.preventDefault(); if (name.trim()) go(false); }}>
                    <h2>{look.invitedBy ? <>{look.invitedBy} vous invite à jouer</> : 'Bienvenue'}</h2>
                    <p>{look.known && !look.invitedBy ? 'Vous avez déjà joué ici : confirmez votre nom.' : 'Choisissez votre nom.'} Il sera gardé sur cet appareil, et personne d’autre ne pourra le prendre.</p>
                    <label className="join-label" htmlFor="welcome-name">Votre nom</label>
                    <input id="welcome-name" type="text" value={name} maxLength={20} placeholder="Votre nom" autoComplete="nickname" onChange={e => setName(e.target.value)} />
                    <button className="join-primary" type="submit" disabled={busy || name.trim().length < 2}>Entrer</button>
                </form>
            ) : (
                <>
                    <h2>{link.invitation ? 'Invitation expirée' : 'Sur invitation'}</h2>
                    <p>{link.invitation ? 'Cette invitation n’est plus valable. Demandez-en une autre à votre ami.' : 'Demandez une invitation à un ami qui joue déjà.'}</p>
                    <p className="welcome-note">Vous aviez déjà un nom ici ? Ouvrez le jeu sur votre autre appareil et choisissez «&nbsp;Relier un autre appareil&nbsp;».</p>
                </>
            )}
            {error && <div className="friends-error" role="alert">{error}</div>}
            {onCancel && <button className="secondary-btn" onClick={onCancel}>Annuler</button>}
            {children}
        </div>
    );
};

// ---------------------------------------------------------------------------- A link to give

const Share: React.FC<{ label: string; hint: string; make: () => Promise<string> }> = ({ label, hint, make }) => {
    const [url, setUrl] = useState('');
    const [copied, setCopied] = useState(false);
    const [error, setError] = useState('');
    const run = async () => {
        try {
            const u = await make();
            setUrl(u);
            setError('');
            setCopied(await copyText(u));
        } catch (e: any) { setError(e.message); }
    };
    return (
        <div className="share">
            <button className="share-btn" onClick={run}>{label}</button>
            <p>{hint}</p>
            {url && (
                <div className="share-result">
                    <input readOnly value={url} onFocus={e => e.target.select()} aria-label="Lien" />
                    <button onClick={async () => setCopied(await copyText(url))}>{copied ? '✓ Copié' : 'Copier'}</button>
                </div>
            )}
            {error && <div className="friends-error" role="alert">{error}</div>}
        </div>
    );
};

export const makeInvite = async (salle?: string) => linkUrl({ invitation: (await api<{ code: string }>('/invite', {})).code, ...(salle ? { salle } : {}) });

/** Lobby: the two links of a room */
export const RoomLinks: React.FC<{ roomId: string }> = ({ roomId }) => {
    const [done, setDone] = useState<'' | 'room' | 'invite'>('');
    const [manual, setManual] = useState('');
    const give = async (which: 'room' | 'invite') => {
        try {
            const url = which === 'room' ? linkUrl({ salle: roomId }) : await makeInvite(roomId);
            if (await copyText(url)) { setManual(''); setDone(which); setTimeout(() => setDone(''), 2000); } else setManual(url);
        } catch (e: any) { setManual(e.message); }
    };
    return (
        <div className="room-links">
            <button onClick={() => give('room')} title="Pour un ami qui joue déjà : il arrive directement dans cette salle">{done === 'room' ? '✓ Lien copié' : 'Lien de la salle'}</button>
            <button onClick={() => give('invite')} title="Pour quelqu’un qui n’a jamais joué : il choisit son nom, puis arrive dans cette salle">{done === 'invite' ? '✓ Lien copié' : 'Nouvel ami'}</button>
            {manual && <input readOnly value={manual} onFocus={e => e.target.select()} aria-label="Lien" />}
        </div>
    );
};

// ---------------------------------------------------------------------------- Window: friends, devices, players

const when = (t: number) => {
    const days = Math.floor((Date.now() - t) / 864e5);
    return days < 1 ? 'aujourd’hui' : days === 1 ? 'hier' : days < 60 ? `il y a ${days} jours` : new Date(t).toLocaleDateString('fr-FR');
};

const Players: React.FC<{ me: Member }> = ({ me }) => {
    const [list, setList] = useState<MemberInfo[] | null>(null);
    const [error, setError] = useState('');
    const [asking, setAsking] = useState<string | null>(null);
    const [links, setLinks] = useState<Record<string, string>>({});
    const [note, setNote] = useState('');
    const [naming, setNaming] = useState<{ id: string; name: string } | null>(null);
    const [arming, setArming] = useState<MemberInfo | null>(null);
    const attempt = async (f: () => Promise<void>) => { try { setError(''); await f(); } catch (e: any) { setError(e.message); } };
    useEffect(() => { attempt(async () => setList((await api('/members')).members)); }, []);
    return (
        <section>
            <h3>Joueurs {list && <small>{list.length}</small>}</h3>
            {error && <div className="friends-error" role="alert">{error}</div>}
            <p>Vous seul voyez cette liste. Touchez un blason pour le changer.</p>
            {(list || []).map(p => naming?.id === p.id ? (
                <form key={p.id} className="friend-row" onSubmit={e => {
                    e.preventDefault();
                    attempt(async () => { setList((await api('/members/name', naming)).members); setNaming(null); });
                }}>
                    <div className="friend-name"><input autoFocus value={naming.name} maxLength={20} onChange={e => setNaming({ id: p.id, name: e.target.value })} aria-label={`Nouveau nom de ${p.name}`} /></div>
                    <button type="submit" disabled={naming.name.trim().length < 2 || naming.name.trim() === p.name}>Garder</button>
                    <button type="button" onClick={() => { setNaming(null); setError(''); }}>Annuler</button>
                </form>
            ) : (
                <div key={p.id} className="friend-row">
                    {p.id === me.id ? <PlayerArms name={p.name} arms={p.blason} size={34} />
                        : <button className="friend-arms" title="Changer son blason" aria-label={`Changer le blason de ${p.name}`} onClick={() => setArming(p)}><PlayerArms name={p.name} arms={p.blason} size={34} /></button>}
                    <div className="friend-name">
                        <b>{p.owner && <><Icone name="couronne" /> </>}{p.name}</b>
                        <small>vu {when(p.lastSeen)}{p.invitedBy ? ` · invité par ${p.invitedBy}` : ''} · {p.devices} appareil{p.devices > 1 ? 's' : ''}</small>
                        {links[p.id] && <input readOnly value={links[p.id]} onFocus={e => e.target.select()} aria-label={`Lien pour ${p.name}`} />}
                    </div>
                    {p.id !== me.id && (asking === p.id ? (
                        <>
                            <button className="danger" onClick={() => attempt(async () => { setList((await api('/members/remove', { id: p.id })).members); setAsking(null); })}>Oui, retirer</button>
                            <button onClick={() => setAsking(null)}>Non</button>
                        </>
                    ) : (
                        <>
                            <button onClick={() => { setError(''); setNaming({ id: p.id, name: p.name }); }}>Renommer</button>
                            <button title="À lui envoyer s’il a perdu l’accès à son nom (valable 2 jours, une fois)" onClick={() => attempt(async () => {
                                const url = linkUrl({ appareil: (await api('/members/return-link', { id: p.id })).code });
                                setLinks(l => ({ ...l, [p.id]: url }));
                                await copyText(url);
                            })}>{links[p.id] ? '✓ Lien' : 'Lien de retour'}</button>
                            {!p.owner && <button onClick={() => setAsking(p.id)}>Retirer</button>}
                        </>
                    ))}
                </div>
            ))}
            <button className="share-btn plain" onClick={() => attempt(async () => {
                const { cancelled } = await api('/members/cancel-invites', {});
                setNote(cancelled ? `${cancelled} invitation${cancelled > 1 ? 's' : ''} annulée${cancelled > 1 ? 's' : ''}.` : 'Aucune invitation en cours.');
            })}>Annuler toutes les invitations</button>{' '}
            <button className="share-btn plain" onClick={openKeeper}>Gérer les voix</button>
            {note && <p>{note}</p>}
            {arming && <BlasonWorkshop name={arming.name} onClose={() => setArming(null)} other={{
                blason: arming.blason, feats: arming.feats,
                save: async blason => setList((await api('/members/blason', { id: arming.id, blason })).members),
            }} />}
        </section>
    );
};

export const FriendsWindow: React.FC<{ me: Member; onRename: (name: string) => Promise<void>; onClose: () => void }> = ({ me, onRename, onClose }) => {
    const [name, setName] = useState(me.name);
    const [error, setError] = useState('');
    const [saved, setSaved] = useState(false);
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.bl-workshop, .voice-keeper')) onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);
    return createPortal(
        <div className="friends-overlay" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
            <div className={`friends ${me.owner ? 'owner' : ''}`} role="dialog" aria-label="Amis et appareils">
                <button className="friends-close" onClick={onClose} aria-label="Fermer">✕</button>
                <div className="friends-main">
                    <section>
                        <h3>Inviter un ami</h3>
                        <Share label="Créer une invitation" hint="Le lien est valable 7 jours, pour 5 personnes. Elles choisiront leur nom." make={() => makeInvite()} />
                    </section>
                    <section>
                        <h3>Vos appareils</h3>
                        <Share label="Relier un autre appareil" hint="Pour garder votre nom sur un téléphone ou un autre ordinateur. Le lien sert une fois, dans les 15 minutes. Gardez-le pour vous."
                            make={async () => linkUrl({ appareil: (await api('/device-link', {})).code })} />
                    </section>
                    <section>
                        <h3>Votre nom</h3>
                        <form className="share-result" onSubmit={async e => {
                            e.preventDefault();
                            try { await onRename(name); setError(''); setSaved(true); setTimeout(() => setSaved(false), 2000); } catch (err: any) { setError(err.message); }
                        }}>
                            <input value={name} maxLength={20} onChange={e => setName(e.target.value)} aria-label="Votre nom" />
                            <button type="submit" disabled={!name.trim() || name.trim() === me.name}>{saved ? '✓ Changé' : 'Changer'}</button>
                        </form>
                        {error && <div className="friends-error" role="alert">{error}</div>}
                    </section>
                </div>
                {me.owner && <Players me={me} />}
            </div>
        </div>, document.body);
};
