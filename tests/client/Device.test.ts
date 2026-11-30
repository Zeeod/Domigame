/** Phone layout: which screens get it, and the scale of the board. */
import { describe, it, expect } from 'vitest';
import { boardScaleFor, deviceFor } from '../../client/utils/device';

describe('Téléphone', () => {
    it('reconnaît les téléphones, pas les tablettes ni les ordinateurs', () => {
        for (const [w, h] of [[360, 640], [375, 553], [390, 664], [430, 932]]) expect(deviceFor(w, h)).toBe('phone-portrait');
        for (const [w, h] of [[640, 310], [667, 331], [844, 340], [932, 430], [956, 440]]) expect(deviceFor(w, h)).toBe('phone-landscape');
        for (const [w, h] of [[768, 1024], [1024, 768], [1280, 720], [1440, 900], [1920, 1080]]) expect(deviceFor(w, h)).toBe('desktop');
    });

    it('garde assez de place au plateau, sans jamais le grossir sur ordinateur', () => {
        for (const [w, h] of [[640, 310], [667, 331], [844, 390], [932, 430]]) {
            const k = boardScaleFor('phone-landscape', w, h);
            expect(w / k).toBeGreaterThanOrEqual(1179);
            expect(h / k).toBeGreaterThanOrEqual(559);
        }
        expect(boardScaleFor('desktop', 1440, 900)).toBe(1);
        expect(boardScaleFor('desktop', 1920, 1080)).toBe(1);
        expect(boardScaleFor('desktop', 1280, 720)).toBeCloseTo(0.8);
    });
});
