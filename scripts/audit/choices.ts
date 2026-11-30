/**
 * Choice audit: for every "choose cards" decision met while playing, what would the interface offer to
 * a human, and would the server accept it?
 *
 *   npx tsx scripts/audit/choices.ts [games=150] [seed=1]
 *
 * Reports, per kind of decision:
 *   SANS FENÊTRE   cards must be chosen outside the hand but the interface opens no window
 *   ORDRE À TORT   shown as "put in order" although it is a plain choice
 *   IMPOSSIBLE     fewer selectable cards than the required minimum
 *   REFUSÉ         a card the interface lets the player choose is refused by the server
 *   BLOQUÉ         no automatic answer is accepted (a disconnected player would block the game)
 */
import { GameRoomV2 } from '../../server/GameRoomV2.js';
import { StateSerializerV2 } from '../../server/StateSerializerV2.js';
import { GameState } from '../../shared/engine/GameState.js';
import { RulesValidator } from '../../shared/engine/RulesValidator.js';
import { CardRegistry } from '../../shared/cards/index.js';
import { createBot } from '../../shared/bot/index.js';
import '../../shared/bot/GreedyBot.js';
import '../../shared/bot/RandomBot.js';
import { actingPlayerFor } from '../../shared/engine/Possession.js';
import { SupplyGenerator } from '../../shared/engine/SupplyGenerator.js';
import { createCardInstance } from '../../shared/engine/CardInstance.js';
import { act, autoPayload } from '../../tests/helpers/autoPlay.js';
import { isCardWindow, isReorderWindow, cardsOfWindow } from '../../client/utils/decisionView.js';

const noop = () => undefined;
const io: any = { to: () => ({ emit: noop }), emit: noop, sockets: { sockets: new Map() } };
const log = console.log;
const problems: Record<string, { n: number; example: string }> = {};
const kinds = new Set<string>();

function report(kind: string, d: any, detail = '') {
    const key = `${kind.padEnd(13)} ${d.context?.specialAction ?? d.type} [${d.constraints?.sourceZone ?? '-'}]`;
    const p = (problems[key] = problems[key] || { n: 0, example: `« ${d.message} » ${detail}` });
    p.n++;
}

export function checkDecision(state: GameState) {
    const d: any = state.pendingDecision;
    if (!d || !['CHOOSE_CARDS', 'ZONE_SEARCH'].includes(d.type)) return;
    const zone = String(d.constraints?.sourceZone ?? 'hand').toLowerCase();
    kinds.add(`${d.context?.specialAction ?? d.type}[${zone}]`);
    if (zone.includes('supply')) return;

    const actor = actingPlayerFor(state, d.playerId);
    const view: any = StateSerializerV2.serialize(state, actor).public.pendingDecision;
    const choose = (ids: string[]) => RulesValidator.validate(state, actor, { type: 'CHOOSE', choiceId: d.id, payload: { type: 'CARDS', cardInstanceIds: ids } } as any);

    let offered: any[];
    if (zone === 'hand') {
        const me = state.players.find(p => p.id === d.playerId)!;
        offered = me.hand.filter(c => {
            const def = CardRegistry.get(c.id);
            const f = d.constraints?.filter;
            if (f?.cardIds && !f.cardIds.includes(c.id)) return false;
            if (f?.cardTypes && !f.cardTypes.some((t: string) => def?.types.includes(t as any))) return false;
            if (f?.maxCost !== undefined && (def?.cost ?? 0) > f.maxCost) return false;
            return !view.context?.candidates || view.context.candidates.includes(c.instanceId);
        });
    } else {
        if (!isCardWindow(view)) { report('SANS FENÊTRE', d); return; }
        const me: any = state.players.find(p => p.id === d.playerId)!;
        if (isReorderWindow(view)) {
            const all = cardsOfWindow(view, me.limbo).map((c: any) => c.instanceId);
            const v = choose(all);
            if (!v.valid || d.type !== 'REORDER' && (d.constraints?.max ?? 99) < all.length) report('ORDRE À TORT', d, v.error ?? '');
            return;
        }
        offered = cardsOfWindow(view, me.limbo).filter((c: any) => {
            const def = CardRegistry.get(c.id);
            const f = view.constraints?.filter;
            if (view.context?.candidates && !view.context.candidates.includes(c.instanceId)) return false;
            if (f?.maxCost !== undefined && (def?.cost ?? 0) > f.maxCost) return false;
            if (f?.cardIds && !f.cardIds.includes(c.id)) return false;
            return !(f?.cardTypes && !f.cardTypes.some((t: string) => def?.types.includes(t as any)));
        });
    }

    const min = view.constraints?.min ?? 0; // what the interface asks for
    if (offered.length < min) report('IMPOSSIBLE', d, `(${offered.length} au lieu de ${min})`);
    for (const c of offered) {
        const ids = [c.instanceId];
        for (const o of offered) { if (ids.length >= Math.max(1, min)) break; if (!ids.includes(o.instanceId)) ids.push(o.instanceId); }
        if (ids.length < min) break;
        const v = choose(ids);
        if (!v.valid && !/noms différents/.test(v.error || '')) { report('REFUSÉ', d, `${c.id} : ${v.error}`); break; }
    }
}

