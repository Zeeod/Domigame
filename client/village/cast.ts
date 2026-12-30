/** Draws the characters of casting.ts: a body, a hat, a thing in the hand, and the animals. They all look to the right */
import type { Cast } from './casting';
import { dim, lit, sprite, type Put } from './sprites';

const HUE: Record<string, string> = {
    red: '#b3303a', blue: '#4371a8', green: '#4f8a4a', gold: '#d9a83a', purple: '#7a55a5', brown: '#85593a', grey: '#838994', black: '#3a3648', white: '#ece5d6', teal: '#3f8a88',
    orange: '#d07a35', pink: '#d4709a', navy: '#33406e', wine: '#7a2a40', steel: '#9aa6b8', sand: '#cfae78', olive: '#77793f', stripes: '#ece5d6',
};
const SKIN = ['#eabf95', '#d9a377', '#a8714b', '#f0cba6'], HAIR = ['#5a3823', '#2f2622', '#c18b45', '#8b4a2a', '#4a3a33'];
const EYE = '#2a1e22', WOOD = '#8a6038', IRON = '#c3cbd8', GOLD = '#ecc04c', PAPER = '#f6ead0';

type Part = (r: Put, c: string) => void;
const tall = (r: Put, c: string) => { r(6, 0, 3, 2, c); r(5, 2, 5, 3, c); r(2, 5, 11, 1, c); };
/** On a head that goes from (5, 6) to (10, 10); c: the colour of the clothes */
const HATS: Record<string, Part> = {
    '-': () => undefined, bald: () => undefined,
    long: (r, _c) => { r(4, 4, 7, 2, '#c18b45'); r(3, 5, 2, 7, '#c18b45'); },
    wild: r => { r(4, 4, 7, 2, '#6b5a4a'); r(3, 3, 1, 5, '#6b5a4a'); r(6, 3, 1, 1, '#6b5a4a'); r(9, 3, 1, 1, '#6b5a4a'); r(3, 9, 1, 1, '#6b5a4a'); },
    slick: r => { r(4, 4, 7, 2, '#241c28'); r(3, 5, 2, 4, '#241c28'); r(8, 6, 1, 1, '#241c28'); },
    cap: (r, c) => { const h = c === HUE.brown ? '#5d6b45' : '#7a4f38'; r(4, 4, 7, 2, h); r(9, 5, 3, 1, dim(h, 0.25)); },
    hood: (r, c) => { r(4, 3, 7, 2, dim(c, 0.2)); r(3, 4, 2, 7, dim(c, 0.2)); r(5, 5, 6, 1, dim(c, 0.4)); r(2, 5, 1, 3, dim(c, 0.2)); },
    straw: r => { r(2, 5, 11, 1, '#d8b35c'); r(5, 3, 5, 2, '#d8b35c'); r(5, 4, 5, 1, '#a4503f'); },
    beret: (r, c) => { const h = c === HUE.wine ? '#33406e' : '#8a2f45'; r(3, 3, 8, 2, h); r(3, 5, 5, 1, h); r(7, 2, 1, 1, h); },
    tophat: r => { r(5, 0, 5, 4, '#2f2a3a'); r(5, 3, 5, 1, '#a4503f'); r(3, 4, 9, 1, '#2f2a3a'); },
    hat2: r => { r(4, 2, 7, 3, '#5a3d2c'); r(2, 5, 11, 1, '#5a3d2c'); },
    feather: (r, c) => { const h = c === HUE.green ? '#7a4f38' : '#3f6b4a'; r(3, 4, 9, 2, h); r(5, 3, 5, 1, h); r(3, 1, 2, 1, '#d9584f'); r(2, 2, 3, 1, '#d9584f'); r(4, 3, 1, 1, '#d9584f'); },
    tricorne: r => { r(4, 3, 7, 2, '#2f2a3a'); r(2, 4, 2, 1, '#2f2a3a'); r(11, 4, 2, 1, '#2f2a3a'); r(3, 5, 9, 1, '#2f2a3a'); r(4, 4, 7, 1, GOLD); },
    bandana: (r, c) => { const h = c === HUE.red || c === HUE.wine ? '#e0c060' : '#c03c3c'; r(4, 4, 7, 2, h); r(3, 5, 1, 3, h); r(2, 6, 1, 1, h); r(6, 4, 1, 1, '#fff'); r(9, 5, 1, 1, '#fff'); },
    turban: (r, c) => { const h = c === HUE.white ? '#d07a35' : '#f0e6d0'; r(4, 2, 7, 4, h); r(3, 3, 9, 2, h); r(4, 4, 6, 1, dim(h, 0.2)); r(8, 2, 2, 2, '#d9584f'); },
    kasa: r => { r(7, 1, 2, 1, '#cfa75a'); r(5, 2, 6, 1, '#cfa75a'); r(3, 3, 10, 1, '#d8b56c'); r(1, 4, 14, 2, '#cfa75a'); },
    topknot: r => { r(4, 4, 7, 2, '#241c28'); r(3, 5, 2, 3, '#241c28'); r(5, 1, 2, 3, '#241c28'); r(5, 3, 2, 1, '#d9584f'); },
    scholar: r => { r(4, 4, 7, 2, '#2f2a3a'); r(2, 3, 11, 1, '#2f2a3a'); r(3, 4, 1, 3, GOLD); },
    monk: r => { r(4, 5, 7, 1, '#6b4a30'); r(3, 6, 2, 3, '#6b4a30'); r(5, 4, 5, 1, '#eabf95'); },
    mitre: r => { r(5, 0, 5, 5, '#f4eedd'); r(4, 2, 7, 4, '#f4eedd'); r(7, 0, 1, 5, GOLD); r(4, 5, 7, 1, GOLD); },
    cardinal: r => { r(2, 4, 11, 1, '#b3303a'); r(4, 2, 7, 2, '#b3303a'); r(4, 5, 7, 1, '#8a2030'); },
    crown: r => { r(4, 4, 7, 2, GOLD); r(4, 2, 1, 2, GOLD); r(7, 1, 1, 3, GOLD); r(10, 2, 1, 2, GOLD); r(7, 4, 1, 1, '#d9402f'); },
    tiara: r => { r(4, 4, 7, 2, '#8b4a2a'); r(3, 5, 2, 7, '#8b4a2a'); r(5, 4, 6, 1, '#fff0b0'); r(9, 3, 1, 1, '#fff0b0'); r(7, 3, 1, 1, '#7fd0f0'); },
    veil: (r, c) => { const h = lit(c, 0.45); r(4, 3, 7, 3, h); r(3, 5, 2, 8, h); r(2, 8, 1, 5, h); },
    helm: r => { r(4, 3, 7, 3, IRON); r(3, 5, 2, 4, IRON); r(4, 5, 7, 1, '#7d8796'); r(5, 3, 1, 1, '#fff'); },
    helmet2: r => { r(4, 3, 7, 3, '#c98a3a'); r(3, 5, 9, 1, '#a06a28'); r(10, 2, 3, 3, '#ffe89a'); },
    plume: (r, c) => { r(4, 3, 7, 4, IRON); r(3, 5, 2, 5, IRON); r(7, 7, 4, 1, '#3a3f4c'); r(4, 0, 2, 3, c); r(2, 1, 3, 2, c); r(1, 3, 2, 3, c); },
    horns: r => { r(4, 3, 7, 3, '#8f8576'); r(2, 2, 2, 2, '#f1ead8'); r(1, 0, 2, 2, '#f1ead8'); r(11, 2, 2, 2, '#f1ead8'); r(12, 0, 2, 2, '#f1ead8'); },
    antlers: r => { r(4, 4, 7, 2, '#7a5a3a'); [3, 11].forEach((x, i) => { r(x, 0, 1, 4, '#d9c49a'); r(x + (i ? 1 : -2), 1, 2, 1, '#d9c49a'); }); },
    kabuto: (r, c) => { r(4, 3, 7, 3, dim(c, 0.35)); r(2, 5, 3, 4, dim(c, 0.35)); r(6, 1, 1, 2, GOLD); r(5, 0, 1, 1, GOLD); r(10, 0, 1, 1, GOLD); r(9, 1, 1, 2, GOLD); },
    wizard: (r, c) => { tall(r, dim(c, 0.18)); r(7, 3, 1, 1, GOLD); r(4, 1, 2, 1, dim(c, 0.18)); },
    witchhat: r => { tall(r, '#2a2036'); r(5, 4, 5, 1, '#9a58ba'); r(4, 0, 2, 1, '#2a2036'); },
    jester: r => { r(4, 4, 7, 2, '#ecd06a'); r(3, 2, 3, 3, '#c94f8a'); r(9, 2, 3, 3, '#4f8a88'); r(6, 1, 3, 3, '#7a55a5'); r(1, 3, 2, 2, GOLD); r(12, 3, 2, 2, GOLD); r(7, 0, 1, 1, GOLD); },
    goggles: r => { r(4, 4, 7, 1, '#5a3823'); r(3, 5, 9, 1, '#5a3823'); r(7, 5, 4, 3, '#8fd0ea'); r(8, 6, 1, 1, '#fff'); r(4, 6, 3, 1, '#4a3a33'); },
    plague: r => { r(2, 4, 11, 1, '#2f2a3a'); r(4, 2, 7, 2, '#2f2a3a'); r(5, 6, 6, 4, '#e6dcc4'); r(11, 8, 4, 2, '#e6dcc4'); r(14, 9, 2, 1, '#e6dcc4'); r(9, 7, 1, 1, '#c03c3c'); },
    chef: r => { r(4, 1, 7, 3, '#f6f1e6'); r(5, 4, 5, 2, '#f6f1e6'); r(5, 5, 5, 1, '#cfc8b8'); },
    fairy: r => { r(4, 4, 7, 2, '#e0c060'); r(4, 3, 1, 1, '#e0c060'); r(1, 9, 3, 4, '#bfe8ff'); r(0, 11, 2, 3, '#e4f6ff'); r(3, 7, 1, 1, '#eabf95'); },
    mermaid: r => { r(4, 4, 7, 2, '#c8603a'); r(3, 5, 2, 8, '#c8603a'); r(6, 4, 2, 1, '#f6b0c0'); },
    rabbit: r => { r(5, 1, 2, 5, '#c9b79a'); r(8, 1, 2, 5, '#c9b79a'); r(6, 2, 1, 3, '#f0b0b0'); r(9, 2, 1, 3, '#f0b0b0'); r(5, 6, 6, 5, '#c9b79a'); r(9, 7, 1, 1, EYE); r(10, 9, 1, 1, '#f0b0b0'); },
    imp: r => { r(4, 4, 1, 2, '#f1ead8'); r(10, 4, 1, 2, '#f1ead8'); r(5, 6, 6, 5, '#d0453a'); r(9, 7, 1, 1, '#ffe08a'); r(1, 15, 3, 1, '#d0453a'); r(0, 13, 1, 2, '#d0453a'); },
    golem: r => { r(4, 4, 8, 7, '#9a968f'); r(4, 4, 8, 1, '#bdb9b0'); r(8, 7, 3, 1, '#ffb347'); r(4, 9, 3, 1, '#6d8a4a'); },
    troll: r => { r(4, 5, 8, 6, '#7fa05a'); r(3, 4, 6, 2, '#4d5a34'); r(9, 7, 1, 1, EYE); r(11, 8, 2, 2, '#7fa05a'); r(8, 10, 1, 1, '#fff'); },
};
const stick = (r: Put, c = WOOD, y = 4) => r(13, y, 1, 19 - y, c);
const HANDS: Record<string, Part> = {
    '-': () => undefined,
    sword: r => { r(14, 3, 1, 9, '#e4eaf2'); r(13, 11, 3, 1, GOLD); }, katana: r => { r(13, 9, 1, 4, '#2a2036'); r(14, 4, 1, 5, '#e4eaf2'); r(15, 1, 1, 4, '#e4eaf2'); r(12, 9, 3, 1, GOLD); },
    dagger: r => { r(13, 12, 3, 1, '#e4eaf2'); r(12, 11, 1, 3, GOLD); }, axe: r => { stick(r, WOOD, 6); r(13, 5, 4, 4, IRON); r(16, 4, 1, 6, IRON); }, club: r => { r(13, 7, 2, 7, WOOD); r(12, 3, 4, 5, '#6b4527'); r(12, 4, 1, 1, IRON); r(15, 5, 1, 1, IRON); },
    spear: r => { stick(r, WOOD, 4); r(13, 0, 1, 4, IRON); r(12, 2, 3, 1, IRON); }, shield: r => { r(11, 9, 5, 6, '#4371a8'); r(12, 15, 3, 1, '#4371a8'); r(13, 9, 1, 7, GOLD); r(11, 11, 5, 1, GOLD); },
    bow: r => { r(13, 4, 1, 2, WOOD); r(14, 6, 1, 8, WOOD); r(13, 14, 1, 2, WOOD); r(12, 5, 1, 10, '#efe6d0'); }, crook: r => { stick(r, WOOD, 4); r(14, 3, 2, 1, WOOD); r(16, 4, 1, 2, WOOD); }, crozier: r => { stick(r, GOLD, 3); r(14, 2, 2, 1, GOLD); r(16, 3, 1, 3, GOLD); r(15, 5, 1, 1, GOLD); },
    staff: r => { stick(r); r(12, 2, 3, 3, '#8fe0ff'); r(13, 2, 1, 1, '#fff'); }, stick2: r => { r(3, 8, 10, 1, WOOD); r(-1, 7, 4, 4, '#d9584f'); }, wand: r => { r(13, 10, 1, 3, WOOD); r(14, 8, 1, 2, WOOD); r(14, 5, 3, 1, '#ffe08a'); r(15, 4, 1, 3, '#ffe08a'); }, orb: r => { r(12, 8, 4, 4, '#a98ae6'); r(13, 9, 1, 1, '#fff'); r(12, 12, 4, 1, GOLD); },
    broom: r => { stick(r, WOOD, 5); r(12, 15, 3, 4, '#d8b35c'); }, scythe: r => { stick(r); r(12, 3, 5, 1, IRON); r(16, 4, 1, 2, IRON); }, fork: r => { stick(r); r(11, 4, 5, 1, IRON); r(11, 1, 1, 3, IRON); r(13, 1, 1, 3, IRON); r(15, 1, 1, 3, IRON); },
    shovel: r => { stick(r, WOOD, 5); r(12, 1, 3, 4, IRON); }, hammer: r => { r(13, 8, 1, 6, WOOD); r(11, 6, 5, 3, '#aab0bd'); }, pick: r => { r(13, 6, 1, 9, WOOD); r(10, 6, 7, 1, '#aab0bd'); r(10, 7, 1, 1, '#aab0bd'); r(16, 7, 1, 1, '#aab0bd'); }, saw: r => { r(12, 12, 2, 2, WOOD); r(14, 11, 4, 2, IRON); r(14, 13, 1, 1, IRON); r(16, 13, 1, 1, IRON); }, cleaver: r => { r(13, 11, 1, 3, WOOD); r(13, 7, 4, 4, IRON); }, needle: r => r(13, 7, 1, 6, IRON),
    whip: r => { r(12, 12, 2, 1, WOOD); r(14, 10, 1, 2, WOOD); r(15, 9, 2, 1, WOOD); r(16, 10, 1, 7, WOOD); }, rope: r => { r(11, 10, 5, 1, '#d8c39a'); r(11, 14, 5, 1, '#d8c39a'); r(11, 10, 1, 5, '#d8c39a'); r(15, 10, 1, 5, '#d8c39a'); r(13, 11, 1, 3, '#b89a68'); }, net: r => { for (let i = 0; i < 6; i += 2) { r(11, 9 + i, 6, 1, '#d8c39a'); r(11 + i, 9, 1, 6, '#d8c39a'); } }, hook: r => { r(13, 11, 1, 3, IRON); r(14, 14, 2, 1, IRON); r(16, 12, 1, 2, IRON); }, anchor: r => { r(13, 7, 1, 8, '#7d8796'); r(11, 9, 5, 1, '#7d8796'); r(11, 13, 1, 2, '#7d8796'); r(15, 13, 1, 2, '#7d8796'); r(12, 15, 3, 1, '#7d8796'); }, oar: r => { stick(r, WOOD, 3); r(12, 0, 3, 5, '#b98a55'); }, rod: r => { r(12, 11, 1, 2, WOOD); r(13, 7, 1, 4, WOOD); r(14, 3, 1, 4, WOOD); r(15, 1, 1, 2, WOOD); r(16, 2, 1, 9, '#e8e4d8'); r(15, 11, 3, 2, '#c94f4f'); },
    sack: r => { r(-1, 9, 5, 6, '#b98a4e'); r(0, 8, 3, 1, '#8a6038'); r(1, 11, 1, 2, '#d9ab6c'); }, purse: r => { r(12, 12, 4, 4, '#a5713c'); r(13, 11, 2, 1, GOLD); r(13, 13, 2, 1, GOLD); }, coin: r => { r(12, 9, 4, 4, GOLD); r(13, 10, 1, 2, '#fff2b8'); }, chest: r => { r(10, 11, 7, 5, '#8a5a30'); r(10, 11, 7, 2, '#a87440'); r(13, 12, 1, 2, GOLD); }, barrel: r => { r(11, 9, 6, 7, '#94663a'); r(11, 10, 6, 1, '#4a3a33'); r(11, 14, 6, 1, '#4a3a33'); }, basket: r => { r(11, 13, 6, 4, '#b98a4e'); r(12, 11, 2, 2, '#d9584f'); r(14, 11, 2, 2, '#8fb65a'); },
    gem: r => { r(12, 9, 5, 2, '#7fe0f0'); r(13, 11, 3, 1, '#4fb8d8'); r(14, 12, 1, 1, '#4fb8d8'); r(13, 9, 1, 1, '#fff'); }, egg: r => { r(12, 8, 4, 5, '#f0d070'); r(13, 7, 2, 1, '#f0d070'); r(12, 10, 4, 1, '#d9584f'); }, lamp: r => { r(11, 11, 5, 3, GOLD); r(16, 10, 2, 2, GOLD); r(13, 10, 1, 1, GOLD); r(16, 6, 1, 3, '#bfe8ff'); }, key: r => { r(12, 7, 3, 3, GOLD); r(13, 8, 1, 1, '#5a4020'); r(13, 10, 1, 5, GOLD); r(14, 13, 2, 1, GOLD); }, idol: r => { r(12, 7, 4, 6, '#6fa08c'); r(13, 8, 1, 1, '#ffe08a'); r(12, 13, 4, 1, '#4a6a5c'); }, skull: r => { r(12, 8, 5, 4, '#efe8d8'); r(13, 12, 3, 1, '#efe8d8'); r(13, 9, 1, 1, EYE); r(15, 9, 1, 1, EYE); },
    book: r => { r(11, 10, 6, 5, '#a4503f'); r(12, 10, 4, 4, PAPER); r(14, 10, 1, 4, '#c9b58a'); }, scroll: r => { r(12, 8, 4, 7, PAPER); r(11, 8, 6, 1, '#cdb987'); r(11, 14, 6, 1, '#cdb987'); r(13, 10, 2, 1, '#8a7050'); r(13, 12, 2, 1, '#8a7050'); }, map: r => { r(11, 9, 6, 5, '#e6cf98'); r(12, 10, 2, 1, '#6fa05a'); r(14, 12, 2, 1, '#c03c3c'); r(13, 11, 1, 1, '#8a7050'); }, quill: r => { r(12, 11, 1, 2, '#2a2036'); r(13, 9, 1, 2, '#fff'); r(14, 6, 2, 3, '#fff'); }, letter: r => { r(11, 10, 6, 4, PAPER); r(13, 11, 2, 1, '#c03c3c'); }, cards: r => { r(11, 9, 3, 5, '#fff'); r(14, 8, 3, 5, '#fff'); r(12, 11, 1, 1, '#c03c3c'); r(15, 10, 1, 1, EYE); }, brush: r => { r(13, 9, 1, 5, WOOD); r(12, 6, 3, 3, '#d9584f'); },
    potion: r => { r(13, 8, 2, 2, '#e4f3ee'); r(12, 10, 4, 4, '#6fd07c'); r(12, 11, 1, 1, '#d5f7d8'); }, cauldron: r => { r(11, 11, 7, 5, '#2f2a3a'); r(11, 10, 7, 1, '#6fd07c'); r(13, 7, 2, 2, '#8fe89a'); }, herbs: r => { r(13, 11, 1, 4, '#4f8a4a'); r(11, 8, 3, 3, '#7ab85c'); r(14, 7, 3, 3, '#8fcf6c'); }, flower: r => { r(13, 11, 1, 4, '#4f8a4a'); r(12, 8, 3, 3, '#ee6f8a'); r(13, 9, 1, 1, '#ffe08a'); }, turnip: r => { r(11, 9, 6, 6, '#e8d3e4'); r(11, 9, 6, 2, '#b86aa0'); r(12, 5, 1, 4, '#5c9a4a'); r(14, 6, 2, 3, '#5c9a4a'); },
    lantern: r => { r(13, 8, 3, 1, '#3b3f49'); r(12, 9, 5, 5, '#e9b955'); r(13, 10, 2, 2, '#fff2b8'); r(12, 14, 5, 1, '#3b3f49'); }, torch: r => { r(13, 8, 1, 6, WOOD); r(12, 5, 3, 3, '#ff9a3d'); r(13, 3, 1, 3, '#ffe08a'); }, candle: r => { r(13, 10, 2, 5, '#f6f1e2'); r(13, 8, 2, 2, '#ffb347'); }, cross: r => { r(13, 6, 1, 8, GOLD); r(11, 8, 5, 1, GOLD); },
    sceptre: r => { stick(r, GOLD, 7); r(12, 4, 3, 3, GOLD); r(13, 5, 1, 1, '#d9402f'); }, cushion: r => { r(10, 12, 7, 3, '#b3303a'); r(11, 10, 5, 2, GOLD); r(11, 9, 1, 1, GOLD); r(13, 9, 1, 1, GOLD); r(15, 9, 1, 1, GOLD); }, medal: r => { r(7, 12, 1, 1, '#c03c3c'); r(6, 13, 3, 3, GOLD); }, fan: r => { r(12, 8, 5, 4, '#f3a0b8'); r(13, 7, 3, 1, '#f3a0b8'); r(14, 12, 1, 2, WOOD); r(14, 8, 1, 4, '#fff'); }, cane: r => { stick(r, '#4a3a33', 9); r(12, 9, 2, 1, GOLD); }, mask: r => { r(12, 8, 5, 4, '#f6f1e6'); r(13, 9, 1, 1, EYE); r(15, 9, 1, 1, EYE); r(13, 12, 3, 1, '#c03c3c'); }, flag: (r, c) => { stick(r, WOOD, 0); const h = c === HUE.red ? '#4371a8' : '#c03c3c'; r(14, 1, 6, 5, h); r(16, 2, 2, 2, GOLD); },
    lute: r => { r(5, 12, 6, 4, '#c98a3a'); r(7, 13, 2, 2, '#5a3823'); r(11, 11, 3, 1, WOOD); r(14, 10, 2, 2, WOOD); }, flute: r => { r(10, 9, 6, 1, '#d8c39a'); r(12, 9, 1, 1, EYE); r(14, 9, 1, 1, EYE); }, horn: r => { r(11, 9, 3, 2, GOLD); r(14, 8, 2, 4, GOLD); r(16, 7, 1, 6, GOLD); }, bell: r => { r(13, 9, 2, 1, WOOD); r(12, 10, 4, 3, GOLD); r(11, 13, 6, 1, GOLD); r(13, 14, 2, 1, '#8a6020'); }, mug: r => { r(12, 10, 4, 4, '#a86a32'); r(12, 9, 4, 1, '#fff8e6'); r(16, 11, 1, 2, '#a86a32'); }, bowl: r => { r(11, 11, 6, 2, '#a86a32'); r(12, 13, 4, 1, '#a86a32'); }, jar: r => { r(12, 8, 3, 1, '#c8703a'); r(11, 10, 5, 5, '#c8703a'); r(13, 9, 1, 1, '#c8703a'); r(11, 12, 5, 1, '#2a2036'); }, bread: r => { r(11, 11, 6, 3, '#d9a050'); r(12, 11, 1, 1, '#f6d89a'); r(14, 11, 1, 1, '#f6d89a'); }, fish: r => { r(11, 11, 5, 3, '#8fc0d6'); r(16, 10, 1, 5, '#8fc0d6'); r(12, 12, 1, 1, EYE); }, spoon: r => { r(13, 9, 1, 5, WOOD); r(12, 6, 3, 3, WOOD); },
    wheel: r => { r(12, 9, 4, 1, WOOD); r(12, 15, 4, 1, WOOD); r(11, 10, 1, 5, WOOD); r(16, 10, 1, 5, WOOD); r(13, 10, 1, 5, '#b98a55'); r(12, 12, 4, 1, '#b98a55'); }, gear: r => { r(12, 9, 4, 6, '#c98a3a'); r(11, 10, 6, 4, '#c98a3a'); r(13, 11, 2, 2, '#5a3823'); }, boot: r => { r(12, 9, 3, 5, '#6b3f2a'); r(12, 13, 5, 2, '#6b3f2a'); }, rock: r => { r(11, 9, 6, 5, '#9a968f'); r(12, 8, 4, 1, '#bdb9b0'); r(14, 12, 3, 2, '#77736c'); }, cloth: r => { r(11, 9, 6, 3, '#d4709a'); r(12, 12, 5, 4, '#f0a0c0'); r(14, 12, 1, 4, '#d4709a'); }, glove: r => r(12, 12, 3, 2, '#7a4f38'), mop: r => { stick(r, WOOD, 4); r(11, 1, 5, 4, '#e8e4d8'); }, spyglass: r => { r(10, 7, 3, 2, '#8a5a30'); r(13, 6, 3, 3, GOLD); }, telescope: r => { r(10, 7, 3, 2, '#8a5a30'); r(13, 6, 3, 3, GOLD); }, pistol: r => { r(12, 11, 5, 2, '#5a5f6a'); r(12, 12, 1, 3, WOOD); }, shuriken: r => { r(13, 9, 1, 5, IRON); r(11, 11, 5, 1, IRON); }, frog: r => { r(11, 11, 6, 3, '#6fb04a'); r(12, 9, 1, 2, '#6fb04a'); r(15, 9, 1, 2, '#6fb04a'); }, snake: r => { r(12, 6, 3, 2, '#7ac04a'); r(12, 8, 1, 3, '#7ac04a'); r(13, 11, 2, 1, '#7ac04a'); r(15, 12, 1, 3, '#7ac04a'); r(15, 7, 2, 1, '#d9402f'); }, pot: r => { r(11, 12, 6, 4, '#2f2a3a'); r(12, 10, 4, 2, GOLD); },
};

