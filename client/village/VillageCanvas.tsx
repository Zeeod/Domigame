/** One village on the screen: it lives as long as it is shown */
import React, { useEffect, useRef } from 'react';
import { draw } from './draw';
import { drawRive } from './riveDraw';
import { H, W, type Man, type Village } from './engine';
import { hourOf, watch } from './store';

interface Props extends React.CanvasHTMLAttributes<HTMLCanvasElement> { village: Village; colour: string; /** Always this hour, instead of that of the clock */ day?: number; snow?: boolean; selected?: Man | null; fps?: number; still?: boolean; canvasRef?: React.RefObject<HTMLCanvasElement | null>; /** The other bank; mine: with what there is to pick up */ far?: boolean; mine?: boolean }
export const VillageCanvas: React.FC<Props> = ({ village, colour, day, snow, selected, fps = 30, still = false, canvasRef, far, mine, ...rest }) => {
    const own = useRef<HTMLCanvasElement>(null), ref = canvasRef ?? own;
    const look = useRef({ colour, snow, selected, mine });
    look.current = { colour, snow, selected, mine };
    useEffect(() => {
        const g = ref.current?.getContext('2d');
        if (!g) return;
        village.fixed = day;
        const paint = () => { const now = { ...look.current, day: village.day = hourOf(village) }; if (far) drawRive(g, village.far, now); else draw(g, village, now); };
        paint();
        if (still) { const t = setInterval(paint, 3000); return () => clearInterval(t); }
        const leave = watch(village);
        let frame = 0, last = 0;
        const loop = (t: number) => { frame = requestAnimationFrame(loop); if (t - last < 1000 / fps - 4) return; last = t; paint(); };
        frame = requestAnimationFrame(loop);
        return () => { cancelAnimationFrame(frame); leave(); };
    }, [village, fps, still, ref, far, day]);
    return <canvas {...rest} ref={ref} width={W} height={H} />;
};
