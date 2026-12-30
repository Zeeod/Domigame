/**
 * The little surprises hidden in the scenery and the interface: their names, and the ones this browser has found.
 * Nothing announces them; they change nothing in the game.
 */
import { useEffect, useState } from 'react';
import type { Scene } from '../fx/scenes';
import { safeStorage } from '../utils/safeStorage';

/** Where each is hidden, and the name it gets once found */
export const SURPRISES = {
    interface: {
        fanion: 'Le fanion qui tourne', guirlande: 'Toutes les couleurs', rose: 'La rose effeuillée', abeille: 'L’abeille',
        feuillage: 'Les feuilles qui tombent', etendard: 'L’étendard au vent', duel: 'Le choc des boucliers', lettrine: 'La lettre à deux faces',
        escargot: 'L’escargot des marges', papillon: 'Le papillon', ruban: 'Le ruban tiré', bourse: 'La bourse secouée', formule: 'Le mot magique',
    },
    taverne: { chopes: 'Santé !', souris: 'La souris de la taverne', salamandre: 'La salamandre' },
    forge: { outils: 'Le carillon des outils', etincelle: 'L’étincelle perdue', soufflet: 'Le grand soufflet' },
    bibliotheque: { livre: 'Le livre qui s’échappe', chat: 'Le chat du copiste', copiste: 'Le fantôme du copiste' },
    chateau: { rosace: 'La rosace', piece: 'La pièce oubliée', roi: 'Vive le roi !' },
    crypte: { chauves_souris: 'Les chauves-souris', on_frappe: 'On a frappé', yeux: 'Les yeux dans le noir' },
    port: { mouettes: 'Les mouettes', poisson: 'Le poisson sauteur', vague: 'La grosse vague' },
    navire: { vent: 'Le vent se lève', roulis: 'Le coup de roulis', terre: 'Terre en vue !' },
    marche: { pigeons: 'Les pigeons', pave: 'Le pavé qui sonne creux', cloche: 'La cloche de midi' },
    remparts: { faucon: 'Le faucon', echo: 'L’écho', signal: 'Le signal' },
    campement: { etoile: 'L’étoile filante', rodeur: 'Le rôdeur', veillee: 'Les histoires du soir' },
    foret: { hibou: 'Le hibou', grenouille: 'La grenouille', lucioles: 'Les lucioles' },
    jardin: { petales: 'La pluie de pétales', carpe: 'La carpe', soie: 'Le papillon de soie' },
    village: {
        oeuf_or: 'L’œuf d’or', baignade: 'Le plongeon', couronne: 'Roi d’un jour', serpent: 'Le monstre du lac', dragon: 'Le dragon de passage', moulin: 'Le moulin emballé',
        voeu: 'Le vœu exaucé', fantome: 'Le fantôme du donjon', epouvantail: 'L’épouvantail danse', taupe: 'La taupe au chapeau', tresor: 'Le trésor sous l’arbre', sirene: 'La sirène', fees: 'La ronde des fées',
        voleur: 'Au voleur !', serenade: 'La sérénade', chat_souris: 'Le chat et la souris', exorcisme: 'Va hanter ailleurs', recette: 'La mauvaise recette', course: 'La grande course',
    },
} as const satisfies Record<'interface' | 'village' | Scene, Record<string, string>>;

export const NAMES: Record<string, string> = Object.assign({}, ...Object.values(SURPRISES));
export const TOTAL = Object.keys(NAMES).length;

const KEY = 'dominion_surprises';
const listeners = new Set<(id?: string) => void>();

export function found(): string[] {
    try {
        const saved = JSON.parse(safeStorage.get(KEY) || '[]');
        return Array.isArray(saved) ? [...new Set(saved.filter(id => typeof id === 'string' && Object.hasOwn(NAMES, id)))] : [];
    } catch { return []; }
}

/** True the first time only */
export function find(id: string): boolean {
    const known = found();
    if (!Object.hasOwn(NAMES, id) || known.includes(id)) return false;
    safeStorage.set(KEY, JSON.stringify([...known, id]));
    listeners.forEach(l => l(id));
    return true;
}

export function onFound(l: (id?: string) => void): () => void {
    listeners.add(l);
    return () => { listeners.delete(l); };
}

export function useFound(): string[] {
    const [list, setList] = useState(found);
    useEffect(() => onFound(() => setList(found())), []);
    return list;
}
