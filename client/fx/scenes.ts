/** Where the game is played: the scenery behind the table and its ambience, from the expansions of the Kingdom */
import { CardRegistry } from '../../shared/cards';
import { getCardExpansion } from '../../shared/cards/expansions';
import type { Theme } from './themes';
import taverne from '../tables/taverne.jpg';
import port from '../tables/port.jpg';
import chateau from '../tables/chateau.jpg';
import foret from '../tables/foret.jpg';
import crypte from '../tables/crypte.jpg';
import jardin from '../tables/jardin.jpg';

export type Scene = 'taverne' | 'port' | 'chateau' | 'foret' | 'crypte' | 'jardin';

/** life: how the picture lives (fx/livingArt.ts) */
export const SCENES: Record<Scene, { name: string; image: string; life: Theme }> = {
    taverne: { name: 'Taverne', image: taverne, life: 'forge' },
    port: { name: 'Port', image: port, life: 'sea' },
    chateau: { name: 'Château', image: chateau, life: 'royal' },
    foret: { name: 'Forêt', image: foret, life: 'nature' },
    crypte: { name: 'Crypte', image: crypte, life: 'ghost' },
    jardin: { name: 'Jardin', image: jardin, life: 'nature' },
};

const OF_EXPANSION: Record<string, Scene> = {
    base: 'taverne', intrigue: 'taverne', guilds: 'taverne', promos: 'taverne',
    seaside: 'port', plunder: 'port', adventures: 'port',
    prosperity: 'chateau', empires: 'chateau', renaissance: 'chateau',
    hinterlands: 'foret', cornucopia: 'foret', menagerie: 'foret', allies: 'foret',
    dark_ages: 'crypte', nocturne: 'crypte', alchemy: 'crypte',
    rising_sun: 'jardin',
};
const EVERYWHERE = new Set(['copper', 'silver', 'gold', 'estate', 'duchy', 'province', 'curse', 'platinum', 'colony']);

/** The place most cards of the game come from (landscapes count too); the tavern when nothing stands out */
export function sceneFor(cardIds: string[]): Scene {
    const votes = new Map<Scene, number>();
    for (const id of new Set(cardIds)) {
        const def = !EVERYWHERE.has(id) && CardRegistry.get(id);
        const scene = def && OF_EXPANSION[getCardExpansion(def)];
        if (scene) votes.set(scene, (votes.get(scene) ?? 0) + 1);
    }
    let best: Scene = 'taverne', n = votes.get('taverne') ?? 0;
    for (const [s, k] of votes) if (k > n) { best = s; n = k; }
    return best;
}
