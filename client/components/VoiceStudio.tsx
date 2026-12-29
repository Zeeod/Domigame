/** The studio of the voices: record, choose a character, a place, noises to put where they fit, then share; and all the voices of the player */
import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { CardRegistry } from '../../shared/cards';
import { isPlain, MAX_NOISES, MAX_RECORDING_MS, MAX_VOICE_MS, MAX_VOICE_NAME, PLAIN, RECORDING_RATE, VoiceLook } from '../../shared/voiceRecording';
import { copyRecording, hearVoice, originalOf, removeRecording, sendRecording, useMyRecordings } from '../fx/voices';
import { CHARACTERS, dress, NOISES, PLACES, spokenFor } from '../fx/voiceStudio';
import { soundManager } from '../managers/SoundManager';
import { cardImageUrl } from '../utils/cardImage';
import { micError, record, Recorder, samplesFrom, toWav } from '../utils/recording';
import type { Samples } from '../utils/voiceShift';
import { asked, closeStudio, onStudio, openStudio } from './voiceStudioWindow';
import './VoiceStudio.css';

const cardName = (id: string) => CardRegistry.get(id)?.name ?? id;
const picture = (card: string) => ({ backgroundImage: `url(${cardImageUrl(card)})` });
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const anyOf = <T,>(l: T[]) => l[Math.floor(Math.random() * l.length)];
const BARS = 110;

export const VoiceStudio: React.FC = () => {
    const what = useSyncExternalStore(onStudio, asked);
    return what ? createPortal(<Studio key={what.n} cardId={what.cardId} voiceId={what.voiceId} mineFirst={what.list} />, document.body) : null;
};

const Studio: React.FC<{ cardId: string; voiceId?: string; mineFirst?: boolean }> = ({ cardId, voiceId, mineFirst }) => {
    const mine = useMyRecordings();
    const [tab, setTab] = useState<'studio' | 'mine'>(mineFirst ? 'mine' : 'studio');
    /** A sound that nobody has yet: closing asks twice */
    const [unsent, setUnsent] = useState(false);
    const [sure, setSure] = useState(false);
    const box = useRef<HTMLDivElement>(null);
    const leave = () => { if (unsent && !sure) setSure(true); else closeStudio(); };
    const leaving = useRef(leave);
    leaving.current = leave;
    useEffect(() => {
        const before = document.activeElement as HTMLElement | null;
        box.current?.focus();
        soundManager.hush();
        // Before the card seen big, which closes with the same key
        const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); leaving.current(); } };
        window.addEventListener('keydown', key, true);
        return () => { window.removeEventListener('keydown', key, true); soundManager.hush(); before?.focus?.(); };
    }, []);
    useEffect(() => { if (!unsent) setSure(false); }, [unsent]);
    useEffect(() => { if (!sure) return; const t = setTimeout(() => setSure(false), 4000); return () => clearTimeout(t); }, [sure]);
    const voice = voiceId ? mine.find(v => v.id === voiceId) : undefined;

    return (
        <div className="voice-studio" onClick={e => { e.stopPropagation(); if (e.target === e.currentTarget && !unsent) closeStudio(); }} onContextMenu={e => { e.preventDefault(); e.stopPropagation(); }} onKeyDown={e => e.stopPropagation()}>
            <div className="vs-panel" role="dialog" aria-modal="true" aria-label="Studio des voix" tabIndex={-1} ref={box}>
                <header className="vs-head">
                    <h2>Studio des voix <small>{cardName(cardId)}</small></h2>
                    <div className="vs-tabs">
                        <button type="button" aria-pressed={tab === 'studio'} onClick={() => setTab('studio')}>Créer</button>
                        <button type="button" aria-pressed={tab === 'mine'} onClick={() => { soundManager.hush(); setTab('mine'); }}>Mes voix{mine.length > 0 && <small>{mine.length}</small>}</button>
                    </div>
                    <button type="button" className={`vs-close ${sure ? 'sure' : ''}`} onClick={leave} aria-label={sure ? undefined : 'Fermer'}>{sure ? 'Fermer sans partager ?' : '✕'}</button>
                </header>
                {/* Kept while the list is looked at: a recording is not lost */}
                <div className="vs-tab" hidden={tab !== 'studio'}><Workshop cardId={cardId} edited={voice} editedId={voiceId} onUnsent={setUnsent} onSent={() => setTab('mine')} shown={tab === 'studio'} /></div>
                {tab === 'mine' && <MyVoices blocked={unsent} />}
            </div>
        </div>
    );
};

