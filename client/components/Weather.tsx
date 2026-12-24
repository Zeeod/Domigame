/** Rain or snow over its parent. Few drops, 30 images a second at most, nothing when the page is hidden */
import React, { useEffect, useRef } from 'react';

export const Weather: React.FC<{ kind: 'pluie' | 'neige'; amount?: number }> = ({ kind, amount = 1 }) => {
    const ref = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        const canvas = ref.current, ctx = canvas?.getContext('2d');
        if (!canvas || !ctx) return;
        let w = 0, h = 0, frame = 0, last = 0;
        const snow = kind === 'neige';
        const size = () => { w = canvas.width = canvas.offsetWidth; h = canvas.height = canvas.offsetHeight; };
        size();
        const watch = new ResizeObserver(size);
        watch.observe(canvas);
        const n = Math.round(Math.min(220, (canvas.offsetWidth * canvas.offsetHeight) / (snow ? 7000 : 5500)) * amount) + 14;
        const drops = Array.from({ length: n }, () => ({ x: Math.random(), y: Math.random(), z: 0.4 + Math.random() * 0.6, a: Math.random() * 6 }));
        const draw = (t: number) => {
            frame = requestAnimationFrame(draw);
            if (t - last < 32) return;
            const dt = Math.min(0.1, (t - last) / 1000);
            last = t;
            ctx.clearRect(0, 0, w, h);
            ctx.strokeStyle = 'rgba(190, 212, 240, 0.42)';
            ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
            for (const d of drops) {
                d.y += dt * (snow ? 44 * d.z : 620 * d.z) / Math.max(120, h);
                d.a += dt;
                if (d.y > 1.02) { d.y = -0.03; d.x = Math.random(); }
                const x = d.x * w + (snow ? Math.sin(d.a * 0.9) * 14 * d.z : 0), y = d.y * h;
                ctx.beginPath();
                if (snow) { ctx.globalAlpha = d.z * 0.85; ctx.arc(x, y, 0.8 + d.z * 1.7, 0, 7); ctx.fill(); }
                else { ctx.globalAlpha = d.z; ctx.lineWidth = d.z * 1.2; ctx.moveTo(x, y); ctx.lineTo(x - 2.5 * d.z, y + 15 * d.z); ctx.stroke(); }
            }
            ctx.globalAlpha = 1;
        };
        frame = requestAnimationFrame(draw);
        return () => { cancelAnimationFrame(frame); watch.disconnect(); };
    }, [kind, amount]);
    return <canvas ref={ref} className="weather" aria-hidden="true" />;
};
