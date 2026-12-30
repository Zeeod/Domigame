/** The village whole: people to send to work, things to build, and the villages of the others to visit */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { GIFT_SIZE, JOBS, RESOURCE_NAMES, RESOURCES, type Gift, type Job, type Resource } from '../../shared/village';
import { soundManager } from '../managers/SoundManager';
import { find } from '../surprises/carnet';
import { BUILDING_NAMES, JOB_NAMES, PROJECTS, type Price, type Project } from './catalog';
import type { FarEgg } from './rive';
import { H, W, type Building, type Egg, type Man } from './engine';
import { load } from './sprites';
import { offer, raidWait, save, sendRaid, useVillages, villageOfPlayer, visit } from './store';
import { RaidNote } from './RaidNote';
import { VillageCanvas } from './VillageCanvas';
import type { Neighbour } from './VillageScene';

const EGG_SOUND: Record<Egg | FarEgg, string> = { voleur: 'steel', serenade: 'festive', chat_souris: 'beast', exorcisme: 'holy', recette: 'brew', course: 'ride', sirene: 'sea', fees: 'magic', oeuf_or: 'gold', baignade: 'sea', couronne: 'royal', serpent: 'beast', dragon: 'fire', moulin: 'fx_whoosh', voeu: 'frog', fantome: 'ghost', epouvantail: 'festive', taupe: 'stone', tresor: 'coins' };
const JOB_SOUND: Record<Job, string> = { field: 'nature', wood: 'build', stone: 'stone', fish: 'sea', forge: 'fx_hammer', build: 'build', rest: 'click' };
const play = (id: string, volume = 0.16) => void soundManager.playNamed(id, volume);

/** The pictures of the resources are those the villagers carry */
const Picture: React.FC<{ of: Resource }> = ({ of }) => {
    const ref = useRef<HTMLCanvasElement>(null);
    useEffect(() => { const g = ref.current?.getContext('2d'); if (g) { g.clearRect(0, 0, 11, 8); g.drawImage(load(of), 0, 0); } }, [of]);
    return <canvas ref={ref} className="vw-res" width={11} height={8} role="img" aria-label={RESOURCE_NAMES[of]} />;
};
const Cost: React.FC<{ price: Price; have: Record<Resource, number> }> = ({ price, have }) => <span className="vw-cost">{RESOURCES.filter(r => price[r]).map(r => <span key={r} className={have[r] < price[r]! ? 'short' : ''}><Picture of={r} />{price[r]}</span>)}</span>;

