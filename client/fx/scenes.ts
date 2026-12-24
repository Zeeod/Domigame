/** Where the game is played: the scenery behind the table and its ambience, drawn by lot for each game or from its expansions */
import { CardRegistry } from '../../shared/cards';
import { getCardExpansion } from '../../shared/cards/expansions';
import type { SceneLife, SceneLight, SceneSource } from './sceneStage';

export type Scene = 'taverne' | 'forge' | 'bibliotheque' | 'chateau' | 'crypte' | 'port' | 'navire' | 'marche'
    | 'remparts' | 'campement' | 'foret' | 'jardin';

interface Place {
    name: string;
    /** Under a roof: neither rain nor snow */
    inside?: boolean;
    /** The recorded ambience it is heard with */
    sound: 'taverne' | 'port' | 'chateau' | 'foret' | 'crypte' | 'jardin';
    life: SceneLife;
    /** Its flames, at their place in the painting */
    lights?: SceneLight[];
    /** Its waters, outlined in the painting */
    water?: number[][];
}

const fire = (x: number, y: number, size: number): SceneLight => ({ x, y, size, big: true });
const candle = (x: number, y: number, size = 0.02): SceneLight => ({ x, y, size, big: false });

const PLACES: Record<Scene, Place> = {
    taverne: { name: 'Taverne', inside: true, sound: 'taverne', life: { dust: 0.8, embers: 0.8 }, lights: [fire(0.524, 0.575, 0.115), candle(0.329, 0.207, 0.011), candle(0.358, 0.177, 0.026), candle(0.375, 0.203, 0.026), candle(0.397, 0.238, 0.026), candle(0.62, 0.243, 0.026), candle(0.657, 0.272, 0.026), candle(0.69, 0.234, 0.026), candle(0.717, 0.19, 0.026), candle(0.922, 0.522, 0.011)] },
    forge: { name: 'Forge', inside: true, sound: 'taverne', life: { dust: 0.6, embers: 1, mist: 0.15 }, lights: [fire(0.585, 0.725, 0.065), fire(0.826, 0.61, 0.022)] },
    bibliotheque: { name: 'Bibliothèque', inside: true, sound: 'chateau', life: { dust: 1, rays: 0.7 }, lights: [candle(0.465, 0.559, 0.013), candle(0.477, 0.564, 0.013), candle(0.487, 0.566, 0.016), candle(0.527, 0.576, 0.023), candle(0.607, 0.584, 0.025), candle(0.622, 0.578, 0.016), candle(0.643, 0.564, 0.016), candle(0.688, 0.567, 0.015)] },
    chateau: { name: 'Château', inside: true, sound: 'chateau', life: { dust: 0.8, rays: 0.7, embers: 0.5 }, lights: [fire(0.4125, 0.585, 0.035), fire(0.608, 0.58, 0.038)] },
    crypte: { name: 'Crypte', inside: true, sound: 'crypte', life: { mist: 0.75, dust: 0.3 }, lights: [candle(0.283, 0.766, 0.011), candle(0.343, 0.746, 0.018), candle(0.356, 0.804, 0.014), candle(0.38, 0.726, 0.017), candle(0.393, 0.779, 0.026), candle(0.488, 0.948, 0.019), candle(0.515, 0.911, 0.026), candle(0.616, 0.711, 0.026), candle(0.634, 0.725, 0.011)] },
    port: { name: 'Port', sound: 'port', life: { mist: 0.2 }, water: [[0, 0.716, 0.204, 0.66, 0.237, 0.627, 0.398, 0.584, 0.493, 0.6, 0.531, 0.575, 0.72, 0.531, 0.815, 0.531, 0.844, 0.6, 0.891, 0.643, 0.934, 0.71, 0.981, 0.738, 0.953, 0.879, 0.934, 1, 0, 1]] },
    navire: { name: 'Navire', sound: 'port', life: { mist: 0.15 }, water: [[0, 0.604, 0.417, 0.604, 0.303, 0.65, 0.057, 0.692, 0, 0.705], [0.607, 0.604, 1, 0.604, 1, 0.716, 0.91, 0.693, 0.701, 0.63]] },
    marche: { name: 'Marché', sound: 'taverne', life: { mist: 0.15, dust: 0.3 } },
    remparts: { name: 'Remparts', sound: 'foret', life: { mist: 0.35, embers: 0.7 }, lights: [fire(0.548, 0.705, 0.085)], water: [[0.455, 0.318, 0.502, 0.34, 0.578, 0.362, 0.474, 0.406, 0.37, 0.481, 0.237, 0.584, 0.043, 0.65, 0, 0.672, 0, 0.617, 0.284, 0.439, 0.474, 0.373, 0.493, 0.352]] },
    campement: { name: 'Campement', sound: 'foret', life: { embers: 1, mist: 0.25 }, lights: [fire(0.5865, 0.71, 0.085), candle(0.195, 0.651, 0.013), candle(0.289, 0.609, 0.019), candle(0.4, 0.601, 0.012), candle(0.542, 0.594, 0.021), candle(0.631, 0.592, 0.013), candle(0.891, 0.604, 0.011)] },
    foret: { name: 'Forêt', sound: 'foret', life: { mist: 0.4, rays: 0.6, dust: 0.6 }, water: [[0.356, 0.711, 0.438, 0.711, 0.412, 0.777, 0.463, 0.821, 0.625, 0.875, 0.8, 0.886, 0.8, 1, 0, 1, 0, 0.941, 0.113, 0.875, 0.25, 0.842, 0.35, 0.788]] },
    jardin: { name: 'Jardin', sound: 'jardin', life: { mist: 0.35 }, water: [[0, 0.93, 0.138, 0.81, 0.3, 0.722, 0.463, 0.722, 0.463, 0.661, 0.637, 0.661, 0.637, 0.711, 0.7, 0.766, 0.85, 0.821, 0.863, 0.919, 0.95, 0.963, 1, 1, 0, 1]] },
};