type Step = 'loading' | 'idle' | 'asking' | 'recording' | 'working' | 'ready' | 'sending';

const Workshop: React.FC<{ cardId: string; edited?: { name: string; by: string; look?: VoiceLook }; editedId?: string; shown: boolean; onUnsent: (on: boolean) => void; onSent: () => void }> = ({ cardId, edited, editedId, shown, onUnsent, onSent }) => {
    const [step, setStep] = useState<Step>(editedId ? 'loading' : 'idle');
    const [dry, setDry] = useState<Samples | null>(null);
    const [look, setLook] = useState<VoiceLook>(edited?.look ?? PLAIN);
    const [name, setName] = useState(edited && edited.name !== edited.by ? edited.name : '');
    const [made, setMade] = useState<{ sound: Samples; look: VoiceLook } | null>(null);
    const [playing, setPlaying] = useState(false);
    const [note, setNote] = useState('');
    const [left, setLeft] = useState(MAX_RECORDING_MS / 1000);
    const mic = useRef<Recorder | null>(null), gone = useRef(false), meter = useRef<HTMLElement>(null), head = useRef<HTMLElement>(null), aloud = useRef(false), visible = useRef(shown);
    visible.current = shown;

    useEffect(() => {
        gone.current = false;
        if (editedId) originalOf(editedId).then(samplesFrom).then(s => { if (!gone.current) { setDry(s); setStep('ready'); } }).catch(() => { if (!gone.current) { setNote('Cette voix n’a pas pu être ouverte.'); setStep('idle'); } });
        return () => { gone.current = true; mic.current?.cancel(); mic.current = null; soundManager.silence(false); };
    }, [editedId]);

    // ---- The microphone
    const start = async () => {
        setStep('asking'); setNote(''); setPlaying(false);
        soundManager.silence(true);
        try {
            const m = await record();
            if (gone.current) { m.cancel(); return; }
            mic.current = m;
            setLeft(MAX_RECORDING_MS / 1000); setStep('recording');
        } catch (e) {
            soundManager.silence(false);
            if (!gone.current) { setNote(micError(e)); setStep(dry ? 'ready' : 'idle'); }
        }
    };
    const stop = async () => {
        const m = mic.current;
        if (!m) return;
        mic.current = null;
        setStep('working');
        const s = await m.stop().catch(() => null);
        soundManager.silence(false);
        if (gone.current) return;
        if (!s) { setNote('Je n’ai rien entendu. Parlez plus près du micro.'); setStep(dry ? 'ready' : 'idle'); return; }
        aloud.current = true; onUnsent(true);
        setMade(null); setDry(s); setStep('ready');
    };
    useEffect(() => {
        if (step !== 'recording') return;
        const t0 = Date.now();
        const t = setInterval(() => {
            const ms = Date.now() - t0;
            if (meter.current && mic.current) meter.current.style.transform = `scaleX(${mic.current.level().toFixed(2)})`;
            setLeft(Math.max(0, Math.ceil((MAX_RECORDING_MS - ms) / 1000)));
            if (ms >= MAX_RECORDING_MS) stop();
        }, 60);
        return () => clearInterval(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [step]);

    // ---- The sound is made again a moment after each change, and heard
    const listen = (s: Samples) => {
        const on = soundManager.tryVoice(s, RECORDING_RATE);
        setNote(on ? '' : 'Le son des voix est coupé dans vos options.');
        setPlaying(on);
    };
    useEffect(() => {
        if (!dry) return;
        let old = false;
        const t = setTimeout(async () => {
            const sound = isPlain(look) ? dry : await dress(dry, look).catch(e => { console.error('[VOICES]', e); return null; });
            if (old || gone.current) return;
            if (!sound) { setNote('Cet effet ne marche pas dans ce navigateur.'); return; }
            setMade({ sound, look });
            if (aloud.current && visible.current) { aloud.current = false; listen(sound); }
        }, 160);
        return () => { old = true; clearTimeout(t); };
    }, [dry, look]);
    const change = (c: Partial<VoiceLook>) => { aloud.current = true; onUnsent(true); setLook(l => ({ ...l, ...c })); };

    const span = !dry ? 1 : Math.min(MAX_VOICE_MS / 1000, Math.max(look.start + spokenFor(dry, look) + 1.5, (made?.sound.length ?? 0) / RECORDING_RATE));
    useEffect(() => {
        if (!playing || !made) return;
        const t0 = performance.now(), long = made.sound.length / RECORDING_RATE;
        let id = 0;
        const step = () => {
            const s = (performance.now() - t0) / 1000;
            if (s >= long) { setPlaying(false); return; }
            if (head.current) head.current.style.left = `${s / span * 100}%`;
            id = requestAnimationFrame(step);
        };
        step();
        return () => cancelAnimationFrame(id);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [playing, made]);
    useEffect(() => { if (!shown) setPlaying(false); }, [shown]);

    const bars = useMemo(() => {
        if (!made) return [];
        const per = span * RECORDING_RATE / BARS;
        return Array.from({ length: BARS }, (_, i) => {
            let top = 0;
            for (let k = Math.floor(i * per); k < Math.min(made.sound.length, (i + 1) * per); k += 4) top = Math.max(top, Math.abs(made.sound[k]));
            return top;
        });
    }, [made, span]);

    const surprise = () => {
        if (!dry) return;
        const c = anyOf(CHARACTERS.slice(1)), long = spokenFor(dry, { ...look, speed: c.speed });
        change({ character: c.id, pitch: c.pitch, size: c.size, speed: c.speed, magic: c.magic, place: anyOf(PLACES.slice(1)).id, ambience: 45, start: 0.6, noises: [{ id: anyOf(NOISES).id, at: anyOf([0, Math.round((long + 0.5) * 10) / 10]) }] });
    };
    const send = async () => {
        if (!dry) return;
        setStep('sending'); setNote('');
        try {
            const same = isPlain(look), sound = same ? dry : made?.look === look ? made.sound : await dress(dry, look);
            await sendRecording({ cardId, name, sound: toWav(sound), ...(same ? {} : { source: toWav(dry), look }), ...(editedId ? { replaces: editedId } : {}) });
            if (gone.current) return;
            onUnsent(false); setDry(null); setMade(null); setLook(PLAIN); setName(''); setStep('idle');
            if (editedId) openStudio(cardId, undefined, true); else onSent();
        } catch (e: any) { if (!gone.current) { setNote(e.message); setStep('ready'); } }
    };

    if (step === 'loading') return <p className="vs-wait">Un instant…</p>;
    if (!dry || step === 'asking' || step === 'recording' || step === 'working') return (
        <div className="vs-mic">
            <button type="button" className={step === 'recording' ? 'on' : ''} disabled={step === 'asking' || step === 'working'} onClick={step === 'recording' ? stop : start} aria-label={step === 'recording' ? 'Terminer l’enregistrement' : 'S’enregistrer'}><i aria-hidden="true" /></button>
            <strong role="status">{step === 'asking' ? 'Autorisez le micro…' : step === 'working' ? 'Un instant…' : step === 'recording' ? 'Parlez…' : 'Dites une réplique'}</strong>
            <span>{step === 'recording' ? `${left} s · appuyez pour terminer` : `${MAX_RECORDING_MS / 1000} secondes au plus. Vous choisirez les effets ensuite.`}</span>
            <b className="vs-meter" ref={meter} aria-hidden="true" />
            {note && <p role="alert">{note}</p>}
        </div>
    );

    const who = CHARACTERS.find(c => c.id === look.character) ?? CHARACTERS[0], waiting = made?.look !== look && !(made?.sound === dry && isPlain(look));
    const slider = (label: string, key: 'pitch' | 'size' | 'speed' | 'magic' | 'ambience', min: number, max: number, text: string, off = false) => (
        <label className={`vs-slider ${off ? 'off' : ''}`}><span>{label}</span><input type="range" min={min} max={max} step={1} value={look[key]} disabled={off} onChange={e => change({ [key]: Number(e.target.value) })} /><output>{text}</output></label>
    );
    return (
        <>
            <div className="vs-body">
                <section className="vs-listen">
                    <button type="button" className="vs-play" onClick={() => { if (playing) { soundManager.hush(); setPlaying(false); } else if (made) listen(made.sound); }} aria-label={playing ? 'Arrêter' : 'Écouter'}>{playing ? '■' : '▶'}</button>
                    <div className={`vs-time ${waiting ? 'waiting' : ''}`}>
                        <div className="vs-wave" aria-hidden="true">{bars.map((b, i) => <i key={i} style={{ height: `${Math.max(4, b * 100)}%` }} />)}{playing && <b ref={head} />}</div>
                        <Track look={look} span={span} spoken={spokenFor(dry, look)} change={change} />
                    </div>
                    <button type="button" className="vs-again" onClick={start}>Refaire</button>
                </section>

                <section>
                    <h3>Personnage</h3>
                    <div className="vs-cards">
                        {CHARACTERS.map(c => <button type="button" key={c.id} aria-pressed={look.character === c.id} onClick={() => change({ character: c.id, pitch: c.pitch, size: c.size, speed: c.speed, magic: c.magic })}><i style={picture(c.card)} aria-hidden="true" />{c.name}</button>)}
                    </div>
                    <div className="vs-sliders">
                        {slider('Hauteur', 'pitch', -12, 12, look.pitch === 0 ? 'normale' : look.pitch < 0 ? `grave ${look.pitch}` : `aiguë +${look.pitch}`)}
                        {slider('Carrure', 'size', -10, 10, look.size === 0 ? 'normale' : look.size < 0 ? `menue ${look.size}` : `large +${look.size}`)}
                        {slider('Vitesse', 'speed', 60, 150, `${look.speed} %`)}
                        {slider(who.id === 'naturel' ? 'Écho' : 'Magie', 'magic', 0, 100, `${look.magic} %`)}
                    </div>
                </section>

                <section>
                    <h3>Lieu</h3>
                    <div className="vs-cards">
                        {PLACES.map(p => <button type="button" key={p.id} aria-pressed={look.place === p.id} onClick={() => change({ place: p.id })}><i className={p.card ? '' : 'none'} style={p.card ? picture(p.card) : undefined} aria-hidden="true" />{p.name}</button>)}
                    </div>
                    <div className="vs-sliders">{slider('Ambiance', 'ambience', 0, 100, `${look.ambience} %`, look.place === PLAIN.place)}</div>
                </section>

                <section>
                    <h3>Bruitages <small>{look.noises.length ? 'Faites-les glisser sous le son.' : `${MAX_NOISES} au plus.`}</small></h3>
                    <div className="vs-noises">
                        {NOISES.map(n => <button type="button" key={n.id} disabled={look.noises.length >= MAX_NOISES} onClick={() => change({ noises: [...look.noises, { id: n.id, at: Math.round(Math.min(span - 0.5, look.noises.length ? Math.max(...look.noises.map(x => x.at)) + 0.8 : 0) * 10) / 10 }] })}>{n.name}</button>)}
                    </div>
                </section>
            </div>
            <form className="vs-foot" onSubmit={e => { e.preventDefault(); send(); }}>
                <button type="button" onClick={surprise}>Surprends-moi</button>
                <input value={name} maxLength={MAX_VOICE_NAME} placeholder="Nom du personnage (facultatif)" aria-label="Nom de la voix" onChange={e => { setName(e.target.value); onUnsent(true); }} />
                <button type="submit" className="send" disabled={step === 'sending'}>{step === 'sending' ? 'Envoi…' : editedId ? 'Enregistrer' : 'Partager'}</button>
                {note && <p role="alert">{note}</p>}
            </form>
        </>
    );
};

/** When the player speaks, and when each noise is heard: moved with the finger, the mouse or the arrows */
const Track: React.FC<{ look: VoiceLook; span: number; spoken: number; change: (c: Partial<VoiceLook>) => void }> = ({ look, span, spoken, change }) => {
    const box = useRef<HTMLDivElement>(null);
    const [drag, setDrag] = useState<{ i: number; from: number; at0: number; at: number } | null>(null);
    const put = (i: number, at: number) => {
        const t = Math.round(at * 100) / 100;
        change(i < 0 ? { start: t } : { noises: look.noises.map((n, k) => (k === i ? { ...n, at: t } : n)) });
    };
    const limit = (i: number, at: number) => Math.max(0, Math.min(i < 0 ? 3 : span - 0.3, at));
    // As many rows as needed for the names not to cover each other
    const ends: number[] = [], rows: number[] = [], name = 150 / Math.max(300, box.current?.clientWidth ?? 700) * span;
    [...look.noises.keys()].sort((a, b) => look.noises[a].at - look.noises[b].at).forEach(i => {
        const at = Math.min(look.noises[i].at, span - name);
        let r = ends.findIndex(e => e <= at);
        if (r < 0) r = ends.length;
        ends[r] = at + name; rows[i] = r;
    });
    const chip = (i: number, label: string, at: number) => {
        const shown = drag?.i === i ? drag.at : at;
        return (
            <div key={i} className={`vs-chip ${i < 0 ? 'voice' : ''} ${drag?.i === i ? 'held' : ''}`} role="slider" tabIndex={0} aria-label={`${label} : moment`} aria-valuemin={0} aria-valuemax={Math.round(limit(i, 99) * 10) / 10} aria-valuenow={Math.round(shown * 10) / 10} aria-valuetext={`${shown.toFixed(1)} secondes`}
                style={{ left: `min(${shown / span * 100}%, 100% - ${i < 0 ? 60 : 130}px)`, top: (i < 0 ? 0 : rows[i] + 1) * 30, ...(i < 0 ? { width: `${spoken / span * 100}%` } : {}) }}
                onPointerDown={e => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); setDrag({ i, from: e.clientX, at0: at, at }); }}
                onPointerMove={e => { if (drag?.i === i) setDrag({ ...drag, at: limit(i, drag.at0 + (e.clientX - drag.from) / (box.current?.clientWidth || 1) * span) }); }}
                onPointerUp={() => { if (drag?.i === i) { if (Math.abs(drag.at - drag.at0) > 0.02) put(i, drag.at); setDrag(null); } }} onPointerCancel={() => setDrag(null)}
                onKeyDown={e => { const d = e.key === 'ArrowRight' ? 0.1 : e.key === 'ArrowLeft' ? -0.1 : 0; if (d) { e.preventDefault(); put(i, limit(i, at + d)); } }}>
                <span>{label}</span>
                {i >= 0 && <button type="button" aria-label={`Retirer : ${label}`} onPointerDown={e => e.stopPropagation()} onClick={() => change({ noises: look.noises.filter((_, k) => k !== i) })}>✕</button>}
            </div>
        );
    };
    return (
        <div className="vs-track" ref={box} style={{ height: (ends.length + 1) * 30 }}>
            {chip(-1, 'Votre voix', look.start)}
            {look.noises.map((n, i) => chip(i, NOISES.find(x => x.id === n.id)?.name ?? n.id, n.at))}
        </div>
    );
};

const MyVoices: React.FC<{ blocked: boolean }> = ({ blocked }) => {
    const mine = useMyRecordings();
    const [removing, setRemoving] = useState(''), [copying, setCopying] = useState(''), [search, setSearch] = useState(''), [note, setNote] = useState('');
    const cards = useMemo(() => Object.values(CardRegistry.getAll()).map(c => ({ id: c.id, name: c.name, key: plain(c.name) })).sort((a, b) => a.name.localeCompare(b.name, 'fr')), []);
    const found = search.trim() ? cards.filter(c => c.key.includes(plain(search.trim()))).sort((a, b) => Number(b.key.startsWith(plain(search.trim()))) - Number(a.key.startsWith(plain(search.trim())))).slice(0, 8) : [];
    const attempt = (p: Promise<unknown>, done: string) => p.then(() => setNote(done), e => setNote(e.message));
    if (!mine.length) return <p className="vs-wait">Vous n’avez pas encore enregistré de voix.</p>;
    return (
        <div className="vs-body vs-mine">
            {note && <p role="status">{note}</p>}
            {mine.map(v => {
                const l = v.look, how = l ? [CHARACTERS.find(c => c.id === l.character)?.name, l.place !== PLAIN.place && PLACES.find(p => p.id === l.place)?.name, ...new Set(l.noises.map(n => NOISES.find(x => x.id === n.id)?.name))].filter(Boolean).join(' · ') : 'Naturelle';
                return (
                    <div key={v.id} className="vs-voice">
                        <i style={picture(v.cardId)} aria-hidden="true" />
                        <button type="button" className="vs-play" aria-label={`Écouter : ${v.name}`} onClick={() => hearVoice(v.cardId, v.id)}>▶</button>
                        <div><strong>{v.name}</strong><small>{cardName(v.cardId)} · {how}</small></div>
                        <button type="button" disabled={blocked} title={blocked ? 'Partagez d’abord la voix en cours' : undefined} onClick={() => openStudio(v.cardId, v.id)}>Retoucher</button>
                        <button type="button" aria-expanded={copying === v.id} onClick={() => { setCopying(copying === v.id ? '' : v.id); setSearch(''); setNote(''); }}>Copier</button>
                        <button type="button" className={removing === v.id ? 'sure' : ''} onBlur={() => setRemoving('')} onClick={() => { if (removing === v.id) attempt(removeRecording(v.id), 'Voix supprimée.'); else setRemoving(v.id); }}>{removing === v.id ? 'Vraiment ?' : 'Supprimer'}</button>
                        {copying === v.id && (
                            <div className="vs-copy">
                                <input autoFocus value={search} placeholder="Sur quelle carte ?" aria-label="Carte qui recevra la voix" onChange={e => setSearch(e.target.value)} />
                                {found.map(c => <button type="button" key={c.id} onClick={() => { setCopying(''); attempt(copyRecording(v.id, c.id), `« ${v.name} » est aussi sur ${c.name}.`); }}>{c.name}</button>)}
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
};
export default VoiceStudio;
