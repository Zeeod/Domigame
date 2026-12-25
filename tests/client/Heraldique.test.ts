import { describe, it, expect } from 'vitest';
import { contrastWithWhite, playerShades, shadeVars } from '../../client/utils/playerShades';
import { gainOf, logTurns } from '../../client/utils/logTurns';
import { tourDe } from '../../client/utils/tourDe';
import { bunting } from '../../client/flore/Drapeaux';
import { vine, vineSvg, winding } from '../../client/flore/vine';
import type { LogEntry } from '../../shared/types/Log';

// The colours given to the players (server/GameRoomV2.ts)
const COLOURS = ['#e74c3c', '#2ecc71', '#3498db', '#f1c40f', '#9b59b6', '#e67e22', '#1abc9c', '#e91e63',
    '#badc58', '#7ed6df', '#be2edd', '#c49a6c', '#7f9fd1', '#bdc3c7', '#ecf0f1', '#ff9f9f'];

describe('Couleurs des joueurs en fond', () => {
    it('le texte blanc se lit sur toutes les couleurs', () => {
        for (const c of COLOURS) for (const shade of playerShades(c)) expect(contrastWithWhite(shade), `${c} → ${shade}`).toBeGreaterThanOrEqual(4.5);
    });
    it('une couleur inconnue ou absente ne casse rien', () => {
        expect(playerShades('red')).toHaveLength(2);
        expect(shadeVars(undefined)).toEqual({});
    });
});

describe('Journal par tour', () => {
    let k = 0;
    const line = (type: LogEntry['type'], playerId: string, payload: any = {}, message = ''): LogEntry => ({ id: `l${++k}`, timestamp: k, type, playerId, payload, message });
    const text = (playerId: string, t: string) => line('TEXT', playerId, { text: t }, t);

    it('reconnaît ce qu’une carte a donné, et rien d’autre', () => {
        expect(gainOf('Alix gagne +2 Actions.')).toBe('+2 Actions');
        expect(gainOf('Alix gagne +1 💰.')).toBe('+1 💰');
        expect(gainOf('Alix pioche 3 cartes.')).toBe('+3 cartes');
        expect(gainOf('Alix remet sa défausse (4 cartes) sur sa pioche.')).toBeNull();
        expect(gainOf('Alix piochera +2 cartes au prochain tour.')).toBeNull();
    });

    it('range les lignes par tour et les gains sur la carte jouée', () => {
        const turns = logTurns([
            text('system', 'La partie commence.'),
            line('TURN_START', 'a', { index: 1 }), line('PLAY_CARD', 'a', { cardId: 'village' }), text('a', 'Alix pioche 1 carte.'), text('a', 'Alix gagne +2 Actions.'),
            line('TURN_START', 'b', { index: 1 }), text('b', 'Bob gagne +1 Achat.'),
        ]);
        expect(turns.map(t => t.start?.playerId)).toEqual([undefined, 'a', 'b']);
        expect(turns[1].lines).toHaveLength(1);
        expect(turns[1].lines[0].gains).toEqual(['+1 carte', '+2 Actions']);
        // Without a card before it, the line stays
        expect(turns[2].lines).toHaveLength(1);
    });

    it('ne donne pas à une carte le gain d’un autre joueur, ni celui qui suit une autre ligne', () => {
        const [turn] = logTurns([line('PLAY_CARD', 'a', { cardId: 'council_room' }), text('b', 'Bob pioche 1 carte.'), text('a', 'Alix gagne +1 Achat.')]);
        expect(turn.lines.map(l => l.gains)).toEqual([undefined, undefined, undefined]);
    });
});

it('« Tour d’Alix », « Tour de Bob »', () => {
    expect([tourDe('Alix'), tourDe('Émile'), tourDe('Bob')]).toEqual(['Tour d’Alix', 'Tour d’Émile', 'Tour de Bob']);
});

describe('Lianes', () => {
    it('même graine, même dessin, sans nombre invalide', () => {
        const draw = () => vineSvg(vine(winding([0, 0], [0, 600], 50, 9, 3), { seed: 3, roses: [[0, 10], [0.5, 12], [1, 9]] }));
        expect(draw()).toBe(draw());
        expect(draw()).not.toMatch(/NaN|Infinity|undefined/);
    });
    it('part et arrive où on le demande', () => {
        const points = winding([10, 20], [310, 20], 50, 6, 2);
        expect(points[0]).toEqual([10, 20]);
        expect(points[points.length - 1]).toEqual([310, 20]);
    });
});

describe('Fanions', () => {
    it('restent entre les deux points, sans nombre invalide', () => {
        const svg = bunting(100, 400, 6);
        expect(svg).not.toMatch(/NaN|Infinity|undefined/);
        const xs = [...svg.matchAll(/translate\(([\d.-]+) /g)].map(m => +m[1]);
        expect(xs.length).toBeGreaterThan(6);
        expect(Math.min(...xs)).toBeGreaterThan(100);
        expect(Math.max(...xs)).toBeLessThan(400);
    });
    it('un petit espace garde au moins trois fanions', () => {
        expect(bunting(0, 70, 0).match(/translate/g)).toHaveLength(3);
    });
});
