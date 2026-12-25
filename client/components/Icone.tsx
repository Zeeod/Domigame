import React from 'react';
import piece from '../theme/piece.webp?url';
import { usePreference } from '../utils/preferences';
import { TRAITS, TRAITS_PAR_SYMBOLE } from './iconesTrait';
import './Icone.css';

/** Painted objects of the interface (client/theme/icones, made by tools/art) and the struck coin */
const FILES = import.meta.glob('../theme/icones/*.webp', { eager: true, import: 'default', query: '?url' }) as Record<string, string>;
const URLS: Record<string, string> = { piece, ...Object.fromEntries(Object.entries(FILES).map(([path, url]) => [path.replace(/^.*\/|\.webp$/g, ''), url])) };

export type IconeName =
    | 'bourse' | 'epees' | 'sceau' | 'brasero' | 'engrenage' | 'chateau' | 'cor' | 'scarabee' | 'porte' | 'plume'
    | 'livre' | 'couronne' | 'ecu' | 'sablier' | 'coffre' | 'parchemin' | 'potion' | 'des' | 'coeur' | 'cartes'
    | 'medaille' | 'lettre' | 'chope' | 'crane' | 'boussole' | 'lanterne' | 'cadenas' | 'etendard' | 'piece';

/** The plain symbol of each object (option "Icônes : simples"), unless the place asks for another one with `simple` */
const SIMPLE: Record<IconeName, string> = {
    bourse: '🛒', epees: '⚔️', sceau: '💎', brasero: '🗑️', engrenage: '⚙️', chateau: '🏰', cor: '🔊', scarabee: '🐞', porte: '🚪', plume: '✏️',
    livre: '📖', couronne: '👑', ecu: '🛡️', sablier: '⏳', coffre: '💰', parchemin: '📜', potion: '⚗️', des: '🎲', coeur: '❤️', cartes: '🃏',
    medaille: '🏅', lettre: '✉️', chope: '🍻', crane: '💀', boussole: '🧭', lanterne: '👁️', cadenas: '🔒', etendard: '👥', piece: '💰',
};

/** Sized by the text around it (1.35em) unless `size` is given */
export const Icone: React.FC<{ name: IconeName; simple?: string; size?: number; className?: string; title?: string }> = ({ name, simple, size, className = '', title }) => {
    const set = usePreference('iconSet');
    const style = size ? { width: size, height: size } : undefined;
    // The struck coin stays a coin: it is the one of the cards
    if (set === 'line' && name !== 'piece') return (
        <svg className={`icone icone-trait ${className}`} viewBox="0 0 24 24" style={style} role={title ? 'img' : undefined} aria-hidden={title ? undefined : true}>
            {title && <title>{title}</title>}
            <path d={(simple && TRAITS_PAR_SYMBOLE[simple]) || TRAITS[name]} />
        </svg>
    );
    // The symbol is drawn in a square that takes the size of the painted object, wherever it is shown
    if (set === 'simple') return (
        <svg className={`icone ${className}`} viewBox="0 0 100 100" style={style} role={title ? 'img' : undefined} aria-hidden={title ? undefined : true}>
            {title && <title>{title}</title>}
            <text x="50" y="52" fontSize="72" textAnchor="middle" dominantBaseline="central" fill="currentColor">{simple ?? SIMPLE[name]}</text>
        </svg>
    );
    return <img className={`icone ${className}`} src={URLS[name]} alt={title ?? ''} title={title} draggable={false} style={style} />;
};

/** First, second, third: a struck piece, or the plain medal */
const Rang: React.FC<{ medal: string }> = ({ medal }) =>
    usePreference('iconSet') === 'simple' ? <>{medal}</> : <b className={`rang rang-${MEDALS[medal]}`}>{MEDALS[medal]}</b>;

/** The object painted for a symbol written in a text (game messages, tables of icons) */
const SYMBOLS: Record<string, IconeName> = {
    '💰': 'piece', '🪙': 'piece', '⛃': 'coffre', '🗑️': 'brasero', '⚔️': 'epees', '⚡': 'epees', '🏆': 'couronne', '👑': 'couronne', '🏺': 'couronne',
    '🏰': 'chateau', '🏗️': 'chateau', '🗼': 'chateau', '⏳': 'sablier', '⏪': 'sablier', '📜': 'parchemin', '🎪': 'parchemin', '📚': 'livre', '📖': 'livre', '📊': 'livre', '📈': 'livre',
    '🃏': 'cartes', '🎴': 'cartes', '📥': 'cartes', '♻️': 'parchemin', '🗂️': 'cartes', '✋': 'cartes', '🔝': 'cartes', '🎲': 'des', '❤': 'coeur', '🏅': 'medaille', '✉️': 'lettre', '🔗': 'parchemin',
    '🤝': 'chope', '🍻': 'chope', '🔨': 'chope', '🌽': 'chope', '💀': 'crane', '💥': 'crane', '🏴‍☠️': 'crane', '🧭': 'boussole', '📍': 'boussole', '🌊': 'boussole', '🗺️': 'boussole', '🛣️': 'boussole',
    '🌙': 'lanterne', '🌑': 'lanterne', '🌅': 'lanterne', '👁️': 'lanterne', '☀️': 'lanterne', '🔒': 'cadenas', '🚫': 'cadenas', '🛡️': 'ecu', '🏛️': 'ecu', '💎': 'sceau', '🎭': 'lettre',
    '🏔️': 'etendard', '👥': 'etendard', '👤': 'etendard', '🎨': 'plume', '✏️': 'plume', '🎯': 'plume', '🦁': 'scarabee', '🐴': 'scarabee', '⚗️': 'potion', '🔄': 'engrenage', '🛒': 'bourse',
    '🌪️': 'boussole', '🔥': 'brasero', '🪦': 'crane', '🕳️': 'crane', '🕯️': 'lanterne', '📦': 'coffre', '🤏': 'sablier', '🕰️': 'sablier', '🐑': 'parchemin', '⚖️': 'ecu', '🏇': 'etendard',
};
const MEDALS: Record<string, number> = { '🥇': 1, '🥈': 2, '🥉': 3 };
const SPLIT = new RegExp(`(${[...Object.keys(SYMBOLS), ...Object.keys(MEDALS)].sort((a, b) => b.length - a.length).join('|')})`, 'u');

/** A text whose symbols are shown as painted objects */
export function withIcons(text: React.ReactNode): React.ReactNode {
    if (typeof text !== 'string' || !SPLIT.test(text)) return text;
    return text.split(SPLIT).filter(Boolean).map((part, i) =>
        SYMBOLS[part] ? <Icone key={i} name={SYMBOLS[part]} simple={part} />
            : MEDALS[part] ? <Rang key={i} medal={part} />
                : part);
}
