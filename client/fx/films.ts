/**
 * The little films of the cards: the picture itself moves (the blacksmith strikes his anvil) when the card is
 * played or looked at. They are on the server only, next to the pictures (data/card-images/films): a sheet with
 * all the images of the film, and films.json that lists them. A card without a film keeps its still picture.
 */
export interface Film {
    /** Images in the sheet, and how many side by side */
    frames: number;
    cols: number;
    /** Once through, in ms; it can be played again without a jump */
    ms: number;
    /** When something is struck, in ms: its sound comes then. None: a scene, heard from its first image */
    hits: number[];
    /** An effect for a blow, a world (client/fx/themes.ts) for a scene; without one, the world of the card */
    sound?: string;
    v: string;
}

/** The big card is lifted, then its film starts (ms); how long it stays in front of the table */
export const FILM_LIFT = 240, FILM_HOLD = 1100;
/** A scene without a blow: what the card gives comes this long after it starts to move */
export const SCENE_FELT = 260;

let list: Record<string, Film> = {};
const sheets = new Map<string, Promise<HTMLImageElement | null>>();
const ready = new Set<string>();

const listed: Promise<void> = typeof window === 'undefined' || import.meta.env.MODE === 'test' ? Promise.resolve()
    : fetch('/card-images/films/films.json').then(r => (r.ok ? r.json() : {})).then(l => { list = l; }).catch(() => undefined);

export const hasFilm = (cardId: string): boolean => Object.hasOwn(list, cardId);

export function loadFilm(cardId: string): Promise<HTMLImageElement | null> {
    if (!hasFilm(cardId)) return Promise.resolve(null);
    let sheet = sheets.get(cardId);
    if (!sheet) {
        const img = new Image();
        img.src = `/card-images/films/${cardId}.webp?v=${list[cardId].v}`;
        sheet = img.decode().then(() => { ready.add(cardId); return img; }, () => { sheets.delete(cardId); return null; });
        sheets.set(cardId, sheet);
    }
    return sheet;
}

/** The cards of the game: their films are fetched before they are needed */
export const preloadFilms = (cardIds: string[]) => { listed.then(() => cardIds.forEach(loadFilm)); };

/** Only a film that can start at once: the game never waits for one */
export const filmOf = (cardId: string): Film | undefined => (ready.has(cardId) ? list[cardId] : undefined);
export const filmInfo = (cardId: string): Film | undefined => list[cardId];
