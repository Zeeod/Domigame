/** What the villagers do and what they can build: names, prices, and what it brings */
import type { BuildingKind, DecorKind, Job, Stock } from '../../shared/village';

export type Price = Partial<Stock>;
export type Project = BuildingKind | DecorKind | 'field';

export const JOB_NAMES: Record<Job, { name: string; does: string; gives: string }> = {
    field: { name: 'Champs', does: 'travaille aux champs', gives: 'rapporte du blé' },
    wood: { name: 'Forêt', does: 'coupe du bois', gives: 'rapporte du bois' },
    stone: { name: 'Carrière', does: 'taille la pierre', gives: 'rapporte de la pierre' },
    fish: { name: 'Pêche', does: 'pêche au ponton', gives: 'rapporte 2 de nourriture, comptée en blé' },
    forge: { name: 'Forge', does: 'bat le fer', gives: '1 pierre devient 1 fer' },
    build: { name: 'Chantier', does: 'bâtit', gives: 'fait avancer les chantiers' },
    rest: { name: 'Repos', does: 'se promène', gives: 'flâne, et veille au coin du feu' },
};

export const PROJECTS: Record<Exclude<Project, 'barn'>, { name: string; price: Price; brings: string }> = {
    house: { name: 'Maison', price: { wood: 4, food: 3 }, brings: 'un habitant de plus' },
    field: { name: 'Champ', price: { wood: 2 }, brings: 'de la place pour semer' },
    forge: { name: 'Forge', price: { wood: 4, stone: 4 }, brings: 'change la pierre en fer' },
    dock: { name: 'Ponton', price: { wood: 5 }, brings: 'on peut pêcher' },
    mill: { name: 'Moulin', price: { wood: 5, stone: 3 }, brings: 'le blé compte double' },
    market: { name: 'Marché', price: { wood: 5, food: 5 }, brings: 'bois et pierre comptent double' },
    pen: { name: 'Enclos', price: { wood: 4, food: 4 }, brings: 'des moutons, et un peu de blé' },
    church: { name: 'Chapelle', price: { wood: 3, stone: 6 }, brings: 'un habitant de plus' },
    manor: { name: 'Manoir', price: { wood: 6, stone: 6, iron: 2 }, brings: 'un habitant de plus' },
    tower: { name: 'Tour du mage', price: { stone: 6, iron: 3 }, brings: 'on travaille plus vite' },
    castle: { name: 'Agrandir le château', price: { stone: 5, iron: 2 }, brings: 'une tour, puis des remparts' },
    fountain: { name: 'Fontaine', price: { stone: 4 }, brings: 'pour la place' },
    flowers: { name: 'Massif de fleurs', price: { food: 3 }, brings: 'pour la place' },
    lamps: { name: 'Lanternes', price: { iron: 2 }, brings: 'éclairent la nuit' },
    maypole: { name: 'Mât de fête', price: { wood: 3, food: 3 }, brings: 'on danse autour' },
    statue: { name: 'Statue', price: { stone: 3, iron: 3 }, brings: 'pour la gloire' },
};
export const BUILDING_NAMES: Record<BuildingKind, string> = { castle: 'Château', barn: 'Grange', house: 'Maison', manor: 'Manoir', church: 'Chapelle', tower: 'Tour du mage', mill: 'Moulin', forge: 'Forge', market: 'Marché', dock: 'Ponton', pen: 'Enclos' };
export const PEOPLE = ['Aubin', 'Guillemette', 'Perrin', 'Isaure', 'Godefroy', 'Mahaut', 'Colin', 'Aliénor', 'Gontran', 'Blanche', 'Enguerrand', 'Sibylle', 'Josselin', 'Odette', 'Raoul', 'Hermine'];
