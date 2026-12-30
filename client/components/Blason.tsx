/** Coats of arms (shared/blason.ts): the drawing, the one of a player of the room, and the workshop to choose one's own */
import React, { createContext, useContext, useEffect, useId, useState } from 'react';
import { blasonFor, FINISHES, LAYOUTS, ORNAMENTS, PARTITIONS, RIMS, SHAPES, SYMBOLS, TINCTURES, type Blason as Arms } from '../../shared/blason';
import { api } from '../hooks/useMember';
import { Modal } from './Souvenirs';
import './Blason.css';
import { Icone } from './Icone';

const SHIELD = 'M4 4H96V58C96 88 74 106 50 116C26 106 4 88 4 58Z';
const OUTLINE: Record<string, string> = {
    ecu: SHIELD,
    pointu: 'M4 4H96C97 48 84 88 50 117C16 88 3 48 4 4Z',
    carre: 'M4 4H96V96Q96 106 86 106H62Q53 106 50 116Q47 106 38 106H14Q4 106 4 96Z',
    rond: 'M50 12A47 47 0 1 1 49.900 12Z',
    ovale: 'M50 4C79 4 95 28 95 60S79 116 50 116S5 92 5 60S21 4 50 4Z',
    losange: 'M50 2L97 60L50 118L3 60Z',
    tournoi: 'M4 4H76C76 15 84 22 96 22V62C96 90 74 107 50 116C26 107 4 90 4 62Z',
    echancre: 'M4 10Q16 15 27 4Q38 14 50 4Q62 14 73 4Q84 15 96 10C90 26 90 40 95 56C99 86 74 106 50 116C26 106 1 86 5 56C10 40 10 26 4 10Z',
};
/** Where the symbols go: corner, then size */
const PLACED: Record<string, [number, number, number][]> = {
    un: [[22, 24, 1.4]], grand: [[13, 17, 1.85]], deux: [[8, 38, 1], [52, 38, 1]], trois: [[11, 14, 0.92], [52, 14, 0.92], [31.500, 58, 0.92]],
    quatre: [[13, 14, 0.8], [55, 14, 0.8], [18, 64, 0.7], [54, 64, 0.7]], seme: [0, 1, 2, 3, 4].flatMap(y => (y % 2 ? [-9, 17, 43, 69, 95] : [4, 30, 56, 82]).map((x): [number, number, number] => [x, 6 + y * 23, 0.44])),
};
/** The round and pointed ones have less room at the corners */
const NARROW: Record<string, number> = { rond: 0.86, ovale: 0.88, losange: 0.72, pointu: 0.93 };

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
    flamme: <path d="M21 1c2 8 12 12 12 24 0 8-6 13-13 13S7 33 7 25c0-6 3-9 5-13 1 4 2 5 4 6 0-7 1-12 5-17zm-1 20c-3 4-5 6-5 9a5 5 0 0 0 10 0c0-3-3-5-5-9z" fillRule="evenodd" />,
    trefle: <path d="M20 2a8 8 0 0 1 7 12 8 8 0 1 1-4 13c0 5 1 8 4 11H13c3-3 4-6 4-11a8 8 0 1 1-4-13 8 8 0 0 1 7-12z" />,
    marteau: <path d="M5 4h25l5 5v6l-5 0-1-2h-5v25h-8V13H5z" />,
    fleche: <path d="M3 3l10 2-3 3 10 10L30 8l-3-3 10-2-2 10-3-3-10 10 9 9h5l-4 4-1 4-4-4v-4l-7-7-7 7v4l-4 4-1-4-4-4h5l9-9L8 10l-3 3z" />,
    eclair: <path d="M24 1L7 23h10l-4 16 20-24H22z" />,
    montagne: <path d="M1 35L14 9l5 9 6-12 14 29zM14 15l-4 8 3-1 2 2 3-1z" fillRule="evenodd" />,
    patte: <path d="M12 3h16c-4 5-5 9-5 14 5 0 9-1 14-5v16c-5-4-9-5-14-5 0 5 1 9 5 14H12c4-5 5-9 5-14-5 0-9 1-14 5V12c5 4 9 5 14 5 0-5-1-9-5-14z" />,
    chat: <path d="M6 4l9 7h10l9-7 1 17c0 9-7 15-15 15S5 30 5 21zM13 19a2.500 3 0 1 0 0 6 2.500 3 0 0 0 0-6zm14 0a2.500 3 0 1 0 0 6 2.500 3 0 0 0 0-6zm-9 8l2 3 2-3z" fillRule="evenodd" />,
    cloche: <path d="M20 2a3 3 0 0 1 3 3.500c6 1.500 8 6 8 12 0 7 1 10 5 13v2H4v-2c4-3 5-6 5-13 0-6 2-10.500 8-12A3 3 0 0 1 20 2zm-4 32h8a4 4 0 0 1-8 0z" />,
    livre: <path d="M19 9C14 5 8 5 2 6v26c6-1 12-1 17 3zM21 9c5-4 11-4 17-3v26c-6-1-12-1-17 3z" />,
    champignon: <path d="M20 3c10 0 17 7 17 15 0 3-5 4-11 4l2 12c0 3-16 3-16 0l2-12c-6 0-11-1-11-4C3 10 10 3 20 3zM12 10a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm13-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" fillRule="evenodd" />,
    crane: <path d="M20 2c10 0 16 7 16 15 0 6-3 9-6 11v8h-5v-4h-3v4h-4v-4h-3v4h-5v-8c-3-2-6-5-6-11C4 9 10 2 20 2zm-7 13a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm14 0a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm-7 7l-2 5h4z" fillRule="evenodd" />,
    goutte: <path d="M20 1c4 9 12 15 12 24a12 12 0 0 1-24 0C8 16 16 10 20 1zM13 25c0 4 3 7 7 7v-3c-2 0-4-2-4-4z" fillRule="evenodd" />,
    plume: <path d="M37 3C22 3 9 11 8 27l-5 9 3 2 5-9c4 1 8 0 11-2l-4-1c5 0 8-2 10-5l-5 0c5-1 8-4 10-8l-5 1c5-3 8-7 9-11z" />,
    trident: <path d="M20 1l4 7-2 0v12c5 0 7-3 7-9h-3l5-8 5 8h-3c0 9-4 14-11 14v14h-4V25C11 25 7 20 7 11H4l5-8 5 8h-3c0 6 2 9 7 9V8l-2 0z" />,
    noeud: <path d="M14 5a11 11 0 0 1 6 2 11 11 0 0 1 17 9c0 4-2 8-6 10a11 11 0 1 1-22 0 11 11 0 0 1 5-21zm0 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm12 0a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm-6 10a7 7 0 1 0 0 14 7 7 0 0 0 0-14z" fillRule="evenodd" />,
    oeil: <path d="M1 20C7 11 13 7 20 7s13 4 19 13c-6 9-12 13-19 13S7 29 1 20zm19-8a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm0 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8z" fillRule="evenodd" />,
    sablier: <path d="M6 2h28v5h-3c0 6-4 10-8 13 4 3 8 7 8 13h3v5H6v-5h3c0-6 4-10 8-13-4-3-8-7-8-13H6zm8 28h12c-1-3-3-5-6-7-3 2-5 4-6 7z" fillRule="evenodd" />,
};

