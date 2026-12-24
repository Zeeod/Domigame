/** Coats of arms: what they are made of. Drawn by client/components/Blason.tsx */
export interface Blason { partition: string; c1: string; c2: string; symbol: string; metal: string; ornament: string }

/** The colours of heraldry */
export const TINCTURES: Record<string, { name: string; hex: string }> = {
    or: { name: 'Or', hex: '#e3b23c' }, argent: { name: 'Argent', hex: '#e9e6dc' }, gueules: { name: 'Gueules (rouge)', hex: '#b3202c' },
    azur: { name: 'Azur (bleu)', hex: '#1f4e9c' }, sinople: { name: 'Sinople (vert)', hex: '#1d7a46' }, sable: { name: 'Sable (noir)', hex: '#22201f' },
    pourpre: { name: 'Pourpre', hex: '#6d2f7e' }, orange: { name: 'Orangé', hex: '#cf6a1e' },
};
export const PARTITIONS: Record<string, string> = {
    plain: 'Plein', parti: 'Parti', coupe: 'Coupé', ecartele: 'Écartelé', tranche: 'Tranché', bande: 'Bande', fasce: 'Fasce', pal: 'Pal',
    chevron: 'Chevron', croix: 'Croix', bordure: 'Bordure', echiquete: 'Échiqueté',
};
export const SYMBOLS: Record<string, string> = {
    lys: 'Fleur de lys', etoile: 'Étoile', tour: 'Tour', couronne: 'Couronne', epee: 'Épée', cle: 'Clé', coeur: 'Cœur', ancre: 'Ancre',
    arbre: 'Arbre', croissant: 'Croissant', soleil: 'Soleil', poisson: 'Poisson', hache: 'Hache', coupe: 'Coupe', rose: 'Rose', corbeau: 'Corbeau',
};
/** Earned with the small feats (shared/exploits.ts): how many different ones it takes */
export const ORNAMENTS: Record<string, { name: string; feats: number }> = {
    aucun: { name: 'Aucun', feats: 0 }, ruban: { name: 'Listel', feats: 1 }, lauriers: { name: 'Lauriers', feats: 3 },
    couronne: { name: 'Couronne', feats: 5 }, epees: { name: 'Épées croisées', feats: 8 }, gloire: { name: 'Gloire d’or', feats: 11 },
};

const pick = (o: object, v: unknown): string | undefined => (typeof v === 'string' && Object.prototype.hasOwnProperty.call(o, v) ? v : undefined);

/** The coat of arms asked for, if it exists and has been earned */
export function readBlason(raw: any, feats: number): Blason | null {
    const partition = pick(PARTITIONS, raw?.partition), c1 = pick(TINCTURES, raw?.c1), c2 = pick(TINCTURES, raw?.c2);
    const symbol = pick(SYMBOLS, raw?.symbol), metal = pick(TINCTURES, raw?.metal), ornament = pick(ORNAMENTS, raw?.ornament);
    if (!partition || !c1 || !c2 || !symbol || !metal || !ornament || ORNAMENTS[ornament].feats > feats) return null;
    return { partition, c1, c2, symbol, metal, ornament };
}

/** The one given to those who have not chosen (and to the bots): always the same for a name */
export function blasonFor(name: string): Blason {
    let h = 2166136261;
    for (const c of name) h = Math.imul(h ^ c.codePointAt(0)!, 16777619) >>> 0;
    const next = (n: number) => { h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; h ^= h >>> 13; h >>>= 0; return h % n; };
    // Rule of the heralds: a metal on a colour
    const colours = ['gueules', 'azur', 'sinople', 'sable', 'pourpre'];
    const c1 = colours[next(colours.length)], others = colours.filter(c => c !== c1);
    const keys = Object.keys(PARTITIONS).filter(p => p !== 'echiquete');
    const symbols = Object.keys(SYMBOLS);
    return { partition: keys[next(keys.length)], c1, c2: others[next(others.length)], symbol: symbols[next(symbols.length)], metal: next(2) ? 'or' : 'argent', ornament: 'aucun' };
}
