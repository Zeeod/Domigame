// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { getPreferences, installTheme, setPreference } from '../../client/utils/preferences';

describe('Thème de l’interface', () => {
    beforeEach(() => {
        // A storage of our own: the one of the test environment is not always there
        const data = new Map<string, string>();
        vi.stubGlobal('localStorage', {
            getItem: (k: string) => data.get(k) ?? null,
            setItem: (k: string, v: string) => { data.set(k, v); },
        });
        delete document.documentElement.dataset.theme;
    });

    afterEach(() => { vi.unstubAllGlobals(); });

    it('garde le thème classique par défaut', () => {
        expect(getPreferences().theme).toBe('classic');
        const stop = installTheme();
        expect(document.documentElement.dataset.theme).toBeUndefined();
        stop();
    });

    it('bascule en direct et revient au thème classique', () => {
        const stop = installTheme();
        setPreference('theme', 'medieval');
        expect(document.documentElement.dataset.theme).toBe('medieval');
        setPreference('theme', 'classic');
        expect(document.documentElement.dataset.theme).toBeUndefined();
        stop();
    });

    it('indique le niveau d’animation, pour arrêter les ornements qui bougent', () => {
        const stop = installTheme();
        setPreference('animations', 'off');
        expect(document.documentElement.dataset.motion).toBe('off');
        setPreference('animations', 'full');
        expect(document.documentElement.dataset.motion).toBe('full');
        stop();
    });

    it('retient le choix sur l’appareil', () => {
        setPreference('theme', 'medieval');
        expect(JSON.parse(localStorage.getItem('dominion_preferences') || '{}').theme).toBe('medieval');
        const stop = installTheme();
        expect(document.documentElement.dataset.theme).toBe('medieval');
        stop();
    });

    it('montre les icônes au trait par défaut, et retient un autre choix', () => {
        expect(getPreferences().iconSet).toBe('line');
        setPreference('iconSet', 'painted');
        expect(getPreferences().iconSet).toBe('painted');
    });

    it('ancien réglage des icônes : « peintes » n’était que le défaut, « simples » était un choix', () => {
        localStorage.setItem('dominion_preferences', JSON.stringify({ theme: 'medieval', icons: 'painted' }));
        expect(getPreferences().iconSet).toBe('line');
        localStorage.setItem('dominion_preferences', JSON.stringify({ icons: 'simple' }));
        expect(getPreferences().iconSet).toBe('simple');
    });
});
