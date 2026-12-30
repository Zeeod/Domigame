import { openBugReport } from '../utils/bugReport';
import { villageOfPlayer } from '../village/store';
import { VillagesEnd } from '../village/VillagesEnd';
import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence, animate } from 'framer-motion';
import './GameOverScreen.css';
import { GameState } from '../hooks/useSocket';
import { CardRegistry } from '../../shared/cards/index';
import { CardStrip } from './CardFrame';
import { soundManager } from '../managers/SoundManager';
import { getPreferences, usePreference } from '../utils/preferences';
import { isPhone } from '../utils/device';
import { HomeScene } from './HomeScene';
import { TuneButton } from './TuneButton';
import { vibrate } from '../utils/vibrate';
import { KeepKingdom } from './Souvenirs';
import { GameFilm } from './GameFilm';
import { PlayerArms } from './Blason';
import { lineOf } from '../../shared/data/personaVoices';
import { Icone, withIcons } from './Icone';

interface GameOverScreenProps {
    gameState: GameState;
    onReturnToMenu: () => void;
    /** Back to the lobby of the same room, same players and Kingdom */
    onRematch?: () => void;
    /** The player looking at the screen (to say "Victoire !" to the winner) */
    myPlayerId?: string | null;
    onKeepKingdom?: (name: string) => Promise<{ success: boolean; error?: string }>;
}

// ============================================================================
// Confetti
// ============================================================================
const CONFETTI_COLORS = ['#ffd54a', '#ff6b6b', '#48dbfb', '#ff9ff3', '#54a0ff', '#1dd1a1', '#ff9f43', '#ffffff'];

const ConfettiCanvas: React.FC<{ colors?: string[] }> = ({ colors }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!canvas || !ctx) return;
        const palette = colors?.length ? [...colors, '#ffd54a', '#ffffff'] : CONFETTI_COLORS;
        const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
        resize();
        window.addEventListener('resize', resize);
        // Two bursts from the bottom corners, then a light rain
        const pieces = Array.from({ length: 160 }, (_, i) => {
            const left = i % 2 === 0;
            const burst = i < 110;
            return {
                x: burst ? (left ? 0 : window.innerWidth) : Math.random() * window.innerWidth,
                y: burst ? window.innerHeight * 0.85 : -20 - Math.random() * 400,
                vx: burst ? (left ? 1 : -1) * (4 + Math.random() * 9) : (Math.random() - 0.5) * 2,
                vy: burst ? -(9 + Math.random() * 10) : 1 + Math.random() * 2,
                w: 5 + Math.random() * 7, h: 8 + Math.random() * 10,
                rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
                color: palette[Math.floor(Math.random() * palette.length)],
                life: 1,
            };
        });
        // Then fireworks above the scores
        const sparks: { x: number; y: number; vx: number; vy: number; life: number; color: string }[] = [];
        const firework = () => {
            const x = canvas.width * (0.12 + Math.random() * 0.76), y = canvas.height * (0.1 + Math.random() * 0.35);
            const color = palette[Math.floor(Math.random() * palette.length)];
            for (let i = 0; i < 64; i++) {
                const a = (i / 64) * Math.PI * 2, v = (i % 2 ? 3 : 5.4) + Math.random() * 0.8;
                sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, color: i % 5 ? color : '#ffffff' });
            }
        };
        let frame = 0;
        let raf = 0;
        const draw = () => {
            frame++;
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            let alive = 0;
            if (frame < 460 && frame % 46 === 20) firework();
            ctx.globalCompositeOperation = 'lighter';
            for (let i = sparks.length - 1; i >= 0; i--) {
                const s = sparks[i];
                s.vx *= 0.965; s.vy = s.vy * 0.965 + 0.045;
                s.x += s.vx; s.y += s.vy; s.life -= 0.014;
                if (s.life <= 0) { sparks.splice(i, 1); continue; }
                ctx.globalAlpha = s.life;
                ctx.strokeStyle = s.color;
                ctx.lineWidth = 2.2;
                ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * 3.5, s.y - s.vy * 3.5); ctx.stroke();
            }
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = 1;
            for (const p of pieces) {
                p.vy += 0.22; p.vx *= 0.99; p.vy = Math.min(p.vy, 4.5);
                p.x += p.vx; p.y += p.vy; p.rot += p.vr;
                if (frame > 200) p.life -= 0.006;
                if (p.life <= 0 || p.y > canvas.height + 30) continue;
                alive++;
                ctx.save();
                ctx.translate(p.x, p.y);
                ctx.rotate(p.rot);
                ctx.globalAlpha = Math.max(0, p.life);
                ctx.fillStyle = p.color;
                ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.rot * 2)));
                ctx.restore();
            }
            if (alive > 0 || sparks.length || frame < 460) raf = requestAnimationFrame(draw);
        };
        raf = requestAnimationFrame(draw);
        return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
    }, [colors]);

    return <canvas ref={canvasRef} className="confetti-canvas" />;
};

