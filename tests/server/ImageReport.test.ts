import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { writeImageReport } from '../../server/ImageReports';

describe('Signaler une image', () => {
    let file: string;
    beforeEach(() => {
        file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'img-')), 'reports.jsonl');
        process.env.IMAGE_REPORT_FILE = file;
    });
    afterEach(() => { delete process.env.IMAGE_REPORT_FILE; });

    it('ajoute une ligne par signalement, avec la carte, le problème et le commentaire', () => {
        expect(writeImageReport({ cardId: 'village', problem: 'drawing', comment: '  mains   bizarres ' }, 'Tom')).toEqual({ success: true });
        expect(writeImageReport({ cardId: 'gold', problem: 'mismatch' }, 'Paul')).toEqual({ success: true });
        const lines = fs.readFileSync(file, 'utf8').trim().split('\n').map(l => JSON.parse(l));
        expect(lines).toHaveLength(2);
        expect(lines[0]).toMatchObject({ cardId: 'village', problem: 'drawing', comment: 'mains bizarres', reporter: 'Tom' });
        expect(lines[1]).toMatchObject({ cardId: 'gold', problem: 'mismatch', comment: '' });
    });

    it("accepte aussi un défaut de l'animation, avec ce qu'il faudrait", () => {
        expect(writeImageReport({ cardId: 'smithy', problem: 'film_gesture', comment: 'il faudrait un coup plus fort' }, 'Tom').success).toBe(true);
        expect(JSON.parse(fs.readFileSync(file, 'utf8'))).toMatchObject({ cardId: 'smithy', problem: 'film_gesture', comment: 'il faudrait un coup plus fort' });
    });

    it('refuse une carte ou un problème inconnus', () => {
        expect(writeImageReport({ cardId: 'pas_une_carte', problem: 'drawing' }, 'Tom').success).toBe(false);
        expect(writeImageReport({ cardId: 'village', problem: 'nimporte' }, 'Tom').success).toBe(false);
        expect(fs.existsSync(file)).toBe(false);
    });
});
