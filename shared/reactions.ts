/** Quick reactions: one click, a bubble next to the player's name and a sound. Known by the server and the pages */
export interface Reaction { id: string; emoji: string; text: string }

export const REACTIONS: Reaction[] = [
    { id: 'bravo', emoji: '👏', text: 'Bien joué !' },
    { id: 'aie', emoji: '😖', text: 'Aïe !' },
    { id: 'vite', emoji: '⏳', text: 'Dépêche-toi !' },
    { id: 'haha', emoji: '😂', text: 'Ha ha !' },
    { id: 'vengeance', emoji: '😈', text: 'Tu vas le payer…' },
    { id: 'chance', emoji: '🍀', text: 'Quelle chance !' },
    { id: 'oups', emoji: '🙈', text: 'Oups…' },
    { id: 'sante', emoji: '🍻', text: 'À la vôtre !' },
];
export const reactionById = (id: unknown) => REACTIONS.find(r => r.id === id);