/** The paintings (tools/art/scene.py): a place is offered as soon as its picture is there */
const files = import.meta.glob('../tables/*.{jpg,mp4}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const file = (name: string): string | undefined => files[`../tables/${name}`];

export const SCENES = Object.fromEntries((Object.entries(PLACES) as [Scene, Place][])
    .filter(([id]) => file(`${id}.jpg`))
    .map(([id, p]) => [id, {
        ...p, image: file(`${id}.jpg`)!, fire: file('feu.mp4'),
    }])) as Record<Scene, Place & SceneSource>;

/** The castle of the home page */
export const HOME: SceneSource = {
    image: file('accueil.jpg')!,
    life: { mist: 0.2, rays: 0.25 },
    water: [[0, 0.62, 0.15, 0.625, 0.155, 0.655, 0.295, 0.662, 0.42, 0.662, 0.563, 0.685, 0.775, 0.697, 0.853, 0.712, 1, 0.724, 1, 1, 0.115, 1, 0.1, 0.84, 0.06, 0.79, 0, 0.8]],
    sky: [[-0.1, -0.1, -0.1, 0.21, 0.05, 0.22, 0.1, 0.18, 0.14, 0.19, 0.2, 0.27, 0.26, 0.31, 0.31, 0.29, 0.38, 0.29, 0.42, 0.25, 0.45, 0.18, 0.47, 0.18, 0.5, 0.14, 0.54, 0.12, 0.56, 0.05, 0.59, 0.05, 0.6, 0.15, 0.63, 0.19, 0.66, 0.22, 0.69, 0.24, 0.72, 0.26, 0.78, 0.31, 0.83, 0.31, 0.9, 0.3, 0.95, 0.25, 1.1, 0.19, 1.1, -0.1]],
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

/** Drawn by lot: the same place for everyone at the table, another one for the next game */
export function randomScene(draw: number): Scene {
    const all = Object.keys(SCENES) as Scene[];
    return all[Math.abs(draw) % all.length];
}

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
