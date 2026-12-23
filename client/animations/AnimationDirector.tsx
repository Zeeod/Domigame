/**
 * AnimationDirector - the moves of every player, animated.
 *
 * It compares each new game state with the previous one (rather than reading log texts, which vary
 * from card to card) and plays short animations over the board:
 *  - a card taken from the Supply flies to the discard pile (or hand / deck) of whoever got it;
 *  - a card played by another player flies from their hand to the play area;
 *  - a trashed card flies to the Trash and fades;
 *  - "+2 💰", "+1 Action"… float up from the counters;
 *  - a banner announces each turn; attacks flash red and shake the targets;
 *  - a Province / Colony gives a golden burst; a pile running out shakes.
 *  - attacks and expensive cards (client/fx/recipes.ts) are lifted big, slammed on the table, with their own effects;
 *  - every other card played lands with the effect and the sound of its world (client/fx/themes.ts).
 * Everything is short and never blocks a click. Options: full / reduced / off.
 */
import { isPhone } from '../utils/device';
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { CardFrame } from '../components/CardFrame';
import { CardRegistry } from '../../shared/cards';
import { soundManager } from '../managers/SoundManager';
import { getPreferences } from '../utils/preferences';
import { gainRecipients } from './gainRecipients';
import { HeroCard, type Hero } from '../fx/HeroCard';
import { loadFx } from '../fx/fx';
import { currentPace, recipeFor, schedule, slamDust, type Recipe } from '../fx/recipes';
import { burn, gainGlint, themeEffect } from '../fx/effects';
import { soundFor, themeFor } from '../fx/themes';
import './animations.css';

type Level = 'full' | 'reduced' | 'off';
export const animationLevel = (): Level => getPreferences().animations;

interface Flight { id: string; cardId: string; from: DOMRect; to: DOMRect; delay: number; fade?: boolean; glow?: string }
interface Float { id: string; text: string; x: number; y: number; color: string }
interface Burst { id: string; x: number; y: number; color: string }
interface Banner { id: string; text: string; color: string; mine: boolean }

interface Snapshot {
    supply: Record<string, { count: number; top: string }>;
    trash: string[];
    players: Record<string, { topDiscard?: string; discardCount: number; deckCount: number; handCount: number; play: string[] }>;
    current: number;
    turn: number;
    hand: string[];
    res: { coins: number; actions: number; buys: number };
}

let uid = 0;
const nextId = () => `anim-${++uid}`;

const $ = (sel: string) => document.querySelector(sel) as HTMLElement | null;
const rectOf = (el: HTMLElement | null) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 ? r : null;
};
const center = (r: DOMRect) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
const esc = (s: string) => s.replace(/"/g, '\\"');

/** Where things are on the board */
const anchors = {
    supplyPile: (cardId: string) => $(`.zone-6-7-supply [data-card-id="${esc(cardId)}"]`) || $(`.zone-11-kingdom [data-card-id="${esc(cardId)}"]`) || $(`[data-anchor="side-supply"] [data-card-id="${esc(cardId)}"]`),
    myDiscard: () => $('[data-anchor="my-discard"]'),
    myDeck: () => $('[data-anchor="my-deck"]'),
    myHand: () => $('.zone-14-hand'),
    playArea: () => $('.zone-12-play-area'),
    trash: () => $('.zone-5-trash') || $('[data-anchor="trash"]'),
    opponent: (id: string) => $(`[data-player-id="${esc(id)}"]`),
    oppDiscard: (id: string) => $(`[data-player-id="${esc(id)}"] .opponent-mini-pile.discard`),
    oppHand: (id: string) => $(`[data-player-id="${esc(id)}"] .opponent-hand-visual`),
    res: (kind: string) => $(`[data-res="${kind}"]`),
};

function snapshotOf(gs: any, playerId: string | null): Snapshot {
    const pub = gs.public;
    const supply: Snapshot['supply'] = {};
    for (const [id, pile] of Object.entries<any>(pub.supply || {})) supply[id] = { count: pile.count, top: pile.topCardId || id };
    const players: Snapshot['players'] = {};
    for (const p of pub.players) {
        players[p.id] = {
            topDiscard: p.topDiscard?.id,
            discardCount: p.discardCount ?? 0,
            deckCount: p.deckCount ?? 0,
            handCount: p.handCount ?? 0,
            play: (p.playArea || []).map((c: any) => c.instanceId || c.id),
        };
    }
    const me = pub.players.find((p: any) => p.id === playerId);
    return {
        supply, players,
        trash: (pub.trash || []).map((c: any) => c.id),
        current: pub.currentPlayerIndex,
        turn: pub.turnNumber,
        hand: (gs.private?.hand || []).map((c: any) => c.instanceId),
        res: { coins: me?.coins ?? 0, actions: me?.actions ?? 0, buys: me?.buys ?? 0 },
    };
}

/** Shakes / lights an element for a moment with a CSS class */
function pulse(el: HTMLElement | null, cls: string, ms = 650) {
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth; // restart the animation
    el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), ms);
}

