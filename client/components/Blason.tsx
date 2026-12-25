/** Coats of arms (shared/blason.ts): the drawing, the one of a player of the room, and the workshop to choose one's own */
import React, { createContext, useContext, useEffect, useId, useState } from 'react';
import { blasonFor, ORNAMENTS, PARTITIONS, SYMBOLS, TINCTURES, type Blason as Arms } from '../../shared/blason';
import { api } from '../hooks/useMember';
import { Modal } from './Souvenirs';
import './Blason.css';
import { Icone } from './Icone';

const SHIELD = 'M4 4H96V58C96 88 74 106 50 116C26 106 4 88 4 58Z';

/** Each in a 40 × 40 square */
const DRAW: Record<string, React.ReactNode> = {
    lys: <path d="M20 2c4 5 6 9 6 13 0 4-2 6-3 9h3c1-6 5-10 9-9 4 2 4 8 0 10-2 1-4 0-5-2 0 2-1 4-3 5h-3c0 5 2 8 4 10H12c2-2 4-5 4-10h-3c-2-1-3-3-3-5-1 2-3 3-5 2-4-2-4-8 0-10 4-1 8 3 9 9h3c-1-3-3-5-3-9 0-4 2-8 6-13z" />,
    etoile: <path d="M20 2l5 12 13 1-10 9 3 13-11-7-11 7 3-13L2 15l13-1z" />,
    tour: <path d="M7 4h6v4h4V4h6v4h4V4h6v11l-3 3v18h-6v-8a4 4 0 0 0-8 0v8h-6V18l-3-3zM18 18v5h4v-5z" fillRule="evenodd" />,
    couronne: <path d="M4 12l8 8 8-14 8 14 8-8-3 18H7zM7 32h26v4H7z" />,
    epee: <path d="M20 1l3 5v18h7v4h-7v7a3 3 0 1 1-6 0v-7h-7v-4h7V6z" />,
    cle: <path d="M20 2a8 8 0 0 1 3 15.400V38h-6v-4h-6v-5h6v-3h-4v-4h4v-4.600A8 8 0 0 1 20 2zm0 4.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z" fillRule="evenodd" />,
    coeur: <path d="M20 36C8 27 3 20 3 13a8.500 8.500 0 0 1 17-2 8.500 8.500 0 0 1 17 2c0 7-5 14-17 23z" />,
    ancre: <path d="M20 2a5 5 0 0 1 2.500 9.300V14H29v4h-6.500v15c5-.6 8.500-4 9.500-8l-4 1 5-8 5 8h-2.500C34 33 28 38 20 38S6 33 4.500 26H2l5-8 5 8-4-1c1 4 4.500 7.400 9.500 8V18H11v-4h6.500v-2.700A5 5 0 0 1 20 2zm0 3.200a1.800 1.800 0 1 0 0 3.600 1.800 1.800 0 0 0 0-3.600z" fillRule="evenodd" />,
    arbre: <path d="M20 2c5 0 8 3 8 7 5 0 8 4 7 8-1 5-5 6-9 5-1 1-2 1.500-3.500 1.500V31c0 2 2 4 6 6h-17c4-2 6-4 6-6v-7.500C16 23.500 15 23 14 22c-4 1-8 0-9-5-1-4 2-8 7-8 0-4 3-7 8-7z" />,
    croissant: <path d="M28 4a17 17 0 1 0 9 22A14 14 0 1 1 28 4z" />,
    soleil: <path d="M20 1l3 7 6-5-1 8 8-1-5 6 7 4-7 4 5 6-8-1 1 8-6-5-3 7-3-7-6 5 1-8-8 1 5-6-7-4 7-4-5-6 8 1-1-8 6 5zM20 13a7 7 0 1 0 0 14 7 7 0 0 0 0-14z" />,
    poisson: <path d="M2 20C8 10 20 8 28 16l9-7-3 11 3 11-9-7C20 32 8 30 2 20zm8-3a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" fillRule="evenodd" />,
    hache: <path d="M18 2h4v5c5 0 9-2 12-5 4 7 4 15 0 22-3-3-7-5-12-5v19h-4V19c-5 0-9 2-12 5-4-7-4-15 0-22 3 3 7 5 12 5z" />,
    coupe: <path d="M8 4h24c0 12-3 18-9.500 20v7c3 1 6 2 6 5h-17c0-3 3-4 6-5v-7C11 22 8 16 8 4z" />,
    rose: <path d="M20 2c4 0 7 4 6 8 4-2 9 0 10 4s-2 8-6 8c3 3 3 8 0 11s-8 2-10-2c-2 4-7 5-10 2s-3-8 0-11c-4 0-7-4-6-8s6-6 10-4c-1-4 2-8 6-8zm0 14a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9z" fillRule="evenodd" />,
    corbeau: <path d="M37 11l-7-1c-2-4-8-5-11-1-2 4-3 8-8 12L2 33l12-3 3-1v6l-3 2h9l-3-2v-7c7-2 11-8 11-14zM26 9.500a1.300 1.300 0 1 1 0 2.600 1.300 1.300 0 0 1 0-2.600z" fillRule="evenodd" />,
};

