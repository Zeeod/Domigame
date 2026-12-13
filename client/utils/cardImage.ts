/**
 * Address of a card's picture. The version makes browsers (and Cloudflare) load a picture again once it
 * has changed: the server gives each picture's date (/card-image-versions), read when the game opens;
 * until then, and for the pictures built into the game, the fixed version below.
 */
export const CARD_IMAGE_VERSION = '3';

let versions: Record<string, string> = {};
if (typeof window !== 'undefined' && typeof fetch === 'function') {
    fetch('/card-image-versions', { cache: 'no-store' })
        .then(r => (r.ok ? r.json() : {}))
        .then((v: any) => { if (v && typeof v === 'object') versions = v; })
        .catch(() => { /* fixed version */ });
}

const versionOf = (cardId: string) => versions[cardId] ?? CARD_IMAGE_VERSION;

export function cardImageUrl(cardId: string, ext: 'jpg' | 'png' = 'jpg'): string {
    return `/card-images/${cardId}.${ext}?v=${versionOf(cardId)}`;
}

/** Adds the version to a picture address given by a card definition ('/card-images/x.jpg') */
export function versionedImage(path: string): string {
    if (!path || path.includes('?') || !path.includes('card-images/')) return path;
    const id = path.match(/card-images\/([^/.]+)\./)?.[1];
    return `${path}?v=${id ? versionOf(id) : CARD_IMAGE_VERSION}`;
}
