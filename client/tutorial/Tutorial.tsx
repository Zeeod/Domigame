/**
 * "Comment jouer": the real board, with a light on what is explained and a bubble beside it.
 * The player does the moves themselves; the rules and the animations are those of a game.
 * A veil covers the board: only what is lit can be clicked, and only when a move is asked.
 */
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BoardLayout } from '../components/BoardLayout';
import { useCardInspect } from '../context/CardInspectContext';
import { useDevice } from '../utils/device';
import { ME, TutorialGame } from './TutorialGame';
import { CHAPTERS, STEPS } from './steps';
import './Tutorial.css';

interface Box { x: number; y: number; w: number; h: number }
interface Placed { holes: Box[]; bubble: { x: number; y: number } }

const PAD = 8, GAP = 14, MARGIN = 10;
/** The opponent plays: before the first move, then between two moves (ms) */
const AUTO_START = 700, AUTO_GAP = 1300;

const boxOf = (selectors: string): Box | null => {
    for (const s of selectors.split('|')) {
        for (const el of Array.from(document.querySelectorAll(s.trim()))) {
            const r = el.getBoundingClientRect();
            if (r.width > 4 && r.height > 4) {
                const x = Math.max(0, r.left - PAD), y = Math.max(0, r.top - PAD);
                return { x, y, w: Math.min(window.innerWidth, r.right + PAD) - x, h: Math.min(window.innerHeight, r.bottom + PAD) - y };
            }
        }
    }
    return null;
};

const overlap = (a: Box, b: Box) =>
    Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/** Where the bubble hides the least of what is lit, as near as possible */
function place(holes: Box[], w: number, h: number): { x: number; y: number } {
    const W = window.innerWidth, H = window.innerHeight;
    const middle = { x: (W - w) / 2, y: (H - h) / 2 };
    if (!holes.length) return middle;
    const fit = (x: number, y: number) => ({
        x: Math.min(Math.max(MARGIN, x), Math.max(MARGIN, W - w - MARGIN)),
        y: Math.min(Math.max(MARGIN, y), Math.max(MARGIN, H - h - MARGIN)),
    });
    const spots: { x: number; y: number }[] = [];
    for (const b of holes) {
        const cx = b.x + b.w / 2 - w / 2, cy = b.y + b.h / 2 - h / 2;
        spots.push(fit(b.x + b.w + GAP, cy), fit(b.x - w - GAP, cy), fit(cx, b.y - h - GAP), fit(cx, b.y + b.h + GAP));
    }
    for (const x of [0, middle.x, W]) for (const y of [0, middle.y, H]) spots.push(fit(x, y));
    const cost = (s: { x: number; y: number }) => {
        const me = { x: s.x, y: s.y, w, h };
        const hidden = holes.reduce((n, b) => n + overlap(me, b), 0);
        const far = Math.min(...holes.map(b => Math.hypot(s.x + w / 2 - b.x - b.w / 2, s.y + h / 2 - b.y - b.h / 2)));
        return hidden * 10 + far;
    };
    return spots.reduce((best, s) => (cost(s) < cost(best) ? s : best));
}

/** A rounded rectangle, as a hole in the veil */
const holePath = ({ x, y, w, h }: Box, r = 12) =>
    `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`;

