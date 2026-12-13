/** "Signaler cette image": what can be wrong with a card image (shown on the card, checked by the server) */
export const IMAGE_PROBLEMS: Record<string, string> = {
    mismatch: 'Ne correspond pas à la carte',
    drawing: 'Personnage ou objet raté',
    period: "Pas d'époque",
    readability: 'Peu lisible ou trop terne',
    other: 'Autre',
};