const Field: React.FC<{ p: string; c: string }> = ({ p, c }) => {
    switch (p) {
        case 'parti': return <path d="M50 0H100V120H50Z" fill={c} />;
        case 'coupe': return <path d="M0 58H100V120H0Z" fill={c} />;
        case 'ecartele': return <path d="M50 0H100V58H50ZM0 58H50V120H0Z" fill={c} />;
        case 'tranche': return <path d="M0 0L100 116V120H0Z" fill={c} />;
        case 'bande': return <path d="M0 0H20L100 92V120H92L0 14Z" fill={c} />;
        case 'fasce': return <path d="M0 40H100V74H0Z" fill={c} />;
        case 'pal': return <path d="M34 0H66V120H34Z" fill={c} />;
        case 'chevron': return <path d="M0 104V74L50 28L100 74V104L50 58Z" fill={c} />;
        case 'croix': return <path d="M40 0H60V44H100V64H60V120H40V64H0V44H40Z" fill={c} />;
        case 'bordure': return <path d={SHIELD} fill="none" stroke={c} strokeWidth={24} />;
        case 'echiquete': return <path d={[0, 1, 2, 3, 4, 5].flatMap(y => [0, 1, 2, 3, 4].filter(x => (x + y) % 2).map(x => `M${x * 20} ${y * 20}h20v20h-20z`)).join('')} fill={c} />;
        default: return null;
    }
};

const Ornament: React.FC<{ id: string }> = ({ id }) => {
    const gold = '#d9ab3f', dark = '#7a5412';
    if (id === 'lauriers') return <g fill="#4f8a3c" stroke="#274d1c" strokeWidth={1}>
        {[0, 1].map(s => <g key={s} transform={s ? 'translate(100 0) scale(-1 1)' : undefined}>
            <path d="M46 124C10 118 -14 88 -12 40" fill="none" stroke="#6b5a2a" strokeWidth={3} />
            {[[-13, 42, -8], [-13, 58, -18], [-9, 74, -30], [-1, 90, -42], [11, 104, -56], [26, 115, -70]].map(([x, y, r], i) => <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}><ellipse cx={-6} cy={-4} rx={5} ry={10} transform="rotate(-28)" /><ellipse cx={5} cy={-6} rx={4.500} ry={9} transform="rotate(24)" /></g>)}
        </g>)}
    </g>;
    if (id === 'couronne') return <g fill={gold} stroke={dark} strokeWidth={2}><path d="M14 0L6 -28L28 -14L50 -34L72 -14L94 -28L86 0Z" strokeLinejoin="round" /><circle cx={6} cy={-29} r={4} /><circle cx={50} cy={-35} r={5} fill="#b3202c" /><circle cx={94} cy={-29} r={4} /><path d="M14 -7H86V2H14Z" /></g>;
    if (id === 'ruban') return <g fill="#c79a3b" stroke={dark} strokeWidth={2} strokeLinejoin="round"><path d="M-14 104l18 4v16l-20 4 7-12z" /><path d="M114 104l-18 4v16l20 4-7-12z" /><path d="M2 108Q50 128 98 108V126Q50 146 2 126Z" fill="#e2bd62" /></g>;
    if (id === 'epees') return <g>{[0, 1].map(s => <g key={s} transform={s ? 'translate(100 0) scale(-1 1)' : undefined}><g transform="rotate(-42 50 58)">
        <path d="M46 -34L50 -44L54 -34V126H46Z" fill="#d8dde3" stroke="#5a616b" strokeWidth={1.500} /><path d="M34 118H66V125H34Z" fill={gold} stroke={dark} /><path d="M47 125H53V142H47Z" fill="#5b3a1d" /><circle cx={50} cy={145} r={5} fill={gold} stroke={dark} /></g></g>)}</g>;
    if (id === 'gloire') return <g fill={gold} opacity={0.95}>{Array.from({ length: 24 }, (_, i) => <path key={i} d={i % 2 ? 'M47 58L50 -26L53 58Z' : 'M45 58L50 -42L55 58Z'} transform={`rotate(${i * 15} 50 58)`} />)}</g>;
    return null;
};

