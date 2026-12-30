import { createPortal } from 'react-dom';
﻿import { openBugReport } from '../utils/bugReport';
import React, { useMemo, useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { GameState, ChatMessage } from '../hooks/useSocket';
import { SupplyGrid } from './SupplyGrid';
import { LogView } from './LogView';
import { AnimatePresence } from 'framer-motion';
import { AnimatedCard } from './AnimatedCard';
import { CardFrame } from './CardFrame';
import { CardRegistry } from '../../shared/cards';
import { PromptType } from '../../shared/engine/prompts/Prompt';
import { ActionBar } from './ActionBar';
import { PersonaTooltip, personaFor } from './PersonaTooltip';
import { setGameCatalog } from '../utils/gameCatalog';
import { WayPicker, WayChips } from './WayPicker';
import { isCardWindow, isReorderWindow, cardsOfWindow, isDeclinable, declineLabel } from '../utils/decisionView';
import { TurnSummary } from './TurnSummary';
import { SelectionTray } from './SelectionTray';
import { UniversalOverlay } from './UniversalOverlay';
import { DraggableWindow } from './DraggableWindow';
import { useSound } from '../hooks/useSound';
import { soundManager } from '../managers/SoundManager';
import { ParticleOverlay } from './ParticleOverlay';
import { AnimationDirector } from '../animations/AnimationDirector';
import { currentPace, recipeFor, schedule } from '../fx/recipes';
import { onTable } from './FilmArt';
import { DRAW, FLIGHT_MS } from '../../shared/rythme';
import { PlayerDurationZone } from './PlayerDurationZone';
import { SetAsideZone } from './SetAsideZone';
import { SideSupplyBar } from './SideSupplyBar';
import { RoomChat } from './RoomChat';
import { Surprises, SurprisesRow } from '../surprises/Surprises';
import { isFinale, suspenseOf } from '../animations/moments';
import { Suspense } from './Suspense';
import { GameTunes } from './TuneButton';
import { SoundOptions } from './SoundOptions';
import { ReactionButton } from './Reactions';
import { TableScene } from './TableScene';
import { VillageScene } from '../village/VillageScene';
import { connected } from '../village/store';
import { PlayerArms } from './Blason';
import { Lianes } from '../flore/Lianes';
import { shadeVars } from '../utils/playerShades';
import { tourDe } from '../utils/tourDe';
import { dayProgress, hourName, weatherOf } from '../fx/day';
import { SCENES, randomScene, sceneFor, type Scene } from '../fx/scenes';
import { canVibrate, vibrate } from '../utils/vibrate';
import { PhoneHeader } from './PhoneHeader';
import { keepScreenOn, useDevice } from '../utils/device';
import { usePromptInteraction, pickInStack } from '../hooks/usePromptInteraction';
import { SmartCardOverlay, mapDecisionToOverlayProps } from './SmartCardOverlay';
import { KingdomOverviewModal } from './KingdomOverviewModal';
import { TavernMat } from './TavernMat';
import { ShadowDeckZone } from './ShadowDeckZone';
import { VpTokens } from './VpTokens';
import { PlayerInventory } from './PlayerInventory';
import { getPreferences, usePreference, setPreference } from '../utils/preferences';
import { FitToBox } from './FitToBox';
import { Icone } from './Icone';
import { AppearanceSettings } from './Appearance';
import { SpectatorBar } from './SpectatorBar';
import { DeckPanel } from './DeckPanel';
import { RoomState } from '../hooks/useSocket';
import { ChoiceModalV2 as ChoiceModal } from './ChoiceModalV2';
import './BoardLayout.css';

interface BoardLayoutProps {
    gameState: GameState;
    playerId: string | null;
    isHost?: boolean;
    /** wayId: play it as a Way (Menagerie) instead of following its instructions */
    onPlayCard: (instanceId: string, wayId?: string) => void;
    onBuyCard: (cardId: string) => void;
    onEndPhase: () => void;
    onChoose: (choiceId: string, payload: any) => void;
    onToggleReady: () => void;
    onLeaveGame: () => void;
    /** After the end of a game: back to the room's lobby for a rematch */
    onReturnToLobby?: () => void;
    onForceEndGame: () => void;
    onAcknowledgeReveal: () => void;
    onPlayAllTreasures?: () => void;
    onPayDebt?: (amount: number) => void;
    onSpendCoffers?: (amount: number) => void;
    onSpendVillagers?: (amount: number) => void;
    onRequestRewind?: (logId: string) => void;
    roomState?: RoomState;
    onConfigureSpectator?: (options: { followId?: string, revealAll?: boolean }) => void;
    /** Chat, under the log */
    chatMessages?: ChatMessage[];
    onSendChat?: (text: string) => void;
    onReact?: (id: string) => void;
    onKeepKingdom?: (name: string) => Promise<{ success: boolean; error?: string }>;
}

interface SelectedCard {
    id: string; // instanceId for hand, or unique string for supply
    cardId: string;
    source: 'HAND' | 'SUPPLY';
}

import { GameAnimationsProvider, useGameAnimations } from '../context/GameAnimationsContext';

// ... (Existing interfaces)

import { GameOverScreen } from './GameOverScreen';

// Wrapper Component with Provider
/**
 * Can this card be played from the hand in this phase? Action phase: Actions (and Treasures, which start the
 * Buy phase); Buy phase: Treasures; Night phase: Night cards (Nocturne).
 */
/** Adventures tokens (labels shown on the piles). */
const ADV_TOKEN_LABELS: Record<string, string> = {
    plus1Card: '+1 Carte', plus1Action: '+1 Action', plus1Buy: '+1 Achat', plus1Coin: '+1 💰', minus2Cost: '−2 💰', trashing: 'Écart'
};

function canPlayInPhase(cardId: string, phase: string): boolean {
    const types = CardRegistry.get(cardId)?.types || [];
    if (phase === 'ACTION') return types.includes('ACTION') || types.includes('TREASURE');
    if (phase === 'BUY') return types.includes('TREASURE');
    if (phase === 'NIGHT') return types.includes('NIGHT' as any);
    return false;
}

export const BoardLayout: React.FC<BoardLayoutProps> = (props) => {
    // Check if Game Over
    if (props.gameState.public.phase === 'GAME_OVER') {
        return <GameOverScreen gameState={props.gameState} onReturnToMenu={props.onLeaveGame} onRematch={props.onReturnToLobby} myPlayerId={props.playerId} onKeepKingdom={props.onKeepKingdom} />;
    }

    return (
        <GameAnimationsProvider>
            <BoardLayoutContent {...props} />
        </GameAnimationsProvider>
    );
};

// Internal Component with Logic
const BoardLayoutContent: React.FC<BoardLayoutProps> = ({
    gameState,
    playerId,
    onPlayCard,
    onBuyCard,
    onEndPhase,
    onChoose: onSendDecision,
    onToggleReady,
    onLeaveGame,
    onForceEndGame,
    onAcknowledgeReveal,
    isHost,
    onPlayAllTreasures,
    onPayDebt,
    onSpendCoffers,
    onSpendVillagers,
    onRequestRewind,
    roomState,
    onConfigureSpectator,
    chatMessages,
    onSendChat,
    onReact
}) => {
    const { registerTarget, playGainAnimation, playShuffleAnimation, hiddenIds, freshIds } = useGameAnimations();
    const { playSound, isMuted, toggleMute, volumes, setVolumes, hasMusic } = useSound();
    // Background music while the board is shown
    useEffect(() => {
        soundManager.startMusic();
        return () => soundManager.stopMusic();
    }, []);
    // The place where the game is played, seen and heard
    const table = usePreference('table');
    const vibration = usePreference('vibration');
    const village = usePreference('village'), villages = connected();
    const timePasses = usePreference('timePasses');
    const sceneCards = [...Object.keys(gameState.public.supply || {}), ...(gameState.public.landscapes || [])].join(',');
    const place = gameState.public.place ?? 0;
    const autoScene = useMemo(() => (table === 'expansions' ? sceneFor(sceneCards.split(',')) : randomScene(place)), [table, sceneCards, place]);
    const scene: Scene | null = table === 'none' ? null : table !== 'auto' && table !== 'expansions' && SCENES[table] ? table : autoScene;
    useEffect(() => { soundManager.setAmbience(SCENES[scene ?? autoScene].sound); }, [scene, autoScene]);
    const seats = gameState.public.players;
    const day = timePasses ? dayProgress(gameState.public.supply || {}, Math.max(1, ...seats.map(p => p.turnNumber || 0)), seats.length) : 0.3;
    const weather = timePasses ? weatherOf(sceneCards + seats.map(p => p.id).join()) : 'clair';
    const suspenseWanted = usePreference('suspense');
    const gameTunes = usePreference('gameTunes');
    const suspense = suspenseWanted && gameState.public.phase !== 'GAME_OVER' ? suspenseOf(gameState.public.supply || {}, seats.length) : 0;
    useEffect(() => { soundManager.setSuspense(suspense); }, [suspense]);
    const [showQuitConfirm, setShowQuitConfirm] = useState(false);

    // Rewind Selection State
    const [showKingdomModal, setShowKingdomModal] = useState(false);
    const [showDeck, setShowDeck] = useState(false);

    // Card changes of this game (Charlatan, Enlightenment…) and of the player whose turn it is (Inheritance),
    // applied to every card shown and to what can be played — as the server does
    {
        const pubState: any = gameState.public;
        const turnPlayerId = pubState.players?.[pubState.currentPlayerIndex]?.id;
        const mine = turnPlayerId ? pubState.playerCardOverrides?.[turnPlayerId] : undefined;
        CardRegistry.useOverridesNow(mine || pubState.cardOverrides ? { ...(pubState.cardOverrides || {}), ...(mine || {}) } : undefined);
    }

    // Unified Overlay State
    type ActiveOverlay = { type: 'TRASH' } | { type: 'DURATION'; playerId: string } | { type: 'SET_ASIDE' };
    const [activeOverlay, setActiveOverlay] = useState<ActiveOverlay | null>(null);
    // Menagerie: an Action card clicked while Ways are in the game — play it normally or as a Way?
    const [wayPrompt, setWayPrompt] = useState<{ instanceId: string; cardId: string; anchor?: DOMRect | null } | null>(null);

    // --- SELECTION REFACTOR (PHASE 4) ---
    // We now use server-side persistence via PlayerState.currentSelection
    // But we still need to resolve those IDs into full SelectedCard objects for the UI
    const myPlayer = gameState.public.players.find(p => p.id === playerId);
    // The selection is kept on the server (so it survives a reload), but shown at once here: quick clicks
    // must build on the previous click, not on the last copy the server sent back
    const serverSelectionIds = myPlayer?.currentSelection || [];
    const [currentSelectionIds, setLocalSelection] = useState<string[]>(serverSelectionIds);
    const lastLocalSelectionAt = useRef(0);
    const latestSelectionRef = useRef<string[]>(currentSelectionIds);
    latestSelectionRef.current = currentSelectionIds;
    const serverSelectionKey = serverSelectionIds.join(',');
    const decisionKey = gameState.public.pendingDecision?.id || 'none';
    const firstDecisionRef = useRef(true);
    useEffect(() => {
        // A new decision starts with nothing selected (after a reload, keep what the server remembers)
        setLocalSelection(firstDecisionRef.current ? serverSelectionIds : []);
        firstDecisionRef.current = false;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [decisionKey]);
    useEffect(() => {
        // Echoes of our own clicks are ignored while the player is still clicking
        if (Date.now() - lastLocalSelectionAt.current > 1000) setLocalSelection(serverSelectionIds);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [serverSelectionKey]);

    const onUpdateSelection = useCallback((newIds: string[]) => {
        setLocalSelection(newIds);
        latestSelectionRef.current = newIds;
        lastLocalSelectionAt.current = Date.now();
        onSendDecision(gameState.public.pendingDecision?.id || 'none', {
            type: 'UPDATE_SELECTION',
            selectedIds: newIds
        });
    }, [onSendDecision, gameState.public.pendingDecision?.id]);

    const {
        toggleCard,
        isValid
    } = usePromptInteraction(
        gameState.public.pendingDecision as any, // Cast to avoid Type vs Interface mismatch
        currentSelectionIds,
        onUpdateSelection,
        latestSelectionRef
    );

    // Derived UI State: Resolving IDs to Objects for the Tray
    const selectedCards: SelectedCard[] = currentSelectionIds.map(id => {
        // 1. Try to find in Hand
        const handCard = gameState.private?.hand.find((c: any) => c.instanceId === id);
        if (handCard) return { id, cardId: handCard.id, source: 'HAND' as const };

        // 2. Try to find in Supply (Pseudo-ID check)
        // Supply IDs format: "supply-[cardId]-[timestamp]-[random]"
        if (id.startsWith('supply-')) {
            const parts = id.split('-');
            // parts[0] = supply, parts[1] = cardId
            if (parts.length >= 2) return { id, cardId: parts[1], source: 'SUPPLY' as const };
        }

        // 3. Cards listed by the decision itself (revealed, discard pile, Black Market…), Possession hand, deck Shadows
        const pd: any = gameState.public.pendingDecision;
        const listed = [
            ...(pd?.context?.cards || []), ...(pd?.cards || []),
            ...(gameState.public.possession?.hand || []),
            ...(gameState.public.players.find(p => p.id === playerId)?.deckShadows || [])
        ].find((c: any) => c?.instanceId === id);
        if (listed) return { id, cardId: listed.id, source: 'HAND' as const };

        // 4. Unknown
        return { id, cardId: 'unknown', source: 'HAND' as const };
    }).filter(c => c.cardId !== 'unknown');

    const [selectedOptionIndices, setSelectedOptionIndices] = useState<number[]>([]);
    // Removed old separate states
    // const [showDurationOverlayFor, setShowDurationOverlayFor] = useState<string | null>(null);
    // const [showSetAsideOverlay, setShowSetAsideOverlay] = useState<boolean>(false);

    useEffect(() => {
        // Reset option selection when decision changes
        setSelectedOptionIndices([]);
    }, [gameState?.public?.pendingDecision?.id]);

    const pendingPlayIdsRef = useRef<Set<string>>(new Set());
    const prevHandRef = useRef<any[]>([]); // Track previous hand to detect draws
    const prevDiscardCountRef = useRef(0);
    const prevDeckCountRef = useRef(0);
    const prevPhaseRef = useRef<string>('');
    const deckRef = useRef<HTMLDivElement | null>(null); // Local ref for Deck to get Rect
    const discardRef = useRef<HTMLDivElement | null>(null); // Local ref for Discard
    const hasMountedRef = useRef(false); // Skip animation on initial mount
    const processingDecisionIdRef = useRef<string | null>(null); // Prevent double-submissions for same decision

    // Audio Triggers & Game Events

    useEffect(() => {
        if (!gameState) return;

        // Turn start, cards, attacks…: sounds played by AnimationDirector
        prevPhaseRef.current = gameState.public.phase;

    }, [gameState.public.phase, gameState.public.currentPlayerIndex, gameState.public.players, gameState.public.logs, playerId, playSound]);

    // "+1 carte", above the deck
    const [drawNote, setDrawNote] = useState<{ n: number; key: number } | null>(null);
    const announceDraw = (n: number, delay: number) => {
        if (getPreferences().animations === 'off') return;
        const key = Date.now();
        setTimeout(() => setDrawNote({ n, key }), delay);
        setTimeout(() => setDrawNote(d => (d?.key === key ? null : d)), delay + 1500);
    };

    // DRAW ANIMATION LOGIC (before the screen is drawn: the cards that will fly are never seen in the hand first)
    useLayoutEffect(() => {
        if (!gameState.private?.hand) return;
        const currentHand = gameState.private.hand;
        const prevHand = prevHandRef.current;
        const currentDiscardCount = gameState.public.players.find(p => p.id === playerId)?.discardCount ?? 0;
        const currentDeckCount = gameState.public.players.find(p => p.id === playerId)?.deckCount ?? 0;

        // Skip animation on initial mount (page load/refresh)
        // This prevents all initial hand cards from being hidden during animation
        if (!hasMountedRef.current) {
            hasMountedRef.current = true;
            prevHandRef.current = currentHand;
            prevDiscardCountRef.current = currentDiscardCount;
            prevDeckCountRef.current = currentDeckCount;
            return;
        }

        // --- SHUFFLE DETECTION ---
        const newInHand = currentHand.filter(c => !prevHand.some(p => p.instanceId === c.instanceId)).length;
        // A new hand: the old one and the played cards are first swept to the discard pile (AnimationDirector)
        const sweep = newInHand >= 5 && getPreferences().animations === 'full' && !document.hidden ? DRAW.afterSweep : 0;
        let shuffleDelay = sweep;
        // If discard went to 0 (from >0) AND deck increased -> Implicit Shuffle
        if (prevDiscardCountRef.current > 0 && currentDiscardCount === 0 && currentDeckCount > prevDeckCountRef.current) {
            if (discardRef.current && deckRef.current) {
                const startRect = discardRef.current.getBoundingClientRect();
                const targetRect = deckRef.current.getBoundingClientRect();
                setTimeout(() => { playShuffleAnimation(startRect, targetRect); playSound('shuffle'); }, sweep);
                shuffleDelay = sweep + DRAW.afterShuffle; // Wait for shuffle to finish before drawing
            }
        }

        // New cards and cards that left, by their own id
        const prevIds = new Set(prevHand.map(c => c.instanceId));
        const newCards = currentHand.filter(c => !prevIds.has(c.instanceId));
        const currentIds = new Set(currentHand.map(c => c.instanceId));
        const missingCards = prevHand.filter(c => !currentIds.has(c.instanceId));

        if (newCards.length > 0 && deckRef.current) {
            const deckRect = deckRef.current.getBoundingClientRect();
            // A card just played leaves the hand first; then the drawn cards come one by one
            // (a signature card is slammed on the table before that)
            const hero = missingCards.length === 1 && getPreferences().animations === 'full' && !document.hidden
                ? recipeFor(missingCards[0].id, 'play') : undefined;
            const wait = (hero ? schedule(hero, currentPace()).felt : FLIGHT_MS.play) + DRAW.afterLanding;
            const first = shuffleDelay + (missingCards.length > 0 && newCards.length < 5 ? wait : 0);
            const gap = newCards.length >= 5 ? DRAW.handGap : DRAW.gap;
            newCards.forEach((c, i) => {
                playGainAnimation(c.id, c.instanceId, deckRect, 'hand', first + i * gap);
                setTimeout(() => playSound('card_draw', 0.3), first + i * gap);
            });
            if (newCards.length < 5) announceDraw(newCards.length, first);
        }

        prevHandRef.current = currentHand;
        prevDiscardCountRef.current = currentDiscardCount;
        prevDeckCountRef.current = currentDeckCount;
    }, [gameState.private?.hand, gameState.public.players, playerId, playGainAnimation, playShuffleAnimation]);

    // Clean up pending plays when hand updates (server confirmed the play)
    useEffect(() => {
        if (!gameState.private?.hand) return;
        const currentHandIds = new Set(gameState.private.hand.map(c => c.instanceId));

        // Prune pending set
        const currentPending = pendingPlayIdsRef.current;
        for (const id of currentPending) {
            if (!currentHandIds.has(id)) {
                currentPending.delete(id);
            }
        }
    }, [gameState.private?.hand]);

    useEffect(() => {
        // The scale of the board (--layout-scale) is set by utils/device.ts
        return keepScreenOn();
    }, []);
    const phone = useDevice() !== 'desktop';
    const [drawerOpen, setDrawerOpen] = useState(false);

    const { public: pub, private: rawPriv } = gameState;
    // Possession: I play another player's turn — their hand, their resources, their decisions
    const controlling = !!pub.possession && pub.possession.controllerId === playerId;
    const possessedPlayer = controlling ? pub.players.find(p => p.id === pub.possession!.possessedId) : undefined;
    // Rising Sun — Flourishing Trade (fulfilled): Actions left can be used as Buys
    const flourishing = (pub.landscapes || []).includes('flourishing_trade') && pub.landscapeState?.flourishing_trade?.tokens?.sun === 0;
    const buysLeft = ((possessedPlayer ?? myPlayer)?.buys ?? 0) + (flourishing ? ((possessedPlayer ?? myPlayer)?.actions ?? 0) : 0);
    const priv = (controlling && pub.possession?.hand ? { ...(rawPriv || {}), hand: pub.possession.hand } : rawPriv) as typeof rawPriv;
    // The cards really in hand now: a card leaving the hand stays clickable while it flies away, and a
    // quick click on it must not send it again (the server would refuse: "Carte non trouvée dans la main")
    const handIdsRef = useRef<Set<string>>(new Set());
    handIdsRef.current = new Set((priv?.hand || []).map((c: any) => c.instanceId));
    // Adventures: every player's tokens, shown on the piles they are on
    const pileMarkers: Record<string, { label: string; color: string; title?: string }[]> = {};
    for (const p of pub.players) {
        for (const [token, pile] of Object.entries((p as any).advTokens || {})) {
            if (!pile) continue;
            (pileMarkers[pile as string] = pileMarkers[pile as string] || []).push({ label: ADV_TOKEN_LABELS[token] ?? token, color: p.color, title: `${p.name} : ${ADV_TOKEN_LABELS[token] ?? token}` });
        }
    }
    // Plunder: each Trait shown on its pile
    for (const [pileId, pile] of Object.entries(pub.supply || {})) {
        for (const trait of ((pile as any).traits || []) as string[]) {
            const def = CardRegistry.get(trait);
            (pileMarkers[pileId] = pileMarkers[pileId] || []).push({ label: def?.name ?? trait, color: '#3498db', title: `Trait ${def?.name ?? trait} : ${def?.description ?? ''}` });
        }
    }
    const pendingDecision = pub.pendingDecision;
    const confirmEndPhase = usePreference('confirmEndPhase');
    const autoForcedChoices = usePreference('autoForcedChoices');
    const animations = usePreference('animations');
    const medieval = usePreference('theme') === 'medieval';
    const [showOptions, setShowOptions] = useState(false);
    // A click anywhere else closes the options (not in a window opened from them, nor on their own button)
    useEffect(() => {
        if (!showOptions) return;
        const down = (e: MouseEvent) => { if (!(e.target as Element | null)?.closest?.('.options-panel, .options-toggle, [role="dialog"], [class*="modal"]')) setShowOptions(false); };
        const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setShowOptions(false); };
        window.addEventListener('mousedown', down);
        window.addEventListener('keydown', key);
        return () => { window.removeEventListener('mousedown', down); window.removeEventListener('keydown', key); };
    }, [showOptions]);
    /** Grouped reveal (attack) closed by this player */
    const [dismissedReveal, setDismissedReveal] = useState<string | null>(null);

    // Cards and landscapes of this game (the inventory shows the Journey token only when something uses it)
    const gameCardIds = [...Object.keys(pub.supply || {}), ...(pub.landscapes || [])];
    // For the zoomed card (right-click): where a card that is not a plain pile comes from
    setGameCatalog({
        supply: Object.keys(pub.supply || {}),
        landscapes: pub.landscapes || [],
        nonSupply: Object.keys((pub as any).nonSupply || {}),
        traits: Object.fromEntries(Object.entries(pub.supply || {}).filter(([, v]: any) => v?.traits?.length).map(([k, v]: any) => [k, v.traits])),
    });
    const isMyChoice = pendingDecision && (pendingDecision.playerId === playerId || (controlling && pendingDecision.playerId === pub.possession?.possessedId));
    const isSelectionMode = isMyChoice && (pendingDecision?.type === PromptType.CHOOSE_CARDS || pendingDecision?.type === PromptType.ZONE_SEARCH);
    const isZoneSearch = isMyChoice && isCardWindow(pendingDecision);
    const isReorderMode = isMyChoice && isReorderWindow(pendingDecision);

    /** "Vous pouvez…": the button that refuses is always shown */
    const canDecline = !!isMyChoice && isDeclinable(pendingDecision);

    // Clear selection when decision ID changes
    useEffect(() => {
        // setSelectedCards([]); // This is now handled by the hook/server state
        processingDecisionIdRef.current = null; // Reset processing guard
    }, [pendingDecision?.id]);

    // const myPlayer = pub.players.find(p => p.id === playerId); // Already defined above
    const currentPlayer = pub.players[pub.currentPlayerIndex];
    const isMyTurn = playerId === currentPlayer?.id || controlling;
    // Phone: felt when it is my turn, or when the others wait for my choice
    const awaited = pub.isGameOver ? '' : isMyTurn ? 'turn' : isMyChoice ? `choice ${pendingDecision?.id}` : '';
    const wasAwaited = useRef(awaited);
    useEffect(() => {
        if (awaited && awaited !== wasAwaited.current) vibrate(awaited === 'turn' ? 120 : [40, 60, 40]);
        wasAwaited.current = awaited;
    }, [awaited]);

    // HAND SELECTION
    const toggleHandSelection = (instanceId: string, _cardId: string) => {
        if (!isSelectionMode) return;
        toggleCard(instanceId);
    };

    // SUPPLY SELECTION
    const handleSupplySelection = (cardId: string) => {
        if (!isSelectable(cardId)) return;

        // Auto-confirm logic for single supply choice (Buy/Gain)
        // We bypass persistence here for speed if max=1
        const max = pendingDecision?.constraints?.max;
        if (max === 1 && pendingDecision) {
            if (processingDecisionIdRef.current === pendingDecision.id) return;
            processingDecisionIdRef.current = pendingDecision.id;
            onSendDecision(pendingDecision.id, {
                type: 'SUPPLY',
                cardId: cardId
            });
            return;
        }

        // Otherwise generate a unique ID and toggle it
        // Note: For supply, "toggle" means "add another" usually, unless we clicked selected?
        // Current toggleCard logic handles ID toggling.
        // For supply, we need a NEW ID every click if we want multiple copies.
        // But toggleCard removes if exists.
        // If we want multiple copies of Copper, we need unique IDs.
        const pseudoId = `supply-${cardId}-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
        toggleCard(pseudoId);
    };

    const handleRemoveSelection = (id: string) => {
        // Toggle off explicitly
        // Logic in hook handles removal if it exists
        toggleCard(id);
    };

    const handleCancelSelection = () => {
        onUpdateSelection([]); // Clear all
    };

    // Helper to check if a supply card is selectable (moved from SupplyGrid logic)
    const isSelectable = (cardId: string): boolean => {
        if (!pendingDecision) return false;
        const pile = pub.supply[cardId];
        if (!pile || pile.count <= 0) return false;

        // Count selected instances of this pile to prevent selecting more than available
        const selectedCount = selectedCards.filter(c => c.cardId === cardId && c.source === 'SUPPLY').length;
        if (selectedCount >= pile.count) return false;

        const constraints = pendingDecision.constraints;
        // If sourceZone is strictly defined:
        if (constraints?.sourceZone && constraints.sourceZone !== 'supply') return false;

        // If explicit card choices (unlikely for supply, but possible)
        // Usually Supply choice is implied by context or explicitly CHOOSE_SUPPLY?
        // Let's assume generic filter logic:
        const filter = constraints?.filter || pendingDecision.context?.filter;

        if (filter?.maxCost !== undefined) {
            const cost = CardRegistry.get(cardId)?.cost ?? 0;
            if (cost > filter.maxCost) return false;
        }

        // Filter by Card IDs if present
        if (filter?.cardIds && !filter.cardIds.includes(cardId)) return false;

        return true;
    };


    const handleConfirm = (overrideIds?: string[]) => {
        if (!pendingDecision) return;

        // Ensure overrideIds is actually an array (and not a MouseEvent from onClick)
        if (overrideIds && Array.isArray(overrideIds)) {
            onSendDecision(pendingDecision.id, {
                type: 'CARDS',
                cardInstanceIds: overrideIds
            });
            return;
        }

        // Payload construction depends on what was selected
        // Mix of Hand and Supply is rare but theoretically possible (e.g. "Trash a card to Gain a card" - usually 2 prompts though)
        // Assuming homogeneous selection for now as per current Prompts.

        const handSelections = selectedCards.filter(c => c.source === 'HAND');
        const supplySelections = selectedCards.filter(c => c.source === 'SUPPLY');

        if (handSelections.length > 0) {
            onSendDecision(pendingDecision.id, {
                type: 'CARDS',
                cardInstanceIds: handSelections.map(c => c.id)
            });
        } else if (supplySelections.length > 0) {
            // If selecting from supply
            // If single selection (standard):
            if (supplySelections.length === 1) {
                onSendDecision(pendingDecision.id, {
                    type: 'SUPPLY',
                    cardId: supplySelections[0].cardId
                });
            } else {
                // If multiple supply selections supported by engine?
                // Fallback to sending just the first if engine doesn't support list
                // TODO: Verify if engine supports `cardIds` for SUPPLY type. 
                // For now, assuming single choice is the main use case for supply (Buy/Gain)
                onSendDecision(pendingDecision.id, {
                    type: 'SUPPLY',
                    cardId: supplySelections[0].cardId
                });
            }
        } else {
            // No selection confirmed (maybe 0 allowed?)
            onSendDecision(pendingDecision.id, { type: 'CARDS', cardInstanceIds: [] });
        }
    };

    // ... (rest of code) ...

    const handleChooseOption = useCallback((optionIndex: number) => {
        if (!pendingDecision) return;

        const max = pendingDecision.constraints?.max ?? 1;

        // If simple single choice (min=1, max=1), act immediately like before for better UX
        if (max === 1) {
            onSendDecision(pendingDecision.id, {
                type: 'OPTION',
                optionIndex
            });
            return;
        }

        // Multi-select logic
        setSelectedOptionIndices(prev => {
            if (prev.includes(optionIndex)) {
                return prev.filter(i => i !== optionIndex); // Toggle off
            }
            if (prev.length >= max) {
                return prev; // Max reached
            }
            return [...prev, optionIndex].sort(); // Toggle on
        });
    }, [onSendDecision, pendingDecision]);

    const handleSubmitOptions = useCallback(() => {
        if (!pendingDecision) return;
        // Construct payload: server expects 'optionIndices' for multi-select, or multiple 'OPTION' calls?
        // Checking EffectEngine: it iterates 'count' times.
        // Actually, for CHOOSE_OPTION with count > 1, the server likely expects 'optionIndices' array OR handle sequentially?
        // Let's check how the Prompt response is structured. 
        // Standard convention: { type: 'OPTIONS', optionIndices: [...] }

        onSendDecision(pendingDecision.id, {
            type: 'OPTIONS', // New type for multi-select
            optionIndices: selectedOptionIndices
        });
    }, [onSendDecision, pendingDecision, selectedOptionIndices]);

    const handlePass = () => {
        if (!pendingDecision) return;
        // A card choice that may be empty is refused by choosing no card
        const fromSupply = String(pendingDecision.constraints?.sourceZone ?? '').toLowerCase() === 'supply';
        const empty = isSelectionMode && !pendingDecision.optional && !fromSupply;
        onSendDecision(pendingDecision.id, empty ? { type: 'CARDS', cardInstanceIds: [] } : { type: 'PASS' });
    };



    // Calculate Waiting State (My turn, but decision is for someone else)
    const isWaiting = isMyTurn && pendingDecision && !isMyChoice;

    const getInstructionText = () => {
        if (!gameState) return '';
        const { public: pub, private: priv } = gameState;
        const pendingDecision = pub.pendingDecision;

        // 1. Decision Pending (Highest Priority)
        if (pendingDecision) {
            if (pendingDecision.type === PromptType.REORDER || pendingDecision.type === 'REORDER') {
                return ""; // Hide label in ActionBar as it's redundant with Overlay title
            }
            if (isMyChoice) {
                return pendingDecision.message;
            } else {
                const decPlayer = pub.players.find(p => p.id === pendingDecision.playerId);
                return `En attente de ${decPlayer?.name || "l'adversaire"}...`;
            }
        }

        // Possession: say whose turn is being played
        if (controlling && possessedPlayer) {
            return `Vous jouez le tour de ${possessedPlayer.name} (Possession) — ${pub.phase === 'ACTION' ? 'phase Action' : pub.phase === 'BUY' ? 'phase Achat' : pub.phase === 'NIGHT' ? 'phase Nuit' : ''}`;
        }

        // 2. No Decision, but my turn (Phase Instructions)
        if (isMyTurn) {
            if (pub.phase === 'ACTION') {
                const hasActions = priv?.hand.some((c: any) => CardRegistry.get(c.id)?.types.includes('ACTION'));
                const actionsLeft = (possessedPlayer ?? myPlayer)?.actions ?? 0;
                if (hasActions && actionsLeft <= 0) return "Plus d'Action disponible : passez à l'achat";
                return hasActions ? 'Jouez des cartes Action' : "Aucune carte Action à jouer : passez à l'achat";
            }
            if (pub.phase === 'BUY') {
                const buys = myPlayer?.buys ?? 0;
                const hasTreasure = priv?.hand.some((c: any) => CardRegistry.get(c.id)?.types.includes('TREASURE'));
                return hasTreasure ? 'Jouez vos Trésors, puis achetez' : (buys > 1 ? `Achetez jusqu'à ${buys} cartes` : 'Achetez une carte');
            }
            if (pub.phase === 'NIGHT') return 'Jouez vos cartes Nuit';
            if (pub.phase === 'CLEANUP') return 'Phase de Nettoyage...';
        }
    }
    // 3. Instruction Text (Decision message or Phase instruction or Current Turn)
    const instructionText = getInstructionText() || tourDe(currentPlayer?.name);

    // Calculate cards for the inspector (Deck search, Discard search, etc.)
    let inspectorCards: any[] = [];
    if (isZoneSearch && pendingDecision) {
        inspectorCards = cardsOfWindow(pendingDecision, (myPlayer as any)?.limbo || []);
    }

    const isInteractionLocked = isZoneSearch;
    // Hand Lock: Strictly locked if finding cards in Supply (e.g. Workshop)
    // The hand cannot be clicked while choosing in the Supply or among other cards (deck, discard, revealed…)
    const isHandLocked = String(pendingDecision?.constraints?.sourceZone || '').toLowerCase() === 'supply' || !!isZoneSearch;

    const roomPlayer = roomState?.players.find(p => p.id === playerId);
    const isAway = (id: string) => roomState?.players.find(p => p.id === id)?.isConnected === false;
    const isSpectator = roomPlayer?.isSpectator || false;

    return (
        <div className={`board-layout ${scene ? 'has-scene' : ''} ${isFinale(pub.supply) ? 'is-finale' : ''}`} style={shadeVars(currentPlayer?.color, 'tour')}>
            {scene && <TableScene scene={scene} day={timePasses ? day : undefined} suspense={suspense} />}
            {suspense > 0 && <Suspense level={suspense} />}
            {isSpectator && roomState && onConfigureSpectator && (
                <SpectatorBar
                    gameState={gameState}
                    roomState={roomState}
                    currentFollowId={roomPlayer?.spectatorFollowId}
                    isRevealAll={roomPlayer?.spectatorRevealAll || false}
                    onConfigure={onConfigureSpectator}
                />
            )}

            <Surprises />
            {medieval && !phone && (
                <Lianes
                    turn={`${pub.turnNumber}-${pub.currentPlayerIndex}`}
                    mine={currentPlayer?.id === playerId}
                    look={scene ?? undefined}
                    layout={`${Object.keys(pub.supply).length}-${(pub.landscapes || []).length}-${!!onSendChat}-${pub.phase === 'PREGAME'}-${pub.players.length}`}
                    bearers={[myPlayer ?? pub.players[0], currentPlayer && currentPlayer.id !== (myPlayer ?? pub.players[0])?.id ? currentPlayer : pub.players.find(p => p.id !== (myPlayer ?? pub.players[0])?.id)]}
                />
            )}

            {/* Zone 1, 6, 7, 8: LEFT COLUMN */}
            <div className="layout-col-left">
                <div className="zone-1-opponents">
                    {pub.players.filter(p => p.id !== playerId).map(p => {
                        // Bots are named after historical figures: their card on hover (nothing for a human)
                        const persona = (p as any).isBot !== false ? personaFor(p.name) : undefined;
                        return (
                            <div key={p.id} className="opponent-score-item" style={shadeVars(p.color)}>
                                <PlayerArms id={p.id} name={p.name} size={20} />
                                <PersonaTooltip persona={persona} color={p.color}>
                                    <span className="player-name-tag" data-seat={pub.players.indexOf(p)} style={{ color: p.color }}>
                                        {p.name}
                                    </span>
                                </PersonaTooltip>
                                {isAway(p.id) && <span className="away-badge">déconnecté(e)</span>}
                                <span className="score-group">
                                    <VpTokens player={p} />
                                    {(pub as any).hideScores ? <span className="opponent-vp-score hidden-score" title="Scores cachés jusqu'à la fin de la partie">? PV</span> : <span className="opponent-vp-score">{p.score} PV</span>}
                                </span>
                            </div>
                        );
                    })}
                </div>
                <div className={`zone-6-7-supply ${isInteractionLocked ? 'zone-locked' : ''}`}>
                    <SupplyGrid
                        supply={pub.supply}
                        variant="treasures-victories"
                        onBuy={onBuyCard}
                        canBuy={isMyTurn && pub.phase === 'BUY' && buysLeft > 0}
                        buyable={pub.buyable}
                        coins={(possessedPlayer ?? myPlayer)?.coins ?? 0}
                        costReduction={(possessedPlayer ?? myPlayer)?.costReduction ?? 0}
                        pendingDecision={isMyChoice ? pendingDecision : undefined}
                        onChoose={onSendDecision}
                        landscapeState={pub.landscapeState}
                    />
                </div>
                <div className="zone-8-profile-area">
                    <div className="opponent-score-item my-profile-item" style={shadeVars(myPlayer?.color)}>
                        <div className="profile-main-info" onClick={() => { if (priv?.owned) setShowDeck(true); }} style={{ cursor: priv?.owned ? 'pointer' : 'default' }} title={priv?.owned ? 'Voir votre deck' : undefined}>
                            {myPlayer && <PlayerArms id={myPlayer.id} name={myPlayer.name} size={26} />}
                            <span className="player-name-tag" data-seat={myPlayer ? pub.players.indexOf(myPlayer) : 0} style={{ color: myPlayer?.color }}>{myPlayer?.name}</span>
                            <VpTokens player={myPlayer} />
                            {(pub as any).hideScores ? <span className="opponent-vp-score hidden-score" title="Scores cachés jusqu'à la fin de la partie">? PV</span> : <span className="opponent-vp-score">{myPlayer?.score} PV</span>}
                            <span className="stats-toggle-icon"><Icone name="livre" simple="📈" /></span>
                            {onReact && !isSpectator && <ReactionButton onReact={onReact} />}
                        </div>
                    </div>

                    {showDeck && priv?.owned && <DeckPanel owned={priv.owned} onClose={() => setShowDeck(false)} />}

                    <div className="profile-piles">
                        {/* Deck (Zone 9) */}
                        <div className="profile-pile-item" title="Ma Pioche" data-anchor="my-deck" ref={(el) => { deckRef.current = el; registerTarget('deck', el); }}>
                            <CardFrame cardId="Pioche" variant="full" count={myPlayer?.deckCount} showCount={true} />
                            {drawNote && <div key={drawNote.key} className="draw-note">+{drawNote.n} carte{drawNote.n > 1 ? 's' : ''}</div>}
                        </div>
                        <div className="profile-pile-item" title="Ma Défausse" data-anchor="my-discard" ref={(el) => { discardRef.current = el; registerTarget('discard', el); }}>
                            {myPlayer?.topDiscard ? (
                                <CardFrame cardId={myPlayer.topDiscard.id} variant="full" showCost={false} count={myPlayer?.discardCount} showCount={true} />
                            ) : (
                                <CardFrame cardId="Défausse" variant="full" count={0} showCount={true} />
                            )}
                        </div>
                    </div>
                </div>

                {/* DurationView REMOVED - Moved to Center Column (Player) and Headers (Opponents) */}
            </div>

            {/* Hub: CENTER COLUMN */}
            <div className="layout-col-center">
                {phone && (
                    <PhoneHeader
                        players={pub.players}
                        currentPlayerId={pub.players[pub.currentPlayerIndex]?.id}
                        myPlayerId={playerId}
                        hideScores={!!(pub as any).hideScores}
                        isAway={isAway}
                        trashCount={pub.trash.length}
                        gameCardIds={gameCardIds}
                        messages={chatMessages || []}
                        menuOpen={drawerOpen}
                        onTrash={() => setActiveOverlay(prev => prev?.type === 'TRASH' ? null : { type: 'TRASH' })}
                        onKingdom={() => setShowKingdomModal(true)}
                        onMenu={() => setDrawerOpen(o => !o)}
                        onDurations={id => setActiveOverlay({ type: 'DURATION', playerId: id })}
                        durationCount={pl => (pl.playArea || []).filter((c: any) => CardRegistry.get(c.id)?.types.includes('DURATION')
                            && (!c.isResolved || (c.durationTurns !== undefined && c.durationTurns > 0))
                            && (c.turnPlayed !== undefined ? c.turnPlayed < pub.turnNumber : true)).length}
                    />
                )}
                {!phone && <div className="center-header">
                    <div className="opponents-hands-header">
                        {pub.players.filter(p => p.id !== playerId).map(p => (
                            <div key={p.id} data-player-id={p.id} className={`opponent-game-state ${pub.players[pub.currentPlayerIndex]?.id === p.id ? 'is-current' : ''}`} style={shadeVars(p.color)}>
                                <div className="opponent-name-tag"><PlayerArms id={p.id} name={p.name} size={22} /><PersonaTooltip persona={personaFor(p.name)} color={p.color}>{p.name}</PersonaTooltip>{isAway(p.id) && <span className="away-badge">déconnecté(e)</span>}</div>
                                {/* Deck & Discard to the left */}
                                <div className="opponent-piles">
                                    <div className="opponent-mini-pile deck" title={`${p.name}: ${p.deckCount} cartes en pioche`}>
                                        {p.deckCount > 0 ? (
                                            <>
                                                <div className="card-back-mini" />
                                                <div className="mini-pile-count">{p.deckCount}</div>
                                            </>
                                        ) : (
                                            <div className="mini-pile-placeholder"></div>
                                        )}
                                    </div>
                                    <div className="opponent-mini-pile discard" title={`${p.name}: ${p.discardCount} cartes en défausse`}>
                                        {p.topDiscard ? (
                                            <div className="opponent-discard-preview">
                                                <CardFrame cardId={p.topDiscard.id} variant="mini" showCost={false} />
                                                <div className="mini-pile-count">{p.discardCount}</div>
                                            </div>
                                        ) : (
                                            <div className="mini-pile-placeholder"></div>
                                        )}
                                    </div>
                                    {/* OPPONENT DURATION INDICATOR */}
                                    {(() => {
                                        const oppDurations = p.playArea?.filter((c: any) => {
                                            const def = CardRegistry.get(c.id);
                                            const isDuration = def?.types.includes('DURATION');
                                            // Show in Duration Badge if it's Duration AND (Legacy persistent OR (New persistence AND played in previous global turn))
                                            // If turnPlayed is missing, assume it's old (fallback) or check resolved status
                                            const isOld = c.turnPlayed !== undefined ? c.turnPlayed < pub.turnNumber : true;
                                            return isDuration && (!c.isResolved || (c.durationTurns !== undefined && c.durationTurns > 0)) && isOld;
                                        }) || [];

                                        if (oppDurations.length === 0) return null;

                                        return (
                                            <div
                                                className="opponent-duration-badge"
                                                onClick={() => setActiveOverlay({ type: 'DURATION', playerId: p.id })}
                                                title={`${oppDurations.length} carte${oppDurations.length > 1 ? 's' : ''} Durée en jeu : ${oppDurations.map((c: any) => CardRegistry.get(c.id)?.name ?? c.id).join(', ')}`}
                                            >
                                                <span className="badge-icon"><Icone name="sablier" /></span>
                                                <span className="badge-count">{oppDurations.length}</span>
                                            </div>
                                        );
                                    })()}
                                    {/* Tokens, Artifacts, States, mats: click for the details */}
                                    <PlayerInventory player={p as any} gameCardIds={gameCardIds} />
                                </div>
                                {/* Visual Hand Fan OR Revealed Hand for Spectators */}
                                <div className="opponent-hand-visual" style={{ minHeight: '120px' }}>
                                    {(() => {
                                        // If Reveal All is active, we have access to the actual cards via spectatorData
                                        const spectatorHandInfo = gameState.spectatorData?.find(sd => sd.playerId === p.id);
                                        const handCards = spectatorHandInfo ? spectatorHandInfo.hand : [...Array(Math.min(p.handCount, 15))].map(() => ({ id: 'back' }));

                                        return handCards.map((c: any, i: number, arr: any[]) => {
                                            const total = arr.length;
                                            const angleStep = Math.min(10, 60 / Math.max(1, total)); // compress angle for large hands
                                            const startAngle = -((total - 1) * angleStep) / 2;
                                            const rotate = startAngle + (i * angleStep);

                                            const center = (total - 1) / 2;
                                            const dist = Math.abs(i - center);
                                            const translateY = dist * dist * 1.5;

                                            return (
                                                <div
                                                    key={c.instanceId || i}
                                                    className="opponent-hand-card"
                                                    style={{
                                                        transform: `rotate(${rotate}deg) translateY(${translateY}px)`,
                                                        zIndex: i,
                                                    }}
                                                >
                                                    {spectatorHandInfo ? (
                                                        <CardFrame cardId={c.id} variant="mini" />
                                                    ) : null}
                                                    {/* Hand size, on the corner of the top card (kept upright) */}
                                                    {i === total - 1 && !spectatorHandInfo && (
                                                        <div className="opponent-hand-badge" style={{ transform: `rotate(${-rotate}deg)` }}>{p.handCount}</div>
                                                    )}
                                                </div>
                                            );
                                        });
                                    })()}
                                </div>
                            </div>
                        ))}
                    </div>
                    <div className="zone-5-trash" onClick={() => setActiveOverlay(prev => prev?.type === 'TRASH' ? null : { type: 'TRASH' })}><Icone name="brasero" /><span>Écart <b>{pub.trash.length}</b></span></div>
                </div>}

                <div className="zone-11-kingdom" style={{ position: 'relative' }}>

                    {/* Windows have no exit animation: no AnimatePresence, which once kept an answered window on the screen */}
                    <>
                        {(() => {
                            // 0. SMART OVERLAY (High Priority Universal UI)
                            // Only the player who has to decide sees the decision windows
                            const smartProps = pendingDecision && isMyChoice ? mapDecisionToOverlayProps(pendingDecision as any, pub as any) : null;
                            if (smartProps) {
                                return (
                                    <DraggableWindow
                                        title={smartProps.sourceName}
                                        initialX={window.innerWidth / 2 - 450}
                                        initialY={16}
                                        initialWidth={1040}
                                        initialHeight={860}
                                        onClose={() => { if (pendingDecision?.optional) handlePass(); }}
                                        showCloseButton={!!pendingDecision?.optional}
                                    >
                                        <SmartCardOverlay
                                            {...smartProps}
                                            onConfirm={(result) => {
                                                if (!pendingDecision) return;
                                                // Handle universal composite response
                                                if (result.type === 'COMPOSITE_RESPONSE') {
                                                    onSendDecision(pendingDecision.id, result);
                                                } else {
                                                    // Legacy or fallback
                                                    onSendDecision(pendingDecision.id, {
                                                        type: 'CARDS',
                                                        cardInstanceIds: result.selectedIds || []
                                                    });
                                                }
                                            }}
                                        />
                                    </DraggableWindow>
                                );
                            }

                            // 1. INFO OVERLAYS (Trash, Duration, Set Aside) - Controlled by activeOverlay
                            if (activeOverlay) {
                                return (
                                    <>
                                        {/* Backdrop for click-outside-to-close */}
                                        <div
                                            className="overlay-backdrop"
                                            onClick={() => setActiveOverlay(null)}
                                            style={{
                                                position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
                                                background: 'rgba(0,0,0,0.3)', zIndex: 900 // Below window (1000)
                                            }}
                                        />

                                        {(() => {
                                            if (activeOverlay.type === 'TRASH') {
                                                return (
                                                    <DraggableWindow
                                                        key="trash"
                                                        title={`Écart (${pub.trash.length} cartes)`}
                                                        initialX={window.innerWidth / 2 - 400}
                                                        initialY={150}
                                                        initialWidth={800}
                                                        initialHeight={500}
                                                        onClose={() => setActiveOverlay(null)}
                                                    >
                                                        <UniversalOverlay
                                                            mode="GRID"
                                                            title={`Écart (${pub.trash.length} cartes)`}
                                                            cards={pub.trash}
                                                        />
                                                    </DraggableWindow>
                                                );
                                            }
                                            if (activeOverlay.type === 'DURATION') {
                                                const targetPlayer = pub.players.find(p => p.id === activeOverlay.playerId);
                                                if (targetPlayer) {
                                                    const cards = targetPlayer.id === playerId ? (myPlayer?.playArea || []) : (targetPlayer.playArea || []);
                                                    const durationCards = cards.filter((c: any) => {
                                                        const def = CardRegistry.get(c.id);
                                                        const isDuration = def?.types.includes('DURATION');
                                                        const isOld = c.turnPlayed !== undefined ? c.turnPlayed < pub.turnNumber : true;
                                                        return isDuration && (!c.isResolved || (c.durationTurns !== undefined && c.durationTurns > 0)) && isOld;
                                                    });
                                                    const title = targetPlayer.id === playerId ? `Vos effets durables` : `Effets durables : ${targetPlayer.name}`;
                                                    return (
                                                        <DraggableWindow
                                                            key="duration"
                                                            title={title}
                                                            initialX={window.innerWidth / 2 - 300}
                                                            initialY={window.innerHeight / 2 - 200}
                                                            initialWidth={600}
                                                            initialHeight={400}
                                                            onClose={() => setActiveOverlay(null)}
                                                        >
                                                            <UniversalOverlay
                                                                mode="GRID"
                                                                title={title}
                                                                cards={durationCards}
                                                            />
                                                        </DraggableWindow>
                                                    );
                                                }
                                            }
                                            if (activeOverlay.type === 'SET_ASIDE') {
                                                const myDurations = (myPlayer?.playArea || []).filter((c: any) => {
                                                    const def = CardRegistry.get(c.id);
                                                    const isDuration = def?.types.includes('DURATION');
                                                    const isOld = c.turnPlayed !== undefined ? c.turnPlayed < pub.turnNumber : true;
                                                    return isDuration && (!c.isResolved || (c.durationTurns !== undefined && c.durationTurns > 0)) && isOld;
                                                });
                                                const setAsideCards = [
                                                    ...(myPlayer?.aside || []),
                                                    ...myDurations.flatMap((c: any) => c.linkedCards || [])
                                                ];

                                                return (
                                                    <DraggableWindow
                                                        key="setaside"
                                                        title="Cartes mises de côté"
                                                        initialX={window.innerWidth / 2 - 250}
                                                        initialY={window.innerHeight / 2 - 150}
                                                        initialWidth={500}
                                                        initialHeight={350}
                                                        onClose={() => setActiveOverlay(null)}
                                                    >
                                                        <UniversalOverlay
                                                            mode="GRID"
                                                            title="Cartes mises de côté"
                                                            cards={setAsideCards as any[]}
                                                        />
                                                    </DraggableWindow>
                                                );
                                            }
                                            return null;
                                        })()}
                                    </>
                                );
                            }

                            // 2. DECISION OVERLAYS (Selection, Reorder, Insert, Reveal) - Independent of activeOverlay info windows?
                            // Or should they supersede? Usually decision overlays are modal and mandatory.
                            // We keep them separate below, BUT note that AnimatePresence allows multiple children.
                            // If we return here, we hide them.
                            // Decision overlays should likely take precedence or coexist (but DraggableWindow handles stacking).

                            // To keep logic clean, we return decision overlays IF valid, else null.
                            // BUT wait, if we returned above, we skip this check.
                            // We should restructure:
                            // The Info Overlay is ONE element.
                            // Decision Overlays are OTHER elements.
                            // Since AnimatePresence expects an array or single, we can render both if needed, OR just prioritize Decision.

                            // Current structure in original code was: AnimatePresence { (() => { if(trash)... if(decision)... })() }
                            // This meant ONLY ONE overlay at a time.
                            // If we want Info Overlay to be viewable while Decision is active (unlikely as decision blocks), we can separate.
                            // But usually decision prompt blocks everything.
                            // So let's keep the "One Active Overlay" logic, but prioritize Decision over Info.

                            if (isZoneSearch && pendingDecision) {
                                return (
                                    <DraggableWindow
                                        title="Votre choix"
                                        initialX={window.innerWidth / 2 - 450}
                                        initialY={100}
                                        initialWidth={980}
                                        initialHeight={600}
                                        onClose={() => handleCancelSelection()}
                                    >
                                        <div className="window-instruction">{canDecline && <span className="optional-tag">Facultatif</span>}{pendingDecision.message}</div>
                                        <UniversalOverlay
                                            mode={isReorderMode ? 'REORDER' : 'GRID'}
                                            title={pendingDecision.message}
                                            cards={inspectorCards}
                                            selectedIds={selectedCards.map(c => c.id)}
                                            onToggleCard={(id, cardId) => {
                                                // A click on a group adds the next copy not yet selected, or takes one back once the choice is full
                                                const copies = inspectorCards.filter((c: any) => c.id === cardId).map((c: any) => c.instanceId as string);
                                                const pick = pickInStack(copies.length ? copies : [id], latestSelectionRef.current, pendingDecision.constraints?.max);
                                                toggleHandSelection(pick ?? id, cardId);
                                            }}
                                            filter={pendingDecision.constraints?.filter}
                                            candidates={(pendingDecision.context as any)?.candidates}
                                            onConfirmOrder={(orderedIds) => onSendDecision(pendingDecision.id, { type: 'CARDS', cardInstanceIds: orderedIds })}
                                        />
                                        {isSelectionMode && (
                                            <SelectionTray
                                                selectedCards={selectedCards}
                                                onRemove={(id) => handleRemoveSelection(id)}
                                                min={pendingDecision?.constraints?.min}
                                                max={pendingDecision?.constraints?.max}
                                                onConfirm={() => handleConfirm()}
                                                onCancel={handleCancelSelection}
                                                isValid={isValid}
                                                confirmText="Valider"
                                                onDecline={canDecline ? handlePass : undefined}
                                                declineText={declineLabel(pendingDecision)}
                                            />
                                        )}
                                    </DraggableWindow>
                                );
                            }

                            // Legacy Sentry blocks removed - now handled by SmartCardOverlay via mapDecisionToOverlayProps


                            if (pendingDecision && isMyChoice && (pendingDecision.type === PromptType.REORDER || pendingDecision.type === 'REORDER')) {
                                // The cards to put in order are listed in the decision itself
                                const decisionCards: any[] = (pendingDecision as any).cards || pendingDecision.context?.cards || [];
                                const reorderCards = decisionCards.length > 0 ? decisionCards : inspectorCards.length > 0 ? inspectorCards : (pub.players.find(p => p.id === playerId)?.aside || []);
                                return (
                                    <DraggableWindow
                                        title={pendingDecision.message}
                                        initialX={window.innerWidth / 2 - 450}
                                        initialY={150}
                                        initialWidth={900}
                                        initialHeight={450}
                                        onClose={() => { }} // Mandatory prompt
                                        showCloseButton={false}
                                    >
                                        <UniversalOverlay
                                            mode="REORDER"
                                            title={pendingDecision.message}
                                            cards={reorderCards}
                                            onConfirmOrder={(orderedIds) => onSendDecision(pendingDecision.id, { type: 'CARDS', cardInstanceIds: orderedIds })}
                                        />
                                    </DraggableWindow>
                                );
                            }

                            if (pendingDecision && isMyChoice && pendingDecision.type === PromptType.DECK_INSERTION) {
                                return (
                                    <DraggableWindow
                                        title={pendingDecision.message}
                                        initialX={window.innerWidth / 2 - 500}
                                        initialY={150}
                                        initialWidth={1000}
                                        initialHeight={500}
                                        onClose={() => { }} // Mandatory prompt
                                        showCloseButton={false}
                                    >
                                        <UniversalOverlay
                                            mode="INSERT"
                                            title={pendingDecision.message}
                                            cardToInsert={(pendingDecision.context as any).cardToMove ?? (pendingDecision.context as any).card}
                                            deckCount={pendingDecision.context.deckCount}
                                            onConfirmInsert={(index) => onSendDecision(pendingDecision.id, { type: 'CARDS', index: index })}
                                        />
                                    </DraggableWindow>
                                );
                            }

                            // An attack's grouped reveal (one group per player): each viewer closes it for themselves
                            const revealGroups: any[] | undefined = (pub.revealedCards as any)?.groups;
                            const revealKey: string | undefined = (pub.revealedCards as any)?.groupKey;
                            if (pub.revealedCards && revealGroups && revealKey !== dismissedReveal) {
                                return (
                                    <DraggableWindow
                                        title={pub.revealedCards.cause || 'Cartes dévoilées'}
                                        initialWidth={980}
                                        initialHeight={600}
                                        onClose={() => setDismissedReveal(revealKey || null)}
                                    >
                                        <div className="reveal-groups">
                                            {revealGroups.map((g: any) => {
                                                const pl = pub.players.find(p => p.id === g.playerId);
                                                return (
                                                    <div key={g.playerId} className="reveal-group">
                                                        <div className="reveal-group-name" style={{ color: pl?.color }}>{g.playerId === playerId ? 'Vos cartes' : g.name}</div>
                                                        <div className="reveal-group-cards">
                                                            {g.cards.map((c: any) => <CardFrame key={c.instanceId} cardId={c.id} variant="full" showCost={true} />)}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                        <div className="reveal-groups-footer">
                                            <button className="confirm-btn-medieval" onClick={() => setDismissedReveal(revealKey || null)}>OK</button>
                                        </div>
                                    </DraggableWindow>
                                );
                            }

                            if (pub.revealedCards && !revealGroups) {
                                return (
                                    <DraggableWindow
                                        title={pub.revealedCards.cause || "Révélation"}
                                        initialX={window.innerWidth / 2 - 400}
                                        initialY={200}
                                        initialWidth={800}
                                        initialHeight={500}
                                        onClose={onAcknowledgeReveal}
                                    >
                                        <UniversalOverlay
                                            mode="REVEAL"
                                            title={pub.revealedCards.cause || "Révélation"}
                                            cards={pub.revealedCards.cards}
                                            onAcknowledge={onAcknowledgeReveal}
                                            autoHideDuration={pub.revealedCards.autoHide ? 3000 : undefined}
                                            highlightedIds={pub.revealedCards.highlightedIds}
                                        />
                                    </DraggableWindow>
                                );
                            }

                            return null;
                        })()}
                    </>

                    {/* REMOVED SEPARATE ANCHORS FOR DURATION & SET ASIDE - Now handled above */}

                    {/* Selection Tray - Floating Draggable Window (When NOT in Zone Search AND NOT Supply Selection) */}
                    <>
                        {/* Cards chosen in the hand are picked right there (the action bar confirms): no extra window */}
                        {isSelectionMode && !isZoneSearch && !['SUPPLY', 'HAND'].includes(String(pendingDecision?.constraints?.sourceZone ?? 'HAND').toUpperCase()) && (
                            <DraggableWindow
                                title={pendingDecision?.message ?? "Sélection"}
                                initialX={window.innerWidth / 2 - 450}
                                initialY={window.innerHeight / 2 - 150}
                                initialWidth={900}
                                initialHeight={300}
                                onClose={handleCancelSelection}
                            >
                                <SelectionTray
                                    selectedCards={selectedCards}
                                    onRemove={(id) => handleRemoveSelection(id)}
                                    min={pendingDecision?.constraints?.min}
                                    max={pendingDecision?.constraints?.max}
                                    onConfirm={() => handleConfirm()}
                                    onCancel={handleCancelSelection}
                                    isValid={isValid}
                                    confirmText="Valider"
                                    onDecline={canDecline ? handlePass : undefined}
                                    declineText={declineLabel(pendingDecision)}
                                />
                            </DraggableWindow>
                        )}
                    </>

                    {/* Supply Grid - ALWAYS VISIBLE */}
                    {/* The Kingdom stays visible under the floating windows */ (
                            <FitToBox className="kingdom-fit" maxScale={1.6}>
                            <div className="kingdom-with-side-supply">
                                {/* Piles that cannot be bought (Spoils, Wisps, Horses, Travellers…): a column left of the Kingdom */}
                                {pub.nonSupply && Object.keys(pub.nonSupply).length > 0 && (
                                    <SideSupplyBar nonSupply={pub.nonSupply} supplyIds={Object.keys(pub.supply || {})} />
                                )}
                                <SupplyGrid
                                    supply={pub.supply}
                                    variant="kingdom"
                                    onBuy={onBuyCard}
                                    canBuy={isMyTurn && pub.phase === 'BUY' && buysLeft > 0}
                        buyable={pub.buyable}
                                    coins={(possessedPlayer ?? myPlayer)?.coins ?? 0}
                                    costReduction={(possessedPlayer ?? myPlayer)?.costReduction ?? 0}
                                    pendingDecision={isMyChoice ? pendingDecision : undefined}
                                    onChoose={onSendDecision}
                                    onToggleSupply={isSelectionMode ? handleSupplySelection : undefined}
                                    selectedDetails={selectedCards.filter(c => c.source === 'SUPPLY').map(c => c.cardId)}
                                    landscapes={pub.landscapes}
                                    landscapeState={pub.landscapeState}
                                    projectOwners={Object.fromEntries((pub.landscapes || []).map(id => [id, pub.players.filter(pl => (pl.projects || []).includes(id)).map(pl => ({ name: pl.name, color: pl.color }))]))}
                                    setAsideForGame={pub.setAsideForGame}
                                    extraPiles={pub.extraPiles}
                                    pileMarkers={pileMarkers}
                                />
                            </div>
                            </FitToBox>
                        )}
                </div>

                <div className="zone-12-play-area">
                    {medieval && currentPlayer && <div className="play-area-arms" aria-hidden="true"><PlayerArms id={currentPlayer.id} name={currentPlayer.name} size={120} /></div>}
                    {(priv as any)?.owned && !isSpectator && playerId && pub.phase !== 'PREGAME' && village !== 'none' && <VillageScene me={playerId} game={sceneCards + (gameState.public.place ?? 0)} owned={(priv as any).owned} weather={weather} players={pub.players as any} awaited={awaited} behind={village === 'scene'} />}
                    <TurnSummary logs={pub.logs as any} players={pub.players as any} myPlayerId={playerId} />
                    {pub.players[pub.currentPlayerIndex] && pub.phase !== 'PREGAME' && (
                        <div className="play-area-owner" style={{ color: pub.players[pub.currentPlayerIndex].color }}>
                            <span key={`${pub.turnNumber}-${pub.currentPlayerIndex}`}>{pub.players[pub.currentPlayerIndex].id === playerId ? 'À vous de jouer' : tourDe(pub.players[pub.currentPlayerIndex].name)} · Tour {pub.players[pub.currentPlayerIndex].turnNumber ?? 1}</span>
                        </div>
                    )}
                    {pub.phase === 'PREGAME' && !myPlayer?.isReady && (
                        <button className="ready-btn-medieval" onClick={onToggleReady}>Prêt</button>
                    )}
                    <AnimatePresence>
                        {(() => {
                            const playGroups: { id: string; instances: any[] }[] = [];
                            currentPlayer?.playArea.forEach((c: any) => {
                                // Filter out ACTIVE duration cards (as they are shown in DurationView)
                                const def = CardRegistry.get(c.id);
                                const isDuration = def?.types.includes('DURATION');
                                // Persistent if it's a duration AND (not resolved OR has durationTurns > 0)
                                const isPersistent = isDuration && (!c.isResolved || (c.durationTurns !== undefined && c.durationTurns > 0));

                                // HIDE from Play Area ONLY if it is Persistent AND Old (played in previous turn)
                                // If it is "fresh" (played this turn), Show it here.
                                const isOld = c.turnPlayed !== undefined ? c.turnPlayed < pub.turnNumber : isPersistent; // Fallback: if no turnPlayed, assume old if persistent

                                if (isPersistent && isOld) return; // Skip, it's in the specialized view

                                const group = playGroups.find(g => g.id === c.id);
                                if (group) group.instances.push(c);
                                else playGroups.push({ id: c.id, instances: [c] });
                            });

                            return playGroups.map((group, i) => (
                                <AnimatedCard
                                    key={`${group.id}-${i}`}
                                    cardId={group.id}
                                    instanceId={group.instances[0].instanceId}
                                    index={i}
                                    variant="full"
                                    showCount={group.instances.length > 1}
                                    count={group.instances.length}
                                    alive={!phone && i < 6}
                                    film={i < 6 ? onTable(group.instances.length) : undefined}
                                />
                            ));
                        })()}
                    </AnimatePresence>

                    {/* Cards the choice is about, in sight until it is made (Black Market) */}
                    {isMyChoice && Array.isArray(pendingDecision?.context?.shown) && (
                        <aside className="shown-cards">
                            {pendingDecision.context.shown.map((id: string, i: number) => <div key={i}><CardFrame cardId={id} variant="full" /></div>)}
                        </aside>
                    )}

                </div>


                <div className="action-bar-zone">
                    {(() => {
                        const isPhaseEnd = !pendingDecision && isMyTurn;
                        const hasTreasures = isPhaseEnd && priv?.hand.some((c: any) => CardRegistry.get(c.id)?.types.includes('TREASURE'));

                        // Ask for a second click when ending the phase would waste something
                        let endPhaseWarning: string | undefined;
                        if (isPhaseEnd && currentPlayer && confirmEndPhase) {
                            // Necropolis (a Shelter) does nothing worth a warning
                            const hasActionCards = priv?.hand.some((c: any) => c.id !== 'necropolis' && CardRegistry.get(c.id)?.types.includes('ACTION'));
                            if (pub.phase === 'ACTION' && currentPlayer.actions > 0 && hasActionCards) {
                                endPhaseWarning = `Il vous reste ${currentPlayer.actions} Action${currentPlayer.actions > 1 ? 's' : ''} et des cartes Action en main.`;
                            } else if (pub.phase === 'BUY' && currentPlayer.buys > 0 && !(currentPlayer as any).boughtThisTurn && (currentPlayer.coins > 0 || hasTreasures)) {
                                endPhaseWarning = hasTreasures && currentPlayer.coins === 0
                                    ? 'Vous n\x27avez joué aucun Trésor ni rien acheté.'
                                    : `Vous n\x27avez rien acheté avec vos ${currentPlayer.coins} pièce${currentPlayer.coins > 1 ? 's' : ''}.`;
                            }
                        }

                        // Hide the ActionBar confirm button when SmartCardOverlay is handling the decision
                        // (it has its own built-in Confirmer button)
                        const isSmartOverlayActive = pendingDecision?.type === PromptType.SENTRY_INTERACTION || pendingDecision?.type === PromptType.COMPOSITE_FILTER;
                        const showConfirm = !isSmartOverlayActive && pendingDecision?.constraints?.sourceZone !== 'SUPPLY';

                        return (
                            <ActionBar
                                // Game State
                                phase={pub.phase}
                                turnNumber={currentPlayer?.turnNumber ?? 1}
                                currentPlayerName={currentPlayer?.name ?? ''}
                                currentPlayerColor={currentPlayer?.color ?? '#fff'}
                                isMyTurn={isMyTurn}
                                isWaiting={isWaiting}
                                actions={currentPlayer?.actions ?? 0}
                                buys={currentPlayer?.buys ?? 0}
                                coins={currentPlayer?.coins ?? 0}

                                // Decisions
                                instruction={instructionText}
                                hasPendingDecision={!!isMyChoice}
                                isValid={isValid}
                                // A card window has its own button
                                canPass={canDecline && !isZoneSearch}
                                passText={declineLabel(pendingDecision)}
                                optional={canDecline}
                                emptySelection={!!isSelectionMode && selectedCards.length === 0}
                                confirmText={(() => {
                                    if (!pendingDecision) return 'Terminer';
                                    if (!isSelectionMode) return 'Valider';
                                    const n = selectedCards.length;
                                    const min = pendingDecision.constraints?.min ?? 0;
                                    const max = pendingDecision.constraints?.max ?? 1;
                                    if (n === 0 && min === 0) return 'Aucune carte';
                                    if (max > 1 && max < 50) return `Valider (${n}/${max})`;
                                    return max > 1 ? `Valider (${n})` : 'Valider';
                                })()}

                                // Handlers
                                onPlayTreasures={hasTreasures ? onPlayAllTreasures : undefined}
                                onConfirm={handleConfirm}
                                onPass={handlePass}
                                // Options handling
                                onChooseOption={handleChooseOption}
                                onSubmitOptions={handleSubmitOptions}
                                // The options are offered in the choice window (ChoiceModal): not repeated in the bar
                                options={undefined}
                                selectedOptionIndices={selectedOptionIndices}
                                maxOptions={isMyChoice && pendingDecision?.type === PromptType.SELECT_OPTION ? (pendingDecision.constraints?.max || 1) : 1}

                                // Hide confirm button for Supply selection (immediate interaction)
                                showConfirm={showConfirm && (pendingDecision?.type !== PromptType.CHOOSE_CARDS || !isHandLocked)
                                    // A choice window (ChoiceModal) has its own buttons
                                    && !(['YES_NO', 'SELECT_OPTION', 'NAME_CARD', 'SELECT_SUPPLY', 'CONFIRM'].includes(pendingDecision?.type as string) || pendingDecision?.context?.specialAction === 'CHOOSE_OPTION')
                                    // Windows with their own buttons: choosing among other cards, putting cards in order
                                    && !isZoneSearch && !['REORDER', 'DECK_INSERTION'].includes(String(pendingDecision?.type))}
                                onEndPhase={onEndPhase}
                                endPhaseWarning={endPhaseWarning}
                                onPayDebt={onPayDebt}
                                onSpendCoffers={onSpendCoffers}
                                onSpendVillagers={onSpendVillagers}
                                debt={myPlayer?.debt ?? 0}
                                coffers={myPlayer?.coffers ?? 0}
                                villagers={myPlayer?.villagers ?? 0}
                                tokens={myPlayer?.tokens ?? {}}
                            />
                        );
                    })()}
                </div>

                <div
                    className={`zone-14-hand ${isInteractionLocked || isHandLocked ? 'zone-locked' : ''}`}
                    ref={(el) => registerTarget('hand', el)} // REGISTER HAND TARGET
                >
                    <AnimatePresence>
                        {(() => {
                            // Group ALL cards first (including hidden ones) to maintain stable counts
                            const handGroups: { id: string; instances: any[]; visibleInstances: any[] }[] = [];
                            priv?.hand.forEach((c: any) => {
                                const group = handGroups.find(g => g.id === c.id);
                                const isHidden = hiddenIds.has(c.instanceId);

                                if (group) {
                                    group.instances.push(c);
                                    if (!isHidden) group.visibleInstances.push(c);
                                } else {
                                    handGroups.push({
                                        id: c.id,
                                        instances: [c],
                                        visibleInstances: isHidden ? [] : [c]
                                    });
                                }
                            });

                            // Stable Sort: Cost > Name > ID
                            // This prevents "jumping" when cards are played and the server reorders the remaining array.
                            handGroups.sort((a, b) => {
                                const defA = CardRegistry.get(a.id);
                                const defB = CardRegistry.get(b.id);
                                // 1. Cost (Ascending)
                                const costA = defA?.cost ?? 0;
                                const costB = defB?.cost ?? 0;
                                if (costA !== costB) return costA - costB;
                                // 2. Name (Alphabetical)
                                const nameA = defA?.name ?? '';
                                const nameB = defB?.name ?? '';
                                if (nameA !== nameB) return nameA.localeCompare(nameB);
                                // 3. ID (Fallback)
                                return a.id.localeCompare(b.id);
                            });

                            // A card still flying keeps its place (invisible), so that it lands exactly there
                            return handGroups.map((group, i, all) => {
                                const filter = pendingDecision?.constraints?.filter;
                                const instances = group.instances; // Use ALL instances for logic
                                const visibleInstances = group.visibleInstances; // Use visible for display

                                // Calculate selection count and filtered status

                                let isFiltered = false;
                                if (isSelectionMode && filter) {
                                    if (filter.cardIds && !filter.cardIds.includes(group.id)) isFiltered = true;
                                    if (filter.cardTypes) {
                                        const def = CardRegistry.get(group.id);
                                        if (def && !filter.cardTypes.some((t: string) => def.types.includes(t as any))) isFiltered = true;
                                    }
                                    if (filter.maxCost !== undefined) {
                                        const def = CardRegistry.get(group.id);
                                        if (def && def.cost > filter.maxCost) isFiltered = true;
                                    }
                                    const sourceZone = pendingDecision?.constraints?.sourceZone;
                                    if (sourceZone && sourceZone !== 'hand') isFiltered = true;
                                }
                                // The decision may list exactly which cards can be chosen
                                const candidates: string[] | undefined = (pendingDecision?.context as any)?.candidates;
                                if (isSelectionMode && candidates && !visibleInstances.some(inst => candidates.includes(inst.instanceId))) isFiltered = true;

                                const handleStackedClick = () => {
                                    if (isFiltered || isHandLocked) return;

                                    if (isSelectionMode) {
                                        // The next copy not yet chosen; once the choice is full, a chosen copy goes back
                                        const pick = pickInStack(visibleInstances.map(inst => inst.instanceId).filter(id => handIdsRef.current.has(id)), latestSelectionRef.current, pendingDecision?.constraints?.max);
                                        if (pick) toggleHandSelection(pick, group.id);
                                    } else if (isMyTurn) {
                                        if (canPlayInPhase(group.id, pub.phase)) {
                                            const currentPending = pendingPlayIdsRef.current;

                                            // Find first available VISIBLE instance that isn't already pending
                                            // PRIORITIZE: Cards not selected in tray (though play should interact with hand directly)
                                            const targetInstance = visibleInstances.find(inst =>
                                                handIdsRef.current.has(inst.instanceId) &&
                                                !currentPending.has(inst.instanceId) &&
                                                !selectedCards.some(s => s.id === inst.instanceId)
                                            );

                                            if (targetInstance) {
                                                pendingPlayIdsRef.current.add(targetInstance.instanceId);
                                                // On a computer the Ways are buttons on the card itself (shown on hover): a click
                                                // on the card plays it normally. A phone has no hover: it asks.
                                                if (phone && cardWays.length) {
                                                    pendingPlayIdsRef.current.delete(targetInstance.instanceId);
                                                    const el = document.querySelector(`.zone-14-hand [data-card-id="${group.id}"]`) as HTMLElement | null;
                                                    setWayPrompt({ instanceId: targetInstance.instanceId, cardId: group.id, anchor: el?.getBoundingClientRect() ?? null });
                                                } else {
                                                    onPlayCard(targetInstance.instanceId);
                                                }
                                            }
                                        }
                                    }
                                };

                                // Menagerie: the Ways this card can follow right now (Action card, Action phase, playable)
                                const cardWays = !isFiltered && !isHandLocked && !isSelectionMode && isMyTurn && pub.phase === 'ACTION'
                                    && CardRegistry.get(group.id)?.types.includes('ACTION' as any) && canPlayInPhase(group.id, pub.phase)
                                    ? (pub.landscapes || []).filter(id => CardRegistry.get(id)?.types.includes('WAY' as any))
                                    : [];
                                const playAsWay = (wayId: string) => {
                                    if (isHandLocked) return;
                                    const target = visibleInstances.find(inst =>
                                        handIdsRef.current.has(inst.instanceId) && !pendingPlayIdsRef.current.has(inst.instanceId));
                                    if (target) { pendingPlayIdsRef.current.add(target.instanceId); onPlayCard(target.instanceId, wayId); }
                                };

                                // Determine if this group is partially or fully selected
                                const firstSelectedIndex = selectedCards.findIndex(s => instances.some(inst => inst.instanceId === s.id));
                                const isGroupSelected = firstSelectedIndex !== -1;

                                // Restore Playable Logic
                                const isPlayable = !isHandLocked && !isSelectionMode && isMyTurn && canPlayInPhase(group.id, pub.phase);

                                return (
                                    <AnimatedCard
                                        key={group.id}
                                        cardId={group.id}
                                        index={i}
                                        variant="full"
                                        // Place in the fan, from -1 (left) to 1 (right)
                                        style={{ ['--fan' as any]: all.length > 1 ? (2 * i) / (all.length - 1) - 1 : 0, ['--fan-n' as any]: all.length }}
                                        className={`${visibleInstances.length === 0 ? 'is-arriving' : ''} ${instances.some(inst => freshIds.has(inst.instanceId)) ? 'just-drawn' : ''} ${!phone && cardWays.length ? 'has-ways' : ''}`}
                                        showCount={visibleInstances.length > 1}
                                        count={visibleInstances.length}
                                        // Visual State
                                        disabled={isFiltered || isHandLocked}
                                        selected={isGroupSelected}
                                        selectionIndex={isGroupSelected && visibleInstances.length > 1 ? selectedCards.filter(s => instances.some(inst => inst.instanceId === s.id)).length : undefined}
                                        playable={isPlayable}
                                        onClick={handleStackedClick}
                                    >
                                        {!phone && cardWays.length > 0 && <WayChips ways={cardWays} onPlay={playAsWay} />}
                                    </AnimatedCard>
                                );
                            });
                        })()}
                    </AnimatePresence>
                </div>

                {/* PLAYER DURATION & SET ASIDE STACK (Anchored to Bottom Left of Screen/Center Col) */}
                {
                    (() => {
                        const myDurations = (myPlayer?.playArea || []).filter((c: any) => {
                            const def = CardRegistry.get(c.id);
                            const isDuration = def?.types.includes('DURATION');
                            const isOld = c.turnPlayed !== undefined ? c.turnPlayed < pub.turnNumber : true;
                            return isDuration && (!c.isResolved || (c.durationTurns !== undefined && c.durationTurns > 0)) && isOld;
                        });

                        const setAsideCards = [
                            ...(myPlayer?.aside || []),
                            ...myDurations.flatMap((c: any) => c.linkedCards || [])
                        ];

                        return (
                            <div className="duration-stack" style={{
                                position: 'absolute',
                                bottom: '0px', /* Glued to bottom */
                                left: '10px',
                                zIndex: 200, /* High z-index to float over hand */
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '8px',
                                alignItems: 'flex-start',
                                paddingBottom: '10px' /* Small padding from very edge */
                            }}>
                                {/* The Tavern stays here only while a Reserve can be called; otherwise it is in the inventory badge */}
                                {myPlayer?.tavernMat && myPlayer.tavernMat.length > 0 && isMyChoice && /^Appeler (.+) ?$/.test(pendingDecision?.message || '') && (
                                    <TavernMat
                                        cards={myPlayer.tavernMat as any[]}
                                        // A Reserve can be called only when the game offers it ("Appeler X ?")
                                        callableNames={isMyChoice && /^Appeler (.+) \?$/.test(pendingDecision?.message || '')
                                            ? [(pendingDecision!.message.match(/^Appeler (.+) \?$/) as RegExpMatchArray)[1]]
                                            : []}
                                        onCallCard={() => pendingDecision && onSendDecision(pendingDecision.id, { type: 'OPTION', optionIndex: 0 })}
                                    />
                                )}
                                {myPlayer?.deckShadows && myPlayer.deckShadows.length > 0 && (
                                    <ShadowDeckZone
                                        cards={myPlayer.deckShadows as any[]}
                                        canPlay={isMyTurn && pub.phase === 'ACTION' && !pendingDecision && (myPlayer.actions ?? 0) > 0}
                                        onPlay={(instanceId) => onPlayCard(instanceId)}
                                        choosable={pendingDecision?.playerId === playerId
                                            ? ((pendingDecision?.context as any)?.cards || []).map((c: any) => c.instanceId)
                                            : []}
                                        onChoose={(instanceId) => pendingDecision && onSendDecision(pendingDecision.id, { type: 'CARDS', cardInstanceIds: [instanceId] })}
                                    />
                                )}


                                {/* Duration Display improvement */}
                                {myPlayer?.playArea && pub.durations?.some(d => d.playerId === myPlayer.id) && (
                                    <div className="duration-indicator">
                                        <span className="pulsing-dot"></span>
                                        Effets de durée actifs
                                    </div>
                                )}

                                <SetAsideZone
                                    cards={setAsideCards as any[]}
                                    onClick={() => setActiveOverlay(prev => prev?.type === 'SET_ASIDE' ? null : { type: 'SET_ASIDE' })}
                                    isActive={activeOverlay?.type === 'SET_ASIDE'}
                                />
                                <PlayerDurationZone
                                    cards={myDurations}
                                    onClick={() => setActiveOverlay(prev => prev?.type === 'DURATION' && (prev as any).playerId === playerId ? null : { type: 'DURATION', playerId: playerId || '' })}
                                    isActive={activeOverlay?.type === 'DURATION' && (activeOverlay as any).playerId === playerId}
                                />
                                {/* My tokens, Artifacts, States, mats: bottom-left of the hand, click for the details */}
                                <PlayerInventory player={myPlayer as any} isMe gameCardIds={gameCardIds} />
                            </div>
                        );
                    })()
                }
            </div >

            {/* Menagerie — play an Action card normally, or as one of the Ways: a bubble above the card */}
            {wayPrompt && (
                <WayPicker
                    cardId={wayPrompt.cardId}
                    ways={(pub.landscapes || []).filter(id => CardRegistry.get(id)?.types.includes('WAY' as any))}
                    anchor={(wayPrompt as any).anchor ?? null}
                    onPlay={(wayId) => { onPlayCard(wayPrompt.instanceId, wayId); setWayPrompt(null); }}
                    onCancel={() => setWayPrompt(null)}
                />
            )}

            {/* Right Column */}
            {phone && drawerOpen && <div className="phone-drawer-veil" onClick={() => setDrawerOpen(false)} />}
            < div className={`layout-col-right ${drawerOpen ? 'drawer-open' : ''}`} >
                {phone && <button className="phone-drawer-close" onClick={() => setDrawerOpen(false)}>✕</button>}
                <div className="zone-15-log">
                    <LogView
                        logs={pub.logs}
                        history={pub.history}
                        players={pub.players}
                        myPlayerId={playerId}
                        onRequestRewind={onRequestRewind}
                        canRewind={!isSpectator && !roomState?.activeRewindRequest}
                    />
                </div>

                {onSendChat && (
                    <RoomChat messages={chatMessages || []} players={roomState?.players || []} myPlayerId={playerId} onSend={onSendChat} />
                )}

                <div className="zone-17-menu">
                    <button
                        className="volume-btn options-toggle"
                        onClick={() => setShowOptions(o => !o)}
                        title="Options"
                    >
                        <Icone name="engrenage" />
                    </button>
                    <button
                        className="kingdom-menu-btn"
                        onClick={() => setShowKingdomModal(true)}
                        title="Voir tout le royaume"
                    >
                        <Icone name="chateau" />
                    </button>
                    <button
                        className={`volume-btn ${isMuted ? 'is-muted' : ''}`}
                        onClick={toggleMute}
                        title={isMuted ? "Activer le son" : "Couper le son"}
                    >
                        <Icone name="cor" simple={isMuted ? '🔇' : '🔊'} />
                    </button>
                    <button
                        className="volume-btn"
                        onClick={openBugReport}
                        title="Signaler un bug"
                    >
                        <Icone name="scarabee" />
                    </button>
                    <button
                        className="quit-btn"
                        onClick={() => setShowQuitConfirm(true)}
                        title="Quitter"
                    >
                        <Icone name="porte" /><span className="quit-word">Quitter</span>
                    </button>
                </div>

                {showOptions && (
                    <div className="options-panel" onClick={e => e.stopPropagation()}>
                        <div className="options-title">
                            Options
                            <button className="options-close" onClick={() => setShowOptions(false)} title="Fermer">✕</button>
                        </div>
                        <label className="options-row">
                            <input type="checkbox" checked={confirmEndPhase} onChange={e => setPreference('confirmEndPhase', e.target.checked)} />
                            <span>Confirmer avant de finir une phase<small>Un second clic est demandé s'il reste des Actions ou des pièces inutilisées.</small></span>
                        </label>
                        <label className="options-row">
                            <input type="checkbox" checked={autoForcedChoices} onChange={e => setPreference('autoForcedChoices', e.target.checked)} />
                            <span>Choix sans alternative automatiques<small>Quand une seule réponse est possible, le jeu la donne pour vous.</small></span>
                        </label>
                        <label className="options-row">
                            <input type="checkbox" checked={!isMuted} onChange={toggleMute} />
                            <span>Sons</span>
                        </label>
                        <SoundOptions muted={isMuted} volumes={volumes} hasMusic={hasMusic} onChange={setVolumes} onTry={() => playSound('coins', 0.4)} />
                        <GameTunes picked={gameTunes} onPick={ids => setPreference('gameTunes', ids)} />
                        <label className="options-row">
                            <input type="checkbox" checked={suspenseWanted} onChange={e => setPreference('suspense', e.target.checked)} />
                            <span>La tension monte<small>Quand la fin approche, la lumière et les sons changent.</small></span>
                        </label>
                        <div className="options-row options-anim">
                            <span>Animations<small>Cartes qui volent, bannière de tour, effets d'attaque…</small></span>
                            <div className="options-segmented">
                                {([['full', 'Complètes'], ['reduced', 'Réduites'], ['off', 'Aucune']] as const).map(([v, label]) => (
                                    <button key={v} className={animations === v ? 'active' : ''} onClick={() => setPreference('animations', v)}>{label}</button>
                                ))}
                            </div>
                        </div>
                        <AppearanceSettings />
                        <label className="options-row options-anim">
                            <span>Décor de la table<small>Au hasard : un autre lieu à chaque partie, le même pour toute la table.</small></span>
                            <select className="options-select" value={table} onChange={e => setPreference('table', e.target.value as any)}>
                                <option value="auto">Au hasard</option>
                                <option value="expansions">Selon les extensions</option>
                                {Object.entries(SCENES).map(([id, s]) => <option key={id} value={id}>{s.name}</option>)}
                                <option value="none">Sans décor</option>
                            </select>
                        </label>
                        <label className="options-row options-anim">
                            <span>Mon village<small>{villages ? 'Un village à faire vivre pendant le tour des autres : derrière les cartes jouées, ou seulement par son bouton.' : 'L’hôte a choisi une partie sans villages.'}</small></span>
                            <select className="options-select" value={village} disabled={!villages} onChange={e => setPreference('village', e.target.value as any)}>
                                <option value="scene">Derrière les cartes</option>
                                <option value="button">Bouton seulement</option>
                                <option value="none">Caché</option>
                            </select>
                        </label>
                        <label className="options-row">
                            <input type="checkbox" checked={timePasses} onChange={e => setPreference('timePasses', e.target.checked)} />
                            <span>Le temps qui passe<small>Du matin à la nuit pendant la partie, avec parfois de la pluie ou de la neige. En ce moment : {hourName(day)}.</small></span>
                        </label>
                        {canVibrate() && (
                            <label className="options-row">
                                <input type="checkbox" checked={vibration} onChange={e => { setPreference('vibration', e.target.checked); vibrate(60); }} />
                                <span>Vibrer<small>Quand c'est votre tour, qu'on vous attaque ou qu'un choix vous attend.</small></span>
                            </label>
                        )}
                        <SurprisesRow />
                        <div className="options-hint">Ces options sont gardées dans ce navigateur.</div>
                    </div>
                )}
            </div >

            {/* Fallback for standard interaction prompts that are not handled directly by BoardLayout's Drag/Drop overlays */}
            {gameState.public.pendingDecision && isMyChoice && (
                ['YES_NO', 'SELECT_OPTION', 'NAME_CARD', 'SELECT_SUPPLY', 'CONFIRM'].includes(gameState.public.pendingDecision.type as string) ||
                gameState.public.pendingDecision.context?.specialAction === 'CHOOSE_OPTION'
            ) && (
                    <ChoiceModal
                        choice={gameState.public.pendingDecision as any}
                        hand={gameState.private?.hand || []}
                        discard={gameState.public.players.find(p => p.id === playerId)?.discardPile || []}
                        revealed={gameState.public.revealedCards?.cards || []}
                        supply={gameState.public.supply}
                        onChoose={onSendDecision}
                    />
                )}

            < ParticleOverlay />
            <AnimationDirector gameState={gameState} playerId={playerId} />

            <KingdomOverviewModal
                isOpen={showKingdomModal}
                onClose={() => setShowKingdomModal(false)}
                gameState={gameState.public}
            />

            {/* Quit confirmation: on the page itself, the scaled board would not let it cover the whole screen */}
            {showQuitConfirm && createPortal(
                <div className="custom-modal-overlay quit-overlay" onClick={() => setShowQuitConfirm(false)}>
                    <div className="custom-modal-content medieval" role="dialog" aria-label="Quitter la partie" onClick={e => e.stopPropagation()}>
                        <h2>{isHost ? "Arrêter la partie ?" : "Quitter la partie ?"}</h2>
                        <p>
                            {isHost
                                ? "En tant qu'hôte, cette action mettra fin à la partie pour tous les joueurs et fermera la salle."
                                : "Vous ne pourrez plus revenir dans cette partie."}
                        </p>
                        <div className="modal-actions">
                            <button className="menu-btn-medieval" onClick={() => setShowQuitConfirm(false)}>Annuler</button>
                            <button
                                className="quit-btn"
                                onClick={() => {
                                    setShowQuitConfirm(false);
                                    if (isHost) onForceEndGame(); else onLeaveGame();
                                }}
                            >
                                {isHost ? 'Arrêter la partie' : 'Quitter la partie'}
                            </button>
                        </div>
                    </div>
                </div>, document.body)}
        </div >
    );
};
