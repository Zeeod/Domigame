/**
 * What the current game contains (set by the board), and where a card comes from:
 * used by the zoomed card (right-click) to say "comes from…" for cards that are not plain
 * Kingdom piles (Black Market deck, Ruins, Spoils, Horses, Spirits, Loot…) or that carry a Trait.
 */
import { CardRegistry } from '../../shared/cards';

interface Catalog {
    supply: string[];
    landscapes: string[];
    nonSupply: string[];
    /** pile id -> Traits on it */
    traits: Record<string, string[]>;
}

let catalog: Catalog = { supply: [], landscapes: [], nonSupply: [], traits: {} };

export function setGameCatalog(next: Catalog): void {
    catalog = next;
}

export function clearGameCatalog(): void {
    catalog = { supply: [], landscapes: [], nonSupply: [], traits: {} };
}

const BASIC = new Set(['copper', 'silver', 'gold', 'platinum', 'estate', 'duchy', 'province', 'colony', 'curse', 'potion']);
const RUINS = new Set(['ruins', 'abandoned_mine', 'ruined_library', 'ruined_market', 'ruined_village', 'survivors']);
const PRIZES = new Set(['bag_of_gold', 'diadem', 'followers', 'princess', 'trusty_steed']);

/** The text a source card's definition must contain to give this card */
function needles(cardId: string): string[] {
    if (RUINS.has(cardId)) return ['"ruins"', 'RUINS'];
    if (PRIZES.has(cardId)) return ['"tournament"'];
    const def: any = CardRegistry.get(cardId);
    if ((def?.types || []).includes('LOOT')) return ['GAIN_LOOT', '"loot"'];
    return [`"${cardId}"`];
}

/** Cards of this game that explain why this card is here (empty when it is a plain pile) */
export function sourcesOf(cardId: string): { cardId: string; label: string }[] {
    if (!cardId || BASIC.has(cardId)) return [];
    const out: { cardId: string; label: string }[] = [];
    const add = (id: string, label: string) => { if (id !== cardId && !out.some(o => o.cardId === id)) out.push({ cardId: id, label }); };

    // A Trait on its pile
    for (const t of catalog.traits[cardId] || []) add(t, 'Trait sur cette pile');

    const inSupply = catalog.supply.includes(cardId);
    const isLandscape = catalog.landscapes.includes(cardId);
    if (inSupply || isLandscape) return out;

    // A card of the game that gives it (Spoils, Ruins, Horse, Wisp…)
    const game = [...catalog.supply, ...catalog.landscapes].filter(id => !BASIC.has(id));
    const keys = needles(cardId);
    for (const id of game) {
        const def: any = CardRegistry.get(id);
        if (!def) continue;
        const related = CardRegistry.getRelatedCardIds(id);
        const text = JSON.stringify(def);
        if (related.includes(cardId) || keys.some(k => text.includes(k))) add(id, 'Donne cette carte');
    }

    // Black Market deck: a Kingdom card that is not a pile of this game
    const def: any = CardRegistry.get(cardId);
    if (!out.length && catalog.supply.includes('black_market') && def && !catalog.nonSupply.includes(cardId)
        && (def.types || []).some((t: string) => t === 'ACTION' || t === 'TREASURE')) {
        add('black_market', 'Paquet du Marché noir');
    }
    return out.slice(0, 3);
}