const wave = (y: number, h: number) => `M0 ${y}q12.500 -10 25 0t25 0t25 0t25 0v${h}q-12.500 10 -25 0t-25 0t-25 0t-25 0z`;
const Field: React.FC<{ p: string; c: string; edge?: string }> = ({ p, c, edge = SHIELD }) => {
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
        case 'bordure': return <path d={edge} fill="none" stroke={c} strokeWidth={24} />;
        case 'taille': return <path d="M100 0L0 116V120H100Z" fill={c} />;
        case 'barre': return <path d="M100 0H80L0 92V120H8L100 14Z" fill={c} />;
        case 'sautoir': return <path d="M0 0H14L50 44L86 0H100V14L62 58L100 104V120H88L50 73L12 120H0V104L38 58L0 14Z" fill={c} />;
        case 'chef': return <path d="M0 0H100V36H0Z" fill={c} />;
        case 'pile': return <path d="M8 0H92L50 108Z" fill={c} />;
        case 'fasces': return <path d="M0 20H100V40H0ZM0 60H100V80H0ZM0 100H100V120H0Z" fill={c} />;
        case 'pals': return <path d="M20 0H40V120H20ZM60 0H80V120H60Z" fill={c} />;
        case 'bandes': return <path d={[-100, -50, 0, 50].map(x => `M${x} 0h24l100 120h-24z`).join('')} fill={c} />;
        case 'gironne': return <path d="M50 58V-42H150ZM50 58H150V158ZM50 58V158H-50ZM50 58H-50V-42Z" fill={c} />;
        case 'losange': return <path d={[0, 1, 2, 3, 4].flatMap(y => [0, 1, 2, 3, 4].map(x => `M${x * 25} ${y * 30 - 15}l12.500 15l-12.500 15l-12.500 -15z`)).join('')} fill={c} />;
        case 'ondes': return <path d={[22, 58, 94].map(y => wave(y, 17)).join('')} fill={c} />;
        case 'creneaux': return <path d="M0 120V62H12.500V48H25V62H37.500V48H62.500V62H75V48H87.500V62H100V120Z" fill={c} />;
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
    const shape = arms.shape ?? 'ecu', edge = OUTLINE[shape] ?? SHIELD, finish = arms.finish ?? 'satin', narrow = NARROW[shape] ?? 1, at = shape === 'losange' || shape === 'rond' || shape === 'ovale' ? 60 : 52;
    // Many symbols too small to be read: one is enough
    const layout = size < 26 && arms.layout === 'seme' ? 'trois' : arms.layout ?? 'un';
    return (
        <svg className={`blason${decorated && !wide ? ' decorated' : ''}`} height={size} width={size * (wide ? 0.88 : 0.84)} viewBox={wide ? '-34 -46 168 194' : '0 0 100 120'} role="img" aria-label={title ?? 'Blason'}>
            <defs>
                <clipPath id={`${id}c`}><path d={edge} /></clipPath>
                <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity={0.35} /><stop offset="0.45" stopColor="#fff" stopOpacity={0} /><stop offset="1" stopColor="#000" stopOpacity={0.38} /></linearGradient>
                {finish === 'bombe' && <radialGradient id={`${id}b`} cx="0.36" cy="0.26" r="0.85"><stop offset="0" stopColor="#fff" stopOpacity={0.55} /><stop offset="0.3" stopColor="#fff" stopOpacity={0.08} /><stop offset="0.65" stopColor="#000" stopOpacity={0.08} /><stop offset="1" stopColor="#000" stopOpacity={0.6} /></radialGradient>}
                {finish === 'damas' && <pattern id={`${id}d`} width="20" height="20" patternUnits="userSpaceOnUse"><path d="M10 0L20 10L10 20L0 10ZM10 5Q14 10 10 15Q6 10 10 5ZM5 10Q10 6 15 10Q10 14 5 10Z" fill="none" stroke="#fff" strokeOpacity={0.24} strokeWidth={1} /></pattern>}
            </defs>
            {arms.ornament !== 'couronne' && arms.ornament !== 'ruban' && <Ornament id={arms.ornament} />}
            <g clipPath={`url(#${id}c)`}>
                <path d={edge} fill={hex(arms.c1)} />
                <Field p={arms.partition} c={hex(arms.c2)} edge={edge} />
                {finish === 'damas' && <path d={edge} fill={`url(#${id}d)`} />}
                <g transform={narrow === 1 && at === 52 ? undefined : `translate(50 ${at}) scale(${layout === 'seme' ? 1 : narrow}) translate(-50 -52)`} fill={hex(arms.metal)} stroke="rgba(0,0,0,0.55)" strokeWidth={1.200} strokeLinejoin="round">
                    {(PLACED[layout] ?? PLACED.un).map(([x, y, k], i) => <g key={i} transform={`translate(${x} ${y}) scale(${k})`}>{DRAW[arms.symbol]}</g>)}
                </g>
                {finish !== 'mat' && <path d={edge} fill={`url(#${id}${finish === 'bombe' ? 'b' : 'g'})`} />}
            </g>
            <path d={edge} fill="none" stroke="#2b1d0c" strokeWidth={6} /><path d={edge} fill="none" stroke={RIMS[arms.rim ?? 'or']?.hex ?? RIMS.or.hex} strokeWidth={3} />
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
    /** The player changes their own name here too */
    onRename?: (name: string) => Promise<void>;
    /** The owner of the game changes someone else's: null gives back the one of their name */
    other?: { blason?: Arms; feats: number; save: (b: Arms | null) => Promise<void> };
}
type Part = 'fond' | 'symbole' | 'ecu' | 'ornement';
const any = (o: object) => { const k = Object.keys(o); return k[Math.floor(Math.random() * k.length)]; };
export const BlasonWorkshop: React.FC<WorkshopProps> = ({ name, onClose, onSaved, onRename, other }) => {
    const [arms, setArms] = useState<Arms | null>(other ? other.blason ?? blasonFor(name) : null);
    const [feats, setFeats] = useState(other?.feats ?? 0);
    const [said, setSaid] = useState('');
    const [busy, setBusy] = useState(false);
    const [called, setCalled] = useState(name);
    const [part, setPart] = useState<Part>('fond');
    const mine = !other, wanted = called.replace(/\s+/g, ' ').trim();
    // The name of the start: once changed, it must not bring back the former arms
    const [first] = useState(name);
    useEffect(() => { if (mine) api('/blason').then(r => { setArms(r.blason ?? blasonFor(first)); setFeats(r.feats); }).catch(e => setSaid(e.message)); }, [first, mine]);
    const set = (k: keyof Arms, v: string) => { setSaid(''); setArms(a => a && { ...a, [k]: v }); };
    const save = async () => {
        if (!arms || busy) return;
        setBusy(true); setSaid('');
        try {
            if (other) await other.save(arms);
            else {
                // The name first: it is the one that may be refused
                if (onRename && wanted !== name) await onRename(wanted);
                onSaved?.((await api('/blason', { blason: arms })).blason);
            }
            onClose();
        } catch (e: any) { setSaid(e.message); setBusy(false); }
    };
    const chance = () => {
        const metals = ['or', 'argent'], colours = Object.keys(TINCTURES).filter(t => !metals.includes(t)), c1 = colours[Math.floor(Math.random() * colours.length)], c2 = Object.keys(TINCTURES).filter(t => t !== c1);
        setSaid('');
        setArms(a => a && { ...a, c1, c2: c2[Math.floor(Math.random() * c2.length)], metal: metals[Math.floor(Math.random() * 2)], partition: any(PARTITIONS), symbol: any(SYMBOLS), shape: any(SHAPES), layout: any(LAYOUTS), rim: any(RIMS), finish: any(FINISHES) });
    };
    const row = (label: React.ReactNode, children: React.ReactNode) => <div className="bl-row"><span>{label}</span><div>{children}</div></div>;
    const colours = (k: 'c1' | 'c2' | 'metal' | 'rim', label: string, from: Record<string, { name: string; hex: string }> = TINCTURES) => arms && row(label, Object.entries(from).map(([id, t]) => (
        <button type="button" key={id} className="bl-colour" style={{ background: t.hex }} aria-pressed={(arms[k] ?? 'or') === id} title={t.name} aria-label={`${label} : ${t.name}`} onClick={() => set(k, id)} />
    )));
    /** Each choice shown on the arms being made */
    const seen = (k: 'shape' | 'layout' | 'finish', label: string, from: Record<string, string>, usual: string) => arms && row(label, Object.entries(from).map(([id, t]) => (
        <button type="button" key={id} className="bl-tile big" title={t} aria-label={`${label} : ${t}`} aria-pressed={(arms[k] ?? usual) === id} onClick={() => set(k, id)}><Blason arms={{ ...arms, ornament: 'aucun', [k]: id }} size={46} title={t} /></button>
    )));
    return (
        <Modal title={other ? `Blason de ${name}` : onRename ? 'Votre nom et votre blason' : 'Votre blason'} onClose={onClose}>
            {arms && <form className="bl-workshop" onSubmit={e => { e.preventDefault(); save(); }}>
                <div className="bl-preview">
                    <Blason arms={arms} size={210} />
                    {onRename && <label className="bl-name"><span>Votre pseudo</span><input value={called} maxLength={20} autoComplete="off" spellCheck={false} onChange={e => { setCalled(e.target.value); setSaid(''); }} /></label>}
                    {said && <p className="bl-said" role="alert">{said}</p>}
                    <button type="submit" className="join-primary" disabled={busy || (!!onRename && wanted.length < 2)}>{busy ? 'Un instant…' : 'Enregistrer'}</button>
                    <button type="button" className="bl-reset" onClick={chance}>Au hasard</button>
                    {other?.blason && <button type="button" className="bl-reset" onClick={() => other.save(null).then(onClose).catch(e => setSaid(e.message))}>Remettre le blason de départ</button>}
                    <small>{other ? 'Il sera visible par tous à la prochaine salle.' : 'Vos amis le verront à table et dans le classement.'}</small>
                </div>
                <div className="bl-choices">
                    <div className="bl-tabs">{([['fond', 'Fond'], ['symbole', 'Symbole'], ['ecu', 'Écu'], ['ornement', 'Ornement']] as [Part, string][]).map(([id, t]) => <button type="button" key={id} aria-pressed={part === id} onClick={() => setPart(id)}>{t}</button>)}</div>
                    {part === 'fond' && <>
                        {colours('c1', 'Fond')}{colours('c2', 'Second fond')}
                        {row('Partition', Object.entries(PARTITIONS).map(([id, t]) => (
                            <button type="button" key={id} className="bl-tile" title={t} aria-label={t} aria-pressed={arms.partition === id} onClick={() => set('partition', id)}>
                                <svg viewBox="0 0 100 120" width={26} height={31}><clipPath id={`bp-${id}`}><path d={SHIELD} /></clipPath><g clipPath={`url(#bp-${id})`}><path d={SHIELD} fill={TINCTURES[arms.c1].hex} /><Field p={id} c={TINCTURES[arms.c2].hex} /></g></svg>
                            </button>)))}
                    </>}
                    {part === 'symbole' && <>
                        {row('Symbole', Object.entries(SYMBOLS).map(([id, t]) => (
                            <button type="button" key={id} className="bl-tile" title={t} aria-label={t} aria-pressed={arms.symbol === id} onClick={() => set('symbol', id)}>
                                <svg viewBox="0 0 40 40" width={28} height={28} fill="currentColor">{DRAW[id]}</svg>
                            </button>)))}
                        {colours('metal', 'Couleur')}
                        {seen('layout', 'Disposition', LAYOUTS, 'un')}
                    </>}
                    {part === 'ecu' && <>
                        {seen('shape', 'Forme', SHAPES, 'ecu')}
                        {seen('finish', 'Matière', FINISHES, 'satin')}
                        {colours('rim', 'Bordure', RIMS)}
                    </>}
                    {part === 'ornement' && row(<>Ornement<small>{feats} exploit{feats > 1 ? 's' : ''} réussi{feats > 1 ? 's' : ''}</small></>, Object.entries(ORNAMENTS).map(([id, o]) => (
                        <button type="button" key={id} className="bl-ornament" disabled={feats < o.feats} aria-pressed={arms.ornament === id} onClick={() => set('ornament', id)}>
                            {o.name}{feats < o.feats && <small><Icone name="cadenas" /> {o.feats} exploit{o.feats > 1 ? 's' : ''}</small>}
                        </button>)))}
                </div>
            </form>}
            {!arms && said && <div className="kx-empty">{said}</div>}
        </Modal>
    );
};
