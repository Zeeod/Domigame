import { CardDefinition } from '../../types/CardDefinition.js';

export const graverobber: CardDefinition = {
    id: 'graverobber',
    name: 'Pilleur de tombes',
    cost: 5,
    types: ['ACTION'],
    expansion: 'dark_ages',
    description: 'Choisissez: Gagnez une carte du Rebut coûtant 3💰-6💰 sur votre pioche; ou écartez une carte Action de votre main et gagnez une carte coûtant jusqu\'à 3💰 de plus.',
    effects: [
        {
            type: 'CHOOSE_OPTION',
            message: 'Choisissez:',
            options: [
                { label: 'Gagner du Rebut (3-6💰)', effects: [{ type: 'GAIN_FROM_TRASH', minCost: 3, maxCost: 6, destination: 'deck' }] },
                { label: 'Écarter Action => Gagner +3💰', effects: [{ type: 'TRASH_ACTION_GAIN_UP_TO_3_MORE' }] }
            ]
        } as any
    ]
};
