/**
 * CardFrame - Reusable Dominion card component
 * 
 * Structure (Full card):
 * ┌────────────────────────────┐
 * │  CARD NAME (top banner)    │
 * ├────────────────────────────┤
 * │  IMAGE AREA (3:2 ratio)    │
 * ├────────────────────────────┤
 * │  CARD TEXT / DESCRIPTION   │
 * ├────────────────────────────┤
 * │  CARD TYPE (bottom banner) │
 * └────────────────────────────┘
 * 
 * Structure (Mini card):
 * ┌────────────────────────┐
 * │  CARD NAME             │
 * ├────────────────────────┤
 * │  IMAGE (3:2)           │
 * ├────────────────────────┤
 * │  CARD TYPE             │
 * └────────────────────────┘
 */

import { isPhone } from '../utils/device';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useCardInspect } from '../context/CardInspectContext';
import { useSound } from '../hooks/useSound';
import { cardImageUrl, versionedImage } from '../utils/cardImage';
import { getPreferences } from '../utils/preferences';
import { LivingArt } from './LivingArt';
import { FilmArt, type FilmPlay } from './FilmArt';
import { hasFilm } from '../fx/films';
import { CardRegistry } from '../../shared/cards/index';
import { getCardExpansion } from '../../shared/cards/expansions';
import { printedValue } from '../../shared/cards/printedValue';
import './CardFrame.css';
import { Icone, withIcons } from './Icone';

// ============================================================================
// Types
// ============================================================================

export type CardVariant = 'full' | 'mini' | 'micro';
export type CardType = 'treasure' | 'victory' | 'action' | 'attack' | 'reaction' | 'curse' | 'duration' | 'event' | 'project' | 'landmark' | 'way' | 'trait' | 'prophecy';

export interface CardFrameProps {
    cardId: string;
    /** Players who own this landscape (a Project bought): one token of their colour each */
    owners?: { name: string; color: string }[];
    instanceId?: string; // For tooltips
    variant?: CardVariant;
    count?: number;           // For supply piles
    selected?: boolean;
    playable?: boolean;
    isPurchasable?: boolean; // New prop for supply cards
    isSelectable?: boolean; // New prop for generic supply selection
    disabled?: boolean;
    dimmed?: boolean; // Visual dimming without disabling (or cleaner separation)
    onClick?: (e?: React.MouseEvent) => void;
    showCost?: boolean;
    showCount?: boolean;
    fitText?: boolean; // New prop for dynamic text fitting
    selectionVariant?: 'blue' | 'red';
    costOverride?: number;
    tooltip?: string;
    children?: React.ReactNode; // For description text (full cards only)
    selectionIndex?: number; // Order in selection tray
    tokens?: Record<string, number>;
    /** Tokens of players placed on this pile (Adventures: +1 Carte, −2 💰 de coût…) */
    markers?: { label: string; color: string; title?: string }[];
    /** The picture moves (fire, water, smoke…). Full cards also do when the mouse is on them */
    alive?: boolean;
    /** Plays the little film of the card, when it has one */
    film?: FilmPlay;
}

// ============================================================================
// UI Components
// ============================================================================

/** Gold coin drawn in SVG: the number is centred exactly, whatever the font */
const Coin: React.FC<{ value: string | number; size?: 'sm' | 'md' | 'lg' | 'inline' }> = ({ value, size = 'md' }) => {
    const text = String(value ?? '');
    const fs = text.length >= 3 ? 8.5 : text.length === 2 ? 10.5 : 13;
    return (
        <span className={`coin-symbol coin-svg ${size}`} aria-label={text ? `${text} pièce${text === '1' ? '' : 's'}` : 'pièce'}>
            <svg viewBox="0 0 20 20" width="100%" height="100%" aria-hidden="true">
                <defs>
                    <radialGradient id="coinFace" cx="35%" cy="30%" r="75%">
                        <stop offset="0%" stopColor="#fff1a8" />
                        <stop offset="45%" stopColor="#f5c542" />
                        <stop offset="100%" stopColor="#c8901a" />
                    </radialGradient>
                </defs>
                <circle cx="10" cy="10" r="9.3" fill="url(#coinFace)" stroke="#9c6b0e" strokeWidth="0.9" />
                <circle cx="10" cy="10" r="7.6" fill="none" stroke="rgba(156,107,14,0.45)" strokeWidth="0.6" />
                {text && (
                    <text x="10" y="10.4" textAnchor="middle" dominantBaseline="central" fontSize={fs}
                        fontWeight="800" fill="#2a1c05" fontFamily="'Segoe UI', Arial, sans-serif">{text}</text>
                )}
            </svg>
        </span>
    );
};

const DebtSymbol: React.FC<{ value: number | string; size?: 'sm' | 'md' | 'lg' | 'inline' }> = ({ value, size = 'md' }) => (
    <span className={`debt-symbol ${size}`}>
        {value}
    </span>
);

/** Potion: a small blue flask drawn in SVG (cork, neck, round body, liquid) */
const PotionSymbol: React.FC<{ size?: 'sm' | 'md' | 'lg' | 'inline' }> = ({ size = 'md' }) => (
    <span className={`potion-symbol potion-svg ${size}`} title="Potion" aria-label="Potion">
        <svg viewBox="0 0 20 24" width="100%" height="100%" aria-hidden="true">
            <defs>
                <radialGradient id="potionLiquid" cx="40%" cy="35%" r="70%">
                    <stop offset="0%" stopColor="#8fd3ff" />
                    <stop offset="55%" stopColor="#2f8fe0" />
                    <stop offset="100%" stopColor="#164f99" />
                </radialGradient>
            </defs>
            <rect x="7.3" y="0.8" width="5.4" height="3.2" rx="1" fill="#a0703c" stroke="#5e3d17" strokeWidth="0.6" />
            <path d="M7.6 4 h4.8 v4.2 a7.4 7.4 0 1 1 -4.8 0 z" fill="rgba(235,245,255,0.55)" stroke="#1d4f8f" strokeWidth="0.9" />
            <path d="M3.3 14.6 a6.7 6.7 0 0 0 13.4 0 z" fill="url(#potionLiquid)" />
            <ellipse cx="7.2" cy="12.4" rx="1.2" ry="2" fill="rgba(255,255,255,0.7)" />
        </svg>
    </span>
);