const CARD_W = 92, CARD_H = 130;
/** A card-sized box centred in an element */
function cardBox(el: HTMLElement | null, scale = 1): DOMRect | null {
    const r = rectOf(el);
    if (!r) return null;
    const w = Math.min((isPhone() ? 58 : CARD_W) * scale, Math.max(40, r.width)), h = w * (CARD_H / CARD_W);
    const c = center(r);
    return new DOMRect(c.x - w / 2, c.y - h / 2, w, h);
}

/**
 * Where a card of the play area is once its own animation is over. It may be sliding there from the hand
 * right now, so its place comes from the layout; the phone board is drawn at another scale.
 */
function restRect(el: HTMLElement, zone: HTMLElement): DOMRect | null {
    let slot = el;
    while (slot.parentElement && slot.parentElement !== zone) slot = slot.parentElement;
    const now = rectOf(el), slotNow = rectOf(slot);
    if (slot.parentElement !== zone || slot.offsetParent !== zone || !now || !slotNow) return now;
    const z = zone.getBoundingClientRect();
    const k = z.width / zone.offsetWidth;
    return new DOMRect(
        z.left + (zone.clientLeft + slot.offsetLeft - zone.scrollLeft) * k,
        z.top + (zone.clientTop + slot.offsetTop - zone.scrollTop) * k,
        slot.offsetWidth * k * (now.width / slotNow.width),
        slot.offsetHeight * k * (now.height / slotNow.height));
}

/** Is a choice window open there? Its buttons must stay in sight: the card then keeps its plain animation */
function windowOver(r: DOMRect): boolean {
    return [...document.querySelectorAll('.smart-overlay-window, .choice-modal, .picker-modal')].some(w => {
        const b = w.getBoundingClientRect();
        return b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top;
    });
}

function quake(el: HTMLElement | null, px: number) {
    if (!el) return;
    el.style.setProperty('--quake', `${px}px`);
    pulse(el, 'fx-quake', 450);
}

