/**
 * AnimationDirector - the moves of every player, animated.
 *
 * It compares each new game state with the previous one (rather than reading log texts, which vary
 * from card to card) and plays short animations over the board:
 *  - a card taken from the Supply rises from its pile and flies to the discard pile (or hand / deck) of whoever
 *    got it, with a trail in their colour and its name on arrival;
 *  - a card played flies from the hand to its place on the table; a discarded one, from the hand to the discard pile;
 *  - at the end of a turn, the played cards and the hand are swept to the discard pile;
 *  - a trashed card flies from where it was to the Trash and burns;
 *  - "+2 💰", "+1 Action"… float up from the counters;
 *  - a banner announces each turn; attacks flash red and shake the targets;
 *  - a Province / Colony gives a golden burst; a pile running out shakes.
 *  - attacks and expensive cards (client/fx/recipes.ts) are lifted big, slammed on the table, with their own effects;
 *  - every other card played lands with the effect and the sound of its world (client/fx/themes.ts).
 * Everything is short and never blocks a click. Options: full / reduced / off.
 */
import { isPhone } from '../utils/device';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { CardFrame } from '../components/CardFrame';
import { PlayerArms } from '../components/Blason';
import { Lances } from '../flore/Drapeaux';
import { shadeVars } from '../utils/playerShades';
import { tourDe } from '../utils/tourDe';
import { FlightCard, type Flight } from './FlightCard';
import { BANNER_MS, FLIGHT_MS, PLAY_GAP_MS } from '../../shared/rythme';
import { CardRegistry } from '../../shared/cards';
import { soundManager } from '../managers/SoundManager';
import { getPreferences } from '../utils/preferences';
import { gainRecipients } from './gainRecipients';
import { HeroCard, type Hero } from '../fx/HeroCard';
import { preloadFilms } from '../fx/films';
import { preloadVoices, voiceInPlay } from '../fx/voices';
import { loadFx } from '../fx/fx';
import { currentPace, recipeFor, schedule, slamDust, type Recipe } from '../fx/recipes';
import { burn, gainGlint, themeEffect } from '../fx/effects';
import { vibrate } from '../utils/vibrate';
import { endMoment } from './moments';
import { soundFor, themeFor } from '../fx/themes';
import './animations.css';
import { withIcons } from '../components/Icone';

type Level = 'full' | 'reduced' | 'off';
export const animationLevel = (): Level => getPreferences().animations;

interface Float { id: string; text: string; x: number; y: number; color: string; down: boolean }
/** The former top card of a discard pile, kept there until the new one lands */
interface Cover { id: string; cardId: string; rect: DOMRect; count: number; mini: boolean }
interface Card { id: string; iid: string }
interface Burst { id: string; x: number; y: number; color: string }
interface Banner { id: string; text: string; color: string; mine: boolean; player?: { id: string; name: string } }

