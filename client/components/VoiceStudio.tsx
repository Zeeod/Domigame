/** The studio of the voices: record, choose a character, a place, noises to put where they fit, then share; and all the voices of the player */
import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { CardRegistry } from '../../shared/cards';
import { MAX_CLIPS, MAX_EFFECTS, MAX_NOISES, MAX_RECORDING_MS, MAX_SOURCE_MS, MAX_VOICE_MS, MAX_VOICE_NAME, PLAIN, RECORDING_RATE, VoiceClip, VoiceLook } from '../../shared/voiceRecording';
import { copyRecording, hearVoice, originalOf, removeRecording, sendRecording, useMyRecordings, useRecordings } from '../fx/voices';
import { CHARACTERS, clipsOf, dress, EFFECTS, isUntouched, lasts, newClip, NOISE_GROUPS, NOISES, PLACES, recordMore } from '../fx/voiceStudio';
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
    const mine = useMyRecordings(), everyone = useRecordings();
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
    const voice = voiceId ? everyone[cardId]?.find(v => v.id === voiceId) : undefined;
    /** The owner of the game changes the voice of somebody else */
    const others = !!voice && !voice.own;

    return (
        <div className="voice-studio" onClick={e => { e.stopPropagation(); if (e.target === e.currentTarget && !unsent) closeStudio(); }} onContextMenu={e => { e.preventDefault(); e.stopPropagation(); }} onKeyDown={e => e.stopPropagation()}>
            <div className="vs-panel" role="dialog" aria-modal="true" aria-label="Studio des voix" tabIndex={-1} ref={box}>
                <header className="vs-head">
                    <h2>Studio des voix <small>{cardName(cardId)}{others && ` · voix de ${voice.by}`}</small></h2>
                    {!others && <div className="vs-tabs">
                        <button type="button" aria-pressed={tab === 'studio'} onClick={() => setTab('studio')}>Studio</button>
                        <button type="button" aria-pressed={tab === 'mine'} onClick={() => { soundManager.hush(); setTab('mine'); }}>Mes voix{mine.length > 0 && <small>{mine.length}</small>}</button>
                    </div>}
                    <button type="button" className={`vs-close ${sure ? 'sure' : ''}`} onClick={leave} aria-label={sure ? undefined : 'Fermer'}>{sure ? 'Fermer sans partager ?' : '✕'}</button>
                </header>
                {/* Kept while the list is looked at: a recording is not lost */}
                <div className="vs-tab" hidden={tab !== 'studio'}><Workshop cardId={cardId} edited={voice} editedId={voiceId} fromList={others} onUnsent={setUnsent} onSent={() => setTab('mine')} shown={tab === 'studio'} /></div>
                {tab === 'mine' && <MyVoices blocked={unsent} />}
            </div>
        </div>
    );
};

type Step = 'loading' | 'idle' | 'asking' | 'recording' | 'working' | 'ready' | 'sending';
/** What is being made: everything that was said, and the voices, noises and place around it */
interface Work { source: Samples; look: VoiceLook & { clips: VoiceClip[] } }
type Panel = 'who' | 'effects' | 'place' | 'noises';
/** What is chosen on the timeline */
type Chosen = { kind: 'clip' | 'noise'; i: number };
const MOST = MAX_VOICE_MS / 1000, COLOURS = ['#e6c98f', '#8fb8e6', '#a3d3a0', '#e2a3b7', '#bfa8e4', '#e3ae8c'];
const tenth = (v: number) => Math.round(v * 100) / 100;

