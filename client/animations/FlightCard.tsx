/**
 * A card on its way from one place to another. Where it leaves from, its path and where it lands must be
 * readable at a glance: a gained card rises from its pile, travels with a trail in the colour of the
 * player who gets it, and drops on their discard pile.
 */
import React, { useRef } from 'react';
import { motion } from 'framer-motion';
import { CardFrame } from '../components/CardFrame';
import { fx, rand } from '../fx/fx';
import { FLIGHT_MS, type FlightKind } from '../../shared/rythme';


export interface Flight {
    id: string;
    kind: FlightKind;
    cardId: string;
    from: DOMRect;
    to: DOMRect;
    delay: number;
    glow?: string;
    /** Trail, as 0xrrggbb */
    trail?: number;
}

const PATHS: Record<FlightKind, { times: number[]; ease: any; at: number[]; grow: number[]; turn: number[]; opacity: number[] }> = {
    // Out of the pile, held a moment, then away
    gain: { times: [0, 0.2, 0.34, 0.68, 1], ease: ['easeOut', 'linear', 'easeIn', 'easeOut'], at: [0, 0, 0.02, 0.55, 1], grow: [1, 1.3, 1.32, 1.12, 1], turn: [0, -3, -3, 5, 0], opacity: [1, 1, 1, 1, 1] },
    // Thrown by a spell: no pause, and faster and faster
    curse: { times: [0, 0.3, 1], ease: ['easeOut', 'easeIn'], at: [0, 0.05, 1], grow: [1, 1.25, 1], turn: [0, -6, 4], opacity: [1, 1, 1] },
    play: { times: [0, 0.5, 1], ease: ['easeOut', 'easeIn'], at: [0, 0.6, 1], grow: [1, 1.08, 1], turn: [0, 2, 0], opacity: [1, 1, 1] },
    sweep: { times: [0, 0.5, 1], ease: ['easeIn', 'easeOut'], at: [0, 0.42, 1], grow: [1, 1, 0.95], turn: [0, -7, -2], opacity: [1, 1, 0.9] },
    discard: { times: [0, 0.35, 1], ease: ['easeOut', 'easeInOut'], at: [0, 0.12, 1], grow: [1, 1.08, 1], turn: [0, -4, 0], opacity: [1, 1, 1] },
    trash: { times: [0, 0.3, 1], ease: ['easeOut', 'easeIn'], at: [0, 0.06, 1], grow: [1, 1.1, 1], turn: [0, 4, -12], opacity: [1, 1, 0.35] },
};

export const FlightCard: React.FC<{ flight: Flight }> = ({ flight: f }) => {
    const p = PATHS[f.kind];
    const started = useRef(false);
    const dx = f.to.left + f.to.width / 2 - (f.from.left + f.from.width / 2);
    const dy = f.to.top + f.to.height / 2 - (f.from.top + f.from.height / 2);
    // Drawn as a whole card at a readable size, whatever the shape of the pile, then scaled
    const width = Math.max(100, f.from.width, f.to.width), height0 = width * 1.5;
    const start = f.from.width / width, end = f.to.width / width;
    // On a phone the piles are tiny: a gained card is shown bigger on the way
    const gained = f.kind === 'gain' || f.kind === 'curse';
    const held = gained ? Math.max(1, 84 / (f.from.width * 1.3)) : 1;
    const arc = gained ? Math.min(90, Math.abs(dx) * 0.16 + 24) : f.kind === 'play' ? 14 : Math.min(50, Math.abs(dx) * 0.1);
    // Highest in the middle of the trip; a gained card first rises above its pile
    const height = (k: number, i: number) => 4 * arc * k * (1 - k) + (f.kind === 'gain' && (i === 1 || i === 2) ? 16 : 0);
    const size = (k: number) => start + (end - start) * k;
    return (
        <motion.div
            className={`anim-flight is-${gained ? 'gain' : f.kind}`}
            style={{ left: f.from.left + (f.from.width - width) / 2, top: f.from.top + (f.from.height - height0) / 2, width, height: height0, ['--glow' as any]: f.glow || 'transparent' }}
            initial={{ x: 0, y: 0, scale: start, opacity: 0, rotate: 0 }}
            animate={{
                x: p.at.map(k => dx * k),
                y: p.at.map((k, i) => dy * k - height(k, i)),
                scale: p.at.map((k, i) => size(k) * p.grow[i] * (i > 0 && i < p.at.length - 1 ? held : 1)),
                rotate: p.turn.map(t => (dx < 0 ? t : -t)),
                opacity: p.opacity,
            }}
            transition={{ duration: FLIGHT_MS[f.kind] / 1000, delay: f.delay / 1000, times: p.times, ease: p.ease }}
            onUpdate={(v: any) => {
                if (f.trail === undefined) return;
                const x = Number(v.x), y = Number(v.y);
                if (!started.current && Math.hypot(x, y) < 24) return;
                started.current = true;
                const w = width * Number(v.scale);
                fx.one('glow', {
                    x: f.from.left + f.from.width / 2 + x + rand(-0.35, 0.35) * w, y: f.from.top + f.from.height / 2 + y + rand(-0.5, 0.5) * w,
                    vx: rand(-14, 14), vy: rand(-8, 22), life: rand(380, 720), size: rand(7, 16), sizeEnd: 2, color: f.trail, alpha: 0.85,
                });
            }}
        >
            <CardFrame cardId={f.cardId} variant="full" showCost={false} />
        </motion.div>
    );
};
