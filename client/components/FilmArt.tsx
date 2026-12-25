/** The little film of a card (client/fx/films.ts), over its picture. Put it right after the <img> */
import React, { useEffect, useRef } from 'react';
import { filmInfo, loadFilm } from '../fx/films';

export interface FilmPlay { /** ms before it starts */ delay: number; loops: number; /** 1: as filmed; less: shorter */ pace: number }

/** A card held big to be read: again and again, without a sound */
export const LOOKED_AT: FilmPlay = { delay: 500, loops: Infinity, pace: 1 };

export const FilmArt: React.FC<{ cardId: string; play: FilmPlay }> = ({ cardId, play: { delay, loops, pace } }) => {
    const ref = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        const canvas = ref.current, ctx = canvas?.getContext('2d'), asked = performance.now();
        if (!canvas || !ctx) return;
        let raf = 0, gone = false;
        loadFilm(cardId).then(sheet => {
            const film = filmInfo(cardId);
            if (gone || !sheet || !film) return;
            const w = canvas.width = sheet.naturalWidth / film.cols;
            const h = canvas.height = sheet.naturalHeight / Math.ceil(film.frames / film.cols);
            let shown = -1;
            const draw = (now: number) => {
                const turn = Math.max(0, now - asked - delay) / (film.ms * pace);
                const i = turn >= loops ? film.frames - 1 : Math.floor((turn % 1) * film.frames);
                if (i !== shown) {
                    ctx.drawImage(sheet, (i % film.cols) * w, Math.floor(i / film.cols) * h, w, h, 0, 0, w, h);
                    canvas.style.opacity = '1';
                    shown = i;
                }
                if (turn < loops) raf = requestAnimationFrame(draw);
            };
            raf = requestAnimationFrame(draw);
        });
        return () => { gone = true; cancelAnimationFrame(raf); };
    }, [cardId, delay, loops, pace]);
    return <canvas ref={ref} className="living-art film-art" aria-hidden="true" />;
};
