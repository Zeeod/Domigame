/** The little film of a card (client/fx/films.ts), over its picture. Put it right after the <img> */
import React, { useEffect, useRef } from 'react';
import { FILM_LIFT, filmInfo, loadFilm } from '../fx/films';

export interface FilmPlay { /** ms before it starts */ delay: number; loops: number; /** Another number: from the start again */ again?: number }

/** A card held big to be read: again and again, without a sound */
export const LOOKED_AT: FilmPlay = { delay: 500, loops: Infinity };
/** On the table: in step with the big card shown in front, then small, as long as it lies there */
export const onTable = (copies: number): FilmPlay => ({ delay: FILM_LIFT, loops: Infinity, again: copies });

export const FilmArt: React.FC<{ cardId: string; play: FilmPlay }> = ({ cardId, play: { delay, loops, again } }) => {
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
                const turn = Math.max(0, now - asked - delay) / film.ms;
                // Over: back to the still picture
                if (turn >= loops) { canvas.style.opacity = '0'; return; }
                const i = Math.floor((turn % 1) * film.frames);
                if (i !== shown) {
                    ctx.drawImage(sheet, (i % film.cols) * w, Math.floor(i / film.cols) * h, w, h, 0, 0, w, h);
                    canvas.style.opacity = '1';
                    shown = i;
                }
                raf = requestAnimationFrame(draw);
            };
            raf = requestAnimationFrame(draw);
        });
        return () => { gone = true; cancelAnimationFrame(raf); };
    }, [cardId, delay, loops, again]);
    return <canvas ref={ref} className="living-art film-art" aria-hidden="true" />;
};
