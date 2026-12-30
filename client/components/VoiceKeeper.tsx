/** The owner of the game: all the voices on the server, what they weigh, to hear them and to remove them */
import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { CardRegistry } from '../../shared/cards';
import type { ShelfVoice, VoiceShelfView } from '../../shared/voiceShelf';
import { MAX_VOICE_NAME } from '../../shared/voiceRecording';
import { hearVoice, useRecordings } from '../fx/voices';
import { api } from '../hooks/useMember';
import { soundManager } from '../managers/SoundManager';
import { openStudio } from './voiceStudioWindow';
import { closeKeeper } from './voiceKeeperWindow';
import './Friends.css';
import './VoiceKeeper.css';

/** 71 Ko, 2,1 Mo, 1,4 To */
export function weight(bytes: number): string {
    const units = ['octets', 'Ko', 'Mo', 'Go', 'To'];
    let i = 0, n = bytes;
    while (n >= 1000 && i < units.length - 1) { n /= 1000; i++; }
    return `${n.toLocaleString('fr-FR', { maximumFractionDigits: i > 1 && n < 100 ? 1 : 0 })} ${units[i]}`;
}
const total = (l: ShelfVoice[]) => l.reduce((n, v) => n + v.bytes, 0);
const count = (n: number) => `${n} voix`;
const cardOf = (v: ShelfVoice) => CardRegistry.get(v.cardId)?.name ?? v.cardId;
const ORDERS = {
    recent: ['Plus récentes', (a: ShelfVoice, b: ShelfVoice) => (b.at ?? 0) - (a.at ?? 0)],
    heavy: ['Plus lourdes', (a: ShelfVoice, b: ShelfVoice) => b.bytes - a.bytes],
    card: ['Par carte', (a: ShelfVoice, b: ShelfVoice) => cardOf(a).localeCompare(cardOf(b), 'fr')],
    player: ['Par joueur', (a: ShelfVoice, b: ShelfVoice) => (a.by ?? '').localeCompare(b.by ?? '', 'fr')],
} as const;
type Order = keyof typeof ORDERS;

const plain = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
/** A card found by its name */
const CardPick: React.FC<{ label: string; onPick: (id: string) => void }> = ({ label, onPick }) => {
    const [search, setSearch] = useState('');
    const cards = useMemo(() => Object.values(CardRegistry.getAll()).map(c => ({ id: c.id, name: c.name, key: plain(c.name) })).sort((a, b) => a.name.localeCompare(b.name, 'fr')), []);
    const q = plain(search.trim()), found = q ? cards.filter(c => c.key.includes(q)).sort((a, b) => Number(b.key.startsWith(q)) - Number(a.key.startsWith(q))).slice(0, 6) : [];
    return <>
        <input value={search} placeholder={label} aria-label={label} onChange={e => setSearch(e.target.value)} />
        {found.map(c => <button type="button" key={c.id} onClick={() => { setSearch(''); onPick(c.id); }}>{c.name}</button>)}
    </>;
};

const Edit: React.FC<{ voice: ShelfVoice; onSave: (name: string, cardId: string) => void; onClose: () => void }> = ({ voice: v, onSave, onClose }) => {
    const [name, setName] = useState(v.name === v.by ? '' : v.name), [cardId, setCard] = useState(v.cardId);
    const mine = v.by !== undefined;
    return (
        <form className="vk-edit" onSubmit={e => { e.preventDefault(); onSave(name, cardId); }}>
            <label>Nom<input autoFocus value={name} maxLength={mine ? MAX_VOICE_NAME : 40} placeholder={v.by} onChange={e => setName(e.target.value)} /></label>
            {mine && <div><span>Sur la carte <b>{CardRegistry.get(cardId)?.name ?? cardId}</b></span><CardPick label="Changer de carte…" onPick={setCard} /></div>}
            <div>
                <button type="submit" className="main" disabled={!mine && !name.trim()}>Garder</button>
                {mine && <button type="button" onClick={() => { onClose(); openStudio(v.cardId, v.id); }}>Retoucher le son dans le studio</button>}
                <button type="button" onClick={onClose}>Annuler</button>
            </div>
        </form>
    );
};

