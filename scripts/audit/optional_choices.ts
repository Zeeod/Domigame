/**
 * "Vous pouvez…": plays every card whose text says so and lists the choices that cannot be refused
 * (to read against the card's text: some parts of it may be mandatory).
 *
 *   npx tsx scripts/audit/optional_choices.ts [cardId]
 */
import { GameRoomV2 } from '../../server/GameRoomV2.js';
import { GameState } from '../../shared/engine/GameState.js';
import { CardRegistry } from '../../shared/cards/index.js';

import { createCardInstance } from '../../shared/engine/CardInstance.js';
import { actingPlayerFor } from '../../shared/engine/Possession.js';
import { act, autoPayload } from '../../tests/helpers/autoPlay.js';

const noop = () => undefined;
const io: any = { to: () => ({ emit: noop }), emit: noop, sockets: { sockets: new Map() } };
const log = console.log;
console.log = console.warn = console.info = console.error = noop;

const FILL = ['village', 'smithy', 'market', 'festival', 'laboratory', 'moat', 'cellar', 'chapel', 'workshop', 'militia'];

function newState(cardId: string, landscapes: string[]): GameState {
    const kingdom = [cardId, ...FILL.filter(f => f !== cardId)].slice(0, 10);
    const room = new GameRoomV2(io, 'opt_' + cardId, { kingdomCards: kingdom, landscapeInstructions: landscapes } as any);
    for (let i = 1; i <= 2; i++) room.addPlayer({ id: 's' + i, join: noop, emit: noop } as any, 'Bot' + i, '#fff', 't' + i);
    room.players.forEach(p => (p.isReady = true));
    room.startGame(kingdom);
    const t = (room as any).turnTimer; if (t) clearTimeout(t);
    return room.gameState;
}

const REFUSE = /^(non\b|ne (pas|rien)|aucun|rien|passer|garder|laisser|terminer|fini|arrêter|s'arrêter|refuser|pas )/i;
function refusable(d: any): boolean {
    if (d.optional || (d.constraints?.min ?? 1) === 0) return true;
    const labels: string[] = (d.constraints?.options ?? d.context?.options ?? d.options ?? d.choices ?? []).map((o: any) => String(o?.label ?? o));
    return d.type === 'YES_NO' || labels.some(l => REFUSE.test(l.trim()));
}

const only = process.argv[2];
const all = Object.values(CardRegistry.getAll()).filter((c: any) => /(pouvez|peut |peuvent )/i.test(c.description || '') && (!only || c.id === only));
let shown = 0;
for (const def of all as any[]) {
    const seen = new Map<string, string>();
    let note = '';
    try {
        const landscape = def.types.some((t: string) => ['EVENT', 'PROJECT', 'LANDMARK', 'WAY', 'ALLY', 'TRAIT', 'PROPHECY'].includes(t));
        if (landscape && !def.types.some((t: string) => ['EVENT', 'PROJECT', 'WAY'].includes(t))) continue;
        for (const strategy of ['first', 'last'] as const) {
            let s = newState(landscape ? 'witch' : def.id, landscape ? [def.id] : []);
            for (let k = 0; k < 10 && s.pendingDecision; k++) s = act(s, actingPlayerFor(s, s.pendingDecision.playerId), { type: 'CHOOSE', choiceId: s.pendingDecision.id, payload: autoPayload(s, 'first') } as any).state;
            s = JSON.parse(JSON.stringify(s));
            const me: any = s.players[s.currentPlayerIndex];
            const mk = (id: string) => createCardInstance(id);
            const played = mk(landscape ? 'village' : def.id);
            me.hand = [played, ...['copper', 'silver', 'gold', 'estate', 'curse', 'village', 'smithy'].map(mk)];
            me.deck = [...['estate', 'village', 'silver', 'moat', 'copper', 'gold', 'province', 'smithy'].map(mk)];
            me.discardPile = ['market', 'copper', 'silver', 'estate'].map(mk);
            Object.assign(me, { actions: 5, buys: 5, coins: 12, potions: 2, favors: 5, coffers: 3, villagers: 3 });
            const night = def.types.includes('NIGHT'), treasure = def.types.includes('TREASURE') && !def.types.includes('ACTION');
            (s as any).phase = night ? 'NIGHT' : treasure || def.types.includes('EVENT') || def.types.includes('PROJECT') ? 'BUY' : 'ACTION';
            const action: any = def.types.includes('EVENT') ? { type: 'BUY_LANDSCAPE', landscapeId: def.id }
                : def.types.includes('PROJECT') ? { type: 'BUY_PROJECT', projectId: def.id }
                : { type: 'PLAY_CARD', cardInstanceId: played.instanceId, ...(def.types.includes('WAY') ? { wayId: def.id } : {}) };
            let r = act(s, me.id, action);
            if (!r.ok) { note = 'non jouée : ' + (r as any).error; break; }
            s = r.state;
            // Its choices, then the next turns (Duration, start of turn, reactions…)
            for (let k = 0; k < 60; k++) {
                const d: any = s.pendingDecision;
                if (d) {
                    if (!refusable(d)) {
                        const labels = (d.constraints?.options ?? d.context?.options ?? d.options ?? d.choices ?? []).map((o: any) => String(o?.label ?? o));
                        seen.set(String(d.message), `${d.type}/${d.context?.specialAction ?? '-'} min ${d.constraints?.min} max ${d.constraints?.max} « ${d.message} »${labels.length ? ' [' + labels.join(' | ') + ']' : ''}`);
                    }
                    const a = act(s, actingPlayerFor(s, d.playerId), { type: 'CHOOSE', choiceId: d.id, payload: autoPayload(s, strategy) } as any);
                    if (!a.ok) { note = 'bloqué : ' + d.message; break; }
                    s = a.state; continue;
                }
                if (k > 45 || s.turnNumber > 4) break;
                const a = act(s, s.players[s.currentPlayerIndex].id, { type: 'END_PHASE' } as any);
                if (!a.ok) break;
                s = a.state;
            }
        }
    } catch (e: any) { note = 'erreur ' + String(e?.message || e).slice(0, 120); }
    if (seen.size || note) {
        shown++;
        log(`\n# ${def.id} — ${def.name} (${def.expansion ?? ''})\n  ${def.description}`);
        seen.forEach(v => log('  → ' + v));
        if (note) log('  ! ' + note);
    }
}
log(`\n${all.length} cartes, ${shown} à lire`);
process.exit(0);
