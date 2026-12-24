/**
 * The little Kingdom behind the played cards: it grows with the cards the player owns (fx/village.ts), under a sky
 * that goes from morning to night as the game advances (fx/day.ts).
 */
import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { lamps, shade, skyLow, skyTop, type Weather as Kind } from '../fx/day';
import { villageOf } from '../fx/village';
import { usePreference } from '../utils/preferences';
import { Weather } from './Weather';
import './VillageScene.css';

const WALL = '#cbb692', TIMBER = '#5d4026', STONE = '#8f8a80', STONE2 = '#746f67', ROOF = '#8d3f2a', SLATE = '#4a5566', THATCH = '#a98645';
const Win: React.FC<{ x: number; y: number; w?: number; h?: number }> = ({ x, y, w = 5, h = 7 }) => <rect x={x} y={y} width={w} height={h} className="vs-window" />;

const House: React.FC<{ roof: string; wide?: boolean }> = ({ roof, wide }) => {
    const w = wide ? 44 : 32;
    return <g><rect x={-w / 2} y={-24} width={w} height={24} fill={WALL} /><path d={`M${-w / 2} -24V0M0 -24V0M${w / 2} -24V0M${-w / 2} -13H${w / 2}`} stroke={TIMBER} strokeWidth={2} />
        <rect x={w / 2 - 12} y={-48} width={6} height={14} fill={STONE2} /><path d={`M${-w / 2 - 5} -23L0 -46L${w / 2 + 5} -23Z`} fill={roof} /><Win x={-w / 2 + 5} y={-21} /><rect x={4} y={-11} width={7} height={11} fill="#4a3018" /></g>;
};
const Keep: React.FC<{ h: number; w?: number; flag?: string }> = ({ h, w = 34, flag }) => <g>
    <rect x={-w / 2} y={-h} width={w} height={h} fill={STONE} /><rect x={w / 6} y={-h} width={w / 3} height={h} fill={STONE2} opacity={0.6} />
    <path d={`M${-w / 2 - 4} ${-h - 10}h7v5h6v-5h7v5h${w - 32}v-5h7v5h6v-5h7V${-h + 4}H${-w / 2 - 4}Z`} fill={STONE} />
    <Win x={-2.500} y={-h + 14} h={9} w={4.500} />{h > 60 && <Win x={-2.500} y={-h + 40} h={9} w={4.500} />}
    {flag && <><path d={`M0 ${-h - 5}V${-h - 34}`} stroke="#3a2a18" strokeWidth={2} /><path className="vs-flag" d={`M1 ${-h - 34}l20 5-20 7z`} fill={flag} /></>}
</g>;

