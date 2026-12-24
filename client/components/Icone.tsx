import React from 'react';
import piece from '../theme/piece.webp?url';
import './Icone.css';

/** Painted objects of the interface (client/theme/icones, made by tools/art) and the struck coin */
const FILES = import.meta.glob('../theme/icones/*.webp', { eager: true, import: 'default', query: '?url' }) as Record<string, string>;
const URLS: Record<string, string> = { piece, ...Object.fromEntries(Object.entries(FILES).map(([path, url]) => [path.replace(/^.*\/|\.webp$/g, ''), url])) };

export type IconeName =
    | 'bourse' | 'epees' | 'sceau' | 'brasero' | 'engrenage' | 'chateau' | 'cor' | 'scarabee' | 'porte' | 'plume'
    | 'livre' | 'couronne' | 'ecu' | 'sablier' | 'coffre' | 'parchemin' | 'potion' | 'des' | 'coeur' | 'cartes'
    | 'medaille' | 'lettre' | 'chope' | 'crane' | 'boussole' | 'lanterne' | 'cadenas' | 'etendard' | 'piece';

/** Sized by the text around it (1.35em) unless `size` is given */
export const Icone: React.FC<{ name: IconeName; size?: number; className?: string; title?: string }> = ({ name, size, className = '', title }) => (
    <img className={`icone ${className}`} src={URLS[name]} alt={title ?? ''} title={title} draggable={false}
        style={size ? { width: size, height: size } : undefined} />
);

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
        SYMBOLS[part] ? <Icone key={i} name={SYMBOLS[part]} />
            : MEDALS[part] ? <b key={i} className={`rang rang-${MEDALS[part]}`}>{MEDALS[part]}</b>
                : part);
}
