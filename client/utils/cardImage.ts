/**
 * Address of a card's picture. The version number makes browsers load the pictures again after
 * an update (a browser that once got "not found" for a picture keeps that answer in its cache).
 */
export const CARD_IMAGE_VERSION = '3';

export function cardImageUrl(cardId: string, ext: 'jpg' | 'png' = 'jpg'): string {
    return `/card-images/${cardId}.${ext}?v=${CARD_IMAGE_VERSION}`;
}

/** Adds the version to a picture address given by a card definition ('/card-images/x.jpg') */
export function versionedImage(path: string): string {
    if (!path || path.includes('?') || !path.includes('card-images/')) return path;
    return `${path}?v=${CARD_IMAGE_VERSION}`;
}
