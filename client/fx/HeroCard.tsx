/**
 * A signature card shown big in front of the board (lifted from where it was, tilting in 3D), then
 * slammed where it goes. What happens at the impact is in recipes.ts.
 */
import React from 'react';
import { motion } from 'framer-motion';
import { CardFrame } from '../components/CardFrame';
import type { FilmPlay } from '../components/FilmArt';

export interface Hero {
    id: string;
    cardId: string;
    from: DOMRect;
    /** Where it is held, big */
    show: DOMRect;
    to: DOMRect;
    glow: string;
    /** In ms */
    lift: number;
    hold: number;
    slam: number;
    /** Its little film, while it is held */
    film?: FilmPlay;
}

export const HeroCard: React.FC<{ hero: Hero }> = ({ hero }) => {
    const { from, show, to, lift, hold, slam } = hero;
    const total = lift + hold + slam;
    // Drawn at its big size (sharp), then scaled down from the top-left corner
    const place = (r: DOMRect) => ({ x: r.left, y: r.top, s: r.width / show.width });
    const [a, b, c] = [place(from), place(show), place(to)];
    const side = show.left + show.width / 2 >= from.left + from.width / 2 ? 1 : -1;
    const times = [0, lift / total, (lift + hold) / total, 1];
    const ease = ['easeOut', 'linear', [0.7, 0, 1, 0.6]] as any;
    return (
        <motion.div
            className="fx-hero"
            style={{ width: show.width, height: show.height, transformOrigin: '0 0', ['--glow' as any]: hero.glow }}
            initial={{ x: a.x, y: a.y, scale: a.s }}
            animate={{ x: [a.x, b.x, b.x, c.x], y: [a.y, b.y, b.y - 8, c.y], scale: [a.s, 1, 1.03, c.s] }}
            transition={{ duration: total / 1000, times, ease }}
        >
            <motion.div
                className="fx-hero-turn"
                initial={{ rotateX: 0, rotateY: 0, rotateZ: 0 }}
                animate={{ rotateX: [24, 6, 0, 0], rotateY: [-28 * side, 8 * side, -5 * side, 0], rotateZ: [-5 * side, 2 * side, 0, 0] }}
                transition={{ duration: total / 1000, times, ease }}
            >
                <CardFrame cardId={hero.cardId} variant="full" showCost={false} alive film={hero.film} />
            </motion.div>
        </motion.div>
    );
};