const Tutorial: React.FC<{ onClose: () => void }> = ({ onClose }) => {
    const device = useDevice();
    const { zoomedCardId, clearHovered, clearZoomed } = useCardInspect();
    const game = useRef<TutorialGame>(undefined as unknown as TutorialGame);
    if (!game.current) game.current = new TutorialGame();
    const [view, setView] = useState(() => game.current.view());
    /** Another game (a jump to a step): another board, so that nothing flies from one to the other */
    const [epoch, setEpoch] = useState(0);
    const [n, setN] = useState(0);
    /** The animations of the move just done */
    const [busy, setBusy] = useState(false);
    const [autoRunning, setAutoRunning] = useState(false);
    const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
    const later = (f: () => void, ms: number) => { timers.current.push(setTimeout(f, ms)); };
    const stopTimers = () => { timers.current.forEach(clearTimeout); timers.current = []; };
    useEffect(() => stopTimers, []);

    const step = STEPS[n];
    const last = n === STEPS.length - 1;

    const show = (i: number) => {
        clearHovered();
        clearZoomed();
        setN(i);
        setBusy(false);
        const auto = STEPS[i].auto;
        setAutoRunning(!!auto);
        if (!auto) return;
        auto.forEach((move, k) => later(() => { game.current.do(move); setView(game.current.view()); }, AUTO_START + k * AUTO_GAP));
        later(() => setAutoRunning(false), AUTO_START + (auto.length - 1) * AUTO_GAP + (STEPS[i].settle ?? 900));
    };

    /** To any step: the game is played again up to there */
    const jump = (i: number) => {
        stopTimers();
        const g = new TutorialGame();
        for (const s of STEPS.slice(0, i)) for (const move of [...(s.auto || []), ...(s.move ? [s.move] : [])]) g.do(move);
        game.current = g;
        setView(g.view());
        setEpoch(e => e + 1);
        show(i);
    };

    const waiting = busy || autoRunning;
    const next = () => {
        if (waiting) return;
        if (last) onClose();
        else show(n + 1);
    };

    const doMove = () => {
        if (waiting || !step.move || !game.current.do(step.move)) return;
        clearHovered();
        clearZoomed();
        setView(game.current.view());
        setBusy(true);
        later(() => show(n + 1), step.settle ?? 1300);
    };

    /** What the player does on the board: only the move that is asked */
    const act = (action: any) => {
        if (step.move && game.current.matches(step.move, action)) doMove();
    };

    // --- Where things are: followed all the time (cards move, the window changes)
    const bubbleRef = useRef<HTMLDivElement>(null);
    const [placed, setPlaced] = useState<Placed>({ holes: [], bubble: { x: window.innerWidth / 2 - 200, y: window.innerHeight / 2 - 120 } });
    const placedKey = useRef('');
    const locate = useCallback(() => {
        const b = bubbleRef.current;
        if (!b) return;
        const holes = (step.light || []).map(boxOf).filter((x): x is Box => !!x);
        const bubble = step.end
            ? { x: window.innerWidth - b.offsetWidth - MARGIN, y: window.innerHeight - b.offsetHeight - MARGIN }
            : place(holes, b.offsetWidth, b.offsetHeight);
        const key = JSON.stringify([holes, bubble]);
        if (key === placedKey.current) return;
        placedKey.current = key;
        setPlaced({ holes, bubble });
    }, [step]);
    useLayoutEffect(locate, [locate, busy, view, device, autoRunning]);
    useEffect(() => {
        const t = setInterval(locate, 150);
        window.addEventListener('resize', locate);
        return () => { clearInterval(t); window.removeEventListener('resize', locate); };
    }, [locate]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (zoomedCardId) return; // the big card takes the keys
            if (e.key === 'Escape') onClose();
            else if (e.key === 'ArrowRight' && !step.move) next();
            else if (e.key === 'ArrowLeft' && n > 0) jump(n - 1);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    });

    const text = device !== 'desktop' && step.phoneText ? step.phoneText : step.text;
    const nothing = () => { /* not in the tutorial */ };

    return (
        <div className="tg">
            <BoardLayout
                key={epoch}
                gameState={view}
                playerId={ME}
                onPlayCard={cardInstanceId => act({ type: 'PLAY_CARD', cardInstanceId })}
                onBuyCard={cardId => act({ type: 'BUY_CARD', cardId })}
                onPlayAllTreasures={() => act({ type: 'PLAY_ALL_TREASURES' })}
                onChoose={(choiceId, payload) => { if (payload?.type !== 'UPDATE_SELECTION') act({ type: 'CHOOSE', choiceId, payload }); }}
                onEndPhase={nothing}
                onToggleReady={nothing}
                onForceEndGame={nothing}
                onAcknowledgeReveal={nothing}
                onLeaveGame={onClose}
                onReturnToLobby={() => jump(0)}
            />

            {/* The veil: the board can be clicked only through the lights, when a move is asked */}
            {!step.end && (waiting || !step.move) && <div className="tg-block" onContextMenu={e => e.preventDefault()} />}
            {!step.end && !waiting && (
                <div
                    className="tg-veil"
                    onContextMenu={e => e.preventDefault()}
                    style={{ clipPath: `path(evenodd, "M0 0H${window.innerWidth}V${window.innerHeight}H0Z${placed.holes.map(b => holePath(b)).join('')}")` }}
                />
            )}
            {!step.end && !waiting && placed.holes.map((b, i) => (
                <div key={i} className={`tg-ring ${step.move ? 'ask' : ''}`} style={{ left: b.x, top: b.y, width: b.w, height: b.h }} />
            ))}

            <div
                ref={bubbleRef}
                className={`tg-bubble ${step.panel ? 'wide' : ''} ${step.end ? 'end' : ''} ${busy ? 'hidden' : ''}`}
                style={{ left: placed.bubble.x, top: placed.bubble.y }}
                role="dialog"
                aria-label="Tutoriel"
            >
                <div className="tg-top">
                    <div className="tg-chapters">
                        {CHAPTERS.map(c => {
                            const first = STEPS.findIndex(s => s.chapter === c), count = STEPS.filter(s => s.chapter === c).length;
                            const part = Math.max(0, Math.min(1, (n - first + 1) / count));
                            return (
                                <button key={c} className={c === step.chapter ? 'active' : ''} onClick={() => jump(first)} title={`Aller à : ${c}`}>
                                    <span><i style={{ width: `${part * 100}%` }} /></span><em>{c}</em>
                                </button>
                            );
                        })}
                    </div>
                    <button className="tg-close" onClick={onClose} aria-label="Quitter le tutoriel">✕</button>
                </div>
                <div className="tg-body" key={n}>
                    <h2>{step.title}</h2>
                    {step.panel}
                    <p>{text}</p>
                </div>
                <div className="tg-foot">
                    <button className="tg-prev" onClick={() => jump(n - 1)} disabled={n === 0}>Retour</button>
                    {step.move
                        ? <button className="tg-show" onClick={doMove}>Montrez-moi</button>
                        : <button className="tg-next" onClick={next} disabled={waiting}>{last ? 'Terminer' : n === 0 ? 'Commencer' : autoRunning ? 'Alix joue…' : 'Suivant'}</button>}
                </div>
            </div>

            {device === 'phone-portrait' && (
                <div className="rotate-phone">
                    <div className="rotate-phone-icon">📱</div>
                    <div className="rotate-phone-title">Tournez votre téléphone</div>
                    <p>Le tutoriel se suit à l’horizontale, comme une partie.</p>
                    <button onClick={onClose}>Revenir à l’accueil</button>
                </div>
            )}
        </div>
    );
};

export default Tutorial;