/** The animals, that walk alone or beside someone. w, h, then the drawing for each step */
const BEASTS: Record<string, [number, number, (r: Put, n: number) => void]> = {
    dog: [16, 11, (r, n) => { const c = '#b07a48'; r(3, 4, 8, 4, c); r(10, 1, 4, 5, c); r(14, 3, 2, 2, c); r(10, 1, 1, 4, '#7a4f2c'); r(12, 2, 1, 1, EYE); r(1, 2 + n, 2, 3, c); r(4 - n, 8, 1, 3, c); r(9 + n, 8, 1, 3, c); r(6, 4, 2, 2, '#ecdcc0'); }],
    cat: [13, 11, (r, n) => { const c = '#33303f'; r(2, 5, 8, 4, c); r(8, 2, 4, 5, c); r(8, 1, 1, 1, c); r(11, 1, 1, 1, c); r(10, 4, 1, 1, '#b9e04a'); r(0, n ? 1 : 2, 1, 5, c); r(1, 5, 1, 1, c); r(3 - n, 9, 1, 2, c); r(8 + n, 9, 1, 2, c); }],
    rat: [13, 7, (r, n) => { const c = '#8d8791'; r(3, 2, 7, 4, c); r(9, 3, 3, 2, c); r(8, 1, 2, 2, '#e0a8a8'); r(10, 3, 1, 1, EYE); r(12, 4, 1, 1, '#e0a8a8'); r(0, 4 - n, 3, 1, '#e0a8a8'); r(4 + n, 6, 1, 1, c); r(8 - n, 6, 1, 1, c); }],
    goat: [16, 13, (r, n) => { const c = '#f0ebe0'; r(2, 5, 9, 4, c); r(10, 2, 4, 5, c); r(9, 0, 1, 3, '#a08a68'); r(11, 0, 1, 2, '#a08a68'); r(12, 4, 1, 1, EYE); r(13, 7, 1, 2, c); r(3 - n, 9, 1, 4, c); r(9 + n, 9, 1, 4, c); r(1, 4, 1, 2, c); }],
    sheep: [15, 11, (r, n) => { r(2, 2, 9, 6, '#f4efe4'); r(3, 1, 7, 1, '#f4efe4'); r(10, 3, 4, 4, '#4a4048'); r(12, 4, 1, 1, '#fff'); r(4 - n, 8, 1, 3, '#4a4048'); r(8 + n, 8, 1, 3, '#4a4048'); }],
    cow: [19, 14, (r, n) => { r(2, 4, 12, 6, '#f0ebe0'); r(4, 4, 3, 3, '#5a4038'); r(9, 6, 4, 3, '#5a4038'); r(13, 2, 4, 6, '#f0ebe0'); r(16, 6, 2, 2, '#eab0a8'); r(13, 1, 1, 1, '#d8c39a'); r(16, 1, 1, 1, '#d8c39a'); r(15, 4, 1, 1, EYE); r(3 - n, 10, 1, 4, '#d8d2c4'); r(12 + n, 10, 1, 4, '#d8d2c4'); }],
    foal: [19, 17, (r, n) => horse(r, n, 0)],
    horse: [22, 20, (r, n) => { horse((x, y, w, h, c) => r(x + 1, y + 3, w, h, c), n, 1); r(7, 8, 5, 3, '#b3303a'); r(8, 7, 3, 1, GOLD); }],
    camel: [22, 20, (r, n) => { const c = '#d2a868'; r(3, 8, 12, 5, c); r(5, 5, 4, 3, c); r(11, 5, 3, 3, c); r(15, 5, 3, 7, c); r(16, 2, 5, 4, c); r(19, 3, 1, 1, EYE); r(4 - n, 13, 2, 7, c); r(12 + n, 13, 2, 7, c); r(8, 8, 4, 5, '#b3303a'); r(8, 8, 4, 1, GOLD); r(8, 3, 3, 3, '#b98a4e'); }],
    monkey: [13, 13, (r, n) => { const c = '#8a5a3a'; r(3, 5, 6, 5, c); r(5, 0, 6, 5, c); r(7, 2, 4, 3, '#eabf95'); r(9, 2, 1, 1, EYE); r(4, 1, 1, 2, '#eabf95'); r(3 + n, 10, 2, 3, c); r(8 - n, 10, 2, 3, c); r(9, 6 - n, 3, 1, c); r(0, 3 + n, 1, 5, c); r(1, 8, 2, 1, c); r(12, 4 - n, 1, 2, '#f0d050'); }],
    fox: [16, 13, (r, n) => { const c = '#f4ead8'; r(4, 6, 7, 4, c); r(10, 2, 4, 5, c); r(10, 0, 1, 2, '#d9584f'); r(13, 0, 1, 2, '#d9584f'); r(14, 5, 2, 1, c); r(12, 4, 1, 1, '#d9402f'); r(0, 1 + n, 3, 6, c); r(2, 5, 3, 3, c); r(0, n, 2, 2, '#ff9a5a'); r(5 - n, 10, 1, 3, c); r(9 + n, 10, 1, 3, c); }],
    tanuki: [15, 14, (r, n) => { const c = '#8a6a4a'; r(3, 5, 8, 7, c); r(6, 7, 5, 5, '#e6d3ae'); r(6, 0, 7, 6, c); r(8, 2, 5, 2, '#3a2c28'); r(11, 2, 1, 1, '#fff'); r(12, 4, 2, 1, '#e6d3ae'); r(4, 0, 9, 1, '#6fa04a'); r(0, 6 + n, 3, 3, '#6b4a30'); r(4, 12, 2, 2, c); r(9, 12, 2, 2, c); }],
    wolf: [18, 20, (r, n) => { const c = '#6d6a7a'; r(5, 8, 7, 7, c); r(7, 2, 6, 6, c); r(12, 5, 4, 2, c); r(7, 0, 1, 2, c); r(11, 0, 1, 2, c); r(11, 4, 1, 1, '#ffe04a'); r(13, 7, 1, 1, '#fff'); r(12, 9 - n, 4, 2, c); r(16, 8 - n, 1, 3, '#efe8d8'); r(5 - n, 15, 2, 5, c); r(9 + n, 15, 2, 5, c); r(2, 11, 3, 2, c); r(6, 14, 6, 2, '#5a4a6a'); r(8, 9, 3, 4, '#9a97a6'); }],
    dragon: [22, 17, (r, n) => { const c = '#4f9a5a'; r(4, 9, 10, 5, c); r(12, 4, 3, 7, c); r(13, 2, 6, 4, c); r(16, 3, 1, 1, '#ffe04a'); r(18, 5, 2, 1, '#ff9a3d'); r(5, 3 + n, 6, 6, '#3f7a4a'); r(3, 4 + n, 3, 3, '#3f7a4a'); r(0, 12, 5, 2, c); r(5, 14, 2, 3, c); r(11, 14, 2, 3, c); r(6, 15, 6, 2, GOLD); }],
    bat: [17, 12, (r, n) => { r(7, 4, 3, 5, '#4a3f58'); r(7, 3, 1, 1, '#4a3f58'); r(9, 3, 1, 1, '#4a3f58'); r(8, 5, 1, 1, '#ff6a5a'); r(1, n ? 2 : 6, 6, 2, '#4a3f58'); r(10, n ? 2 : 6, 6, 2, '#4a3f58'); r(3, n ? 4 : 5, 4, 2, '#4a3f58'); r(10, n ? 4 : 5, 4, 2, '#4a3f58'); }],
    magpie: [14, 11, (r, n) => { r(4, 4, 6, 4, '#2a2a3a'); r(5, 6, 4, 2, '#f4f0e8'); r(9, 2, 3, 3, '#2a2a3a'); r(10, 3, 1, 1, '#fff'); r(12, 3, 1, 1, '#d8a040'); r(13, 2, 1, 2, GOLD); r(0, 3, 4, 2, '#3a5a8a'); r(6, 8, 1, 3 - n, '#8a6038'); r(8, 8, 1, 2 + n, '#8a6038'); }],
    falcon: [10, 9, (r, n) => { r(3, 2, 4, 5, '#8a5a3a'); r(5, 0, 3, 3, '#8a5a3a'); r(8, 1, 1, 1, GOLD); r(6, 1, 1, 1, EYE); r(4, 4, 2, 2, '#ecdcc0'); r(0, 2 + n, 3, 3, '#6b4527'); }],
    rabbit: [11, 9, (r, n) => { const c = '#c9b79a'; r(2, 4 - n, 6, 4, c); r(7, 3 - n, 3, 3, c); r(7, 0, 1, 3, c); r(9, 0, 1, 3, c); r(9, 4 - n, 1, 1, EYE); r(1, 5 - n, 1, 1, '#fff'); r(3, 8 - n, 2, 1, c); }],
    frog: [9, 6, (r, n) => { r(1, 2 - n, 6, 3, '#6fb04a'); r(5, 1 - n, 2, 1, '#6fb04a'); r(6, 1, 1, 1, EYE); r(0, 4, 2, 1, '#6fb04a'); r(6, 5 - n, 2, 1, '#6fb04a'); }],
    snowman: [13, 18, r => { r(2, 9, 9, 8, '#f2f6fa'); r(1, 11, 11, 5, '#f2f6fa'); r(3, 3, 7, 6, '#f2f6fa'); r(3, 1, 7, 2, '#3a3648'); r(5, 0, 4, 1, '#3a3648'); r(7, 5, 1, 1, EYE); r(9, 6, 3, 1, '#e0802e'); r(3, 8, 7, 2, '#c94f4f'); }],
    ghost: [14, 17, r => { r(3, 0, 8, 2, '#dfe8f5'); r(1, 2, 12, 12, '#dfe8f5'); [1, 5, 9].forEach(x => r(x, 14, 3, 3, '#dfe8f5')); r(7, 5, 2, 3, '#2a2a44'); r(10, 5, 2, 3, '#2a2a44'); }],
    wisp: [10, 12, (r, n) => { r(3, 5, 5, 6, '#8fe8e0'); r(4, 7, 3, 3, '#f4ffff'); r(4 + n, 2, 2, 3, '#8fe8e0'); r(5, 0, 1, 2, '#c5f8f0'); }],
};
function horse(r: Put, n: number, big: number) {
    const c = big ? '#8a5a3a' : '#b98a5a', m = big ? '#2f2622' : '#6b4527';
    r(3, 6, 11, 5, c); r(12, 2, 3, 6, c); r(14, 2, 4, 3, c); r(12, 1, 1, 7, m); r(16, 3, 1, 1, EYE); r(1, 6, 2, 6, m); r(4 - n, 11, 2, 5, c); r(7 + n, 11, 2, 4, c); r(12 + n, 11, 2, 5, c);
}