const VoiceKeeper: React.FC = () => {
    const [shelf, setShelf] = useState<VoiceShelfView | null>(null);
    const [error, setError] = useState('');
    const [players, setPlayers] = useState(true);
    const [order, setOrder] = useState<Order>('recent');
    const [picked, setPicked] = useState<Set<string>>(new Set());
    const [sure, setSure] = useState(false), [busy, setBusy] = useState(false);
    const [editing, setEditing] = useState(''), [adding, setAdding] = useState(false);
    // Read again when somebody records, changes or removes a voice
    const recordings = useRecordings();
    useEffect(() => { api<VoiceShelfView>('/voices/shelf').then(setShelf).catch(e => setError(e.message)); }, [recordings]);
    useEffect(() => () => soundManager.hush(), []);
    useEffect(() => {
        // Before the windows underneath, which close with the same key
        const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.voice-studio')) { e.stopPropagation(); closeKeeper(); } };
        window.addEventListener('keydown', key, true);
        return () => window.removeEventListener('keydown', key, true);
    }, []);
    const all = shelf?.voices ?? [], recorded = all.filter(v => v.by !== undefined), made = all.filter(v => v.by === undefined);
    const shown = useMemo(() => {
        const o: Order = players ? order : order === 'heavy' ? 'heavy' : 'card';
        return (players ? recorded : made).slice().sort(ORDERS[o][1]);
    }, [shelf, players, order]);
    const chosen = shown.filter(v => picked.has(v.key));
    const pick = (keys: string[], on: boolean) => { setSure(false); setPicked(p => { const n = new Set(p); keys.forEach(k => (on ? n.add(k) : n.delete(k))); return n; }); };
    const show = (p: boolean) => { setPlayers(p); setPicked(new Set()); setSure(false); setEditing(''); };
    const save = async (key: string, name: string, cardId: string) => {
        try { setShelf(await api<VoiceShelfView>('/voices/shelf/change', { key, name, cardId })); setEditing(''); setError(''); } catch (e: any) { setError(e.message); }
    };
    const remove = async () => {
        setBusy(true);
        try { setShelf(await api<VoiceShelfView>('/voices/shelf/remove', { keys: chosen.map(v => v.key) })); setPicked(new Set()); setError(''); } catch (e: any) { setError(e.message); }
        setSure(false); setBusy(false);
    };
    return createPortal(
        <div className="friends-overlay" onClick={e => { if (e.target === e.currentTarget) closeKeeper(); }}>
            <div className="friends voice-keeper" role="dialog" aria-label="Voix sur le serveur">
                <button className="friends-close" onClick={closeKeeper} aria-label="Fermer">✕</button>
                <header>
                    <h3>Voix sur le serveur</h3>
                    {shelf && <p><b>{weight(total(all))}</b> en tout{shelf.free !== null && <> · {weight(shelf.free)} encore libres sur le disque</>}</p>}
                    {error && <div className="friends-error" role="alert">{error}</div>}
                    <div className="vk-tools">
                        <div className="options-segmented">
                            <button type="button" className={players ? 'active' : ''} aria-pressed={players} onClick={() => show(true)}>Des joueurs <small>{recorded.length} · {weight(total(recorded))}</small></button>
                            <button type="button" className={players ? '' : 'active'} aria-pressed={!players} onClick={() => show(false)}>Du jeu <small>{made.length} · {weight(total(made))}</small></button>
                        </div>
                        <select className="options-select" aria-label="Ordre" value={players ? order : order === 'heavy' ? 'heavy' : 'card'} onChange={e => setOrder(e.target.value as Order)}>
                            {(players ? ['recent', 'heavy', 'card', 'player'] as Order[] : ['card', 'heavy'] as Order[]).map(o => <option key={o} value={o}>{ORDERS[o][0]}</option>)}
                        </select>
                        {players && <button type="button" className="vk-add" aria-expanded={adding} onClick={() => setAdding(a => !a)}>Ajouter</button>}
                    </div>
                    {players && adding && <div className="vk-pick"><span>Sur quelle carte ? Le studio s’ouvrira pour l’enregistrer.</span><CardPick label="Nom de la carte" onPick={id => { setAdding(false); openStudio(id); }} /></div>}
                </header>
                <div className="vk-list">
                    {shelf && !shown.length && <p>{players ? 'Personne n’a encore enregistré de voix.' : 'Aucune voix du jeu sur ce serveur.'}</p>}
                    {shown.map(v => (
                        <React.Fragment key={v.key}><div className={`vk-row ${picked.has(v.key) ? 'picked' : ''}`}>
                            <label>
                                <input type="checkbox" checked={picked.has(v.key)} onChange={e => pick([v.key], e.target.checked)} />
                                <span><b>{v.name}</b><small>{cardOf(v)}{v.by && v.by !== v.name ? ` · ${v.by}` : ''}{v.at ? ` · ${new Date(v.at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}` : ''}</small></span>
                            </label>
                            <em>{v.hearts > 0 && <>♥ {v.hearts}</>}</em>
                            <em>{(v.ms / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} s</em>
                            <em>{weight(v.bytes)}</em>
                            <button type="button" onClick={() => hearVoice(v.cardId, v.id)} aria-label={`Écouter : ${v.name}, ${cardOf(v)}`}>Écouter</button>
                            <button type="button" aria-expanded={editing === v.key} onClick={() => setEditing(editing === v.key ? '' : v.key)} aria-label={`Modifier : ${v.name}, ${cardOf(v)}`}>Modifier</button>
                        </div>
                        {editing === v.key && <Edit voice={v} onSave={(name, cardId) => save(v.key, name, cardId)} onClose={() => setEditing('')} />}</React.Fragment>
                    ))}
                </div>
                <footer className="friend-row">
                    {sure ? <>
                        <span>Supprimer {count(chosen.length)} pour tout le monde ? On ne pourra pas revenir en arrière.</span>
                        <button type="button" className="danger" disabled={busy} onClick={remove}>Oui, supprimer</button>
                        <button type="button" disabled={busy} onClick={() => setSure(false)}>Non</button>
                    </> : <>
                        <span>{chosen.length ? `${count(chosen.length)} · ${weight(total(chosen))}` : 'Cochez les voix à supprimer.'}</span>
                        {shown.length > 0 && <button type="button" onClick={() => pick(shown.map(v => v.key), chosen.length < shown.length)}>{chosen.length < shown.length ? 'Tout cocher' : 'Tout décocher'}</button>}
                        <button type="button" className="danger" disabled={!chosen.length} onClick={() => setSure(true)}>Supprimer</button>
                    </>}
                </footer>
            </div>
        </div>, document.body);
};
export default VoiceKeeper;