const SunSymbol: React.FC<{ value?: string | number; size?: 'sm' | 'md' | 'lg' | 'inline' }> = ({ value, size = 'md' }) => (
    <span className={`sun-symbol ${size}`}>
        {value !== undefined && value !== '' && <span className="sun-value">{value}</span>}
        <div className="sun-ring">
            {[...Array(7)].map((_, i) => (
                <div key={i} className="sun-ray" style={{ transform: `rotate(${i * (360 / 7)}deg)` }} />
            ))}
        </div>
    </span>
);

function renderDescription(text: string) {
    if (!text) return null;

    // First, handle line breaks for common patterns (e.g., "+1 Carte ; +1 Action")
    const sections = text.split(/([;.]\s*(?=\+\d))/g);

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', width: '100%' }}>
            {sections.map((section, sectionIdx) => {
                if (/^[;.]\s*$/.test(section)) return null;

                // Normalize currency/debt/sun references to __MARKER__[val]
                let normalized = section;

                // 1. Coins: Match "+1 Pièce", "2 Pièces", "💰3", "$4", "Bourse 5", "Pièce"
                normalized = normalized.replace(/(\+)?(\d+)?\s*(?:💰|(?:\$|Pièce[s]?|Bourse[s]?)\b)/gi, (_, sign, val) => {
                    return (sign || '') + '__COIN__' + (val || '');
                });
                // Catch cases like 💰3 or $4 (symbol before number) if not already caught
                normalized = normalized.replace(/(?:💰|\$|Bourse)\s*(\d+)/gi, '__COIN__$1');

                // 2. Debts: Match "2 Dettes", "Dette", "Debt"
                normalized = normalized.replace(/(\+)?(\d+)?\s*(?:Dette[s]?|Debt[s]?)\b/gi, (_, sign, val) => {
                    return (sign || '') + '__DEBT__' + (val || '');
                });

                // 3. Suns: Match "Jeton[s] Soleil[s]", "Soleil[s]"
                normalized = normalized.replace(/(?:Jeton[s]?\s+)?Soleil[s]?\b/gi, '__SUN__');

                // 4. Potions: Match "Potion[s]"
                normalized = normalized.replace(/Potion[s]?\b/gi, '__POTION__');

                // Final cleanup for standalone $ and 💰
                normalized = normalized.replace(/\$/g, '__COIN__');
                normalized = normalized.replace(/💰/g, '__COIN__');

                const tokens = normalized.split(/(__COIN__\d*|__DEBT__\d*|__SUN__|__POTION__)/g);

                return (
                    <div key={sectionIdx}>
                        {tokens.map((token, i) => {
                            if (token.startsWith('__COIN__')) {
                                return <Coin key={i} value={token.replace('__COIN__', '')} size="inline" />;
                            }
                            if (token.startsWith('__DEBT__')) {
                                return <DebtSymbol key={i} value={token.replace('__DEBT__', '')} size="inline" />;
                            }
                            if (token === '__SUN__') {
                                return <SunSymbol key={i} size="inline" />;
                            }
                            if (token === '__POTION__') {
                                return <PotionSymbol key={i} size="inline" />;
                            }

                            const parts = token.split(/\b(Carte|Cartes|Action|Actions|Achat|Achats|Point de Victoire|PV)\b/g);
                            return parts.map((subPart, subIdx) => {
                                if (/^(Carte|Cartes|Action|Actions|Achat|Achats|Point de Victoire|PV)$/.test(subPart)) {
                                    return <strong key={subIdx} style={{ fontWeight: 800 }}>{subPart}</strong>;
                                }
                                return subPart;
                            });
                        })}
                    </div>
                );
            })}
        </div>
    );
}

function getFitFontSize(text: string): string {
    const len = text.length;
    // Base scaling logic based on length
    if (len < 30) return '11px';
    if (len < 60) return '10px';
    if (len < 90) return '9px';
    if (len < 120) return '8px';
    if (len < 150) return '7.5px';
    if (len < 200) return '7px';
    return '6.5px';
}

// ============================================================================
// Card Data Helpers (Display only - NOT game logic)
// ============================================================================

/** Pseudo-cards drawn by the board (empty deck / discard). Real cards all come from the card registry. */
const CARD_DATA: Record<string, { name: string; type: CardType; cost: number; text?: string; image?: string }> = {
    // Special UI cards
    Pioche: { name: '', type: 'reaction' as CardType, cost: 0, text: 'Votre pioche.' },
    Défausse: { name: 'Défausse', type: 'treasure' as CardType, cost: 0, text: 'Votre défausse.' },
};

function getCardData(cardId: string) {
    // Try to get from registry first
    const registryCard = CardRegistry.get(cardId);
    if (registryCard) {
        // Map uppercase types to lowercase frame types
        const types = registryCard.types.map(t => t.toLowerCase() as CardType);

        // Priorities: TREASURE > VICTORY > CURSE > REACTION > DURATION > ATTACK > ACTION
        let type: CardType = 'action';
        if (registryCard.types.includes('TREASURE')) type = 'treasure';
        else if (registryCard.types.includes('VICTORY')) type = 'victory';
        else if (registryCard.types.includes('CURSE')) type = 'curse';
        else if (registryCard.types.includes('REACTION')) type = 'reaction';
        else if (registryCard.types.includes('DURATION')) type = 'duration';
        else if (registryCard.types.includes('ATTACK')) type = 'attack';
        else if (registryCard.types.includes('EVENT')) type = 'event';
        else if (registryCard.types.includes('PROJECT')) type = 'project';
        else if (registryCard.types.includes('LANDMARK')) type = 'landmark';
        else if (registryCard.types.includes('WAY')) type = 'way';
        else if (registryCard.types.includes('TRAIT')) type = 'trait';
        else if (registryCard.types.includes('PROPHECY' as any)) type = 'prophecy';
        else if (registryCard.types.includes('ALLY' as any)) type = 'landmark';
        // Boons, Hexes, States, Artifacts: card-like landscapes
        else if (['BOON', 'HEX', 'STATE', 'ARTIFACT'].some(t => registryCard.types.includes(t as any))) type = 'event';

        // Some landscapes (Adventures Events) store their cost as { coin, debt, potion }
        const rawCost: any = registryCard.cost;
        const cost: number = typeof rawCost === 'object' && rawCost !== null ? (rawCost.coin ?? 0) : (rawCost ?? 0);
        const debtCost: number = registryCard.debtCost || (typeof rawCost === 'object' && rawCost ? rawCost.debt || 0 : 0);

        return {
            name: registryCard.name,
            type: type,
            types: types,
            cost,
            debtCost,
            potionCost: (registryCard as any).potionCost || 0,
            text: registryCard.description,
            image: registryCard.image,
            set: getCardExpansion(registryCard)
        };
    }

    // Fallback to local data for UI-only cards like 'Pioche'
    const fallback = CARD_DATA[cardId] ?? { name: cardId, type: 'action' as CardType, cost: 0, text: '' };
    return {
        ...fallback,
        types: [fallback.type],
        set: 'base'
    };
}