// ============================================================================
// Score counting up
// ============================================================================
const CountUp: React.FC<{ to: number; start: boolean; duration?: number }> = ({ to, start, duration = 0.9 }) => {
    const [value, setValue] = useState(0);
    useEffect(() => {
        if (!start) return;
        const controls = animate(0, to, { duration, ease: 'easeOut', onUpdate: v => setValue(Math.round(v)) });
        return () => controls.stop();
    }, [start, to, duration]);
    return <>{start ? value : 0}</>;
};

// ============================================================================
// Score chart (everyone's score after each turn)
// ============================================================================
const ScoreChart: React.FC<{ history: Record<string, number>[]; players: { id: string; name: string; color: string }[] }> = ({ history, players }) => {
    const [hover, setHover] = useState<number | null>(null);
    const W = 520, H = 220, PAD = { l: 34, r: 12, t: 12, b: 26 };
    const n = history.length;
    const values = history.flatMap(h => players.map(p => h[p.id] ?? 0));
    const max = Math.max(5, ...values), min = Math.min(0, ...values);
    const x = (i: number) => PAD.l + (n <= 1 ? 0 : (i / (n - 1)) * (W - PAD.l - PAD.r));
    const y = (v: number) => PAD.t + (1 - (v - min) / (max - min || 1)) * (H - PAD.t - PAD.b);
    const perRound = Math.max(1, players.length);
    const rounds = Math.ceil((n - 1) / perRound);
    const step = rounds > 12 ? Math.ceil(rounds / 6) : rounds > 6 ? 2 : 1;
    const gridValues = Array.from({ length: 5 }, (_, i) => Math.round(min + ((max - min) * i) / 4));

    return (
        <div className="score-chart">
            <svg viewBox={`0 0 ${W} ${H}`} onMouseLeave={() => setHover(null)}>
                {gridValues.map(v => (
                    <g key={v}>
                        <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} className="chart-grid" />
                        <text x={PAD.l - 6} y={y(v) + 4} className="chart-axis" textAnchor="end">{v}</text>
                    </g>
                ))}
                {Array.from({ length: rounds + 1 }, (_, r) => r).filter(r => r % step === 0 && r > 0).map(r => (
                    <text key={r} x={x(Math.min(n - 1, r * perRound))} y={H - 8} className="chart-axis" textAnchor="middle">T{r}</text>
                ))}
                {players.map((p, pi) => {
                    const d = history.map((h, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(h[p.id] ?? 0).toFixed(1)}`).join(' ');
                    return (
                        <motion.path
                            key={p.id}
                            d={d}
                            fill="none"
                            stroke={p.color}
                            strokeWidth={2.5}
                            strokeLinejoin="round"
                            strokeLinecap="round"
                            initial={{ pathLength: 0 }}
                            animate={{ pathLength: 1 }}
                            transition={{ duration: 1.4, delay: 0.2 + pi * 0.15, ease: 'easeInOut' }}
                        />
                    );
                })}
                {hover !== null && (
                    <g>
                        <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={H - PAD.b} className="chart-cursor" />
                        {players.map(p => <circle key={p.id} cx={x(hover)} cy={y(history[hover][p.id] ?? 0)} r={4} fill={p.color} stroke="#111" strokeWidth={1.5} />)}
                    </g>
                )}
                {/* Invisible columns to follow the mouse */}
                {history.map((_, i) => (
                    <rect key={i} x={x(i) - (W / Math.max(1, n)) / 2} y={0} width={W / Math.max(1, n)} height={H} fill="transparent" onMouseEnter={() => setHover(i)} />
                ))}
            </svg>
            <div className="chart-legend">
                {hover !== null ? (
                    <>
                        <span className="chart-legend-title">{hover === 0 ? 'Départ' : `Tour ${Math.ceil(hover / perRound)}`}</span>
                        {[...players].sort((a, b) => (history[hover][b.id] ?? 0) - (history[hover][a.id] ?? 0)).map(p => (
                            <span key={p.id} style={{ color: p.color }}>{p.name} {history[hover][p.id] ?? 0}</span>
                        ))}
                    </>
                ) : (
                    players.map(p => <span key={p.id} style={{ color: p.color }}>● {p.name}</span>)
                )}
            </div>
        </div>
    );
};

// ============================================================================
// Component
// ============================================================================
const MEDALS = ['🥇', '🥈', '🥉'];
const REVEAL_STEP = 0.75; // seconds between two players in the reveal

type Tab = 'summary' | 'points' | 'decks' | 'villages';

export const GameOverScreen: React.FC<GameOverScreenProps> = ({ gameState, onReturnToMenu, onRematch, myPlayerId, onKeepKingdom }) => {
    const { players, gameResults, winnerId, supply } = gameState.public as any;
    const scoreHistory: Record<string, number>[] | undefined = (gameState.public as any).scoreHistory;
    const [tab, setTab] = useState<Tab>('summary');
    const [revealed, setRevealed] = useState(0);
    const [showWinner, setShowWinner] = useState(false);
    const [film, setFilm] = useState(false);
    /** The retrospective begins by itself after the winner, once per game, unless the player is already busy with the page */
    const [soon, setSoon] = useState(false);
    const medieval = usePreference('theme') === 'medieval';
    const withVillages = usePreference('village') !== 'none';
    const { highlights, challenge } = gameState.public;
    const isBot = (id: string) => !!players.find((p: any) => p.id === id)?.isBot;
    // "Fin de la partie", alone on the screen, before the scores
    const [curtain, setCurtain] = useState(() => getPreferences().animations === 'full');
    const opening = useRef(curtain ? 2.2 : 0).current;

    type Result = NonNullable<typeof gameResults>[number];
    const results: Result[] = gameResults?.length ? gameResults : players.map((p: any) => ({
        playerId: p.id, name: p.name, color: p.color, score: p.score, isWinner: p.id === winnerId,
    }));
    const ranked = useMemo(() => [...results].sort((a, b) => b.score - a.score || Number(!!b.isWinner) - Number(!!a.isWinner)), [results]);
    const winners = ranked.filter(r => r.isWinner);
    const iWon = winners.some(w => w.playerId === myPlayerId);
    const n = ranked.length;

    // Why the game ended
    const reason = useMemo(() => {
        const sup = supply || {};
        if (sup.province && sup.province.count === 0) return 'Les Provinces sont épuisées';
        if (sup.colony && sup.colony.count === 0) return 'Les Colonies sont épuisées';
        const empty = Object.values<any>(sup).filter(p => p.count === 0).length;
        if (empty >= 3) return `${empty} piles de la Réserve sont vides`;
        return 'La partie est terminée';
    }, [supply]);

    // Reveal from the last place to the first, then the winner
    useEffect(() => {
        const timers: number[] = [];
        if (opening) {
            soundManager.playNamed('finale', 0.55);
            vibrate(200);
            timers.push(window.setTimeout(() => setCurtain(false), opening * 1000));
        }
        for (let i = 0; i < n; i++) {
            timers.push(window.setTimeout(() => {
                setRevealed(i + 1);
                soundManager.play(i === n - 1 ? 'success' : 'reveal', 0.45);
            }, (opening + 0.6 + i * REVEAL_STEP) * 1000));
        }
        timers.push(window.setTimeout(() => {
            setShowWinner(true);
            soundManager.play(iWon || !myPlayerId ? 'victory' : 'defeat', 0.55);
        }, (opening + 0.6 + n * REVEAL_STEP + 0.2) * 1000));
        return () => timers.forEach(clearTimeout);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const game = `dominion_film_${scoreHistory?.length ?? 0}_${ranked.map(r => `${r.playerId}${r.score}`).join('_')}`;
    useEffect(() => {
        if (!showWinner || !highlights?.length) return;
        try { if (sessionStorage.getItem(game)) return; } catch { /* told again */ }
        setSoon(true);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [showWinner]);
    const startFilm = useCallback(() => {
        try { sessionStorage.setItem(game, '1'); } catch { /* told again */ }
        setSoon(false); setFilm(true);
    }, [game]);
    useEffect(() => {
        if (!soon) return;
        const t = setTimeout(startFilm, 4500);
        return () => clearTimeout(t);
    }, [soon, startFilm]);
    const endFilm = useCallback(() => setFilm(false), []);

    // Clicking the screen during the reveal shows everything at once
    const skip = useCallback(() => {
        if (showWinner) return;
        setCurtain(false);
        setRevealed(n);
        setShowWinner(true);
    }, [n, showWinner]);

    const hasType = (cardId: string, t: string) => !!CardRegistry.get(cardId)?.types.includes(t as any);
    const countOf = (r: Result, test: (id: string) => boolean) => (r.deck || []).reduce((s: number, d: any) => s + (test(d.cardId) ? d.count : 0), 0);
    const sourceName = (source: string) => source === 'vpTokens' ? 'Jetons PV' : source === 'other' ? 'Autres' : (CardRegistry.get(source)?.name ?? source);
    const cardName = (id: string) => CardRegistry.get(id)?.name ?? id;

    // A title for each player, from the figures of the game
    const titleOf = (r: Result): string | null => {
        const s = r.stats;
        if (!s) return null;
        const all = ranked.map(x => x.stats).filter(Boolean) as NonNullable<Result['stats']>[];
        const best = (k: 'bought' | 'actions' | 'attacks' | 'bestTurnVp') => s[k] > 0 && all.every(o => s[k] >= o[k]);
        if (best('attacks') && s.attacks >= 3) return '⚔️ Le Belliqueux';
        if (best('bestTurnVp') && s.bestTurnVp >= 9) return '💥 Le Coup d\'éclat';
        if (best('actions') && s.actions >= 10) return '⚡ Le Stratège';
        if (best('bought') && s.bought >= 15) return '🛒 Le Grand Acheteur';
        const gold = (x: Result) => countOf(x, id => hasType(id, 'TREASURE'));
        if (gold(r) > 14 && ranked.every(x => x === r || gold(r) > gold(x))) return '💰 Le Magnat';
        return null;
    };

    // Reveal order: last place first → ranked[n-1] revealed when revealed >= 1
    const isRevealed = (rankIndex: number) => revealed >= n - rankIndex;
    // "A, B et C"
    const listNames = (names: string[]) => names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} et ${names[names.length - 1]}`;
    const winnerText = winners.length > 1
        ? (winners.length === n ? 'Égalité parfaite !' : `Victoire partagée : ${listNames(winners.map(w => w.name))}`)
        : iWon ? 'Victoire !' : `${winners[0]?.name ?? ranked[0]?.name} l'emporte`;
    // Rank with ties: same score, same place (and same medal), but behind the winners when fewer turns decided
    const rankOf = (r: Result) => 1 + ranked.filter(x => x.score > r.score || (x.score === r.score && x.isWinner && !r.isWinner)).length;
    // On the podium: the first in the middle, the others in turn on each side
    const podiumOrder = (i: number) => (n < 3 ? i : i % 2 ? -i : i);

    return (
        <div className={`game-over-screen${medieval ? ' has-scene' : ''}${showWinner ? (iWon || !myPlayerId ? ' is-won' : ' is-lost') : ''}`} onClick={skip}>
            {medieval && <div className="go-scene"><HomeScene /></div>}
            {showWinner && <ConfettiCanvas colors={winners.map(w => w.color)} />}
            <AnimatePresence>
                {curtain && (
                    <motion.div className="go-curtain" exit={{ opacity: 0, scale: 1.25 }} transition={{ duration: 0.45 }}>
                        <motion.h1 initial={{ opacity: 0, scale: 2.4, filter: 'blur(12px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }} transition={{ duration: 0.5, ease: [0.2, 0.9, 0.3, 1] }}>Fin de la partie</motion.h1>
                        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }}>{reason}</motion.p>
                    </motion.div>
                )}
            </AnimatePresence>

            {film && highlights && <GameFilm moments={highlights} onClose={endFilm} players={ranked.map(r => ({ id: r.playerId, name: r.name, color: r.color, score: r.score, isWinner: !!r.isWinner, favorite: r.stats?.favorite, deck: r.deck }))} />}
            <motion.div
                className="game-over-modal"
                initial={{ opacity: 0, scale: 0.94, y: 30 }}
                animate={curtain ? { opacity: 0, scale: 0.94, y: 30 } : { opacity: 1, scale: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 220, damping: 26 }}
            >
                <div className="game-over-header">
                    <motion.div className="go-kicker" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
                        Fin de la partie · {reason}
                    </motion.div>
                    <div className="go-winner-slot">
                        <AnimatePresence>
                            {showWinner ? (
                                <motion.h1
                                    key="winner"
                                    className={`go-winner ${iWon ? 'me' : ''} ${winnerText.length > 28 ? 'long' : ''}`}
                                    style={{ ['--winner' as any]: winners[0]?.color || '#ffd54a' }}
                                    initial={{ opacity: 0, scale: 0.6, letterSpacing: '0.3em' }}
                                    animate={{ opacity: 1, scale: 1, letterSpacing: '0.04em' }}
                                    transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                                >
                                    {winnerText}
                                </motion.h1>
                            ) : (
                                <motion.h1 key="wait" className="go-winner pending" exit={{ opacity: 0 }}>Décompte des points…</motion.h1>
                            )}
                        </AnimatePresence>
                    </div>
                </div>

                {/* Podium: one card per player, revealed from the last to the first */}
                <div className={`go-podium count-${n}`}>
                    {ranked.map((r, i) => {
                        const shown = isRevealed(i);
                        const title = titleOf(r);
                        const rank = rankOf(r);
                        const quote = showWinner && isBot(r.playerId) ? lineOf(r.name, r.isWinner ? 'gagne' : 'perd') : null;
                        const small = isPhone();
                        return (
                            <motion.div
                                key={r.playerId}
                                className={`go-place rank-${Math.min(rank, 4)} ${r.isWinner ? 'winner' : ''} ${r.playerId === myPlayerId ? 'me' : ''}`}
                                style={{ ['--pc' as any]: r.color, order: podiumOrder(i) }}
                                initial={{ opacity: 0, y: 30 }}
                                animate={shown ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
                                transition={{ type: 'spring', stiffness: 240, damping: 22 }}
                            >
                                <div className="go-hero">
                                    {r.isWinner && showWinner && (
                                        <>
                                            <span className="go-rays" aria-hidden="true" />
                                            <motion.span className="go-crown" initial={{ opacity: 0, y: -46, rotate: -14 }} animate={{ opacity: 1, y: 0, rotate: 0 }}
                                                transition={{ type: 'spring', stiffness: 300, damping: 15, delay: 0.15 }}>
                                                <Icone name="couronne" size={small ? 24 : 46} />
                                            </motion.span>
                                        </>
                                    )}
                                    <PlayerArms id={r.playerId} name={r.name} size={small ? (r.isWinner ? 38 : 30) : (r.isWinner ? 88 : 62)} />
                                </div>
                                <div className="go-name">{r.name}</div>
                                <div className="go-score">
                                    {shown ? <CountUp to={r.score} start={shown} /> : '?'}
                                    <span>PV</span>
                                </div>
                                {showWinner && title && (
                                    <motion.div className="go-title" initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }}>
                                        {withIcons(title)}
                                    </motion.div>
                                )}
                                {quote && <div className="go-quote">« {quote} »</div>}
                                <div className="go-step">
                                    <span className="go-rank">{withIcons(MEDALS[rank - 1] ?? `${rank}e`)}</span>
                                    {!!r.turns && <span className="go-meta">{r.turns} tour{r.turns > 1 ? 's' : ''}</span>}
                                </div>
                            </motion.div>
                        );
                    })}
                </div>

                <motion.div
                    className="go-details"
                    initial={{ opacity: 0, y: 16 }}
                    animate={showWinner ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
                    transition={{ duration: 0.4, delay: 0.3 }}
                    onPointerDown={() => setSoon(false)}
                    onClick={e => e.stopPropagation()}
                >
                    <div className="go-tabs">
                        {([['summary', 'Résumé'], ['points', 'Détail des points'], ['decks', 'Decks'], ...(withVillages && ranked.some(r => villageOfPlayer(r.playerId)) ? [['villages', 'Villages'] as const] : [])] as const).map(([k, label]) => (
                            <button key={k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>{label}</button>
                        ))}
                        {isPhone() && <TuneButton inline />}
                    </div>

                    <div className="go-tab-body">
                        {tab === 'summary' && (
                            <div className={`go-summary${scoreHistory && scoreHistory.length > 1 ? '' : ' alone'}`}>
                                {scoreHistory && scoreHistory.length > 1 ? (
                                    <div className="go-panel">
                                        <div className="go-panel-title">Évolution du score</div>
                                        {showWinner && <ScoreChart history={scoreHistory} players={ranked.map(r => ({ id: r.playerId, name: r.name, color: r.color }))} />}
                                    </div>
                                ) : null}
                                <div className="go-panel">
                                    <div className="go-panel-title">En chiffres</div>
                                    <table className="go-stats">
                                        <thead>
                                            <tr><th /><th>Achats</th><th>Actions jouées</th><th>Attaques</th><th>Meilleur tour</th><th>Carte fétiche</th></tr>
                                        </thead>
                                        <tbody>
                                            {ranked.map(r => (
                                                <tr key={r.playerId}>
                                                    <td style={{ color: r.color }} className="go-stats-name">{r.name}</td>
                                                    <td>{r.stats?.bought ?? '–'}</td>
                                                    <td>{r.stats?.actions ?? '–'}</td>
                                                    <td>{r.stats?.attacks ?? '–'}</td>
                                                    <td>{r.stats ? (r.stats.bestTurnVp > 0 ? `+${r.stats.bestTurnVp} PV` : '–') : '–'}</td>
                                                    <td>{r.stats?.favorite ? <span className="go-fav">{cardName(r.stats.favorite.cardId)} <small>×{r.stats.favorite.count}</small></span> : '–'}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}

                        {tab === 'points' && (
                            <div className="go-columns">
                                {ranked.map(r => (
                                    <div key={r.playerId} className="go-panel">
                                        <div className="go-panel-title" style={{ color: r.color }}>{r.name} · {r.score} PV</div>
                                        <div className="vp-lines">
                                            {(r.breakdown || []).map((l: any) => (
                                                <span key={l.source} className={`vp-line ${l.vp < 0 ? 'negative' : l.vp === 0 ? 'zero' : ''}`}>
                                                    <span className="vp-line-name">{sourceName(l.source)}</span>
                                                    {l.count !== undefined && <span className="vp-line-count">×{l.count}</span>}
                                                    <span className="vp-line-value">{l.vp > 0 ? '+' : ''}{l.vp}</span>
                                                </span>
                                            ))}
                                            {!r.breakdown?.length && <span className="go-empty">Pas de détail</span>}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {tab === 'villages' && <VillagesEnd players={ranked.map(r => ({ id: r.playerId, name: r.name, color: r.color }))} />}
                        {tab === 'decks' && (
                            <div className="go-columns">
                                {ranked.map(r => {
                                    const size = countOf(r, () => true);
                                    return (
                                        <div key={r.playerId} className="go-panel">
                                            <div className="go-panel-title" style={{ color: r.color }}>
                                                {r.name} <span className="go-sub">{size} carte{size > 1 ? 's' : ''}</span>
                                            </div>
                                            <div className="deck-list">
                                                {(r.deck || []).map((d: any) => <CardStrip key={d.cardId} cardId={d.cardId} count={d.count} showCost={false} />)}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </motion.div>

                <motion.div
                    className="game-over-actions"
                    initial={{ opacity: 0, y: 12 }}
                    animate={showWinner ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
                    transition={{ delay: 0.5, duration: 0.35 }}
                    onPointerDown={() => setSoon(false)}
                    onClick={e => e.stopPropagation()}
                >
                    {!!highlights?.length && <button className={`go-film${soon ? ' soon' : ''}`} onClick={startFilm}><Icone name="livre" simple="🎬" /> Rétrospective</button>}
                    {onRematch && (
                        <motion.button className="btn-premium" onClick={onRematch} whileHover={{ scale: 1.05, y: -2 }} whileTap={{ scale: 0.97 }}
                            title={challenge ? 'Une nouvelle partie du défi de la semaine' : 'Retour au salon avec les mêmes joueurs et le même royaume'}>
                            {challenge ? 'Retenter le défi' : 'Revanche'}
                        </motion.button>
                    )}
                    <motion.button className={onRematch ? 'btn-premium btn-secondary-premium' : 'btn-premium'} onClick={onReturnToMenu}
                        whileHover={{ scale: 1.05, y: -2 }} whileTap={{ scale: 0.97 }}>
                        Quitter la salle
                    </motion.button>
                    {onKeepKingdom && <KeepKingdom keep={onKeepKingdom} />}
                    <button className="bug-link" onClick={openBugReport}>Signaler un bug</button>
                </motion.div>
                {!showWinner && <div className="go-skip-hint">Cliquez pour tout afficher</div>}
            </motion.div>
        </div>
    );
};
