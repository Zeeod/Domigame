/**
 * Line icons of the interface: one thin stroke, one colour (the one of the text around them), on a 24 x 24 grid.
 * Shapes from Feather (MIT, Cole Bemis) and Lucide (ISC, Lucide contributors).
 */
import type { IconeName } from './Icone';

const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
/** A round dot, drawn by the stroke itself */
const dot = (x: number, y: number) => `M${x} ${y}h.01`;

export const TRAITS: Record<IconeName, string> = {
    bourse: 'M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4ZM3 6h18M16 10a4 4 0 0 1-8 0',
    epees: 'M13 2 3 14h9l-1 8 10-12h-9l1-8Z',
    sceau: 'M6 3h12l4 6-10 13L2 9ZM11 3 8 9l4 13 4-13-3-6M2 9h20',
    brasero: 'M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5Z',
    engrenage: 'M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2Z' + circle(12, 12, 3),
    chateau: 'M22 20v-9H2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2ZM18 11V4H6v7M15 22v-4a3 3 0 0 0-6 0v4M22 11V9M2 11V9M6 4V2M18 4V2M10 4V2M14 4V2',
    cor: 'M11 5 6 9H2v6h4l5 4ZM15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14',
    scarabee: 'm8 2 1.88 1.88M14.12 3.88 16 2M9 7.13v-1a3 3 0 1 1 6 0v1M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6M12 20v-9M6.53 9C4.6 8.8 3 7.1 3 5M6 13H2M3 21c0-2.1 1.7-3.9 3.8-4M20.97 5c0 2.1-1.6 3.8-3.5 4M22 13h-4M17.2 17c2.1.1 3.8 1.9 3.8 4',
    porte: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
    plume: 'M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z',
    livre: 'M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2ZM22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7Z',
    couronne: 'm2 4 3 12h14l3-12-6 7-4-7-4 7ZM5 20h14',
    ecu: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z',
    sablier: 'M5 22h14M5 2h14M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2',
    coffre: circle(8, 8, 6) + 'M18.09 10.37A6 6 0 1 1 10.34 18',
    parchemin: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8ZM14 2v6h6M16 13H8M16 17H8',
    potion: 'M10 2v7.31M14 9.3V2M8.5 2h7M14 9.3a6.5 6.5 0 1 1-4 0M5.52 16h12.96',
    des: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z' + dot(8, 8) + dot(16, 8) + dot(12, 12) + dot(8, 16) + dot(16, 16),
    coeur: 'M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78Z',
    cartes: 'M10 6h8a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2ZM16 2H6a2 2 0 0 0-2 2v13',
    medaille: circle(12, 8, 6) + 'M8.21 13.1 7 22l5-3 5 3-1.21-8.9',
    lettre: 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM22 7l-10 6L2 7',
    chope: 'M5 6h12v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2ZM17 10h1.5a2.5 2.5 0 0 1 2.5 2.5v2a2.5 2.5 0 0 1-2.5 2.5H17M9 11v6M13 11v6',
    crane: circle(9, 12, 1) + circle(15, 12, 1) + 'M8 20v2h8v-2M16 20a2 2 0 0 0 1.56-3.25 8 8 0 1 0-11.12 0A2 2 0 0 0 8 20',
    boussole: circle(12, 12, 10) + 'M16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88Z',
    lanterne: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z' + circle(12, 12, 3),
    cadenas: 'M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2ZM7 11V7a5 5 0 0 1 10 0v4',
    etendard: 'M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1ZM4 22v-7',
    piece: circle(12, 12, 9) + circle(12, 12, 5),
};

const LUNE = 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z';
const SOLEIL = circle(12, 12, 5) + 'M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42';
const GRAPHIQUE = 'M6 20v-4M12 20V10M18 20V4';
const JOUEURS = circle(9, 7, 4) + 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75';

/** Where one painted object stood for several ideas, the symbol asked for says which drawing fits */
export const TRAITS_PAR_SYMBOLE: Record<string, string> = {
    '🔇': 'M11 5 6 9H2v6h4l5 4ZM22 9l-6 6M16 9l6 6',
    '📈': GRAPHIQUE, '📊': GRAPHIQUE,
    '⏪': 'M3 7v6h6M21 17a9 9 0 0 0-15-6.7L3 13',
    '⏱️': circle(12, 12, 10) + 'M12 6v6l4 2',
    '♻️': 'M23 4v6h-6M20.49 15a9 9 0 1 1-2.12-9.36L23 10', '🔄': 'M23 4v6h-6M20.49 15a9 9 0 1 1-2.12-9.36L23 10',
    '💬': 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z',
    '📥': 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3',
    '💾': 'M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2ZM17 21v-8H7v8M7 3v5h8',
    '🎬': 'M5 3l14 9-14 9Z',
    '🤖': 'M5 9h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2ZM12 9V5M9 14v2M15 14v2' + circle(12, 4, 1),
    '🚫': circle(12, 12, 10) + 'M4.93 4.93l14.14 14.14',
    '🌙': LUNE, '🌑': LUNE, '☀️': SOLEIL, '🌅': SOLEIL,
    '👥': JOUEURS, '👤': JOUEURS,
};