/** One building of each kind, its foot at (0, 0). n: how many cards have built it */
const BUILD = {
    castle: (n: number, flag: string) => <g>
        {n >= 4 && <><rect x={-112} y={-34} width={224} height={34} fill={STONE2} /><path d="M-112 -40h12v6h12v-6h12v6h12v-6h12v6h12v-6h12v6h12v-6h12v6h12v-6h12v6h12v-6h12v6h12v-6h12v6h12v-6h12v6h12v-6h8v8h-224z" fill={STONE} /></>}
        {n >= 5 && [-112, 112].map(x => <g key={x} transform={`translate(${x} 0)`}><Keep h={56} w={34} flag={n >= 7 ? flag : undefined} /></g>)}
        {n >= 2 && <g transform="translate(-44 0)"><Keep h={82} w={34} flag={n >= 6 ? flag : undefined} /></g>}
        {n >= 3 && <g transform="translate(44 0)"><Keep h={82} w={34} flag={n >= 6 ? flag : undefined} /></g>}
        <Keep h={Math.min(150, 84 + n * 11)} w={50} flag={flag} /><path d="M-9 0v-16a9 9 0 0 1 18 0V0z" fill="#33251a" />
    </g>,
    manor: (n: number) => <g><rect x={-36} y={-36} width={72} height={36} fill={WALL} /><path d="M-42 -35L-22 -60H22L42 -35Z" fill={SLATE} />{n > 1 && <g transform="translate(-42 0)"><rect x={-9} y={-52} width={18} height={52} fill={STONE} /><path d="M-13 -52L0 -78L13 -52Z" fill={SLATE} /><Win x={-2} y={-42} /></g>}{n > 2 && <g transform="translate(42 0)"><rect x={-9} y={-52} width={18} height={52} fill={STONE} /><path d="M-13 -52L0 -78L13 -52Z" fill={SLATE} /><Win x={-2} y={-42} /></g>}<Win x={-24} y={-28} /><Win x={-11} y={-28} /><Win x={18} y={-28} /><path d="M-1 0v-12a5 5 0 0 1 10 0V0z" fill="#3c2816" /></g>,
    church: (n: number) => <g><rect x={-14} y={-34} width={56} height={34} fill="#b9b1a1" /><path d="M-16 -33L-2 -54H34L46 -33Z" fill={SLATE} /><rect x={-30} y={-64} width={20} height={64} fill="#c6beae" /><path d="M-33 -63L-20 -100L-7 -63Z" fill={SLATE} /><path d="M-20 -113v14M-25 -108h10" stroke="#d9b45a" strokeWidth={2.500} />{[0, 13, 26].map(x => <Win key={x} x={x} y={-25} h={13} />)}<Win x={-22.500} y={-50} h={10} />{n > 2 && <circle cx={-20} cy={-72} r={4} fill="#e8d38c" />}</g>,
    tower: (n: number) => <g><path d="M-13 0L-10 -72H10L13 0Z" fill="#6c6478" /><path d="M-16 -71L2 -122L16 -71Z" fill="#4b3a6b" /><Win x={-3} y={-62} h={9} /><Win x={-3} y={-34} h={9} />{n > 2 && <circle cx={2} cy={-124} r={5} className="vs-orb" />}</g>,
    mill: () => <g><path d="M-15 0L-10 -48H10L15 0Z" fill="#d6c7a6" /><path d="M-13 -47L0 -64L13 -47Z" fill={THATCH} /><Win x={-3} y={-28} /><g transform="translate(0 -46)"><g className="vs-sails">{[0, 90, 180, 270].map(r => <path key={r} d="M-1.500 0V-38H9V-8H1.500V0Z" fill="#efe5cd" stroke={TIMBER} strokeWidth={1.500} transform={`rotate(${r})`} />)}</g></g></g>,
    forge: () => <g><rect x={-24} y={-22} width={48} height={22} fill={STONE2} /><path d="M-29 -21L-14 -38H16L29 -21Z" fill="#59463a" /><rect x={9} y={-54} width={10} height={24} fill={STONE} /><path d="M-15 0v-13h16V0z" className="vs-fire" />{[0, 1, 2].map(i => <circle key={i} cx={14} cy={-58} r={5} className="vs-smoke" style={{ animationDelay: `${i * 1.3}s` }} />)}</g>,
    market: (n: number) => <g>{Array.from({ length: Math.min(4, Math.ceil(n / 2)) }, (_, i) => <g key={i} transform={`translate(${i * 32 - 32} 0)`}><path d="M-12 -18V0M12 -18V0" stroke={TIMBER} strokeWidth={2.500} /><rect x={-13} y={-9} width={26} height={6} fill="#7b5631" /><path d="M-16 -17L-12 -29H12L16 -17Z" fill={['#b83a34', '#2f6aa8', '#3c8a4e', '#c98a2b'][i]} /><path d="M-6 -29L-8 -17H0V-29ZM6 -29L8 -17H16L12 -29Z" fill="#f1e6cb" /></g>)}</g>,
    stable: () => <g><rect x={-30} y={-20} width={60} height={20} fill="#7d5935" /><path d="M-35 -19L-26 -36H26L35 -19Z" fill={THATCH} />{[-20, -2, 16].map(x => <path key={x} d={`M${x - 6} 0v-11a6 6 0 0 1 12 0V0z`} fill="#2f2013" />)}</g>,
    mine: () => <g><path d="M-44 0Q-30 -36 -6 -40Q24 -38 46 0Z" fill="#6f685e" /><path d="M-10 0v-15h20V0z" fill="#1d1712" /><path d="M-12 0v-18h24V0" fill="none" stroke={TIMBER} strokeWidth={4} /></g>,
    camp: (n: number) => <g>{Array.from({ length: Math.min(4, n) }, (_, i) => <g key={i} transform={`translate(${i * 27 - 34} ${i % 2 * 4})`}><path d="M-13 0L0 -24L13 0Z" fill={i % 2 ? '#a83a33' : '#d9cba8'} /><path d="M-3 0L0 -12L3 0Z" fill="#33241a" /></g>)}</g>,
    camp_fires: () => <g><path d="M-8 0L8 -4M-8 -4L8 0" stroke={TIMBER} strokeWidth={3} /><path d="M-6 -3Q-8 -12 0 -20Q8 -12 6 -3Z" className="vs-fire" /></g>,
    harbour: (n: number) => <g><path d="M-70 0Q0 -9 74 0V26H-70Z" fill="#3f7ba3" /><path d="M-58 8h26M-6 14h30M30 6h22" stroke="#a7d1e6" strokeWidth={2} opacity={0.7} />{Array.from({ length: Math.min(3, n) }, (_, i) => <g key={i} transform={`translate(${i * 42 - 42} ${8 + i % 2 * 4})`}><g className="vs-boat" style={{ animationDelay: `${i * 0.8}s` }}><path d="M-15 -5H15L10 4H-10Z" fill="#6b4526" /><path d="M0 -5V-34" stroke={TIMBER} strokeWidth={2} /><path d="M2 -33Q16 -22 2 -10Z" fill="#f0e8d3" /></g></g>)}</g>,
    graves: (n: number) => <g>{Array.from({ length: Math.min(6, n) }, (_, i) => <path key={i} d="M-4 0v-10a4 4 0 0 1 8 0V0z" transform={`translate(${i * 14 - 32} ${i % 2 * 4})`} fill="#857f86" />)}<path d="M46 0c-2-14-2-22 1-32M47 -16l10-9M46 -22l-10-8" stroke="#3b322d" strokeWidth={3} fill="none" /></g>,
};
/** Their place: x, y of the foot, size. The far ones first */
const PLACES: [keyof typeof BUILD, number, number, number][] = [
    ['castle', 610, 146, 0.92], ['tower', 905, 156, 0.85], ['manor', 330, 162, 0.95], ['church', 455, 184, 0.95], ['mine', 1060, 172, 1],
    ['mill', 190, 176, 1.050], ['forge', 770, 194, 1.050], ['stable', 940, 214, 1], ['graves', 90, 196, 0.95], ['market', 612, 222, 1.050],
    ['camp', 300, 236, 1], ['camp_fires', 392, 240, 1], ['harbour', 1080, 232, 1.050],
];
const HOUSES: [number, number, string, boolean?][] = [
    [540, 198, ROOF], [690, 200, THATCH, true], [505, 226, THATCH], [735, 228, ROOF], [400, 206, ROOF, true], [840, 206, SLATE], [255, 206, THATCH],
    [870, 238, ROOF, true], [455, 246, SLATE], [680, 250, ROOF], [160, 226, ROOF], [790, 254, THATCH, true], [560, 256, ROOF, true], [985, 250, THATCH],
];
const FARMS: [number, number][] = [[230, 252], [130, 258], [330, 264], [950, 268], [40, 238], [1150, 196]];