interface Props { me: string; players: Neighbour[]; snow: boolean; myTurn: boolean; onClose: () => void }
export const VillageWindow: React.FC<Props> = ({ me, players, snow, myTurn, onClose }) => {
    useVillages();
    const [who, setWho] = useState(me), [sel, setSel] = useState<Man | null>(null), [spot, setSpot] = useState<{ job: Job; at?: Building } | null>(null), [shop, setShop] = useState(false), [note, setNote] = useState(''), [far, setFar] = useState(false), [army, setArmy] = useState(false);
    const [, look] = useState(0);
    const canvas = useRef<HTMLCanvasElement>(null), drag = useRef<{ m: Man; x: number; y: number; moved: boolean } | null>(null);
    const v = villageOfPlayer(who), home = who === me, host = players.find(p => p.id === who);
    const say = useCallback((text: string) => setNote(text), []);

    useEffect(() => { void visit(); const t = setInterval(() => { save(); void visit(); }, 4000); return () => clearInterval(t); }, []);
    // The numbers follow, and the news are told one after the other
    useEffect(() => { const t = setInterval(() => { look(n => n + 1); const mine = villageOfPlayer(me); if (home && mine?.news.length) say(mine.news.shift()!); }, 350); return () => clearInterval(t); }, [home, me, say]);
    useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(''), 3800); return () => clearTimeout(t); }, [note]);
    useEffect(() => { const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); if (shop) setShop(false); else onClose(); } }; window.addEventListener('keydown', esc, true); return () => window.removeEventListener('keydown', esc, true); }, [onClose, shop]);
    const cross = () => { setFar(!far); setSel(null); setSpot(null); setShop(false); setNote(''); play('fx_whoosh', 0.1); };
    const go = (id: string) => { setWho(id); setSel(null); setSpot(null); setShop(false); setArmy(false); };

    const where = (e: React.PointerEvent): [number, number] => {
        const r = canvas.current!.getBoundingClientRect(), k = Math.max(r.width / W, r.height / H);
        return [(e.clientX - r.left - (r.width - W * k) / 2) / k, (e.clientY - r.top - (r.height - H * k) / 2) / k];
    };
    // What happens by itself on the other bank, for whoever is looking
    const seen = useRef<object>(null);
    useEffect(() => { const s = far ? v?.far.scene : undefined; if (s && s.on > 1.5 && seen.current !== s) { seen.current = s; surprise(s.k); } });
    const surprise = (egg: Egg | FarEgg | null) => { if (egg) { play(EGG_SOUND[egg], 0.3); find(egg); } };
    const send = (m: Man, job: Job, at?: any) => {
        if (!v) return;
        const no = v.closed(job);
        if (no) { say(no); return; }
        if (job === 'build' && !v.sites().length) { say('Aucun chantier en cours : ouvrez « Construire ».'); return; }
        v.send(m, job, at); play(JOB_SOUND[job]); setSpot(null); setSel(null); say(`${m.name} ${JOB_NAMES[job].does}.`);
    };
    const down = (e: React.PointerEvent) => {
        if (!v) return;
        const [px, py] = where(e);
        if (far) {
            const a = v.touchFar(px, py, home, e.pointerType === 'touch' ? 15 : 10);
            if (a.egg) surprise(a.egg);
            else if (a.got) { play('coins', 0.25); say(`${a.text} vous donne ${a.got.n} ${RESOURCE_NAMES[a.got.of]}.`); }
            else if (a.text) { play('click', 0.15); say(a.text); }
            return;
        }
        const [x, y] = [px, py], m = home ? v.manAt(x, y, e.pointerType === 'touch' ? 15 : 11) : null;
        setShop(false);
        if (m && !m.guest) { drag.current = { m, x, y, moved: false }; canvas.current!.setPointerCapture(e.pointerId); return; }
        const guest = m ? undefined : v.visitorAt(x, y);
        if (guest) { guest.say = 3; play('click', 0.15); say(guest.name); setSpot(null); return; }
        const egg = v.touch(x, y);
        if (egg) { surprise(egg); setSpot(null); return; }
        const lot = sel ? undefined : v.lotAt(x, y);
        if (lot) { lot.pop = 1; play('click', 0.15); say(lot.name); setSpot(null); return; }
        if (!home) return;
        const p = v.placeAt(x, y);
        if (sel) { if (p.job === 'rest') { v.walkTo(sel, x, y); setSel(null); setSpot(null); } else send(sel, p.job, p.at); return; }
        setSpot(p.job === 'rest' && !p.at ? null : { job: p.job, at: p.at && 'k' in p.at ? p.at : undefined });
    };
    const moveTo = (e: React.PointerEvent) => {
        const d = drag.current;
        if (!d) return;
        const [x, y] = where(e);
        if (!d.moved && Math.hypot(x - d.x, y - d.y) > 4) { d.moved = d.m.held = true; setSel(null); }
        if (d.moved) { d.m.x = x; d.m.y = y + 8; }
    };
    const up = () => {
        const d = drag.current;
        drag.current = null;
        if (!d || !v) return;
        if (!d.moved) { setSpot(null); setSel(sel === d.m ? null : d.m); play('click', 0.2); return; }
        const p = v.placeAt(d.m.x, d.m.y - 3), no = v.closed(p.job), egg = v.put(d.m, d.m.x, d.m.y);
        surprise(egg);
        if (egg === 'baignade') say(`${d.m.name} fait un plongeon !`);
        else if (egg === 'couronne') say(`Vive ${d.m.name} !`);
        else if (no) say(no);
        else { play(JOB_SOUND[p.job]); if (p.job !== 'rest') say(`${d.m.name} ${JOB_NAMES[p.job].does}.`); }
    };
    const build = (k: Exclude<Project, 'barn'>) => {
        if (!v?.build(k)) return;
        play('build', 0.3);
        const site = v.sites().length > 0;
        // Whoever is free takes a hammer
        const free = site && !v.count('build') ? v.spare('build') : undefined;
        if (free) v.send(free, 'build');
        say(`${PROJECTS[k].name} : ${site ? 'le chantier est ouvert' : 'c’est fait'}${free ? `, ${free.name} s’y met` : ''}.`);
        if (site) setShop(false);
    };
    const give = async (g: Gift) => {
        const no = await offer(who, g);
        say(no ?? (g === 'pig' ? 'Le cochon est lâché. Courez !' : `Votre messager part avec ${GIFT_SIZE[g]} ${RESOURCE_NAMES[g]}.`));
        if (!no) play(g === 'pig' ? 'beast' : 'coins', 0.25);
    };

    const own = villageOfPlayer(me), raiders = own?.raiders() ?? [], wait = raidWait();
    const attack = async (card: string, name: string) => { setArmy(false); const no = await sendRaid(who, card); say(no ?? `${name} se met en route. ${host?.name} est prévenu.`); if (!no) play('steel', 0.25); };
    const place = spot && v ? spot.at && spot.at.p < 1 ? `Chantier : ${BUILDING_NAMES[spot.at.k].toLowerCase()}` : spot.at && spot.job === 'rest' ? BUILDING_NAMES[spot.at.k] : JOB_NAMES[spot.job].name : '';
    return createPortal(
        <div className="vw-veil" onPointerDown={e => { if (e.target === e.currentTarget) onClose(); }}>
            <section className="vw" role="dialog" aria-label="Le village">
                <header className="vw-top">
                    <nav>{[...players].sort((a, b) => +(b.id === me) - +(a.id === me)).map(p => <button key={p.id} type="button" className={p.id === who ? 'on' : ''} onClick={() => go(p.id)}><i style={{ background: p.color }} />{p.id === me ? 'Mon village' : p.name}</button>)}</nav>
                    <button type="button" className="vw-close" onClick={onClose} aria-label="Fermer le village">{myTurn ? 'Revenir à la partie' : 'Fermer'}</button>
                </header>
                <div className="vw-land">
                    {v ? <VillageCanvas key={`${who}${far}`} far={far} mine={home} canvasRef={canvas} village={v} colour={host?.color ?? '#b3202c'} snow={snow} selected={sel} onPointerDown={down} onPointerMove={moveTo} onPointerUp={up} onPointerCancel={up} />
                        : <p className="vw-empty">{host?.name} n’a pas encore de village.</p>}
                    {v && <div className="vw-stock">{RESOURCES.map(r => <span key={r} title={RESOURCE_NAMES[r]}><Picture of={r} />{v.stock[r]}</span>)}<span>{v.men.filter(m => !m.guest).length} habitants</span></div>}
                    {v && <button type="button" className={`vw-cross${far ? ' back' : ''}${!far && home && v.far.waiting ? ' waiting' : ''}`} onClick={cross}>{far ? '‹ Le village' : 'L’autre rive ›'}</button>}
                    {far && v && !v.far.marks.length && <p className="vw-wild">Personne n’a encore passé le pont. Les personnages de {home ? 'vos' : 'ses'} cartes s’installent ici, et chaque extension y élève son monument.</p>}
                    <RaidNote still />
                    {note && <div className="vw-note" role="status">{note}</div>}
                    {shop && v && (
                        <div className="vw-shop">
                            {(Object.keys(PROJECTS) as Exclude<Project, 'barn'>[]).filter(k => !v.full(k)).map(k => { const price = v.price(k), ok = v.canPay(price); return (
                                <button key={k} type="button" disabled={!ok} onClick={() => build(k)}><b>{PROJECTS[k].name}</b><small>{PROJECTS[k].brings}</small><Cost price={price} have={v.stock} /></button>
                            ); })}
                        </div>
                    )}
                </div>
                <footer className="vw-bar">
                    {!v ? null : !home && army ? <>
                        <span className="vw-hint">Qui envoyer chez {host?.name} ?</span>
                        {raiders.map(r => <button key={r.card} type="button" onClick={() => attack(r.card, r.name)}>{r.name}</button>)}
                        <button type="button" onClick={() => setArmy(false)}>Annuler</button>
                    </> : !home ? <>
                        <span className="vw-hint">Offrir à {host?.name}</span>
                        {RESOURCES.map(r => <button key={r} type="button" disabled={(villageOfPlayer(me)?.stock[r] ?? 0) < GIFT_SIZE[r]} onClick={() => give(r)}><Picture of={r} />{GIFT_SIZE[r]} {RESOURCE_NAMES[r]}</button>)}
                        <button type="button" onClick={() => give('pig')}>Lâcher un cochon</button>
                        <button type="button" aria-disabled={!raiders.length || wait > 0} title="Un de vos méchants va chiper quelques provisions" onClick={() => { if (!raiders.length) say('Il vous faut un méchant : Brigand, Sorcière, ou une autre carte Attaque.'); else if (!wait) setArmy(true); }}>{wait > 0 ? `Raid dans ${Math.floor(wait / 60)}:${String(wait % 60).padStart(2, '0')}` : 'Lancer un raid'}</button>
                    </> : far ? <span className="vw-hint">{v.far.marks.length ? 'Vos cartes vivent ici. Touchez les monuments : ils vous donnent quelque chose de temps en temps.' : 'Le chemin est libre.'}</span> : sel ? <>
                        <span className="vw-hint"><b>{sel.name}</b> {JOB_NAMES[sel.job].does}</span>
                        {JOBS.map(j => <button key={j} type="button" className={sel.job === j ? 'on' : ''} aria-disabled={!!v.closed(j)} title={v.closed(j) ?? JOB_NAMES[j].gives} onClick={() => send(sel, j)}>{JOB_NAMES[j].name}</button>)}
                    </> : spot ? <>
                        <span className="vw-hint"><b>{place}</b> {spot.job === 'rest' ? (spot.at && spot.at.k in PROJECTS ? PROJECTS[spot.at.k as 'house'].brings : '') : `${JOB_NAMES[spot.job].gives} · ${v.count(spot.job)} au travail`}</span>
                        {spot.job !== 'rest' && <button type="button" onClick={() => { const m = v.spare(spot.job); if (m) send(m, spot.job, spot.at); else say('Tout le monde y est déjà.'); }}>Envoyer quelqu’un</button>}
                        {spot.job !== 'rest' && v.count(spot.job) > 0 && <button type="button" onClick={() => { const m = v.men.find(o => o.job === spot.job && !o.guest); if (m) { v.send(m, 'rest'); say(`${m.name} se repose.`); } }}>Rappeler quelqu’un</button>}
                        {spot.at?.k === 'castle' && !v.full('castle') && <button type="button" disabled={!v.canPay(v.price('castle'))} onClick={() => build('castle')}>Agrandir <Cost price={v.price('castle')} have={v.stock} /></button>}
                    </> : <>
                        <span className="vw-hint">{v.night ? 'Chacun rentre dormir, les méchants rôdent. Un ordre donné maintenant fait veiller jusqu’au matin.' : `Touchez un villageois ou un lieu.${v.count('rest') > 0 ? ` ${v.count('rest')} au repos.` : ''}`}</span>
                    </>}
                    {home && v && !far && <button type="button" className={`vw-build${shop ? ' on' : ''}`} onClick={() => { setShop(!shop); setSel(null); setSpot(null); }}>Construire</button>}
                </footer>
            </section>
        </div>, document.body);
};