export function castFigure(c: Cast, key: string, look: number, step: number): HTMLCanvasElement {
    const n = step & 1;
    if (c.hat[0] === '=') {
        const of = c.hat.slice(1);
        if (of === 'rider') return sprite(`joue-rider${look % 4}${n}`, 23, 25, r => {
            horse((x, y, w, h, k) => r(x + 2, y + 8, w, h, k), n, 1);
            r(8, 7, 5, 7, ['#4371a8', '#4f8a4a', '#7a55a5', '#b3303a'][look % 4]); r(9, 2, 5, 5, SKIN[look % 4]); r(8, 1, 6, 2, IRON); r(12, 4, 1, 1, EYE); r(6, 0, 2, 3, '#d9584f'); r(14, 10, 1, 1, SKIN[look % 4]);
        });
        const [w, h, d] = BEASTS[of];
        return sprite(`joue-${of}${n}`, w, h, r => d(r, n));
    }
    const has = (k: string) => c.more.includes(k), pet = c.more.find(k => k[0] === '+')?.slice(1), beast = pet && BEASTS[pet];
    const side = beast ? beast[0] + 1 : 0, bird = pet === 'falcon' || pet === 'magpie';
    return sprite(`joue-${key}${look % 20}${n}`, 21 + (bird ? 0 : side), 21, all => {
        const r: Put = (x, y, w, h, k) => all(x + 1 + (bird ? 0 : side), y, w, h, k);
        const top = HUE[c.colour] ?? HUE.brown, skin = has('green') ? '#a8c07a' : has('zombie') ? '#8fae8a' : has('pale') ? '#e8e2ea' : has('skeleton') ? '#efe8d8' : SKIN[look % 4], hair = HAIR[look % 5], robe = has('robe') || has('long');
        if (has('cape')) { r(2, 11, 3, 8 + n, dim(top, 0.35)); r(3, 11, 6, 1, GOLD); }
        r(5, 6, 6, 5, skin);
        if (c.hat !== 'bald') r(4, 6, 2, 3, has('zombie') ? '#4a5a4a' : hair);
        r(9, 8, 1, 1, has('skeleton') || has('zombie') ? '#d9402f' : EYE);
        const body = has('bare') ? skin : has('armour') ? '#a9b4c4' : top, low = robe ? 8 : 5;
        r(4, 11, 7, low, body); r(4, 11, 1, low, dim(body, 0.25)); r(11, 12, 2, 2, body); r(12, 13, 1, 1, skin);
        if (has('big')) { r(3, 10, 9, 6, body); r(2, 11, 2, 4, body); }
        if (has('armour')) { r(6, 11, 3, 5, top); r(4, 11, 7, 1, '#dfe6ee'); }
        if (has('apron')) { r(6, 12, 5, 5, '#d8c39a'); r(6, 14, 5, 1, '#a88a5a'); }
        if (c.colour === 'stripes') [12, 14].forEach(y => r(4, y, 7, 1, '#4371a8'));
        if (has('skeleton')) { r(6, 9, 4, 1, EYE); }
        if (robe) { r(4 - n, 18, 8, 2, dim(body, 0.14)); if (has('long')) { r(4, 14, 7, 1, dim(top, 0.45)); r(3, 17, 9, 3, body); r(3, 19, 9, 1, dim(body, 0.2)); } }
        else { r(4, 15, 7, 1, dim(top, 0.5)); r(5 - n, 16, 2, 4, c.hat === 'golem' ? '#8a867f' : '#4a3a33'); r(8 + n, 16, 2, n ? 3 : 4, c.hat === 'golem' ? '#8a867f' : '#4a3a33'); }
        if (has('beard')) { r(6, 10, 5, 2, hair); r(9, 9, 2, 1, hair); }
        if (has('whitebeard')) { r(6, 10, 5, 3, '#ece8e0'); r(9, 9, 2, 1, '#ece8e0'); r(7, 13, 3, 1, '#ece8e0'); r(4, 6, 1, 4, '#ece8e0'); }
        if (has('mask')) { if (c.hat === 'ninja') { r(4, 4, 7, 7, '#2f2a3a'); r(7, 7, 4, 1, skin); r(9, 7, 1, 1, EYE); } else r(6, 9, 5, 2, '#2a2436'); }
        if (c.hat === 'ninja') { r(4, 4, 7, 7, '#2f2a3a'); r(7, 7, 4, 2, skin); r(9, 7, 1, 1, EYE); r(2, 5, 2, 1, '#c03c3c'); r(1, 6, 2, 1, '#c03c3c'); }
        if (has('eyepatch')) r(8, 7, 3, 2, '#1a1626');
        HATS[c.hat]?.(r, top); HANDS[c.hand]?.(r, top);
        if (has('+sack')) HANDS.sack(r, top);
        if (beast) beast[2]((x, y, w, h, k) => (bird ? r(x + 8, y - 1, w, h, k) : all(x, y + 20 - beast[1], w, h, k)), n);
    });
}
/** For the test: every word used in casting.ts can be drawn */
export const knows = (c: Cast) => (c.hat[0] === '=' ? c.hat === '=rider' || c.hat.slice(1) in BEASTS : (c.hat in HATS || c.hat === 'ninja') && c.hand in HANDS && c.colour in HUE) && c.more.every(k => k[0] !== '+' ? /^(robe|long|beard|whitebeard|mask|cape|green|pale|bare|big|small|armour|apron|zombie|skeleton|eyepatch)$/.test(k) : ['+sack'].includes(k) || k.slice(1) in BEASTS);
export const floats = (c?: Cast) => !!c && ['=ghost', '=bat', '=wisp', '=magpie'].includes(c.hat);
/** Something held, for a sign; an animal, for a stable */
export const sign = (of: string, r: Put) => HANDS[of]?.(r, HUE.navy);
export const beast = (of: string) => (r: Put) => BEASTS[of][2](r, 0);
export const isThing = (of: string) => of in HANDS;
