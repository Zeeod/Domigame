/** The end of the game comes closer: the edges of the table glow like embers, then beat like a heart */
import React from 'react';
import './Suspense.css';

export const Suspense: React.FC<{ level: number }> = ({ level }) => (
    <div className={`suspense ${level >= 0.7 ? 'is-near' : ''}`} style={{ ['--suspense' as any]: level.toFixed(2) }} aria-hidden="true">
        <i />
        {level >= 0.35 && Array.from({ length: Math.round(level * 16) }, (_, n) => (
            <b key={n} style={{ left: `${(n * 37 + 9) % 100}%`, animationDelay: `${-((n * 1.7) % 9)}s`, animationDuration: `${7 + (n % 5)}s` }} />
        ))}
    </div>
);
