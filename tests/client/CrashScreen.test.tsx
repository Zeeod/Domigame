// @vitest-environment jsdom
/** A crash of the display is reported, and the player can come back. */
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { CrashScreen } from '../../client/components/BugReport';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

describe('Écran de secours', () => {
    it('signale le plantage tout seul et permet de revenir', async () => {
        const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const send = vi.fn(async (_data: any) => ({ success: true }));
        let broken = true;
        const Board = () => { if (broken) throw new Error('carte inconnue'); return <p>plateau</p>; };
        const host = document.createElement('div');
        document.body.appendChild(host);
        const root = createRoot(host);
        await act(async () => root.render(<CrashScreen send={send}><Board /></CrashScreen>));
        expect(host.textContent).toContain('a planté');
        expect(send).toHaveBeenCalledTimes(1);
        expect(send.mock.calls[0][0].comment).toContain('carte inconnue');
        broken = false;
        const back = Array.from(host.querySelectorAll('button')).find(b => b.textContent === 'Revenir à la partie')!;
        await act(async () => back.click());
        expect(host.textContent).toBe('plateau');
        await act(async () => root.unmount());
        quiet.mockRestore();
    });
});