export const AnimationDirector: React.FC<{ gameState: any; playerId: string | null }> = ({ gameState, playerId }) => {
    const [flights, setFlights] = useState<Flight[]>([]);
    const [floats, setFloats] = useState<Float[]>([]);
    const [bursts, setBursts] = useState<Burst[]>([]);
    const [banner, setBanner] = useState<Banner | null>(null);
    const [vignette, setVignette] = useState<string | null>(null);
    const [heroes, setHeroes] = useState<Hero[]>([]);
    const prev = useRef<Snapshot | null>(null);
    const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
    /** The card of my hand last pressed: it is already gone when the game says it was played */
    const pressed = useRef<{ cardId: string; rect: DOMRect } | null>(null);

    useEffect(() => {
        if (animationLevel() === 'full') loadFx();
        const onDown = (e: PointerEvent) => {
            const el = (e.target as HTMLElement | null)?.closest?.('.zone-14-hand [data-card-id]') as HTMLElement | null;
            if (el) pressed.current = { cardId: el.dataset.cardId || '', rect: el.getBoundingClientRect() };
        };
        window.addEventListener('pointerdown', onDown, { capture: true, passive: true });
        const running = timers.current;
        return () => {
            window.removeEventListener('pointerdown', onDown, { capture: true });
            running.forEach(clearTimeout);
            running.clear();
        };
    }, []);

    const later = (ms: number, run: () => void) => {
        const t = setTimeout(() => { timers.current.delete(t); run(); }, ms);
        timers.current.add(t);
    };

    /** Shows a signature card; returns when it lands and when its targets are hit (ms) */
    const showHero = (
        cardId: string, recipe: Recipe, from: DOMRect, to: DOMRect,
        opts: { waiting?: HTMLElement | null; targets?: { at: { x: number; y: number }; onHit: () => void }[]; delay?: number } = {},
    ) => {
        const pace = currentPace(true);
        const s = schedule(recipe, pace);
        const start = opts.delay ?? 0;
        const landing = center(to);
        const play = recipe.on === 'play';
        const w = play
            ? Math.min(to.width * 1.9, 240, (window.innerHeight * 0.5) / 1.4)
            : Math.min(270, (window.innerHeight * 0.5) / 1.4);
        const h = w * (to.height / to.width);
        const mid = play ? { x: landing.x, y: landing.y - to.height * 0.35 } : { x: window.innerWidth / 2, y: window.innerHeight * 0.44 };
        const show = new DOMRect(
            Math.max(8, Math.min(window.innerWidth - w - 8, mid.x - w / 2)),
            Math.max(8, Math.min(window.innerHeight - h - 8, mid.y - h / 2)), w, h);
        const id = nextId();
        // An attribute, not a class or a style: React and framer-motion leave it alone
        opts.waiting?.setAttribute('data-fx-waiting', '');
        later(start, () => {
            setHeroes(list => [...list.slice(-3), { id, cardId, from, show, to, glow: recipe.glow, lift: s.lift, hold: s.hold, slam: s.slam }]);
            soundManager.play('fx_whoosh', 0.4);
        });
        later(start + s.lift * 0.6, () => recipe.onHold?.(center(show), w, s.lift * 0.4 + s.hold + s.slam * 0.5));
        later(start + s.impact, () => {
            opts.waiting?.removeAttribute('data-fx-waiting');
            soundManager.play('fx_slam', 0.55);
            slamDust(landing, to.width, Number(recipe.glow.replace('#', '0x')));
            quake(anchors.playArea(), recipe.shake * pace);
            recipe.onImpact({ at: landing, width: to.width, targets: opts.targets ?? [], pace, later });
        });
        later(start + s.impact + 40, () => setHeroes(list => list.filter(x => x.id !== id)));
        return { impact: start + s.impact, hit: start + s.hit };
    };

    const addFlight = (f: Omit<Flight, 'id'>) => {
        const id = nextId();
        setFlights(list => [...list.slice(-12), { ...f, id }]);
        setTimeout(() => setFlights(list => list.filter(x => x.id !== id)), f.delay + 700);
    };
    const addFloat = (text: string, el: HTMLElement | null, color: string) => {
        const r = rectOf(el);
        if (!r) return;
        const id = nextId();
        setFloats(list => [...list.slice(-8), { id, text, x: r.left + r.width / 2, y: r.top, color }]);
        setTimeout(() => setFloats(list => list.filter(x => x.id !== id)), 1100);
    };
    const addBurst = (el: HTMLElement | null, color: string, delay = 0) => {
        const r = rectOf(el);
        if (!r) return;
        const c = center(r);
        const id = nextId();
        setTimeout(() => {
            setBursts(list => [...list.slice(-4), { id, x: c.x, y: c.y, color }]);
            setTimeout(() => setBursts(list => list.filter(x => x.id !== id)), 1000);
        }, delay);
    };

    useEffect(() => {
        if (!gameState?.public) return;
        const now = snapshotOf(gameState, playerId);
        const before = prev.current;
        prev.current = now;
        const level = animationLevel();
        if (!before) soundManager.preloadWorlds(new Set(['gold', ...Object.values(now.supply).map(p => soundFor(p.top))]));
        if (!before || level === 'off' || gameState.public.isGameOver) return;
        // Back in time (rewind) or another game: no animation
        if (now.turn < before.turn) return;

        const full = level === 'full';
        const pub = gameState.public;
        const nameOf = (id: string) => pub.players.find((p: any) => p.id === id);
        const currentId: string | undefined = pub.players[now.current]?.id;
        let delay = 0;
        const step = () => { const d = delay; delay = Math.min(delay + 90, 450); return d; };

        // --- New turn: a banner ---
        if (now.current !== before.current || now.turn !== before.turn) {
            const p = nameOf(currentId || '');
            if (p) {
                const mine = p.id === playerId;
                setBanner({ id: nextId(), text: mine ? 'À vous de jouer !' : `Tour de ${p.name}`, color: p.color, mine });
                soundManager.play(mine ? 'turn_start' : 'turn_other', 0.4);
                pulse(mine ? anchors.myHand() : anchors.opponent(p.id), 'anim-turn-glow', 1200);
            }
        }

        // --- Signature cards just played ---
        const shown = new Set<string>();
        let spellHit = 0;
        for (const [pid, p] of Object.entries(now.players)) {
            const b = before.players[pid];
            const zone = anchors.playArea();
            if (!b || !full || !zone || document.hidden || pid !== currentId) continue;
            const inPlay: any[] = nameOf(pid)?.playArea || [];
            const isNew = (c: any) => !b.play.includes(c.instanceId || c.id);
            const card = inPlay.find(c => isNew(c) && recipeFor(c.id, 'play'));
            const recipe = card && recipeFor(card.id, 'play');
            if (!recipe) continue;
            const el = [...zone.querySelectorAll<HTMLElement>(`[data-card-id="${esc(card.id)}"]`)].pop() ?? null;
            const to = el && restRect(el, zone);
            const mine = pid === playerId;
            const from = mine
                ? (pressed.current?.cardId === card.id ? pressed.current!.rect : cardBox(anchors.myHand()))
                : cardBox(anchors.oppHand(pid), 0.7) || cardBox(anchors.opponent(pid), 0.7);
            if (!el || !to || !from || windowOver(to)) continue;
            const attack = CardRegistry.get(card.id)?.types?.includes('ATTACK');
            const targets = !attack ? [] : pub.players.filter((o: any) => o.id !== pid).flatMap((o: any) => {
                const box = o.id === playerId ? anchors.myHand() : anchors.opponent(o.id);
                const r = rectOf(box);
                return r ? [{ at: center(r), onHit: () => { pulse(box, 'anim-shake', 600); if (o.id === playerId) setVignette(nextId()); } }] : [];
            });
            // Copies already on the table stay visible
            const alone = !inPlay.some(c => c.id === card.id && !isNew(c));
            const at = showHero(card.id, recipe, from, to, { waiting: alone ? el : null, targets });
            shown.add(card.instanceId || card.id);
            if (attack) spellHit = Math.max(spellHit, at.hit);
        }

        // --- Cards that left the Supply: who got them? ---
        const sideTargets: { cardId: string; to: HTMLElement | null; who?: string }[] = [];
        for (const [pileId, pile] of Object.entries(now.supply)) {
            const was = before.supply[pileId];
            if (!was || pile.count >= was.count) continue;
            const n = Math.min(3, was.count - pile.count);
            const cardId = was.top;
            // Whose discard now shows this card, or who has more cards; else the player who was playing
            // (the last buy ends the turn in the same update: the current player is already the next one)
            const actingId: string | undefined = pub.players[before.current]?.id ?? currentId;
            const { ids: who, seenOnDiscard } = gainRecipients(cardId, before.players, now.players, actingId);
            const turnPassed = now.current !== before.current || now.turn !== before.turn;
            for (const pid of who) {
                const mine = pid === playerId;
                let to: HTMLElement | null;
                if (mine) {
                    const gotInHand = now.hand.length > before.hand.length && gameState.private?.hand?.some((c: any) => c.id === cardId && !before.hand.includes(c.instanceId));
                    to = gotInHand ? anchors.myHand() : (!seenOnDiscard && !turnPassed && now.players[pid].deckCount > before.players[pid].deckCount ? anchors.myDeck() : anchors.myDiscard());
                } else {
                    to = anchors.oppDiscard(pid) || anchors.opponent(pid);
                }
                for (let i = 0; i < (who.length > 1 ? 1 : n); i++) sideTargets.push({ cardId, to, who: pid });
            }
            if (pile.count === 0) setTimeout(() => pulse(anchors.supplyPile(cardId)?.closest('.card-frame') as HTMLElement || anchors.supplyPile(cardId), 'anim-pile-empty', 900), 400);
        }
        for (const t of sideTargets) {
            const from = cardBox(anchors.supplyPile(t.cardId));
            const to = cardBox(t.to, 0.8);
            const big = t.cardId === 'province' || t.cardId === 'colony';
            const curse = t.cardId === 'curse';
            // The Curses given by a spell leave when it hits
            const d = step() + (curse ? spellHit : 0);
            const recipe = full && !document.hidden ? recipeFor(t.cardId, 'gain') : undefined;
            const middle = new DOMRect(window.innerWidth / 2, window.innerHeight / 2, 1, 1);
            if (recipe && from && to && !windowOver(middle)) {
                showHero(t.cardId, recipe, from, to, { delay: d });
                continue;
            }
            if (full && from && to) {
                addFlight({ cardId: t.cardId, from, to, delay: d, glow: big ? '#ffd54a' : curse ? '#a855f7' : undefined });
                if (!big) later(d + 480, () => (curse ? themeEffect('dark', center(to), to.width, 0.7) : gainGlint(center(to), to.width)));
            }
            if (big) {
                addBurst(t.to, '#ffd54a', d + 420);
                setTimeout(() => soundManager.play('province', 0.45), d + 380);
            } else if (curse) {
                addBurst(t.to, '#a855f7', d + 420);
                setTimeout(() => soundManager.play('curse', 0.4), d + 300);
                pulse(t.who === playerId ? anchors.myHand() : anchors.opponent(t.who || ''), 'anim-shake', 600);
            } else {
                setTimeout(() => soundManager.play('card_gain', 0.3), d);
            }
        }

        // --- The other cards played: they land one after the other, each with the effect of its world ---
        for (const [pid, p] of Object.entries(now.players)) {
            const b = before.players[pid];
            if (!b) continue;
            const added = p.play.filter(id => !b.play.includes(id));
            if (!added.length) continue;
            const inPlay: any[] = pub.players.find((x: any) => x.id === pid)?.playArea || [];
            const cards = inPlay.filter((c: any) => added.includes(c.instanceId || c.id) && !shown.has(c.instanceId || c.id));
            const zone = anchors.playArea();
            const mine = pid === playerId;
            // The table shows the cards of the player whose turn it is
            const landings = !full || !zone || document.hidden || pid !== currentId ? [] : [...new Set<string>(cards.map((c: any) => c.id))].slice(0, 6);
            const others = mine ? null : cardBox(anchors.oppHand(pid), 0.7) || cardBox(anchors.opponent(pid), 0.7);
            landings.forEach((cardId, i) => {
                const el = [...zone!.querySelectorAll<HTMLElement>(`[data-card-id="${esc(cardId)}"]`)].pop();
                const to = el && restRect(el, zone!);
                if (!el || !to) return;
                // Mine slide from the hand by themselves (BoardLayout); the others' fly from their hand
                const d = i * 90;
                if (others) {
                    if (!inPlay.some(c => c.id === cardId && !added.includes(c.instanceId || c.id))) {
                        el.setAttribute('data-fx-waiting', '');
                        later(d + 500, () => el.removeAttribute('data-fx-waiting'));
                    }
                    addFlight({ cardId, from: others, to, delay: d });
                }
                later(d + (others ? 480 : 240), () => {
                    pulse(el, 'fx-land', 380);
                    if (!windowOver(to)) themeEffect(themeFor(cardId), center(to), to.width);
                    soundManager.play('card_play', 0.35);
                    soundManager.playWorld(soundFor(cardId), 0.4);
                });
            });
            if (cards.length && !landings.length) soundManager.play('card_play', 0.35);
            // Attacks: red flash, the others shake
            if (cards.some((c: any) => CardRegistry.get(c.id)?.types?.includes('ATTACK'))) {
                setVignette(nextId());
                soundManager.play('attack', 0.45);
                for (const other of Object.keys(now.players)) {
                    if (other === pid) continue;
                    pulse(other === playerId ? anchors.myHand() : anchors.opponent(other), 'anim-shake', 600);
                }
            }
        }

        // --- Trashed cards: to the Trash, fading away ---
        if (now.trash.length > before.trash.length) {
            const added = now.trash.slice(before.trash.length).slice(-3);
            const fromEl = currentId === playerId ? anchors.myHand() : anchors.playArea();
            const to = cardBox(anchors.trash(), 0.6);
            added.forEach(cardId => {
                const from = cardBox(fromEl, 0.9);
                if (full && from && to) addFlight({ cardId, from, to, delay: step(), fade: true, glow: '#ef4444' });
            });
            setTimeout(() => pulse(anchors.trash(), 'anim-trash-hit', 600), 350);
            if (full && to) later(360, () => burn(center(to), to.width));
            later(full ? 260 : 0, () => soundManager.play('trash', 0.45));
        }

        // --- My counters: "+2 💰" floating up ---
        const r = now.res, br = before.res;
        if (now.current === before.current) {
            if (r.coins > br.coins) addFloat(`+${r.coins - br.coins} 💰`, anchors.res('coins'), '#ffd54a');
            if (r.actions > br.actions && pub.phase === 'ACTION') addFloat(`+${r.actions - br.actions} Action${r.actions - br.actions > 1 ? 's' : ''}`, anchors.res('actions'), '#86efac');
            if (r.buys > br.buys) addFloat(`+${r.buys - br.buys} Achat${r.buys - br.buys > 1 ? 's' : ''}`, anchors.res('buys'), '#93c5fd');
        }
    }, [gameState, playerId]);

    return createPortal(<>
        <div className="anim-layer" aria-hidden="true">
            {/* Turn banner */}
            <AnimatePresence>
                {banner && (
                    <motion.div
                        key={banner.id}
                        className={`anim-banner ${banner.mine ? 'mine' : ''}`}
                        style={{ ['--player-color' as any]: banner.color }}
                        initial={{ opacity: 0, y: -24, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -16 }}
                        transition={{ duration: 0.28, ease: 'easeOut' }}
                        onAnimationComplete={() => setTimeout(() => setBanner(b => (b?.id === banner.id ? null : b)), animationLevel() === 'full' ? 900 : 500)}
                    >
                        {banner.text}
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Attack flash */}
            <AnimatePresence>
                {vignette && (
                    <motion.div
                        key={vignette}
                        className="anim-vignette"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: [0, 1, 0] }}
                        transition={{ duration: 0.7, times: [0, 0.25, 1] }}
                        onAnimationComplete={() => setVignette(v => (v === vignette ? null : v))}
                    />
                )}
            </AnimatePresence>

            {/* Flying cards */}
            {flights.map(f => {
                const dx = f.to.left - f.from.left, dy = f.to.top - f.from.top;
                const s = f.to.width / f.from.width;
                const lift = Math.min(70, Math.abs(dx) * 0.15 + 20);
                return (
                    <motion.div
                        key={f.id}
                        className="anim-flight"
                        style={{ left: f.from.left, top: f.from.top, width: f.from.width, height: f.from.height, ['--glow' as any]: f.glow || 'transparent' }}
                        initial={{ x: 0, y: 0, scale: 1, opacity: 0, rotate: 0 }}
                        animate={{
                            x: [0, dx * 0.5, dx],
                            y: [0, dy * 0.5 - lift, dy],
                            scale: [1, 1.08, s],
                            opacity: f.fade ? [0, 1, 0] : [0, 1, 1],
                            rotate: [0, dx > 0 ? 6 : -6, 0],
                        }}
                        transition={{ duration: 0.52, delay: f.delay / 1000, ease: [0.3, 0.7, 0.4, 1], times: [0, 0.45, 1] }}
                    >
                        <CardFrame cardId={f.cardId} variant="full" showCost={false} />
                    </motion.div>
                );
            })}

            {/* Floating numbers */}
            {floats.map(f => (
                <motion.div
                    key={f.id}
                    className="anim-float"
                    style={{ left: f.x, top: f.y, color: f.color }}
                    initial={{ opacity: 0, y: 0, x: '-50%', scale: 0.8 }}
                    animate={{ opacity: [0, 1, 1, 0], y: -46, scale: 1 }}
                    transition={{ duration: 1, ease: 'easeOut', times: [0, 0.15, 0.7, 1] }}
                >
                    {f.text}
                </motion.div>
            ))}

            {/* Bursts (Province, Curse) */}
            {bursts.map(b => (
                <div key={b.id} className="anim-burst" style={{ left: b.x, top: b.y, ['--burst' as any]: b.color }}>
                    <span className="anim-burst-ring" />
                    {Array.from({ length: 12 }).map((_, i) => (
                        <span key={i} className="anim-burst-spark" style={{ ['--a' as any]: `${i * 30}deg` }} />
                    ))}
                </div>
            ))}
        </div>
        <div className="fx-hero-layer" aria-hidden="true">
            {heroes.map(h => <HeroCard key={h.id} hero={h} />)}
        </div>
        </>,
        document.body
    );
};