const Workshop: React.FC<{ cardId: string; edited?: { name: string; by: string; look?: VoiceLook }; editedId?: string; /** Opened from the list of the owner: back to it */ fromList?: boolean; shown: boolean; onUnsent: (on: boolean) => void; onSent: () => void }> = ({ cardId, edited, editedId, fromList, shown, onUnsent, onSent }) => {
    const [step, setStep] = useState<Step>(editedId ? 'loading' : 'idle');
    const [work, setWork] = useState<Work | null>(null);
    const [chosen, setChosen] = useState<Chosen>({ kind: 'clip', i: 0 });
    const [panel, setPanel] = useState<Panel>('who');
    const [name, setName] = useState(edited && edited.name !== edited.by ? edited.name : '');
    const [made, setMade] = useState<{ sound: Samples; of: Work } | null>(null);
    /** Playing, from when; and where the line stands when nothing plays */
    const [playing, setPlaying] = useState<{ from: number } | null>(null);
    const [cursor, setCursor] = useState(0);
    const [note, setNote] = useState('');
    const [left, setLeft] = useState(MAX_RECORDING_MS / 1000);
    const [before, setBefore] = useState<Work[]>([]);
    const mic = useRef<Recorder | null>(null), gone = useRef(false), meter = useRef<HTMLElement>(null), head = useRef<HTMLElement>(null), visible = useRef(shown);
    /** Once made again, it is heard from there */
    const aloud = useRef<number | null>(null), lastChange = useRef({ what: '', at: 0 }), taking = useRef<'new' | 'more' | 'again'>('new');
    visible.current = shown;

    const open = (source: Samples, look: VoiceLook): Work => ({ source, look: { ...look, clips: clipsOf(look, source.length / RECORDING_RATE) } });
    useEffect(() => {
        gone.current = false;
        if (editedId) originalOf(editedId).then(samplesFrom).then(x => { if (!gone.current) { setWork(open(x, edited?.look ?? PLAIN)); setStep('ready'); } }).catch(() => { if (!gone.current) { setNote('Cette voix n’a pas pu être ouverte.'); setStep('idle'); } });
        return () => { gone.current = true; mic.current?.cancel(); mic.current = null; soundManager.silence(false); };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [editedId]);

    // ---- Every change goes through here: it can be undone, and it is heard
    const put = (w: Work, from: number | null = null, what = '') => {
        // A slider that moves is one change
        const now = Date.now(), same = what && lastChange.current.what === what && now - lastChange.current.at < 1200;
        lastChange.current = { what, at: now };
        if (work && !same) setBefore(b => [...b.slice(-39), work]);
        if (from !== null) aloud.current = from;
        onUnsent(true); setWork(w);
    };
    const undo = () => {
        const w = before[before.length - 1];
        if (!w) return;
        lastChange.current.what = ''; aloud.current = null;
        soundManager.hush(); setPlaying(null); setBefore(b => b.slice(0, -1)); setWork(w); setChosen({ kind: 'clip', i: 0 });
    };
    const clips = work?.look.clips ?? [], ci = chosen.kind === 'clip' ? Math.min(chosen.i, clips.length - 1) : 0, clip = clips[ci];
    const change = (c: Partial<VoiceLook>, from = 0, what = '') => work && put({ ...work, look: { ...work.look, ...c } }, from, what);
    const changeClip = (c: Partial<VoiceClip>, what = '', i = ci) => {
        const next = clips.map((x, k) => (k === i ? { ...x, ...c } : x));
        change({ clips: next }, Math.max(0, next[i].at - 0.1), what && `${what}${i}`);
    };

    // ---- The microphone
    const start = async (how: 'new' | 'more' | 'again') => {
        taking.current = how;
        setStep('asking'); setNote(''); setPlaying(null);
        soundManager.silence(true);
        try {
            const m = await record();
            if (gone.current) { m.cancel(); return; }
            mic.current = m;
            setLeft(MAX_RECORDING_MS / 1000); setStep('recording');
        } catch (e) {
            soundManager.silence(false);
            if (!gone.current) { setNote(micError(e)); setStep(work ? 'ready' : 'idle'); }
        }
    };
    const giveUp = () => { mic.current?.cancel(); mic.current = null; soundManager.silence(false); setStep(work ? 'ready' : 'idle'); };
    const stop = async () => {
        const m = mic.current;
        if (!m) return;
        mic.current = null;
        setStep('working');
        const x = await m.stop().catch(() => null);
        soundManager.silence(false);
        if (gone.current) return;
        setStep(work || x ? 'ready' : 'idle');
        if (!x) { setNote('Je n’ai rien entendu. Parlez plus près du micro.'); return; }
        if (!work || taking.current === 'new') { aloud.current = 0; onUnsent(true); setWork(open(x, PLAIN)); setChosen({ kind: 'clip', i: 0 }); return; }
        const again = taking.current === 'again', r = recordMore(work.source, clips.filter((_, k) => !again || k !== ci), x);
        if (!r) { setNote(`Il y a déjà ${MAX_SOURCE_MS / 1000} secondes de voix : retirez-en une d’abord.`); return; }
        if (again) {
            const next = [...r.clips];
            next.splice(ci, 0, { ...clip, from: r.from, to: r.to });
            put({ source: r.source, look: { ...work.look, clips: next } }, Math.max(0, clip.at - 0.1));
        } else {
            const at = Math.min(MOST - 1, tenth(Math.max(0, ...clips.map(c => c.at + lasts(c))) + 0.15));
            put({ source: r.source, look: { ...work.look, clips: [...r.clips, newClip(r.from, r.to, at)] } }, at);
            setChosen({ kind: 'clip', i: r.clips.length }); setPanel('who');
        }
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
    const listen = (x: Samples, from = 0) => {
        const at = from * RECORDING_RATE >= x.length - 2000 ? 0 : from, on = soundManager.tryVoice(at ? x.slice(Math.round(at * RECORDING_RATE)) : x, RECORDING_RATE);
        setNote(on ? '' : 'Le son des voix est coupé dans vos options.');
        setPlaying(on ? { from: at } : null);
    };
    const hush = () => { soundManager.hush(); setPlaying(null); };
    const finished = (w: Work) => (isUntouched(w.look, w.source.length / RECORDING_RATE) ? Promise.resolve(w.source) : dress(w.source, w.look));
    useEffect(() => {
        if (!work) return;
        let old = false;
        const t = setTimeout(async () => {
            const sound = await finished(work).catch(e => { console.error('[VOICES]', e); return null; });
            if (old || gone.current) return;
            if (!sound) { setNote('Cet effet ne marche pas dans ce navigateur.'); return; }
            setMade({ sound, of: work });
            if (aloud.current !== null && visible.current) { listen(sound, aloud.current); aloud.current = null; }
        }, 160);
        return () => { old = true; clearTimeout(t); };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [work]);

    const span = !work ? 1 : Math.min(MOST, Math.max(3, ...clips.map(c => c.at + lasts(c) + 1.5), ...work.look.noises.map(n => n.at + 1.5), (made?.sound.length ?? 0) / RECORDING_RATE));
    useEffect(() => {
        if (!playing || !made) return;
        const t0 = performance.now(), long = made.sound.length / RECORDING_RATE;
        let id = 0;
        const move = () => {
            const at = playing.from + (performance.now() - t0) / 1000;
            if (at >= long) { setPlaying(null); return; }
            if (head.current) head.current.style.left = `${at / span * 100}%`;
            id = requestAnimationFrame(move);
        };
        move();
        return () => cancelAnimationFrame(id);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [playing, made]);
    useEffect(() => { if (!shown) setPlaying(null); }, [shown]);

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
        const next = clips.map(c => { const who = anyOf(CHARACTERS.slice(1)); return { ...c, character: who.id, pitch: who.pitch, size: who.size, speed: who.speed, magic: who.magic, effects: Math.random() < 0.3 ? [{ id: anyOf(EFFECTS).id, force: 60 }] : [] }; });
        const end = Math.max(...next.map(c => c.at + lasts(c)));
        change({ clips: next, place: anyOf(PLACES.slice(1)).id, ambience: 45, noises: [{ id: anyOf(NOISES).id, at: anyOf([0, Math.min(MOST - 1, tenth(end + 0.3))]) }] });
    };
    const send = async () => {
        if (!work) return;
        setStep('sending'); setNote('');
        try {
            const same = isUntouched(work.look, work.source.length / RECORDING_RATE), sound = made?.of === work ? made.sound : await finished(work);
            await sendRecording({ cardId, name, sound: toWav(sound), ...(same ? {} : { source: toWav(work.source), look: work.look }), ...(editedId ? { replaces: editedId } : {}) });
            if (gone.current) return;
            onUnsent(false); setWork(null); setMade(null); setBefore([]); setName(''); setStep('idle');
            if (fromList) closeStudio(); else if (editedId) openStudio(cardId, undefined, true); else onSent();
        } catch (e: any) { if (!gone.current) { setNote(e.message); setStep('ready'); } }
    };

    if (step === 'loading') return <p className="vs-wait">Un instant…</p>;
    if (!work || step === 'asking' || step === 'recording' || step === 'working') return (
        <div className="vs-mic">
            <button type="button" className={step === 'recording' ? 'on' : ''} disabled={step === 'asking' || step === 'working'} onClick={step === 'recording' ? stop : () => start('new')} aria-label={step === 'recording' ? 'Terminer l’enregistrement' : 'S’enregistrer'}><i aria-hidden="true" /></button>
            <strong role="status">{step === 'asking' ? 'Autorisez le micro…' : step === 'working' ? 'Un instant…' : step === 'recording' ? 'Parlez…' : 'Dites une réplique'}</strong>
            <span>{step === 'recording' ? `${left} s · appuyez pour terminer` : `${MAX_RECORDING_MS / 1000} secondes au plus. Ensuite : les effets, et d’autres voix si vous voulez.`}</span>
            <b className="vs-meter" ref={meter} aria-hidden="true" />
            {work && step !== 'working' && <button type="button" className="vs-back" onClick={giveUp}>Annuler</button>}
            {note && <p role="alert">{note}</p>}
        </div>
    );

    const { look, source } = work, waiting = made?.of !== work, noise = chosen.kind === 'noise' ? look.noises[chosen.i] : undefined;
    const slider = (label: string, value: number, min: number, max: number, text: string, set: (v: number) => void, off = false) => (
        <label className={`vs-slider ${off ? 'off' : ''}`}><span>{label}</span><input type="range" min={min} max={max} step={1} value={value} disabled={off} onChange={e => set(Number(e.target.value))} /><output>{text}</output></label>
    );
    const split = () => {
        // Where the line stands, or in the middle
        const long = clip.to - clip.from, wanted = (cursor - clip.at) * clip.speed / 100, cut = wanted > 0.1 && wanted < long - 0.1 ? wanted : long / 2, middle = tenth(clip.back ? clip.to - cut : clip.from + cut);
        const first = clip.back ? { ...clip, from: middle } : { ...clip, to: middle }, second = clip.back ? { ...clip, to: middle } : { ...clip, from: middle };
        second.at = tenth(clip.at + lasts(first));
        const next = [...clips];
        next.splice(ci, 1, first, second);
        put({ ...work, look: { ...look, clips: next } });
        setChosen({ kind: 'clip', i: ci + 1 });
    };
    const twice = () => {
        put({ ...work, look: { ...look, clips: [...clips, { ...clip, at: Math.min(MOST - 0.5, tenth(clip.at + lasts(clip) + 0.1)) }] } });
        setChosen({ kind: 'clip', i: clips.length });
    };
    const drop = () => {
        if (noise) { change({ noises: look.noises.filter((_, k) => k !== chosen.i) }); setChosen({ kind: 'clip', i: 0 }); } else if (clips.length > 1) { change({ clips: clips.filter((_, k) => k !== ci) }); setChosen({ kind: 'clip', i: Math.max(0, ci - 1) }); }
    };
    const effect = (id: string) => clip.effects.find(e => e.id === id);
    const toggle = (id: string) => changeClip({ effects: effect(id) ? clip.effects.filter(e => e.id !== id) : [...clip.effects, { id, force: 60 }] });
    const who = CHARACTERS.find(c => c.id === clip.character) ?? CHARACTERS[0], whose = clips.length > 1 ? `Voix ${ci + 1}` : '';
    const panels: [Panel, string, string][] = [['who', 'Personnage', ''], ['effects', 'Effets', clip.effects.length ? String(clip.effects.length) : ''], ['place', 'Lieu', look.place === PLAIN.place ? '' : PLACES.find(p => p.id === look.place)?.name ?? ''], ['noises', 'Bruitages', look.noises.length ? String(look.noises.length) : '']];
    return (
        <>
            <div className="vs-body">
                <section className="vs-listen">
                    <button type="button" className="vs-play" onClick={() => { if (playing) hush(); else if (made) listen(made.sound, cursor); }} aria-label={playing ? 'Arrêter' : 'Écouter'}>{playing ? '■' : '▶'}</button>
                    <div className={`vs-time ${waiting ? 'waiting' : ''}`}>
                        <div className="vs-wave" title="Cliquez pour écouter à partir d’ici" onPointerDown={e => {
                            const r = e.currentTarget.getBoundingClientRect(), t = Math.max(0, (e.clientX - r.left) / r.width * span), at = t < 0.15 ? 0 : t;
                            setCursor(at); if (made) listen(made.sound, at);
                        }}>{bars.map((b, i) => <i key={i} style={{ height: `${Math.max(4, b * 100)}%` }} />)}</div>
                        <Timeline work={work} span={span} chosen={noise ? chosen : { kind: 'clip', i: ci }} onChoose={c => { setChosen(c); if (c.kind === 'clip' && (panel === 'noises' || panel === 'place')) setPanel('who'); if (c.kind === 'noise') setPanel('noises'); }}
                            onClip={(i, c) => changeClip(c, '', i)} onNoise={(i, at) => change({ noises: look.noises.map((n, k) => (k === i ? { ...n, at } : n)) }, Math.max(0, at - 0.3))} onDrop={drop} />
                        {playing ? <b className="vs-line" ref={head} /> : cursor > 0 && <b className="vs-line still" style={{ left: `${Math.min(100, cursor / span * 100)}%` }} />}
                    </div>
                </section>
                <div className="vs-tools">
                    <button type="button" className="add" disabled={clips.length >= MAX_CLIPS} onClick={() => start('more')}>+ Ajouter une voix</button>
                    <span className="vs-of" style={{ ['--v' as any]: noise ? '#9fb2dc' : COLOURS[ci % COLOURS.length] }}>{noise ? NOISES.find(n => n.id === noise.id)?.name : whose || 'Votre voix'}</span>
                    {noise ? slider('Volume', noise.volume ?? 100, 0, 150, `${noise.volume ?? 100} %`, v => change({ noises: look.noises.map((n, k) => (k === chosen.i ? { ...n, volume: v } : n)) }, Math.max(0, noise.at - 0.3), 'bruit'))
                        : slider('Volume', clip.volume, 0, 150, `${clip.volume} %`, v => changeClip({ volume: v }, 'volume'))}
                    {!noise && <>
                        <button type="button" onClick={() => start('again')}>Refaire</button>
                        <button type="button" disabled={clips.length >= MAX_CLIPS || clip.to - clip.from < 0.4} title="À l’endroit du trait blanc, ou au milieu" onClick={split}>Couper</button>
                        <button type="button" disabled={clips.length >= MAX_CLIPS} onClick={twice}>Doubler</button>
                        <button type="button" aria-pressed={!!clip.back} onClick={() => changeClip({ back: !clip.back })}>À l’envers</button>
                    </>}
                    {(noise || clips.length > 1) && <button type="button" onClick={drop}>Retirer</button>}
                    <button type="button" className="undo" disabled={!before.length} onClick={undo}>Annuler</button>
                </div>

                <section>
                    <div className="vs-tabs vs-panels" role="group" aria-label="Réglages">
                        {panels.map(([id, label, more]) => <button type="button" key={id} aria-pressed={panel === id} onClick={() => setPanel(id)}>{label}{(id === 'who' || id === 'effects') && whose && panel === id ? <small>{whose.toLowerCase()}</small> : null}{more && <small className="n">{more}</small>}</button>)}
                    </div>
                    {panel === 'who' && <>
                        <div className="vs-cards">
                            {CHARACTERS.map(c => <button type="button" key={c.id} aria-pressed={clip.character === c.id} onClick={() => changeClip({ character: c.id, pitch: c.pitch, size: c.size, speed: c.speed, magic: c.magic })}><i style={picture(c.card)} aria-hidden="true" />{c.name}</button>)}
                        </div>
                        <div className="vs-sliders">
                            {slider('Hauteur', clip.pitch, -12, 12, clip.pitch === 0 ? 'normale' : clip.pitch < 0 ? `grave ${clip.pitch}` : `aiguë +${clip.pitch}`, v => changeClip({ pitch: v }, 'pitch'))}
                            {slider('Carrure', clip.size, -10, 10, clip.size === 0 ? 'normale' : clip.size < 0 ? `menue ${clip.size}` : `large +${clip.size}`, v => changeClip({ size: v }, 'size'))}
                            {slider('Vitesse', clip.speed, 60, 150, `${clip.speed} %`, v => changeClip({ speed: v }, 'speed'))}
                            {slider(who.layers || who.tremble || who.growl || who.helmet ? 'Magie' : 'Écho', clip.magic, 0, 100, `${clip.magic} %`, v => changeClip({ magic: v }, 'magic'))}
                        </div>
                    </>}
                    {panel === 'effects' && <>
                        <div className="vs-chips">
                            {EFFECTS.map(e => <button type="button" key={e.id} aria-pressed={!!effect(e.id)} disabled={!effect(e.id) && clip.effects.length >= MAX_EFFECTS} onClick={() => toggle(e.id)}>{e.name}</button>)}
                        </div>
                        {clip.effects.length > 0 && <div className="vs-sliders">{clip.effects.map(x => <React.Fragment key={x.id}>{slider(EFFECTS.find(e => e.id === x.id)?.name ?? x.id, x.force, 5, 100, `${x.force} %`, v => changeClip({ effects: clip.effects.map(e => (e.id === x.id ? { ...e, force: v } : e)) }, x.id))}</React.Fragment>)}</div>}
                        <p className="vs-hint">{MAX_EFFECTS} au plus par voix. Ils s’ajoutent au personnage.</p>
                    </>}
                    {panel === 'place' && <>
                        <div className="vs-cards">
                            {PLACES.map(p => <button type="button" key={p.id} aria-pressed={look.place === p.id} onClick={() => change({ place: p.id })}><i className={p.card ? '' : 'none'} style={p.card ? picture(p.card) : undefined} aria-hidden="true" />{p.name}</button>)}
                        </div>
                        <div className="vs-sliders">{slider('Ambiance', look.ambience, 0, 100, `${look.ambience} %`, v => change({ ambience: v }, 0, 'ambience'), look.place === PLAIN.place || look.place === 'trone')}</div>
                    </>}
                    {panel === 'noises' && <div className="vs-groups">
                        {NOISE_GROUPS.map(g => <div key={g.name}><h3>{g.name}</h3><div className="vs-chips add">
                            {g.noises.map(n => <button type="button" key={n.id} disabled={look.noises.length >= MAX_NOISES} onClick={() => {
                                const at = cursor > 0 ? tenth(cursor) : look.noises.length ? tenth(Math.min(MOST - 1, Math.max(...look.noises.map(x => x.at)) + 0.8)) : 0;
                                change({ noises: [...look.noises, { id: n.id, at }] }, Math.max(0, at - 0.3)); setChosen({ kind: 'noise', i: look.noises.length });
                            }}>{n.name}</button>)}
                        </div></div>)}
                        <p className="vs-hint">{MAX_NOISES} au plus. Le bruitage arrive au trait blanc : cliquez sur l’onde pour le placer.</p>
                    </div>}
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

/** The shape of what a voice says, seen inside its block */
const Shape: React.FC<{ source: Samples; clip: VoiceClip }> = React.memo(({ source, clip }) => {
    const path = useMemo(() => {
        const from = clip.from * RECORDING_RATE, long = (clip.to - clip.from) * RECORDING_RATE, n = 70, tops = Array.from({ length: n }, (_, i) => {
            let top = 0;
            for (let k = Math.floor(from + i * long / n); k < from + (i + 1) * long / n; k += 6) top = Math.max(top, Math.abs(source[k] ?? 0));
            return Math.max(0.03, Math.min(1, top * 1.3)) * 48;
        });
        if (clip.back) tops.reverse();
        return `M0 50${tops.map((t, i) => `L${i} ${50 - t}`).join('')}${[...tops].reverse().map((t, i) => `L${n - 1 - i} ${50 + t}`).join('')}Z`;
    }, [source, clip.from, clip.to, clip.back]);
    return <svg viewBox="0 0 69 100" preserveAspectRatio="none" aria-hidden="true"><path d={path} /></svg>;
}, (a, b) => a.source === b.source && a.clip.from === b.clip.from && a.clip.to === b.clip.to && a.clip.back === b.clip.back);

/** Who speaks when: one line per voice, then the noises; moved with the finger, the mouse or the arrows, and shortened by the ends */
const Timeline: React.FC<{ work: Work; span: number; chosen: Chosen; onChoose: (c: Chosen) => void; onClip: (i: number, c: Partial<VoiceClip>) => void; onNoise: (i: number, at: number) => void; onDrop: () => void }> = ({ work: { source, look }, span, chosen, onChoose, onClip, onNoise, onDrop }) => {
    const box = useRef<HTMLDivElement>(null);
    type Drag = Chosen & { part: 'move' | 'start' | 'end'; from: number; by: number };
    const [drag, setDrag] = useState<Drag | null>(null);
    const VOICE = 40, NOISE = 30;
    /** The voice as it would be if the finger left now */
    const moved = (c: VoiceClip, d: Drag | null): VoiceClip => {
        if (!d) return c;
        if (d.part === 'move') return { ...c, at: tenth(Math.max(0, Math.min(MOST - 0.3, span - 0.2, c.at + d.by))) };
        // An end that is pulled uncovers or hides what was said; the other end does not move
        const said = d.by * c.speed / 100, all = source.length / RECORDING_RATE, low = (v: number) => tenth(Math.max(0, Math.min(c.to - 0.1, v))), high = (v: number) => tenth(Math.min(all, Math.max(c.from + 0.1, v)));
        const n = (d.part === 'start') !== !!c.back ? { ...c, from: low(c.from + (d.part === 'start' ? said : -said)) } : { ...c, to: high(c.to + (d.part === 'start' ? -said : said)) };
        return d.part === 'start' ? { ...n, at: tenth(Math.max(0, c.at + lasts(c) - lasts(n))) } : n;
    };
    const held = (kind: Chosen['kind'], i: number) => (drag?.kind === kind && drag.i === i ? drag : null);
    const hold = (kind: Chosen['kind'], i: number, part: Drag['part']) => ({
        onPointerDown: (e: React.PointerEvent) => { if (e.button) return; e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); onChoose({ kind, i }); setDrag({ kind, i, part, from: e.clientX, by: 0 }); },
        onPointerMove: (e: React.PointerEvent) => { const d = held(kind, i); if (d?.part === part) setDrag({ ...d, by: (e.clientX - d.from) / (box.current?.clientWidth || 1) * span }); },
        onPointerUp: () => {
            const d = held(kind, i);
            if (d?.part !== part) return;
            if (Math.abs(d.by) > span * 0.004) { if (kind === 'clip') { const { at, from, to } = moved(look.clips[i], d); onClip(i, { at, from, to }); } else onNoise(i, noiseAt(look.noises[i].at, d)); }
            setDrag(null);
        },
        onPointerCancel: () => setDrag(null),
    });
    const noiseAt = (at: number, d: Drag | null) => tenth(Math.max(0, Math.min(MOST - 0.3, span - 0.3, at + (d?.by ?? 0))));
    const keys = (go: (by: number) => void) => (e: React.KeyboardEvent) => {
        const by = e.key === 'ArrowRight' ? 0.1 : e.key === 'ArrowLeft' ? -0.1 : 0;
        if (by) { e.preventDefault(); go(by); }
        if (e.key === 'Delete') { e.preventDefault(); onDrop(); }
    };
    // As many rows as needed for the names of the noises not to cover each other
    const ends: number[] = [], rows: number[] = [], name = 150 / Math.max(300, box.current?.clientWidth ?? 700) * span;
    [...look.noises.keys()].sort((a, b) => look.noises[a].at - look.noises[b].at).forEach(i => {
        const at = Math.min(look.noises[i].at, span - name);
        let r = ends.findIndex(e => e <= at);
        if (r < 0) r = ends.length;
        ends[r] = at + name; rows[i] = r;
    });
    const every = span > 8 ? 2 : 1, top = look.clips.length * VOICE;
    return (
        <div className="vs-track" ref={box} style={{ height: 18 + top + ends.length * NOISE }}>
            {Array.from({ length: Math.floor(span / every) + 1 }, (_, i) => <small key={i} className="vs-second" style={{ left: `${i * every / span * 100}%` }}>{i * every} s</small>)}
            {look.clips.map((was, i) => {
                const c = moved(was, held('clip', i)), on = chosen.kind === 'clip' && chosen.i === i, who = CHARACTERS.find(x => x.id === c.character)?.name;
                return (
                    <div key={`v${i}`} className={`vs-clip ${on ? 'on' : ''} ${held('clip', i) ? 'held' : ''}`} role="slider" tabIndex={0} aria-label={`Voix ${i + 1}, ${who} : moment`} aria-valuemin={0} aria-valuemax={MOST} aria-valuenow={c.at} aria-valuetext={`${c.at.toFixed(1)} secondes`}
                        style={{ ['--v' as any]: COLOURS[i % COLOURS.length], top: 18 + i * VOICE, left: `${c.at / span * 100}%`, width: `max(34px, ${Math.min(lasts(c), span - c.at) / span * 100}%)`, opacity: c.volume ? undefined : 0.45 }}
                        onKeyDown={keys(by => onClip(i, { at: moved(was, { kind: 'clip', i, part: 'move', from: 0, by }).at }))} onFocus={() => { if (!on) onChoose({ kind: 'clip', i }); }} {...hold('clip', i, 'move')}>
                        <Shape source={source} clip={c} />
                        <span>{look.clips.length > 1 && <b>{i + 1}</b>}{who}{c.effects.length > 0 && <em> · {c.effects.map(e => EFFECTS.find(x => x.id === e.id)?.name).join(', ')}</em>}</span>
                        {on && (['start', 'end'] as const).map(p => <i key={p} className={p} title="Raccourcir" {...hold('clip', i, p)} />)}
                    </div>
                );
            })}
            {look.noises.map((n, i) => {
                const at = noiseAt(n.at, held('noise', i)), label = NOISES.find(x => x.id === n.id)?.name ?? n.id;
                return (
                    <div key={`n${i}`} className={`vs-chip ${chosen.kind === 'noise' && chosen.i === i ? 'on' : ''} ${held('noise', i) ? 'held' : ''}`} role="slider" tabIndex={0} aria-label={`${label} : moment`} aria-valuemin={0} aria-valuemax={MOST} aria-valuenow={at} aria-valuetext={`${at.toFixed(1)} secondes`}
                        style={{ left: `min(${at / span * 100}%, 100% - 120px)`, top: 18 + top + rows[i] * NOISE }} onKeyDown={keys(by => onNoise(i, tenth(Math.max(0, Math.min(MOST - 0.3, n.at + by)))))} {...hold('noise', i, 'move')}>
                        <span>{label}</span>
                    </div>
                );
            })}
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
                const l = v.look, how = l ? [clipsOf(l, 1).map(x => CHARACTERS.find(c => c.id === x.character)?.name).join(' + '), l.place !== PLAIN.place && PLACES.find(p => p.id === l.place)?.name, ...new Set(l.noises.map(n => NOISES.find(x => x.id === n.id)?.name))].filter(Boolean).join(' · ') : 'Naturelle';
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