const Rise: React.FC<{ x: number; y: number; k?: number; still: boolean; children: React.ReactNode }> = ({ x, y, k = 1, still, children }) => (
    <g transform={`translate(${x} ${y})`}>
        <motion.g initial={still ? false : { scale: 0, opacity: 0 }} animate={{ scale: k, opacity: 1 }} transition={{ type: 'spring', stiffness: 160, damping: 13 }} style={{ originX: '0px', originY: '0px', transformBox: 'view-box' as any }}>{children}</motion.g>
    </g>
);

export const VillageScene: React.FC<{ owned: Record<string, number>; day: number; weather: Kind; colour: string }> = ({ owned, day, weather, colour }) => {
    const still = usePreference('animations') !== 'full';
    const key = JSON.stringify(owned);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const v = useMemo(() => villageOf(owned), [key]);
    const snow = weather === 'neige';
    // The sun goes up then down, the moon follows
    const sun = Math.min(1, day / 0.8), moon = Math.max(0, (day - 0.75) / 0.25);
    return (
        <aside className={`village-scene${still ? ' still' : ''}`} aria-hidden="true" style={{ ['--lamps' as any]: lamps(day) }}>
            <svg viewBox="0 0 1200 290" preserveAspectRatio="xMidYMax slice">
                <defs>
                    <linearGradient id="vs-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" className="vs-stop" stopColor={skyTop(day)} /><stop offset="0.75" className="vs-stop" stopColor={skyLow(day)} /></linearGradient>
                </defs>
                <rect width={1200} height={290} fill="url(#vs-sky)" />
                <g className="vs-stars" style={{ opacity: weather === 'clair' ? moon : 0 }} fill="#fff">{Array.from({ length: 40 }, (_, i) => <circle key={i} cx={(i * 337) % 1200} cy={(i * 71) % 120} r={i % 5 ? 1 : 1.700} />)}</g>
                <circle className="vs-orbit" r={17} cx={160 + sun * 880} cy={118 - Math.sin(sun * Math.PI) * 84 + (day > 0.8 ? 80 : 0)} fill={day > 0.5 ? '#ffb45a' : '#fff0b8'} opacity={weather === 'clair' ? 1 : 0.35} />
                <circle className="vs-orbit" r={14} cx={300 + moon * 120} cy={130 - moon * 92} fill="#eef0ff" opacity={moon * (weather === 'clair' ? 1 : 0.4)} />
                <path d="M0 150Q130 92 280 128T560 112T840 118T1200 96V290H0Z" fill={snow ? '#b9c6d4' : '#6d8a72'} />
                <path d="M0 180Q200 138 420 160Q610 118 800 158Q1000 130 1200 172V290H0Z" fill={snow ? '#d7dfe8' : '#6f9350'} />
                <path d="M0 214Q300 186 600 200T1200 206V290H0Z" fill={snow ? '#e8edf2' : '#5f8543'} />
                <path d="M560 290Q590 240 606 214Q616 180 610 150" fill="none" stroke={snow ? '#c9c4bb' : '#b79f70'} strokeWidth={11} opacity={0.8} />
                {FARMS.slice(0, v.farms).map(([x, y], i) => <Rise key={`f${i}`} x={x} y={y} still={still}><path d="M-46 0L-32 -16H38L48 0Z" fill={['#c9a63f', '#8aa643', '#b98a35'][i % 3]} /><path d="M-32 0L-22 -16M-14 0L-8 -16M4 0V-16M20 0L14 -16M36 0L28 -16" stroke="#6c5423" strokeWidth={1.500} opacity={0.6} /></Rise>)}
                {PLACES.map(([id, x, y, k]) => v[id] > 0 && <Rise key={id} x={x} y={y} k={k} still={still}>{BUILD[id](v[id], colour)}</Rise>)}
                {HOUSES.slice(0, v.houses).map(([x, y, roof, wide], i) => <Rise key={`h${i}`} x={x} y={y} still={still}><House roof={roof} wide={wide} /></Rise>)}
                <rect className="vs-shade" width={1200} height={290} fill={shade(day)} />
                {/* The lit windows, over the shade of the night */}
                <g className="vs-lights">{HOUSES.slice(0, v.houses).map(([x, y, , wide], i) => <g key={i} transform={`translate(${x} ${y})`}><Win x={wide ? -17 : -11} y={-21} /></g>)}
                    {v.church > 0 && <g transform="translate(455 184) scale(0.95)">{[0, 13, 26].map(x => <Win key={x} x={x} y={-25} h={13} />)}</g>}
                    {v.manor > 0 && <g transform="translate(330 162) scale(0.95)">{[-24, -11, 18].map(x => <Win key={x} x={x} y={-28} />)}</g>}
                    {v.castle > 0 && <g transform="translate(610 146) scale(0.92)"><Win x={-2.500} y={-Math.min(150, 84 + v.castle * 11) + 14} h={9} />{v.castle >= 2 && <Win x={-46.500} y={-68} h={9} />}{v.castle >= 3 && <Win x={41.500} y={-68} h={9} />}</g>}
                    {v.tower > 0 && <g transform="translate(905 156) scale(0.85)"><Win x={-3} y={-62} h={9} /><Win x={-3} y={-34} h={9} /></g>}</g>
            </svg>
            {!still && weather !== 'clair' && <Weather kind={weather} />}
        </aside>
    );
};