/**
 * Banner colours of the types that have no colour of their own in the base game (they used to look
 * like plain Actions). darkText: light colour, dark writing.
 */
export const EXTRA_TYPE_COLORS: Record<string, { color: string; light: string; darkText?: boolean }> = {
    spirit: { color: '#7fb6d9', light: '#c9e6f7', darkText: true },
    fate: { color: '#e9c84f', light: '#fbf0b8', darkText: true },
    doom: { color: '#4b2470', light: '#7a4aa3' },
    reserve: { color: '#c39b5e', light: '#ecd9b0', darkText: true },
    shelter: { color: '#a8492a', light: '#d27352' },
    ruins: { color: '#5e4330', light: '#8b6a4f' },
    traveller: { color: '#8fb08a', light: '#d3e6cf', darkText: true },
    heirloom: { color: '#cfb27a', light: '#f1e3bf', darkText: true },
    prize: { color: '#e0a23d', light: '#f7d79a', darkText: true },
    reward: { color: '#e0a23d', light: '#f7d79a', darkText: true },
    zombie: { color: '#5f7052', light: '#8fa17f' },
    liaison: { color: '#e4a96a', light: '#f8dcbb', darkText: true },
    shadow: { color: '#34305e', light: '#5c578f' },
    omen: { color: '#2f8f8f', light: '#5cbcbc' },
    castle: { color: '#77695a', light: '#a59684' },
};

/** The types that colour a banner (Action gives none) */
function nonActionTypesOf(types: string[]): string[] {
    return types.filter(t => t !== 'action' && (EXTRA_TYPE_COLORS[t] || ['treasure', 'victory', 'attack', 'reaction', 'curse', 'duration', 'night'].includes(t)));
}

function getExpansionIcon(set: string): string {
    const icons: Record<string, string> = {
        base: '🏰',
        intrigue: '🎭',
        seaside: '🌊',
        prosperity: '💎',
        dark_ages: '⚔️',
        darkages: '⚔️',
        hinterlands: '🏔️',
        cornucopia: '🔨',
        cornucopia_guilds: '🔨',
        guilds: '🔨',
        adventures: '🗺️',
        empires: '🏛️',
        nocturne: '🌙',
        renaissance: '🎨',
        menagerie: '🦁',
        allies: '🤝',
        plunder: '💰',
        rising_sun: '🌅',
        alchemy: '📜'
    };
    const key = set.toLowerCase().replace(/[^a-z_]/g, '');
    return icons[key] || '📜';
}


/** French names of the card types (any missing one would show in English) */
export const TYPE_LABELS_FR: Record<string, string> = {
    treasure: 'Trésor',
    victory: 'Victoire',
    action: 'Action',
    attack: 'Attaque',
    reaction: 'Réaction',
    curse: 'Malédiction',
    duration: 'Durée',
    looter: 'Pillard',
    shelter: 'Abri',
    knight: 'Chevalier',
    ruins: 'Ruine',
    event: 'Événement',
    project: 'Projet',
    landmark: 'Jalon',
    way: 'Voie',
    trait: 'Trait',
    prophecy: 'Prophétie',
    night: 'Nuit',
    spirit: 'Esprit',
    reserve: 'Réserve',
    traveller: 'Voyageur',
    // All the other official types (any missing one would show in English)
    shadow: 'Ombre',
    omen: 'Présage',
    command: 'Ordre',
    loot: 'Butin',
    liaison: 'Liaison',
    ally: 'Allié',
    castle: 'Château',
    gathering: 'Rassemblement',
    heirloom: 'Héritage',
    fate: 'Destin',
    doom: 'Malheur',
    zombie: 'Zombie',
    boon: 'Bienfait',
    hex: 'Maléfice',
    state: 'État',
    artifact: 'Artefact',
    prize: 'Prix',
    reward: 'Récompense',
    augur: 'Augure',
    clash: 'Affrontement',
    fort: 'Fort',
    odyssey: 'Odyssée',
    townsfolk: 'Citadin',
    wizard: 'Magicien'
};

/** French name of one card type */
export const typeLabelFr = (t: string): string => TYPE_LABELS_FR[String(t).toLowerCase()] ?? String(t);

function getTypeBadge(types: CardType[], variant: 'full' | 'mini' | 'micro'): string {
    const badges = TYPE_LABELS_FR;

    if (variant === 'mini') {
        const displayTypes = types.filter(t => t !== 'action');
        // If empty (pure Action), return empty string or maybe nothing.
        // But user said: "Action" -> "" (don't show Action)
        // Note: badges are French translations.
        return displayTypes.map(t => badges[t] || t.charAt(0).toUpperCase() + t.slice(1)).join(' - ');
    }

    // Join all types for Full view
    // Filter out 'action' if other types exist (optional preference? Dominion usually shows "Action - Attack")
    // User requested "Action - Victory", so we keep all.
    // We map keys to French names.
    return types.map(t => badges[t] || t.charAt(0).toUpperCase() + t.slice(1)).join(' - ');
}

