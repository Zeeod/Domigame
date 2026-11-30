import { PublicGameState } from '../../shared/types/SerializedState';
import { CardRegistry } from '../../shared/cards';
import { CardDefinition } from '../../shared/types/CardDefinition';

export interface KingdomEntry {
    card: CardDefinition;
    /** How many there are (piles made of several different cards) */
    copies?: number;
    /** Why this card is here */
    note?: string;
}

export interface KingdomCardGroup {
    title: string;
    /** Tab of the overview */
    page: KingdomPage;
    cards: KingdomEntry[];
}

export type KingdomPage = 'Royaume' | 'Piles à plusieurs cartes' | 'Hors Réserve' | 'Bienfaits et Maléfices' | 'Marché noir';

const BASIC = ['copper', 'silver', 'gold', 'platinum', 'potion', 'estate', 'duchy', 'province', 'colony', 'curse'];
const SHELTERS = ['hovel', 'necropolis', 'overgrown_estate'];
const STATES = ['deluded', 'envious', 'lost_in_the_woods', 'miserable', 'twice_miserable'];
const PRIZES = ['bag_of_gold', 'diadem', 'followers', 'princess', 'trusty_steed'];
const ARTIFACTS: Record<string, string[]> = {
    flag_bearer: ['flag'],
    border_guard: ['lantern', 'horn'],
    swashbuckler: ['treasure_chest'],
    treasurer: ['key'],
};

const def = (id: string): CardDefinition | undefined => CardRegistry.get(id);
const has = (id: string, type: string) => !!def(id)?.types?.includes(type as any);

/** The different cards of a pile (Castles, Knights, split piles, Ruins, Loot…) from top to bottom, with their number */
export function cardsOfPile(pileId: string): KingdomEntry[] {
    const pile = def(pileId)?.mixedPile;
    if (!pile?.cards?.length) return [];
    const copies = new Map<string, number>();
    for (const id of pile.cards) copies.set(id, (copies.get(id) || 0) + 1);
    const shuffled = pile.type === 'SHUFFLED';
    const out: KingdomEntry[] = [];
    copies.forEach((n, id) => { const card = def(id); if (card) out.push({ card, copies: !shuffled && n > 1 ? n : undefined }); });
    if (shuffled) return sortEntries(out);
    // The last card of the list is the top of the pile
    return out.reverse();
}

function sortEntries(list: KingdomEntry[]): KingdomEntry[] {
    const key = (c: CardDefinition) => (typeof c.cost === 'number' ? c.cost : 0) + (c.debtCost ?? 0);
    return [...list].sort((a, b) => key(a.card) - key(b.card) || a.card.name.localeCompare(b.card.name, 'fr'));
}

/**
 * Every card of the current game, whatever its type or where it is: nothing a player may meet is left out
 * (Kingdom Victories and Treasures, the cards inside mixed piles, piles outside the Supply, cards of the other cards…).
 */
export class KingdomHelper {
    static getAllGameCards(state: PublicGameState): KingdomCardGroup[] {
        const groups: KingdomCardGroup[] = [];
        const shown = new Set<string>();
        const add = (page: KingdomPage, title: string, entries: KingdomEntry[]) => {
            const fresh = entries.filter(e => !shown.has(e.card.id));
            fresh.forEach(e => shown.add(e.card.id));
            if (fresh.length) groups.push({ page, title, cards: fresh });
        };
        const entries = (ids: string[], note?: string): KingdomEntry[] =>
            [...new Set(ids)].map(def).filter((c): c is CardDefinition => !!c).map(card => ({ card, note }));

        const supplyIds = Object.keys(state.supply || {});
        const nonSupplyIds = Object.keys(state.nonSupply || {});
        const landscapes = state.landscapes || [];
        const extra = new Map((state.extraPiles || []).map(p => [p.cardId, p.label] as [string, string]));
        const isMixed = (id: string) => !!def(id)?.mixedPile;

        // 1. The Kingdom
        add('Royaume', 'Réserve', sortEntries(entries(supplyIds.filter(id => !BASIC.includes(id) && !isMixed(id) && !extra.has(id)))));
        for (const id of supplyIds) if (isMixed(id)) add('Piles à plusieurs cartes', def(id)!.name + (def(id)!.mixedPile!.type === 'SHUFFLED' ? ' (mélangés)' : ' (du dessus au dessous)'), cardsOfPile(id));
        extra.forEach((label, id) => { if (!isMixed(id)) add('Royaume', 'Piles ajoutées', entries([id], label)); });
        add('Royaume', 'Paysages', sortEntries(entries(landscapes)));
        add('Royaume', 'Cartes de base', sortEntries(entries(supplyIds.filter(id => BASIC.includes(id)))));

        // 2. Outside the Supply
        for (const id of nonSupplyIds) if (isMixed(id)) add('Hors Réserve', def(id)!.name, cardsOfPile(id));
        add('Hors Réserve', 'Piles hors Réserve', sortEntries(entries(nonSupplyIds.filter(id => !isMixed(id)))));
        // (a Boon set aside by the Druid is also listed with the Boons)
        const aside: KingdomEntry[] = [];
        for (const a of state.setAsideForGame || []) aside.push(...entries([a.cardId], a.label));
        if (aside.length) groups.push({ page: 'Hors Réserve', title: 'Mises de côté', cards: aside });
        if (state.usesShelters) add('Hors Réserve', 'Refuges', entries(SHELTERS));

        // 3. Cards that come with another card (Heirlooms, Spirits, Travellers, Zombies, Artifacts, States…)
        const game = [...supplyIds, ...nonSupplyIds, ...landscapes];
        const all = [...game, ...supplyIds.flatMap(id => cardsOfPile(id).map(e => e.card.id))];
        const related: string[] = [];
        const queue = [...all];
        const seen = new Set(queue);
        while (queue.length) {
            for (const r of CardRegistry.getRelatedCardIds(queue.pop()!)) if (!seen.has(r)) { seen.add(r); related.push(r); queue.push(r); }
        }
        add('Hors Réserve', 'Héritages', sortEntries(entries(related.filter(id => has(id, 'HEIRLOOM')))));
        if (all.includes('tournament')) add('Hors Réserve', 'Prix', entries(PRIZES));
        add('Hors Réserve', 'Cartes liées', sortEntries(entries(related)));
        add('Hors Réserve', 'Artefacts', entries(all.flatMap(id => ARTIFACTS[id] || [])));

        // 4. Boons, Hexes, States
        const fate = all.some(id => has(id, 'FATE')), doom = all.some(id => has(id, 'DOOM'));
        const ofType = (t: string) => Object.values((CardRegistry as any).getAll() as Record<string, CardDefinition>).filter(c => c.types?.includes(t as any)).map(c => c.id);
        if (fate) add('Bienfaits et Maléfices', 'Bienfaits', entries(ofType('BOON')));
        if (doom) add('Bienfaits et Maléfices', 'Maléfices', entries(ofType('HEX')));
        if (doom) add('Bienfaits et Maléfices', 'États', entries(STATES));
        else if (all.includes('fool')) add('Bienfaits et Maléfices', 'États', entries(['lost_in_the_woods']));

        // 5. Black Market deck (its content is known, not its order)
        add('Marché noir', 'Paquet du Marché noir', sortEntries(entries(state.blackMarketCards || [])));
        return groups;
    }
}
