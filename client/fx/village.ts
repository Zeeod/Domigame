/** What stands in the little Kingdom behind the table: from the cards a player owns to its buildings */
import { CardRegistry } from '../../shared/cards';
import { themeFor, type Theme } from './themes';

export interface Village {
    houses: number; farms: number; manor: number; castle: number; mill: number; market: number; forge: number; church: number;
    tower: number; stable: number; harbour: number; camp: number; mine: number; graves: number; camp_fires: number;
}
const OF_THEME: Partial<Record<Theme, keyof Village>> = {
    forge: 'forge', steel: 'camp', siege: 'camp', fire: 'camp_fires', sea: 'harbour', ride: 'stable', nature: 'mill', village: 'market', festive: 'market',
    stone: 'mine', scholar: 'church', holy: 'church', dark: 'tower', magic: 'tower', brew: 'tower', ghost: 'graves',
};
const BASICS = new Set(['copper', 'silver', 'gold', 'platinum', 'potion', 'estate', 'duchy', 'province', 'colony', 'curse', 'hovel', 'necropolis', 'overgrown_estate']);

export function villageOf(owned: Record<string, number>): Village {
    const v: Village = { houses: 0, farms: 0, manor: 0, castle: 0, mill: 0, market: 0, forge: 0, church: 0, tower: 0, stable: 0, harbour: 0, camp: 0, mine: 0, graves: 0, camp_fires: 0 };
    let bought = 0;
    for (const [id, n] of Object.entries(owned)) {
        if (BASICS.has(id) || !CardRegistry.get(id)) continue;
        bought += n;
        const b = OF_THEME[themeFor(id)];
        if (b) v[b] += n;
    }
    v.farms = owned.estate ?? 0;
    v.manor = owned.duchy ?? 0;
    v.castle = (owned.province ?? 0) + (owned.colony ?? 0) * 2;
    v.graves += owned.curse ?? 0;
    // Money brings people too
    v.houses = 1 + Math.floor((bought + (owned.silver ?? 0) * 0.5 + (owned.gold ?? 0)) / 2);
    return v;
}
