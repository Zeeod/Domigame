/** "Signaler cette image": what can be wrong with a card image (shown on the card, checked by the server) */
export const IMAGE_PROBLEMS: Record<string, string> = {
    mismatch: 'Ne correspond pas à la carte',
    drawing: 'Personnage ou objet raté',
    period: "Pas d'époque",
    readability: 'Peu lisible ou trop terne',
    other: 'Autre',
};

/** ...and with its little film, for the cards that have one */
export const FILM_PROBLEMS: Record<string, string> = {
    film_drawing: 'Le dessin se déforme',
    film_gesture: 'Le geste ne va pas',
    film_sound: 'Le bruit ne va pas',
    film_other: 'Autre',
};