export const Blason: React.FC<{ arms: Arms; size?: number; title?: string }> = ({ arms, size = 28, title }) => {
    const id = useId();
    // Small, the ornament spills over around the shield, which keeps its size
    const decorated = arms.ornament !== 'aucun', wide = decorated && size >= 60;
    const hex = (t: string) => TINCTURES[t]?.hex ?? '#888';
    return (
        <svg className={`blason${decorated && !wide ? ' decorated' : ''}`} height={size} width={size * (wide ? 0.88 : 0.84)} viewBox={wide ? '-34 -46 168 194' : '0 0 100 120'} role="img" aria-label={title ?? 'Blason'}>
            <defs>
                <clipPath id={`${id}c`}><path d={SHIELD} /></clipPath>
                <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity={0.35} /><stop offset="0.45" stopColor="#fff" stopOpacity={0} /><stop offset="1" stopColor="#000" stopOpacity={0.38} /></linearGradient>
            </defs>
            {arms.ornament !== 'couronne' && arms.ornament !== 'ruban' && <Ornament id={arms.ornament} />}
            <g clipPath={`url(#${id}c)`}>
                <path d={SHIELD} fill={hex(arms.c1)} />
                <Field p={arms.partition} c={hex(arms.c2)} />
                <g transform="translate(22 24) scale(1.4)" fill={hex(arms.metal)} stroke="rgba(0,0,0,0.55)" strokeWidth={1.200} strokeLinejoin="round">{DRAW[arms.symbol]}</g>
                <path d={SHIELD} fill={`url(#${id}g)`} />
            </g>
            <path d={SHIELD} fill="none" stroke="#2b1d0c" strokeWidth={6} /><path d={SHIELD} fill="none" stroke="#d3a84a" strokeWidth={3} />
            {(arms.ornament === 'couronne' || arms.ornament === 'ruban') && <Ornament id={arms.ornament} />}
        </svg>
    );
};

/** The coats of arms chosen by the players of the room, by player */
export const ArmsContext = createContext<Record<string, Arms | undefined>>({});
export const PlayerArms: React.FC<{ id?: string; name: string; arms?: Arms; size?: number }> = ({ id, name, arms, size }) => {
    const known = useContext(ArmsContext);
    return <Blason arms={arms ?? (id ? known[id] : undefined) ?? blasonFor(name)} size={size} title={`Blason de ${name}`} />;
};

