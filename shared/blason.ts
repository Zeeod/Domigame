/** Coats of arms: what they are made of. Drawn by client/components/Blason.tsx */
export interface Blason { partition: string; c1: string; c2: string; symbol: string; metal: string; ornament: string; /** Since the richer workshop; absent: the first of each list */ shape?: string; layout?: string; rim?: string; finish?: string }

/** The colours of heraldry */
export const TINCTURES: Record<string, { name: string; hex: string }> = {
    or: { name: 'Or', hex: '#e3b23c' }, argent: { name: 'Argent', hex: '#e9e6dc' }, gueules: { name: 'Gueules (rouge)', hex: '#b3202c' },
    azur: { name: 'Azur (bleu)', hex: '#1f4e9c' }, sinople: { name: 'Sinople (vert)', hex: '#1d7a46' }, sable: { name: 'Sable (noir)', hex: '#22201f' },
    pourpre: { name: 'Pourpre', hex: '#6d2f7e' }, orange: { name: 'Orangé', hex: '#cf6a1e' },
    nuit: { name: 'Bleu nuit', hex: '#1b2747' }, ciel: { name: 'Bleu ciel', hex: '#7fb2d6' }, sarcelle: { name: 'Sarcelle', hex: '#1f6e73' }, mousse: { name: 'Mousse', hex: '#6f7f3a' },
    bordeaux: { name: 'Bordeaux', hex: '#6b1a2b' }, rose: { name: 'Rose', hex: '#d08a9b' }, lilas: { name: 'Lilas', hex: '#9a86c0' }, brun: { name: 'Brun', hex: '#6a4a30' }, acier: { name: 'Acier', hex: '#7c8794' },
};
export const PARTITIONS: Record<string, string> = {
    plain: 'Plein', parti: 'Parti', coupe: 'Coupé', ecartele: 'Écartelé', tranche: 'Tranché', bande: 'Bande', fasce: 'Fasce', pal: 'Pal',
    chevron: 'Chevron', croix: 'Croix', bordure: 'Bordure', echiquete: 'Échiqueté',
    taille: 'Taillé', barre: 'Barre', sautoir: 'Sautoir', chef: 'Chef', pile: 'Pointe', fasces: 'Rayures couchées', pals: 'Rayures debout', bandes: 'Rayures penchées', gironne: 'Gironné', losange: 'Losangé', ondes: 'Ondé', creneaux: 'Crénelé',
};
export const SYMBOLS: Record<string, string> = {
    lys: 'Fleur de lys', etoile: 'Étoile', tour: 'Tour', couronne: 'Couronne', epee: 'Épée', cle: 'Clé', coeur: 'Cœur', ancre: 'Ancre',
    arbre: 'Arbre', croissant: 'Croissant', soleil: 'Soleil', poisson: 'Poisson', hache: 'Hache', coupe: 'Coupe', rose: 'Rose', corbeau: 'Corbeau',
    flamme: 'Flamme', trefle: 'Trèfle', marteau: 'Marteau', fleche: 'Flèches', eclair: 'Éclair', montagne: 'Montagnes', patte: 'Croix pattée', chat: 'Chat', cloche: 'Cloche', livre: 'Livre', champignon: 'Champignon', crane: 'Crâne',
    goutte: 'Goutte', plume: 'Plume', trident: 'Trident', noeud: 'Anneaux', oeil: 'Œil', sablier: 'Sablier',
};
export const SHAPES: Record<string, string> = { ecu: 'Écu', pointu: 'Pointu', carre: 'Carré', rond: 'Rond', ovale: 'Ovale', losange: 'Losange', tournoi: 'De tournoi', echancre: 'Échancré' };
/** How many times the symbol is there */
export const LAYOUTS: Record<string, string> = { un: 'Un seul', grand: 'Grand', deux: 'Deux', trois: 'Trois', quatre: 'Aux quatre coins', seme: 'Semé' };
export const RIMS: Record<string, { name: string; hex: string }> = { or: { name: 'Or', hex: '#d3a84a' }, argent: { name: 'Argent', hex: '#cfd4d8' }, bronze: { name: 'Bronze', hex: '#a5713f' }, fer: { name: 'Fer', hex: '#6d747c' }, noir: { name: 'Noir', hex: '#3a3431' } };
export const FINISHES: Record<string, string> = { satin: 'Satiné', mat: 'Mat', bombe: 'Bombé', damas: 'Damassé' };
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
    const more = { shape: pick(SHAPES, raw.shape ?? 'ecu'), layout: pick(LAYOUTS, raw.layout ?? 'un'), rim: pick(RIMS, raw.rim ?? 'or'), finish: pick(FINISHES, raw.finish ?? 'satin') };
    if (!more.shape || !more.layout || !more.rim || !more.finish) return null;
    // Only what differs from the first of each list: those chosen before stay as they were
    const usual: Record<string, string> = { shape: 'ecu', layout: 'un', rim: 'or', finish: 'satin' };
    return { partition, c1, c2, symbol, metal, ornament, ...Object.fromEntries(Object.entries(more).filter(([k, v]) => v !== usual[k])) };
}

/** The one given to those who have not chosen (and to the bots): always the same for a name */
export function blasonFor(name: string): Blason {
    let h = 2166136261;
    for (const c of name) h = Math.imul(h ^ c.codePointAt(0)!, 16777619) >>> 0;
    const next = (n: number) => { h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; h ^= h >>> 13; h >>>= 0; return h % n; };
    // Rule of the heralds: a metal on a colour
    const colours = ['gueules', 'azur', 'sinople', 'sable', 'pourpre'];
    const c1 = colours[next(colours.length)], others = colours.filter(c => c !== c1);
    // The first ones only: whatever is added to the lists, nobody's arms change
    const keys = Object.keys(PARTITIONS).slice(0, 11), symbols = Object.keys(SYMBOLS).slice(0, 16);
    return { partition: keys[next(keys.length)], c1, c2: others[next(others.length)], symbol: symbols[next(symbols.length)], metal: next(2) ? 'or' : 'argent', ornament: 'aucun' };
}