function newRoom(id: string, kingdom: string[], players: number, landscapes: string[]): GameState {
    const room = new GameRoomV2(io, id, { kingdomCards: kingdom, sheltersMode: 'random', landscapeInstructions: landscapes } as any);
    for (let i = 1; i <= players; i++) room.addPlayer({ id: 's' + i, join: noop, emit: noop } as any, 'Bot' + i, '#fff', 't' + i);
    room.players.forEach(p => (p.isReady = true));
    room.startGame(kingdom);
    const t = (room as any).turnTimer; if (t) clearTimeout(t);
    return room.gameState;
}

/** Answers a decision with a random valid strategy; null when nothing is accepted */
function answer(state: GameState): GameState | null {
    const d = state.pendingDecision!;
    const actor = actingPlayerFor(state, d.playerId);
    checkDecision(state);
    const order = Math.random() < 0.5 ? ['first', 'last'] : ['last', 'first'];
    for (const s of order) {
        const r = act(state, actor, { type: 'CHOOSE', choiceId: d.id, payload: autoPayload(state, s as any) });
        if (r.ok) return r.state;
    }
    report('BLOQUÉ', d);
    return null;
}

function play(state: GameState, maxTurns: number) {
    const bots = new Map(state.players.map((p, i) => [p.id, createBot(i % 2 ? 'random' : 'greedy')]));
    for (let step = 0; step < 6000 && !state.isGameOver && state.turnNumber <= maxTurns; step++) {
        if (state.pendingDecision) { const s = answer(state); if (!s) return; state = s; continue; }
        const me = state.players[state.currentPlayerIndex];
        const actor = actingPlayerFor(state, me.id);
        let a: any;
        try { a = bots.get(actor)!.chooseAction(state, me.id); } catch { a = { type: 'END_PHASE' }; }
        let r = act(state, actor, a);
        if (!r.ok) r = act(state, actor, { type: 'END_PHASE' });
        if (!r.ok) return;
        state = r.state;
    }
}

const games = Number(process.argv[2] || 150), seed = Number(process.argv[3] || 1);
console.log = console.warn = console.error = console.info = noop as any;
process.stdout.write('');

// 1. Every Kingdom card, played in front of the player, then a few turns
for (const pile of CardRegistry.getKingdomCandidates()) {
    const fill = ['village', 'smithy', 'market', 'militia', 'moat', 'cellar', 'workshop', 'remodel', 'laboratory', 'festival', 'chapel'];
    for (let k = 0; k < 2; k++) {
        try {
            const def: any = CardRegistry.get(pile);
            const cards: string[] = def?.mixedPile?.cards ? [...new Set<string>(def.mixedPile.cards)] : [pile];
            for (const id of cards) {
                let s = newRoom(`ch_${pile}_${id}_${k}`, [pile, ...fill.filter(f => f !== pile)].slice(0, 10), 3, []);
                while (s.pendingDecision) { const n = answer(s); if (!n) break; s = n; }
                const p: any = s.players[s.currentPlayerIndex];
                p.hand = [id, id, 'village', 'copper', 'silver', 'estate', 'smithy'].map(createCardInstance);
                p.deck = ['gold', 'copper', 'estate', 'village', 'silver', 'duchy', 'curse', 'smithy', 'copper', 'market'].map(createCardInstance);
                p.discardPile = ['copper', 'estate', 'gold', 'village', 'curse'].map(createCardInstance);
                s.trash.push(...['estate', 'village', 'silver', 'smithy', 'market', 'gold'].map(createCardInstance));
                for (const o of s.players as any[]) if (o.id !== p.id) {
                    o.hand = ['copper', 'estate', 'silver', 'moat', 'village', 'curse'].map(createCardInstance);
                    o.deck = ['gold', 'copper', 'smithy', 'estate', 'silver', 'village'].map(createCardInstance);
                }
                play(s, 8);
            }
        } catch { /* reported by the smoke test */ }
    }
}

// 2. Random Kingdoms and landscapes
for (let g = 0; g < games; g++) {
    const id = `choices_${seed}_${g}`;
    try { play(newRoom(id, SupplyGenerator.generate({ count: 10, seed: id } as any), 2 + (g % 3), ['any', 'any', 'any', 'any']), 40); } catch { /* stress test */ }
}

log(`${kinds.size} sortes de choix rencontrées.`);
for (const [k, v] of Object.entries(problems).sort((a, b) => a[0].localeCompare(b[0]))) log(`${k} ×${v.n}\n      ${v.example}`);
if (!Object.keys(problems).length) log('Aucun problème.');
process.exit(0);
