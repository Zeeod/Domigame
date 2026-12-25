/** A canvas over a card's picture, where the picture lives (client/fx/livingArt.ts). Put it right after the <img> */
import React, { useEffect, useRef } from 'react';
import { animateArt } from '../fx/livingArt';
import { themeFor, type Theme } from '../fx/themes';

export const LivingArt: React.FC<{ cardId?: string; theme?: Theme }> = ({ cardId = '', theme }) => {
    const ref = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        const canvas = ref.current, img = canvas?.previousElementSibling;
        if (!canvas || !(img instanceof HTMLImageElement)) return;
        const stop = animateArt({ canvas, img, theme: theme ?? themeFor(cardId) });
        return () => { stop(); canvas.style.opacity = '0'; };
    }, [cardId, theme]);
    return <canvas ref={ref} className="living-art" aria-hidden="true" />;
};

/** Leans towards the pointer, like a card held in the hand */
export const TiltBox: React.FC<{ children: React.ReactNode; max?: number; /** Distance of the eye, in pixels */ depth?: number }> = ({ children, max = 9, depth = 900 }) => {
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const onMove = (e: PointerEvent) => {
            const x = e.clientX / window.innerWidth * 2 - 1, y = e.clientY / window.innerHeight * 2 - 1;
            el.style.transform = `perspective(${depth}px) rotateY(${(x * max).toFixed(2)}deg) rotateX(${(-y * max).toFixed(2)}deg)`;
        };
        window.addEventListener('pointermove', onMove, { passive: true });
        return () => window.removeEventListener('pointermove', onMove);
    }, [max, depth]);
    return <div ref={ref} style={{ transition: 'transform 0.18s ease-out' }}>{children}</div>;
};
