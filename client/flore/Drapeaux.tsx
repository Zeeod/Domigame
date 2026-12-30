/** Medieval theme: the banners of the players, the bunting, the crossed lances of the turn banner, the illuminated initials */
import React from 'react';
import type { Blason } from '../../shared/blason';
import { PlayerArms } from '../components/Blason';
import { shadeVars } from '../utils/playerShades';
import { ORNES, type Orne } from './ornes';
import './Drapeaux.css';

export interface Bearer { id: string; name: string; color: string }

const CLOTH = 'M8 9H56V116L48 130 40 116 32 136 24 116 16 130 8 116Z';

/** A banner hanging from its rod, in the colours of a player, with their arms */
export const Gonfanon: React.FC<{ player: Bearer; arms?: Blason; width: number }> = ({ player, arms, width }) => (
    <div className="gonfanon" style={{ ...shadeVars(player.color), width, height: width * 2.2 }}>
        <svg viewBox="0 0 64 140" width="100%" height="100%">
            <path d={CLOTH} fill="var(--pc1)" />
            <path d="M32 9H56V116L48 130 40 116 32 136Z" fill="var(--pc2)" />
            <path d="M8 9H56V24H8Z" fill="#e3b23c" />
            <path d="M8 16.5l4-4 4 4-4 4zM16 16.5l4-4 4 4-4 4zM24 16.5l4-4 4 4-4 4zM32 16.5l4-4 4 4-4 4zM40 16.5l4-4 4 4-4 4zM48 16.5l4-4 4 4-4 4z" fill="#b3202c" />
            <path d="M32 84l7 9-7 9-7-9z" fill="#e3b23c" />
            <path d="M8 116L16 130 24 116 32 136 40 116 48 130 56 116" fill="none" stroke="#e3b23c" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
            <path d="M8 24V116M56 24V116" stroke="#e3b23c" strokeWidth="2" />
            <path d="M3 7H61" stroke="#c08a2a" strokeWidth="4" strokeLinecap="round" />
            <circle cx="3.5" cy="7" r="3.5" fill="#f4cf6a" /><circle cx="60.5" cy="7" r="3.5" fill="#f4cf6a" />
        </svg>
        <PlayerArms id={player.id} name={player.name} arms={arms} size={width * 0.72} />
    </div>
);

/** What hangs on a cord between two points, in swags of about 130 px: little flags, or the things of the place */
export function bunting(from: number, to: number, y: number, first = 0, { cord, hangings }: Orne = ORNES.fleuri): string {
    const swags = Math.max(1, Math.round((to - from) / 130)), w = (to - from) / swags, n = Math.max(3, Math.round(w / 23)), sag = 13;
    let out = '';
    for (let s = 0; s < swags; s++) {
        const x0 = from + s * w;
        // A web or a net between the cord and its two ends
        if (cord.web) out += [0.3, 0.62].map(k => `<path d="M${(x0 + w * 0.08 * k).toFixed(1)} ${y}q${(w * (0.5 - 0.08 * k)).toFixed(1)} ${(sag * 2 * (1 - k)).toFixed(1)} ${(w * (1 - 0.16 * k)).toFixed(1)} 0" fill="none" stroke="${cord.web}" stroke-width=".8" stroke-opacity=".6"/>`).join('')
            + Array.from({ length: 7 }, (_, i) => { const t = (i + 1) / 8, x = x0 + w * t; return `<path d="M${x.toFixed(1)} ${(y + sag * 4 * t * (1 - t)).toFixed(1)}L${(x0 + w * (0.5 + (t - 0.5) * 0.86)).toFixed(1)} ${y}" stroke="${cord.web}" stroke-width=".8" stroke-opacity=".6"/>`; }).join('');
        out += `<path d="M${x0.toFixed(1)} ${y}q${(w / 2).toFixed(1)} ${sag * 2} ${w.toFixed(1)} 0" fill="none" stroke="${cord.colour}" stroke-width="${cord.width ?? 1.6}"/>`;
        for (let i = 0; i < n; i++) {
            const t = (i + 0.5) / n, x = x0 + w * t, dy = sag * 4 * t * (1 - t), tilt = Math.atan2(sag * 4 * (1 - 2 * t), w) * 180 / Math.PI, k = (first + s * n + i) % hangings.length;
            out += `<g transform="translate(${x.toFixed(1)} ${(y + dy).toFixed(1)}) rotate(${tilt.toFixed(1)})"><g class="fanion" data-couleur="${k}">${hangings[k]}</g></g>`;
        }
    }
    for (let s = 0; s <= swags; s++) out += `<circle cx="${(from + s * w).toFixed(1)}" cy="${y}" r="3" fill="${cord.knot[0]}" stroke="${cord.knot[1]}"/>`;
    return out;
}

/** Two crossed lances and their pennons, behind the arms of the turn banner */
export const Lances: React.FC = () => (
    <svg className="lances" viewBox="-130 -100 260 200" aria-hidden="true">
        {[1, -1].map(m => (
            <g key={m} transform={`scale(${m} 1) rotate(38)`}>
                <path d="M0 -112V104" stroke="#8a5a2b" strokeWidth="5" strokeLinecap="round" />
                <path d="M0 -128L6 -112 0 -104 -6 -112Z" fill="#e6ebf2" />
                <path d="M2 -102C22 -110 34 -94 62 -101L50 -88 62 -74C36 -68 22 -84 2 -76Z" fill="var(--pc1, #c62b3a)" stroke="#e3b23c" strokeWidth="2" strokeLinejoin="round" />
                <path d="M2 -93C22 -100 34 -86 54 -91V-85C34 -78 22 -92 2 -85Z" fill="#e3b23c" />
            </g>
        ))}
    </svg>
);

const TINTS = { azur: ['var(--orne-1, #1f5fb8)', 'var(--orne-2, #c62b3a)'], gueules: ['var(--orne-2, #c62b3a)', 'var(--orne-3, #1f8a52)'] };

/** An illuminated initial: gold leaf, two colours, white filigree. The word is read whole by screen readers */
export const Lettrine: React.FC<{ word: string; tint?: keyof typeof TINTS }> = ({ word, tint = 'azur' }) => (
    <span className="mot-enlumine" role="text" aria-label={word}>
        <svg className="lettrine" viewBox="0 0 40 40" aria-hidden="true">
            <rect x="0.5" y="0.5" width="39" height="39" rx="4" fill="#f0c24b" stroke="#9a6a1a" />
            <rect x="4" y="4" width="32" height="32" rx="1.5" fill={TINTS[tint][0]} />
            <path d="M36 4V36H4Z" fill={TINTS[tint][1]} />
            <g fill="none" stroke="#fff" strokeOpacity="0.8" strokeWidth="1.3" strokeLinecap="round">
                <path d="M7 15C7 9 9 7 15 7M33 25C33 31 31 33 25 33" />
            </g>
            <text x="20" y="31" textAnchor="middle" fontFamily="Cinzel, Georgia, serif" fontWeight="900" fontSize="31" fill="#ffe08a" stroke="#4a2c06" strokeWidth="3" strokeLinejoin="round" paintOrder="stroke">{word[0]}</text>
        </svg>
        <span aria-hidden="true">{word.slice(1)}</span>
    </span>
);