// ============================================================================
// Component
// ============================================================================

/** Where a tap shows a card big on a phone */
const ZOOM_ON_TAP = '.library-card-wrapper, .zone-12-play-area, .profile-piles, .side-supply-bar, .kingdom-modal-content, .reveal-group, .reveal-mode';

export const CardFrame: React.FC<CardFrameProps> = ({
    cardId,
    instanceId,
    variant = 'full',
    count,
    tokens,
    markers,
    selected = false,
    playable = false,
    isPurchasable = false,
    isSelectable = false,
    disabled = false,
    dimmed = false,
    onClick,
    showCost = true,
    showCount = true, // Kept single instance
    fitText = true,
    selectionVariant = 'blue',
    costOverride,
    tooltip,
    children,
    selectionIndex,
    owners,
    alive = false,
    film
}) => {
    const { hoveredCardId, setHovered, clearHovered, setZoomed } = useCardInspect();
    const { playSound } = useSound();
    const data = getCardData(cardId);
    const typeBadge = getTypeBadge(data.types || [data.type], variant);

    const isLandscape = ['event', 'project', 'landmark', 'way', 'trait', 'prophecy'].includes(data.type);
    const isProphecy = data.type === 'prophecy';

    // Dynamic Banner Color Logic for Multi-Type Cards
    const supportedStyles = ['treasure', 'victory', 'action', 'attack', 'reaction', 'curse', 'duration', 'night', 'event', 'project', 'landmark', 'way', 'trait', 'prophecy', ...Object.keys(EXTRA_TYPE_COLORS)];
    const getStyleType = (t: string) => supportedStyles.includes(t) ? t : 'action';

    const BANNER_COLORS: Record<string, string> = {
        treasure: '#daa520',
        victory: '#2e7d32',
        action: '#e0e0e0',
        attack: '#c62828',
        reaction: '#1565c0',
        curse: '#6a1b9a',
        duration: '#e67e22',
        night: '#15151b',
        event: '#95a5a6',    // Grey/Silver for events
        project: '#e74c3c',  // Reddish (or pink) for projects
        landmark: '#2ecc71', // Greenish for landmarks
        way: '#f1c40f',      // Yellow for ways
        trait: '#3498db',    // Blue for traits
        prophecy: '#f39c12', // Orange/Gold for prophecies
        ...Object.fromEntries(Object.entries(EXTRA_TYPE_COLORS).map(([k, v]) => [k, v.color])),
    };

    const rawTypes = data.types || [data.type]; // lowercase
    // Night cards: black banners, white text (easy to tell from plain Actions)
    const isNight = rawTypes.includes('night' as any);
    // Light banners (Fate, Reserve, Spirit…): dark text
    const coloured = nonActionTypesOf(rawTypes as string[]);
    const isLightBanner = !isNight && coloured.length > 0 && coloured.slice(0, 2).every(t => EXTRA_TYPE_COLORS[t]?.darkText);
    // Dark colour of its own (Doom, Shelter, Ruins, Shadow…): white text, even on an Action
    const isDarkBanner = !isNight && !isLightBanner && coloured.slice(0, 2).some(t => EXTRA_TYPE_COLORS[t] && !EXTRA_TYPE_COLORS[t].darkText);
    // Types that colour the banner (Looter, Knight… have no colour: they don't count)
    const nonActionTypes = nonActionTypesOf(rawTypes as string[]);

    // Determine Banner Style
    let bannerStyle = {};

    if (nonActionTypes.length > 1) {
        // Multi-types (diagonally split)
        const topBase = nonActionTypes[0];
        const bottomBase = nonActionTypes[1];
        const c1 = BANNER_COLORS[getStyleType(topBase)];
        const c2 = BANNER_COLORS[getStyleType(bottomBase)];
        bannerStyle = { background: `linear-gradient(135deg, ${c1} 50%, ${c2} 50%)` };
    } else {
        // Single type (standard gradient)
        const type = nonActionTypes.length > 0 ? nonActionTypes[0] : 'action';
        const extra = EXTRA_TYPE_COLORS[type as string];
        bannerStyle = extra
            ? { background: `linear-gradient(180deg, ${extra.light} 0%, ${extra.color} 100%)` }
            : { background: `var(--card-banner-${getStyleType(type)})` };
    }

    // List of cards that should be "Full Art" (no text box)
    const FULL_ART_CARDS = ['copper', 'silver', 'gold', 'platinum', 'estate', 'duchy', 'province', 'colony', 'curse'];
    const isBasic = FULL_ART_CARDS.includes(cardId);

    // Full Art applies to basic cards in ALL variants, or explicitly full-art cards in 'full' variant
    const isFullArt = isBasic || (variant === 'full' && (rawTypes.includes('event' as any) || rawTypes.includes('landmark' as any) || isProphecy));


    const value = variant === 'mini' || (variant === 'full' && isBasic) ? printedValue(CardRegistry.get(cardId)) : {};

    // Image loading state
    const [imageError, setImageError] = useState(false);
    const [pointed, setPointed] = useState(false);
    const lives = (alive || pointed) && !imageError && getPreferences().animations === 'full';
    const filmed = film && !imageError && hasFilm(cardId) && getPreferences().animations === 'full' ? film : undefined;
    const [extension, setExtension] = useState('jpg');

    useEffect(() => {
        setImageError(false);
        setExtension('jpg');
    }, [cardId]);

    // Fallback logic: if jpg fails, try png
    useEffect(() => {
        if (imageError && extension === 'jpg') {
            setImageError(false);
            setExtension('png');
        }
    }, [imageError, extension]);

    const imagePath = (data as any).image && extension === 'jpg' ? versionedImage((data as any).image) : cardImageUrl(cardId, extension as any);

    // Fix: Clear hover state if this component unmounts while being hovered
    useEffect(() => {
        return () => {
            if (hoveredCardId === cardId) {
                clearHovered();
            }
        };
    }, [cardId, hoveredCardId, clearHovered]);

    const handleMouseEnter = (e: React.MouseEvent) => {
        if (!disabled && !dimmed) {
            playSound('hover', 0.05);
        }
        setHovered(cardId, e.clientX, e.clientY, instanceId);
        if (variant === 'full' && !isPhone()) setPointed(true);
    };

    const handleMouseMove = (e: React.MouseEvent) => {
        setHovered(cardId, e.clientX, e.clientY, instanceId);
    };

    const handleMouseLeave = () => {
        clearHovered();
        setPointed(false);
    };

    const handleContextMenu = (e: React.MouseEvent) => {
        e.preventDefault();
        setZoomed(cardId);
    };

    const handleClick = (e: React.MouseEvent) => {
        // Phone: a tap on a card that does nothing shows it big
        if (!onClick && isPhone() && CardRegistry.get(cardId) && (e.currentTarget as HTMLElement).closest(ZOOM_ON_TAP)) {
            setZoomed(cardId);
            return;
        }
        if (!disabled && onClick) {
            playSound('click', 0.1);
            if (cardId === 'sentinel') { // Assuming cardDef.id refers to cardId
                e.stopPropagation();
            }
            onClick(e);
        }
    };

    const handleHoverStart = () => {
        if (!disabled && onClick) {
            playSound('hover', 0.05);
        }
    };

    const isEmpty = count === 0;
    const showDescription = variant === 'full' && data.text && !isFullArt;

    const hasCount = showCount && count !== undefined;

    // Dynamic text scaling for long names
    const getScaleClass = () => {
        const len = data.name.length;
        if (len > 16) return 'scale-xs';
        if (len > 13) return 'scale-sm';
        return '';
    };
    const scaleClass = getScaleClass();

    // Type line: starts at a fixed size and shrinks until it fits between the cost and the expansion icon
    const typeRef = useRef<HTMLSpanElement>(null);
    const typeBaseSize = variant === 'full' ? 10 : variant === 'mini' ? 9 : 7;
    useLayoutEffect(() => {
        const el = typeRef.current;
        if (!el) return;
        const fit = () => {
            el.style.fontSize = `${typeBaseSize}px`;
            el.style.letterSpacing = '';
            // Room left and right: exactly what the cost symbols and the expansion icon take
            const banner = el.parentElement as HTMLElement | null;
            const frame = el.closest('.card-frame') as HTMLElement | null;
            if (banner && frame) {
                const cost = frame.querySelector('.card-cost-container') as HTMLElement | null;
                const icon = banner.querySelector('.expansion-icon') as HTMLElement | null;
                const left = cost ? cost.offsetLeft + cost.offsetWidth + 3 : 6;
                const right = icon ? icon.offsetWidth + 6 : 6;
                // Same room on both sides keeps the text centred on the card when there is space for it
                const side = Math.max(left, right);
                const roomy = frame.offsetWidth - 2 * side > el.scrollWidth;
                banner.style.paddingLeft = `${roomy ? side : left}px`;
                banner.style.paddingRight = `${roomy ? side : right}px`;
            }
            let size = typeBaseSize;
            el.style.fontSize = `${size}px`;
            el.style.letterSpacing = '';
            if (!el.clientWidth) return;
            while (el.scrollWidth > el.clientWidth + 0.5 && size > 5) {
                size -= 0.5;
                el.style.fontSize = `${size}px`;
                if (size <= 7) el.style.letterSpacing = '-0.3px';
            }
        };
        fit();
        // Card font loading changes text width
        (document as any).fonts?.ready?.then(fit);
    }, [typeBadge, variant, typeBaseSize, showCost]);

    // Card text: shrinks until it fits in its box (never under the picture, never cut)
    const descRef = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        const box = descRef.current;
        const inner = box?.firstElementChild as HTMLElement | null;
        if (!box || !inner) return;
        const fit = () => {
            box.style.fontSize = fitText ? getFitFontSize(children?.toString() || data.text || '') : '';
            let size = parseFloat(getComputedStyle(box).fontSize) || 9.5;
            const room = box.clientHeight - 2;
            if (room <= 0) return;
            while (inner.offsetHeight > room && size > 5.5) {
                size -= 0.25;
                box.style.fontSize = `${size}px`;
            }
        };
        fit();
        (document as any).fonts?.ready?.then(fit);
    }, [cardId, variant, fitText, data.text, children]);

    const selectionClass = selected ? (selectionVariant === 'red' ? 'selected-red' : 'selected') : '';

    // Check if it's a card back (Deck or generic back)
    const isCardBack = cardId === 'Pioche' || cardId === 'back';
    const isEmptyPile = isEmpty && (cardId === 'Pioche' || cardId === 'Défausse' || cardId.startsWith('pile'));

    // Determine animation styles based on variant and state
    const isInteractive = onClick && !disabled && !dimmed;
    const motionProps: any = isInteractive ? {
        whileHover: { scale: variant === 'mini' ? 1.05 : 1.02, y: variant === 'full' ? -1 : 0 },
        whileTap: { scale: 0.95 },
        transition: { type: 'spring', stiffness: 400, damping: 25 }
    } : {};

    // Landscapes (Events, Landmarks, Projects, Ways, Traits, Prophecies): a horizontal card of their own.
    // Dark band on top (cost, name), the picture, then what the card does.
    if (isLandscape && !isCardBack) {
        const costValue = costOverride !== undefined ? costOverride : data.cost;
        const debt = (data as any).debtCost || 0;
        const size = variant === 'full' ? 'lg' : 'md';
        return (
            <motion.div
                className={`card-frame ls-card ${variant} ls-${data.type} ${selectionClass} ${isSelectable ? 'selectable' : ''} ${disabled ? 'disabled' : ''} ${dimmed ? 'card-dimmed' : ''} ${isProphecy && tokens?.['sun'] === 0 ? 'prophecy-fulfilled' : ''}`}
                data-card-id={cardId}
                title={tooltip}
                onClick={handleClick}
                onMouseEnter={handleMouseEnter}
                onMouseMove={handleMouseMove}
                onMouseLeave={handleMouseLeave}
                onContextMenu={handleContextMenu}
                onHoverStart={handleHoverStart}
                {...motionProps}
            >
                <div className="ls-art">
                    {!imageError ? (
                        <>
                            <img draggable={false} src={imagePath} alt={data.name} onError={() => setImageError(true)} />
                            {filmed ? <FilmArt cardId={cardId} play={filmed} /> : lives && <LivingArt cardId={cardId} />}
                        </>
                    ) : (
                        <div className="ls-art-placeholder"><Icone name="parchemin" /></div>
                    )}
                    {isProphecy && tokens && (tokens['sun'] ?? 0) > 0 && (
                        <div className="ls-sun"><SunSymbol value={tokens['sun']} size="lg" /></div>
                    )}
                    {owners && owners.length > 0 && (
                        <div className="ls-owners" title={`Acheté par : ${owners.map(o => o.name).join(', ')}`}>
                            {owners.map((o, i) => <span key={i} className="ls-owner" style={{ background: o.color }} title={o.name} />)}
                        </div>
                    )}
                    {!isProphecy && tokens && (tokens['vp'] ?? 0) > 0 && (
                        <div className="ls-vp" title={`${tokens['vp']} jeton${tokens['vp'] > 1 ? 's' : ''} PV sur cette carte`}><Icone name="medaille" />{tokens['vp']}</div>
                    )}
                </div>
                <div className="ls-header">
                    {showCost && !['landmark', 'trait', 'way', 'prophecy'].includes(data.type) && (
                        <div className="ls-cost">
                            {(costValue > 0 || debt === 0) && <Coin value={costValue} size={size} />}
                            {data.potionCost > 0 && <PotionSymbol size={size} />}
                            {debt > 0 && <DebtSymbol value={debt} size={size} />}
                        </div>
                    )}
                    <span className="ls-name">{data.name}</span>
                    <span className="ls-type">{typeBadge}</span>
                </div>
                {variant !== 'micro' && data.text && (
                    <div className={`ls-text ${data.text.length > 190 ? 'very-long' : data.text.length > 120 ? 'long' : ''}`}>{renderDescription(data.text)}</div>
                )}
                {(isPurchasable || isSelectable) && (
                    <div className={`purchasable-badge ls-buy ${isSelectable ? 'selectable-pulse' : ''}`} title={isSelectable ? 'Choisir' : 'Acheter'}>+</div>
                )}
                {selected && <div className="selection-indicator">✓</div>}
                {selectionIndex !== undefined && <div className="card-selection-index">{selectionIndex}</div>}
            </motion.div>
        );
    }

    return (
        <motion.div
            className={`card-frame ${variant} type-${data.type} ${isLandscape ? 'landscape' : ''} ${selectionClass} ${playable ? 'playable' : ''} ${isSelectable ? 'selectable' : ''} ${disabled ? 'disabled' : ''} ${dimmed ? 'card-dimmed' : ''} ${isEmpty ? 'empty' : ''} ${hasCount ? 'has-count' : ''} ${showCost ? 'has-cost' : ''} ${isCardBack ? 'card-back-frame' : ''} ${isEmptyPile ? 'empty-pile-outline' : ''} ${isFullArt ? 'is-full-art' : ''} ${isProphecy && tokens?.['sun'] === 0 ? 'prophecy-fulfilled' : ''}`}
            data-card-id={cardId}
            title={tooltip}
            onClick={handleClick}
            onMouseEnter={handleMouseEnter}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            onContextMenu={handleContextMenu}
            onHoverStart={handleHoverStart}
            {...motionProps}
        >
            {/* Top Banner OR Corner Badge for Backs */}
            {(!isCardBack && !isEmptyPile) ? (
                // Standard Card Banner
                <div className={`card-banner top-banner ${isNight ? 'night-banner' : ''} ${isLightBanner ? 'light-banner' : ''} ${isDarkBanner ? 'dark-banner' : ''}`} style={{ ...bannerStyle, ...(isLandscape ? { width: 'auto', alignSelf: 'center', borderRadius: '0 0 4px 4px', marginTop: 0 } : {}) }}>
                    {showCount && count !== undefined && (
                        <div key={count} className={`card-count-badge ${isEmpty ? 'empty' : ''}`}>
                            {count}
                        </div>
                    )}
                    <span className={`card-name ${scaleClass}`}>{data.name}</span>
                </div>
            ) : (
                // Card Back / Empty Pile: Just the count badge in corner (if not empty)
                showCount && count !== undefined && !isEmptyPile && (
                    <div className="card-count-badge" style={{ zIndex: 200 }}>
                        {count}
                    </div>
                )
            )}

            {/* Landscape: Type Badge (Top Right) */}
            {isLandscape && (
                <div className="landscape-type-badge" style={bannerStyle}>
                    {typeBadge}
                </div>
            )}

            {/* Image Area - MODIFIED for Mini/Micro adaptability */}
            {(variant !== 'mini' && variant !== 'micro' || isBasic || !isBasic) && (
                <div className={`card-image-area ${isCardBack ? 'is-card-back' : ''} ${isFullArt ? 'is-full-art' : ''} ${variant === 'mini' || variant === 'micro' ? 'mini-adaptive' : ''}`}>
                    {/* Empty Pile State */}
                    {isEmptyPile ? (
                        <div className="empty-pile-text">
                            {cardId === 'Pioche' ? 'Pioche' : (data.name || cardId)}
                        </div>
                    ) : (
                        <>
                            <>
                                {/* Image or Placeholder - Only show if NOT a card back */}
                                {!isCardBack ? (
                                    <div className="card-illustration-container" style={{ position: 'relative', height: '100%', width: '100%' }}>
                                        
                                        {!imageError ? (<>
                                            <img
                                                draggable={false}
                                                src={imagePath}
                                                alt={data.name}
                                                className="card-illustration"
                                                onError={() => setImageError(true)}
                                                style={(variant === 'mini' || variant === 'micro') ? { objectFit: 'cover', height: '100%' } : undefined}
                                            />
                                            {filmed ? <FilmArt cardId={cardId} play={filmed} /> : lives && <LivingArt cardId={cardId} />}
                                        </>
                                        ) : (
                                            <div className="card-image-placeholder">
                                                <span className="placeholder-icon">
                                                    {data.type === 'action' && withIcons('⚡')}
                                                    {data.type === 'treasure' && withIcons('💰')}
                                                    {data.type === 'victory' && withIcons('🏰')}
                                                    {data.type === 'reaction' && withIcons('🛡️')}
                                                    {data.type === 'duration' && withIcons('⏳')}
                                                    {data.type === 'attack' && withIcons('⚔️')}
                                                    {data.type === 'curse' && withIcons('💀')}
                                                    {isProphecy && withIcons('☀️')}
                                                    {['event', 'project', 'landmark', 'way'].includes(data.type) && withIcons('📜')}
                                                </span>
                                                <span className="placeholder-text">{data.name}</span>
                                            </div>
                                        )}

                                        {/* Sun Token Overlay for Prophecies */}
                                        {isProphecy && tokens && tokens['sun'] !== undefined && tokens['sun'] > 0 && (
                                            <div className="prophecy-sun-overlay">
                                                <SunSymbol value={tokens['sun']} size="lg" />
                                            </div>
                                        )}

                                        {/* The other full cards say it in their text */}
                                        {(value.coins || value.points) && (
                                            <div className="card-value">
                                                {value.coins && <span>+{value.coins}<Icone name="piece" /></span>}
                                                {value.points && <span className={value.points < 0 ? 'curse' : 'points'}>{value.points < 0 ? '−' : ''}{Math.abs(value.points)}<small>PV</small></span>}
                                            </div>
                                        )}

                                        {/* Debt / Embargo tokens on a pile, and players' tokens (Adventures) */}
                                        {!isProphecy && ((tokens?.['debt'] ?? 0) > 0 || (tokens?.['embargo'] ?? 0) > 0 || (markers?.length ?? 0) > 0) && (
                                            <div className="pile-marker-badges">
                                                {(tokens?.['debt'] ?? 0) > 0 && <span className="pile-marker debt" title={`${tokens!['debt']} Dette${(tokens!['debt']) > 1 ? 's' : ''} sur cette pile`}>▽{tokens!['debt']}</span>}
                                                {(tokens?.['embargo'] ?? 0) > 0 && <span className="pile-marker embargo" title={`${tokens!['embargo']} jeton${(tokens!['embargo']) > 1 ? 's' : ''} Embargo : une Malédiction par jeton à l'achat`}>☠{tokens!['embargo']}</span>}
                                                {(markers || []).map((m, i) => <span key={i} className="pile-marker" style={{ borderColor: m.color }} title={m.title || m.label}>{withIcons(m.label)}</span>)}
                                            </div>
                                        )}

                                        {/* VP Token Badge on Supply Piles (e.g. Farmer's Market) */}
                                        {!isProphecy && tokens && (tokens['vp'] ?? 0) > 0 && (
                                            <div className="pile-vp-token-badge" title={`${tokens['vp']} jeton${(tokens['vp']) > 1 ? 's' : ''} PV sur cette pile`}>
                                                <Icone name="medaille" />{tokens['vp']}
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <div className="card-back-pattern" />
                                )}
                            </>
                        </>
                    )}
                </div>
            )}

            {/* Description Text (full cards only) - Hide for backs */}
            {showDescription && !isCardBack && !isEmptyPile && (
                <div
                    ref={descRef}
                    className={`card-description ${fitText ? 'fit-text' : ''}`}
                    style={fitText ? { fontSize: getFitFontSize(children?.toString() || data.text || '') } : undefined}
                >
                    <div className="card-description-inner">{children ?? renderDescription(data.text || '')}</div>
                </div>
            )}

            {/* Bottom Banner - Hide for backs and Landscape cards */}
            {!isCardBack && !isEmptyPile && !isLandscape && (
                <div className={`card-banner bottom-banner ${variant === 'full' && data.set ? 'has-expansion-icon' : ''} ${isNight ? 'night-banner' : ''} ${isLightBanner ? 'light-banner' : ''} ${isDarkBanner ? 'dark-banner' : ''}`} style={bannerStyle}>
                    <span ref={typeRef} className="card-type card-type-fit">
                        {typeBadge}
                    </span>
                    {/* Expansion Icon */}
                    {variant === 'full' && data.set && (
                        <span className="expansion-icon" title={data.set}>
                            {withIcons(getExpansionIcon(data.set))}
                        </span>
                    )}
                    {(isPurchasable || isSelectable) && (
                        <div className={`purchasable-badge ${isSelectable ? 'selectable-pulse' : ''}`} title={isSelectable ? "Choisir" : "Acheter"}>+</div>
                    )}
                </div>
            )}

            {showCost && !isCardBack && !isEmptyPile && (
                <div className="card-cost-container">
                    {data.cost > 0 || ((data as any).debtCost || 0) === 0 ? (
                        <div className="card-cost-coin">
                            <Coin value={costOverride !== undefined ? costOverride : data.cost} size={(variant === 'mini' || variant === 'micro') ? 'md' : 'lg'} />
                        </div>
                    ) : null}
                    {data.potionCost > 0 && (
                        <div className="card-cost-potion">
                            <PotionSymbol size={(variant === 'mini' || variant === 'micro') ? 'md' : 'lg'} />
                        </div>
                    )}
                    {((data as any).debtCost || 0) > 0 && (
                        <div className="card-cost-debt">
                            <DebtSymbol value={(data as any).debtCost} size={(variant === 'mini' || variant === 'micro') ? 'md' : 'lg'} />
                        </div>
                    )}
                </div>
            )}


            {/* The gilded rim, over everything but the badges (medieval look only) */}
            {!isEmptyPile && <span className="card-rim" aria-hidden="true" />}

            {/* Selection Indicator */}
            {selected && (
                <div className="selection-indicator">✓</div>
            )}

            {/* Selection Index Badge */}
            {selectionIndex !== undefined && (
                <div className="card-selection-index">{selectionIndex}</div>
            )}
        </motion.div>
    );
};

// ============================================================================
// Card strip: a card shown as its name banner only (special piles under the Kingdom).
// Right-click shows the whole card.
// ============================================================================

const STRIP_STYLES = ['treasure', 'victory', 'action', 'attack', 'reaction', 'curse', 'duration', 'night', 'event', 'project', 'landmark', 'way', 'trait', 'prophecy', ...Object.keys(EXTRA_TYPE_COLORS)];
const STRIP_COLORS: Record<string, string> = {
    treasure: '#daa520', victory: '#2e7d32', action: '#e0e0e0', attack: '#c62828', reaction: '#1565c0',
    curse: '#6a1b9a', duration: '#e67e22', night: '#15151b', event: '#95a5a6', project: '#e74c3c', landmark: '#2ecc71',
    way: '#f1c40f', trait: '#3498db', prophecy: '#f39c12',
    ...Object.fromEntries(Object.entries(EXTRA_TYPE_COLORS).map(([k, v]) => [k, v.color])),
};

/** Banner colours of a card: its types that have a colour of their own (empty for a plain Action) */
function stripColourTypes(types: string[]): string[] {
    return types.filter(t => t !== 'action' && STRIP_STYLES.includes(t));
}

function stripBannerStyle(coloured: string[]): React.CSSProperties {
    if (coloured.length > 1) {
        return { background: `linear-gradient(135deg, ${STRIP_COLORS[coloured[0]]} 50%, ${STRIP_COLORS[coloured[1]]} 50%)` };
    }
    return { background: `var(--card-banner-${coloured[0] ?? 'action'})` };
}

export interface CardStripProps {
    cardId: string;
    /** Why this card is here (shown small, and as a tooltip) */
    label?: string;
    /** Card that put this one here (shown beside it on right-click) */
    sourceId?: string;
    count?: number;
    showCost?: boolean;
    costOverride?: number;
    isPurchasable?: boolean;
    isSelectable?: boolean;
    selected?: boolean;
    dimmed?: boolean;
    onClick?: (e: React.MouseEvent) => void;
}

export const CardStrip: React.FC<CardStripProps> = ({
    cardId, label, sourceId, count, showCost = true, costOverride, isPurchasable, isSelectable, selected, dimmed, onClick
}) => {
    const { setHovered, clearHovered, setZoomed } = useCardInspect();
    const data = getCardData(cardId);
    const types = (data.types || [data.type]) as string[];
    const coloured = stripColourTypes(types);
    // Light banners (plain Action, Treasure, Way, Event) need dark text
    const darkText = coloured.length === 0 || ['treasure', 'way', 'event'].includes(coloured[0]);
    const cost = costOverride !== undefined ? costOverride : data.cost;
    const debt = (data as any).debtCost || 0;
    const potion = (data as any).potionCost || 0;

    return (
        <div
            className={`card-strip ${isPurchasable ? 'purchasable' : ''} ${isSelectable ? 'selectable' : ''} ${selected ? 'selected' : ''} ${dimmed ? 'dimmed' : ''} ${onClick ? 'clickable' : ''}`}
            style={stripBannerStyle(coloured)}
            title={label ? `${data.name} — ${label} (clic droit pour voir la carte)` : `${data.name} (clic droit pour voir la carte)`}
            onClick={e => { if (onClick) onClick(e); else if (isPhone()) setZoomed(cardId, sourceId ? { cardId: sourceId, label } : undefined); }}
            onContextMenu={e => { e.preventDefault(); setZoomed(cardId, sourceId ? { cardId: sourceId, label } : undefined); }}
            onMouseEnter={e => setHovered(cardId, e.clientX, e.clientY)}
            onMouseMove={e => setHovered(cardId, e.clientX, e.clientY)}
            onMouseLeave={() => clearHovered()}
        >
            {showCost && (
                <span className="card-strip-cost">
                    {(cost > 0 || (!debt && !potion)) && <Coin value={cost} size="sm" />}
                    {debt > 0 && <DebtSymbol value={debt} size="sm" />}
                    {potion > 0 && <PotionSymbol size="sm" />}
                </span>
            )}
            <span className={`card-strip-name ${darkText ? 'dark' : ''}`}>
                {data.name}
                {label && <span className="card-strip-label">{label}</span>}
            </span>
            {count !== undefined && <span className="card-strip-count">{count}</span>}
        </div>
    );
};

/**
 * Allies and Prophecies: a thin banner under the Kingdom (picture, name, what it does), so that the other
 * landscapes keep two rows and the whole Supply can be shown bigger. Right-click (or tap) shows the card.
 */
export const LandscapeBanner: React.FC<{ cardId: string; tokens?: Record<string, number> }> = ({ cardId, tokens }) => {
    const { setHovered, clearHovered, setZoomed } = useCardInspect();
    const def = CardRegistry.get(cardId);
    if (!def) return null;
    const isProphecy = def.types.includes('PROPHECY' as any);
    const sun = tokens?.['sun'];
    return (
        <div
            className={`landscape-banner ${isProphecy ? 'is-prophecy' : 'is-ally'} ${isProphecy && sun === 0 ? 'prophecy-fulfilled' : ''}`}
            data-card-id={cardId}
            title={`${def.name} (clic droit pour voir la carte)`}
            onClick={() => { if (isPhone()) setZoomed(cardId); }}
            onContextMenu={e => { e.preventDefault(); setZoomed(cardId); }}
            onMouseEnter={e => setHovered(cardId, e.clientX, e.clientY)}
            onMouseMove={e => setHovered(cardId, e.clientX, e.clientY)}
            onMouseLeave={() => clearHovered()}
        >
            <span className="landscape-banner-art" style={{ backgroundImage: `url(${cardImageUrl(cardId)})` }} />
            <span className="landscape-banner-head">
                <span className="landscape-banner-name">{def.name}</span>
                <span className="landscape-banner-type">{isProphecy ? (sun === 0 ? 'Prophétie accomplie' : 'Prophétie') : 'Allié'}</span>
            </span>
            <span className="landscape-banner-text">{renderDescription((def as any).description || '')}</span>
            {isProphecy && sun !== undefined && sun > 0 && <span className="landscape-banner-sun"><SunSymbol value={sun} size="md" /></span>}
        </div>
    );
};
