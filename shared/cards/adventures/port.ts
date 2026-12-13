import { CardDefinition } from '../../types/CardDefinition.js';

export const port: CardDefinition = {
    id: 'port',
    name: 'Ville portuaire',
    types: ['ACTION'],
    cost: 4,
    expansion: 'adventures',
    description: '+1 Carte, +2 Actions. Quand vous achetez cette carte, recevez une autre Ville portuaire.',
    effects: [
        { type: 'DRAW', amount: 1 },
        { type: 'ADD_ACTIONS', amount: 2 }
    ],
    onBuy: [
        { type: 'GAIN_CARD', cardId: 'port', destination: 'discardPile' }
    ]
};