interface Snapshot {
    supply: Record<string, { count: number; top: string }>;
    trash: string[];
    players: Record<string, { topDiscard?: string; discardCount: number; deckCount: number; handCount: number; play: string[]; inPlay: Card[] }>;
    current: number;
    turn: number;
    hand: string[];
    handCards: Card[];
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
            inPlay: (p.playArea || []).map((c: any) => ({ id: c.id, iid: c.instanceId || c.id })),
        };
    }
    const me = pub.players.find((p: any) => p.id === playerId);
    return {
        supply, players,
        trash: (pub.trash || []).map((c: any) => c.id),
        current: pub.currentPlayerIndex,
        turn: pub.turnNumber,
        hand: (gs.private?.hand || []).map((c: any) => c.instanceId),
        handCards: (gs.private?.hand || []).map((c: any) => ({ id: c.id, iid: c.instanceId })),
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

/** A player's colour as a number, for the particles */
function tint(color?: string): number {
    const m = /^#([0-9a-f]{6})$/i.exec(color || '');
    return m ? parseInt(m[1], 16) : 0xffd45e;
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
    const [covers, setCovers] = useState<Cover[]>([]);
    const prev = useRef<Snapshot | null>(null);
    /** Where the cards of the table and of my hand were at the last state: those that leave start from there */
    const places = useRef({ hand: new Map<string, DOMRect>(), play: new Map<string, DOMRect>() });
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

    const showBanner = (b: Omit<Banner, 'id'>, ms: number) => {
        const id = nextId();
        setBanner({ ...b, id });
        later(ms - 180, () => setBanner(x => (x?.id === id ? null : x)));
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
            setHeroes(list => [...list.slice(-3), { id, cardId, from, show, to, glow: recipe.glow, lift: s.lift, hold: s.hold, slam: s.slam, film: recipe.film && { delay: s.lift, loops: Infinity } }]);
            soundManager.play('fx_whoosh', 0.4);
        });
        later(start + s.lift * 0.6, () => recipe.onHold?.(center(show), w, s.lift * 0.4 + s.hold + s.slam * 0.5));
        const film = recipe.film;
        if (film && !film.hits.length) later(start + s.lift, () => { if (!voiceInPlay(cardId)) soundManager.playWorld(film.sound || soundFor(cardId), 0.5); });
        else if (film) {
            // The blows are heard too, with the voice
            later(start + s.lift, () => voiceInPlay(cardId));
            if (film.sound) film.hits.forEach(at => later(start + s.lift + at, () => soundManager.play(film.sound as any, 0.6)));
        }
        later(start + s.impact, () => {
            opts.waiting?.removeAttribute('data-fx-waiting');
            soundManager.play('fx_slam', 0.55);
            slamDust(landing, to.width, Number(recipe.glow.replace('#', '0x')));
            quake(anchors.playArea(), recipe.shake * pace);
            recipe.onImpact({ at: landing, width: to.width, targets: opts.targets ?? [], pace, later });
        });
        later(start + s.impact + 40, () => setHeroes(list => list.filter(x => x.id !== id)));
        return { impact: start + s.impact, felt: start + s.felt, hit: start + s.hit };
    };

    const remember = (s: Snapshot) => {
        const hand = new Map<string, DOMRect>(), play = new Map<string, DOMRect>();
        const zone = anchors.playArea();
        const inHand = new Set(s.handCards.map(c => c.id));
        const onTable = new Set(Object.values(s.players).flatMap(p => p.inPlay.map(c => c.id)));
        // Without the cards still fading away
        document.querySelectorAll<HTMLElement>('.zone-14-hand [data-card-id]').forEach(el => {
            const r = rectOf(el);
            if (r && inHand.has(el.dataset.cardId!)) hand.set(el.dataset.cardId!, r);
        });
        zone?.querySelectorAll<HTMLElement>('[data-card-id]').forEach(el => {
            const r = onTable.has(el.dataset.cardId!) ? restRect(el, zone) : null;
            if (r) play.set(el.dataset.cardId!, r);
        });
        places.current = { hand, play };
    };

    /** Sends a card on its way; returns when it lands (ms) */
    const addFlight = (f: Omit<Flight, 'id'>): number => {
        const id = nextId();
        const lands = f.delay + FLIGHT_MS[f.kind];
        setFlights(list => [...list.slice(-24), { ...f, id }]);
        later(lands + 30, () => setFlights(list => list.filter(x => x.id !== id)));
        return lands;
    };
    const addFloat = (text: string, el: HTMLElement | null, color: string) => {
        const r = rectOf(el);
        if (!r) return;
        const id = nextId();
        // At the top of the screen, it goes down
        const down = r.top < 70;
        const x = Math.max(90, Math.min(window.innerWidth - 90, r.left + r.width / 2));
        setFloats(list => [...list.slice(-8), { id, text, x, y: down ? r.bottom + 4 : r.top, color, down }]);
        later(1500, () => setFloats(list => list.filter(x => x.id !== id)));
    };
    /** Keeps the look a discard pile had until a card lands on it */
    const coverPile = (pid: string, was: Snapshot['players'][string], ms: number) => {
        const mine = pid === playerId;
        const pile = mine ? anchors.myDiscard() : anchors.oppDiscard(pid);
        const card = pile?.querySelector<HTMLElement>('.card-frame') ?? null;
        const r = rectOf(card);
        if (!card || !r) return;
        if (!was.topDiscard && !mine) {
            card.parentElement!.setAttribute('data-fx-waiting', '');
            later(ms, () => card.parentElement?.removeAttribute('data-fx-waiting'));
            return;
        }
        const id = nextId();
        setCovers(list => [...list, { id, cardId: was.topDiscard ?? 'Défausse', rect: r, count: was.discardCount, mini: !mine }]);
        later(ms, () => setCovers(list => list.filter(x => x.id !== id)));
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

    // Before the screen is drawn: a card about to fly is never seen on the table first
    useLayoutEffect(() => {
        if (!gameState?.public) return;
        const now = snapshotOf(gameState, playerId);
        const before = prev.current;
        prev.current = now;
        const was = places.current;
        remember(now);
        // Again once everything has slid into place
        later(450, () => { if (prev.current === now) remember(now); });
        const level = animationLevel();
        if (!before) preloadFilms(Object.values(now.supply).map(p => p.top));
        if (!before) preloadVoices(Object.values(now.supply).map(p => p.top));
        if (!before) soundManager.preloadWorlds(new Set(['gold', ...Object.values(now.supply).map(p => soundFor(p.top))]));
        if (!before || gameState.public.isGameOver) return;
        const coins = now.res.coins - before.res.coins;
        const coinSound = () => { if (coins > 0) soundManager.play(coins >= 3 ? 'coins_big' : 'coins', 0.4); };
        if (level === 'off') { coinSound(); return; }
        // Back in time (rewind) or another game: no animation
        if (now.turn < before.turn) return;

        const full = level === 'full';
        const pub = gameState.public;
        const nameOf = (id: string) => pub.players.find((p: any) => p.id === id);
        const currentId: string | undefined = pub.players[now.current]?.id;
        let delay = 0;
        const newTurn = now.current !== before.current || now.turn !== before.turn;
        const visible = full && !document.hidden;
        /** First landing on each discard pile */
        const landing = new Map<string, number>();
        const lands = (pid: string, ms: number) => landing.set(pid, Math.min(ms, landing.get(pid) ?? Infinity));
        const step = () => { const d = delay; delay = Math.min(delay + 90, 450); return d; };

        // --- Signature cards just played ---
        const shown = new Set<string>();
        let spellHit = 0;
        /** When the last card played lands, and when the last one gained does */
        let landed = 0, gained = 0;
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
            landed = Math.max(landed, at.felt);
            if (attack) spellHit = Math.max(spellHit, at.hit);
        }

        // --- Cards that left the Supply: who got them? ---
        const sideTargets: { cardId: string; to: HTMLElement | null; who?: string; where?: string }[] = [];
        const gainers = new Set<string>();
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
                let where = '';
                gainers.add(pid);
                if (mine) {
                    // (when the turn passes, the new hand may hold the same card: the gained one was discarded)
                    const gotInHand = !turnPassed && now.hand.length > before.hand.length && gameState.private?.hand?.some((c: any) => c.id === cardId && !before.hand.includes(c.instanceId));
                    to = gotInHand ? anchors.myHand() : (!seenOnDiscard && !turnPassed && now.players[pid].deckCount > before.players[pid].deckCount ? anchors.myDeck() : anchors.myDiscard());
                    where = to === anchors.myHand() ? ' (en main)' : to === anchors.myDeck() ? ' (sur la pioche)' : '';
                } else {
                    to = anchors.oppDiscard(pid) || anchors.opponent(pid);
                }
                for (let i = 0; i < (who.length > 1 ? 1 : n); i++) sideTargets.push({ cardId, to, who: pid, where });
            }
            if (pile.count === 0) setTimeout(() => pulse(anchors.supplyPile(cardId)?.closest('.card-frame') as HTMLElement || anchors.supplyPile(cardId), 'anim-pile-empty', 900), 400);
        }
        for (const t of sideTargets) {
            const pileEl = anchors.supplyPile(t.cardId);
            const from = rectOf(pileEl);
            const to = cardBox(t.to, 0.9);
            const big = t.cardId === 'province' || t.cardId === 'colony';
            const curse = t.cardId === 'curse';
            // The Curses given by a spell leave when it hits
            const d = step() + (curse ? spellHit : 0);
            const recipe = full && !document.hidden ? recipeFor(t.cardId, 'gain') : undefined;
            const middle = new DOMRect(window.innerWidth / 2, window.innerHeight / 2, 1, 1);
            if (recipe && from && to && !windowOver(middle)) {
                gained = Math.max(gained, showHero(t.cardId, recipe, from, to, { delay: d }).impact + 450);
                continue;
            }
            const owner = nameOf(t.who || '');
            let end = d + 420;
            if (visible && from && to) {
                const color = curse ? '#a855f7' : big ? '#ffd54a' : owner?.color || '#ffd54a';
                end = addFlight({ kind: curse ? 'curse' : 'gain', cardId: t.cardId, from, to, delay: d, glow: color, trail: tint(color) });
                gained = Math.max(gained, end);
                later(d, () => pulse(pileEl, 'fx-leave', 520));
                if (t.who && (t.to === anchors.myDiscard() || t.to === anchors.oppDiscard(t.who))) lands(t.who, end);
                later(end - 20, () => {
                    pulse(t.to, 'fx-land', 380);
                    if (curse) themeEffect('dark', center(to), to.width, 0.7);
                    else if (!big) gainGlint(center(to), to.width);
                    addFloat(`+ ${CardRegistry.get(t.cardId)?.name ?? t.cardId}${t.where}`, t.to, owner?.color || '#ffd54a');
                });
            }
            if (big) {
                addBurst(t.to, '#ffd54a', end);
                later(end - 40, () => soundManager.play('province', 0.45));
            } else if (curse) {
                addBurst(t.to, '#a855f7', end);
                later(end - 150, () => soundManager.play('curse', 0.4));
                pulse(t.who === playerId ? anchors.myHand() : anchors.opponent(t.who || ''), 'anim-shake', 600);
            } else {
                // The recording ends with the card landing
                later(Math.max(d, end - 230), () => soundManager.play('card_gain', 0.3));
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
            const hand = mine ? null : cardBox(anchors.oppHand(pid), 0.7) || cardBox(anchors.opponent(pid), 0.7);
            landings.forEach((cardId, i) => {
                const el = [...zone!.querySelectorAll<HTMLElement>(`[data-card-id="${esc(cardId)}"]`)].pop();
                const to = el && restRect(el, zone!);
                if (!el || !to) return;
                const from = mine ? was.hand.get(cardId) ?? (pressed.current?.cardId === cardId ? pressed.current.rect : null) : hand;
                const d = i * PLAY_GAP_MS;
                let land = d + 240;
                if (from) {
                    if (!inPlay.some(c => c.id === cardId && !added.includes(c.instanceId || c.id))) {
                        el.setAttribute('data-fx-waiting', '');
                        later(d + FLIGHT_MS.play, () => el.removeAttribute('data-fx-waiting'));
                    }
                    land = addFlight({ kind: 'play', cardId, from, to, delay: d });
                }
                landed = Math.max(landed, land);
                later(land, () => {
                    pulse(el, 'fx-land', 380);
                    if (!windowOver(to)) themeEffect(themeFor(cardId), center(to), to.width);
                    soundManager.play('card_play', 0.35);
                    if (!voiceInPlay(cardId)) soundManager.playWorld(soundFor(cardId), 0.4);
                });
            });
            if (cards.length && !landings.length) soundManager.play('card_play', 0.35);
            // Attacks: red flash, the others shake
            if (cards.some((c: any) => CardRegistry.get(c.id)?.types?.includes('ATTACK'))) {
                later(landings.length ? landed : 0, () => {
                    setVignette(nextId());
                    if (pid !== playerId) vibrate([60, 50, 60]);
                    soundManager.play('attack', 0.45);
                    for (const other of Object.keys(now.players)) {
                        if (other === pid) continue;
                        pulse(other === playerId ? anchors.myHand() : anchors.opponent(other), 'anim-shake', 600);
                    }
                });
            }
        }

        // --- Trashed cards: to the Trash, fading away ---
        if (now.trash.length > before.trash.length) {
            const added = now.trash.slice(before.trash.length).slice(-3);
            const fromEl = currentId === playerId ? anchors.myHand() : anchors.playArea();
            const minePlayed = new Set(playerId ? now.players[playerId]?.play : []);
            const to = cardBox(anchors.trash(), 0.6);
            added.forEach(cardId => {
                const left = (cards: Card[], stay: Set<string>) => cards.some(c => c.id === cardId && !stay.has(c.iid));
                const from = (left(before.handCards, new Set([...now.hand, ...minePlayed])) && was.hand.get(cardId))
                    || (Object.keys(now.players).some(id => before.players[id] && left(before.players[id].inPlay, new Set(now.players[id].play))) && was.play.get(cardId))
                    || cardBox(fromEl, 0.9);
                if (visible && from && to) addFlight({ kind: 'trash', cardId, from, to, delay: step(), glow: '#ef4444' });
            });
            later(FLIGHT_MS.trash - 40, () => pulse(anchors.trash(), 'anim-trash-hit', 600));
            if (full && to) later(FLIGHT_MS.trash - 40, () => burn(center(to), to.width));
            later(full ? FLIGHT_MS.trash - 100 : 0, () => soundManager.play('trash', 0.45));
        }

        // --- Cards put in a discard pile: swept there at the end of a turn, or discarded from the hand ---
        if (visible) {
            const sweeper: string | undefined = newTurn ? pub.players[before.current]?.id : undefined;
            const pileOf = (pid: string) => (pid === playerId ? anchors.myDiscard() : anchors.oppDiscard(pid) || anchors.opponent(pid));
            const swept = sweeper ? cardBox(pileOf(sweeper), 0.9) : null;
            if (sweeper && swept && now.players[sweeper] && before.players[sweeper]) {
                const kept = new Set(now.players[sweeper].play);
                const ids = new Set(before.players[sweeper].inPlay.filter(c => !kept.has(c.iid)).map(c => c.id));
                [...ids].slice(0, 10).forEach((cardId, i) => {
                    const from = was.play.get(cardId);
                    if (from) lands(sweeper, addFlight({ kind: 'sweep', cardId, from, to: swept, delay: i * 30 }));
                });
                if (ids.size) soundManager.play('card_gain', 0.22);
            }
            const me = playerId ? now.players[playerId] : undefined, meBefore = playerId ? before.players[playerId] : undefined;
            if (me && meBefore) {
                const gone = new Set([...now.hand, ...me.play]);
                const trashed = now.trash.slice(before.trash.length);
                const left = before.handCards.filter(c => {
                    if (gone.has(c.iid)) return false;
                    const k = trashed.indexOf(c.id);
                    if (k >= 0) trashed.splice(k, 1);
                    return k < 0;
                });
                const toDeck = sweeper !== playerId && me.discardCount <= meBefore.discardCount && me.deckCount > meBefore.deckCount;
                const to = sweeper === playerId || me.discardCount > meBefore.discardCount ? cardBox(anchors.myDiscard(), 0.9) : toDeck ? cardBox(anchors.myDeck(), 0.9) : null;
                [...new Set(left.map(c => c.id))].slice(0, 10).forEach((cardId, i) => {
                    const from = was.hand.get(cardId);
                    if (!from || !to) return;
                    const at = addFlight({ kind: sweeper === playerId ? 'sweep' : 'discard', cardId, from, to, delay: i * 30 + spellHit });
                    if (!toDeck) lands(playerId!, at);
                    if (i === 0 && sweeper !== playerId) later(Math.max(0, at - 200), () => soundManager.play('card_draw', 0.3));
                });
            }
            // Another player discards from their hand: the card seen on their pile
            for (const [pid, p] of Object.entries(now.players)) {
                const b = before.players[pid];
                if (!b || pid === playerId || pid === sweeper || gainers.has(pid) || !p.topDiscard) continue;
                if (p.discardCount <= b.discardCount || p.handCount >= b.handCount) continue;
                const from = cardBox(anchors.oppHand(pid), 0.7), to = cardBox(anchors.oppDiscard(pid), 0.9);
                if (from && to) lands(pid, addFlight({ kind: 'discard', cardId: p.topDiscard, from, to, delay: spellHit }));
            }
            for (const [pid, ms] of landing) if (before.players[pid]) coverPile(pid, before.players[pid], ms);
        }

        // --- My counters: "+2 💰" floating up, when the card that gives them lands ---
        const r = now.res, br = before.res;
        const floating: [string, string, string][] = [];
        if (now.current === before.current) {
            if (r.coins > br.coins) floating.push([`+${r.coins - br.coins} 💰`, 'coins', '#ffd54a']);
            if (r.actions > br.actions && pub.phase === 'ACTION') floating.push([`+${r.actions - br.actions} Action${r.actions - br.actions > 1 ? 's' : ''}`, 'actions', '#86efac']);
            if (r.buys > br.buys) floating.push([`+${r.buys - br.buys} Achat${r.buys - br.buys > 1 ? 's' : ''}`, 'buys', '#93c5fd']);
        }
        const count = () => { coinSound(); floating.forEach(([text, kind, color]) => addFloat(text, anchors.res(kind), color)); };
        if (landed) later(landed + 30, count); else count();

        // --- New turn: a banner, once the last buy of the former turn has been seen ---
        const bannerAt = newTurn && gained ? Math.min(1700, gained - 150) : 0;
        if (newTurn) {
            const announce = () => {
                const p = nameOf(currentId || '');
                if (!p || prev.current?.current !== now.current || prev.current.turn !== now.turn) return;
                const mine = p.id === playerId;
                showBanner({ text: mine ? 'À vous de jouer !' : tourDe(p.name), color: p.color, mine, player: p }, mine ? BANNER_MS.mine : BANNER_MS.other);
                soundManager.play(mine ? 'turn_start' : 'turn_other', 0.4);
                pulse(mine ? anchors.myHand() : anchors.opponent(p.id), 'anim-turn-glow', 1200);
            };
            if (bannerAt) later(bannerAt, announce); else announce();
        }

        // --- The end is near ---
        const moment = endMoment(before.supply, now.supply);
        if (moment && pub.phase !== 'GAME_OVER') {
            later(newTurn ? bannerAt + BANNER_MS.mine : gained + 100, () => {
                showBanner({ text: moment, color: '#ff6038', mine: false }, BANNER_MS.moment);
                soundManager.playNamed('tension', 0.5);
            });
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
                        style={{ ['--player-color' as any]: banner.color, ...shadeVars(banner.color) }}
                        initial={{ opacity: 0, y: -24, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -16, transition: { duration: 0.18 } }}
                        transition={{ duration: 0.22, ease: 'easeOut' }}
                    >
                        {banner.player && <span className="banner-arms"><Lances /><PlayerArms id={banner.player.id} name={banner.player.name} size={150} /></span>}
                        <span className="banner-text">{banner.text}</span>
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

            {/* Discard piles waiting for the card that flies to them */}
            {covers.map(c => (
                <div key={c.id} className="anim-cover" style={{ left: c.rect.left, top: c.rect.top, width: c.rect.width, height: c.rect.height }}>
                    <CardFrame cardId={c.cardId} variant={c.mini ? 'mini' : 'full'} showCost={false} count={c.mini ? undefined : c.count} showCount={!c.mini} />
                </div>
            ))}

            {/* Flying cards */}
            {flights.map(f => <FlightCard key={f.id} flight={f} />)}

            {/* Floating numbers */}
            {floats.map(f => (
                <motion.div
                    key={f.id}
                    className="anim-float"
                    style={{ left: f.x, top: f.y, color: f.color }}
                    initial={{ opacity: 0, y: 0, x: '-50%', scale: 0.8 }}
                    animate={{ opacity: [0, 1, 1, 0], y: f.down ? 30 : -46, scale: 1 }}
                    transition={{ duration: 1.4, ease: 'easeOut', times: [0, 0.15, 0.7, 1] }}
                >
                    {withIcons(f.text)}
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