interface WorkshopProps {
    name: string;
    onClose: () => void;
    onSaved?: (b: Arms) => void;
    /** The owner of the game changes someone else's: null gives back the one of their name */
    other?: { blason?: Arms; feats: number; save: (b: Arms | null) => Promise<void> };
}
export const BlasonWorkshop: React.FC<WorkshopProps> = ({ name, onClose, onSaved, other }) => {
    const [arms, setArms] = useState<Arms | null>(other ? other.blason ?? blasonFor(name) : null);
    const [feats, setFeats] = useState(other?.feats ?? 0);
    const [said, setSaid] = useState('');
    const mine = !other;
    useEffect(() => { if (mine) api('/blason').then(r => { setArms(r.blason ?? blasonFor(name)); setFeats(r.feats); }).catch(e => setSaid(e.message)); }, [name, mine]);
    const set = (k: keyof Arms, v: string) => { setSaid(''); setArms(a => a && { ...a, [k]: v }); };
    const save = () => arms && (other ? other.save(arms) : api('/blason', { blason: arms }).then(r => onSaved?.(r.blason))).then(onClose).catch(e => setSaid(e.message));
    const colours = (k: 'c1' | 'c2' | 'metal', label: string) => arms && (
        <div className="bl-row"><span>{label}</span><div>{Object.entries(TINCTURES).map(([id, t]) => (
            <button key={id} className="bl-colour" style={{ background: t.hex }} aria-pressed={arms[k] === id} title={t.name} aria-label={`${label} : ${t.name}`} onClick={() => set(k, id)} />
        ))}</div></div>
    );
    return (
        <Modal title={other ? `Blason de ${name}` : 'Votre blason'} onClose={onClose}>
            {arms && <div className="bl-workshop">
                <div className="bl-preview">
                    <Blason arms={arms} size={210} />
                    <button className="join-primary" onClick={save}>Garder ce blason</button>
                    {other?.blason && <button className="bl-reset" onClick={() => other.save(null).then(onClose).catch(e => setSaid(e.message))}>Remettre le blason de départ</button>}
                    <small>{said || (other ? 'Il sera visible par tous à la prochaine salle.' : 'Vos amis le verront à table et dans le classement.')}</small>
                </div>
                <div className="bl-choices">
                    {colours('c1', 'Fond')}{colours('c2', 'Second fond')}
                    <div className="bl-row"><span>Partition</span><div>{Object.entries(PARTITIONS).map(([id, t]) => (
                        <button key={id} className="bl-tile" title={t} aria-label={t} aria-pressed={arms.partition === id} onClick={() => set('partition', id)}>
                            <svg viewBox="0 0 100 120" width={26} height={31}><clipPath id={`bp-${id}`}><path d={SHIELD} /></clipPath><g clipPath={`url(#bp-${id})`}><path d={SHIELD} fill={TINCTURES[arms.c1].hex} /><Field p={id} c={TINCTURES[arms.c2].hex} /></g></svg>
                        </button>))}</div></div>
                    <div className="bl-row"><span>Symbole</span><div>{Object.entries(SYMBOLS).map(([id, t]) => (
                        <button key={id} className="bl-tile" title={t} aria-label={t} aria-pressed={arms.symbol === id} onClick={() => set('symbol', id)}>
                            <svg viewBox="0 0 40 40" width={26} height={26} fill="currentColor">{DRAW[id]}</svg>
                        </button>))}</div></div>
                    {colours('metal', 'Couleur du symbole')}
                    <div className="bl-row"><span>Ornement<small>{feats} exploit{feats > 1 ? 's' : ''} réussi{feats > 1 ? 's' : ''}</small></span><div>{Object.entries(ORNAMENTS).map(([id, o]) => (
                        <button key={id} className="bl-ornament" disabled={feats < o.feats} aria-pressed={arms.ornament === id} onClick={() => set('ornament', id)}>
                            {o.name}{feats < o.feats && <small><Icone name="cadenas" /> {o.feats} exploit{o.feats > 1 ? 's' : ''}</small>}
                        </button>))}</div></div>
                </div>
            </div>}
            {!arms && said && <div className="kx-empty">{said}</div>}
        </Modal>
    );
};
