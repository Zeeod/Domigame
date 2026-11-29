/**
 * TurnSummary - when another player ends their turn, a short recap in the corner of the play area:
 * "Hugues Capet: played Smithy, Village · bought Gold". Read at a glance, without the log.
 * Fades away after a few seconds, or on click.
 */
import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CardRegistry } from '../../shared/cards';
import { cardImageUrl } from '../utils/cardImage';
import './TurnSummary.css';

interface LogLike { id?: string; type: string; playerId?: string; payload?: any }
interface Player { id: string; name: string; color: string }

interface Summary {
    key: string;
    playerId: string;
    played: { cardId: string; count: number }[];
    bought: { cardId: string; count: number }[];
}

const SHOW_MS = 7000;

function add(list: { cardId: string; count: number }[], cardId: string, n = 1) {
    const it = list.find(x => x.cardId === cardId);
    if (it) it.count += n; else list.push({ cardId, count: n });
}

/** What a player did during the turn that just ended (the lines between two turn starts) */
function summarize(logs: LogLike[], endIndex: number): Summary | null {
    let start = endIndex - 1;
    while (start >= 0 && logs[start].type !== 'TURN_START') start--;
    if (start < 0) return null;
    const playerId = logs[start].playerId || '';
    const s: Summary = { key: `${logs[endIndex].id}`, playerId, played: [], bought: [] };
    for (let i = start + 1; i < endIndex; i++) {
        const l = logs[i];
        if (l.playerId !== playerId) continue;
        const cardId = l.payload?.cardId;
        if (!cardId || !CardRegistry.get(cardId)) continue;
        if (l.type === 'PLAY_CARD') add(s.played, cardId, l.payload?.count || 1);
        if (l.type === 'BUY_CARD') add(s.bought, cardId);
    }
    return s;
}

export const TurnSummary: React.FC<{ logs: LogLike[]; players: Player[]; myPlayerId: string | null }> = ({ logs, players, myPlayerId }) => {
    const [summary, setSummary] = useState<Summary | null>(null);
    const lastTurnStart = useRef<string | null>(null);
    const first = useRef(true);

    useEffect(() => {
        let idx = -1;
        for (let i = logs.length - 1; i >= 0; i--) if (logs[i].type === 'TURN_START') { idx = i; break; }
        if (idx === -1) return;
        const id = logs[idx].id || String(idx);
        if (id === lastTurnStart.current) return;
        lastTurnStart.current = id;
        if (first.current) { first.current = false; return; } // not on page load
        const s = summarize(logs, idx);
        if (!s || s.playerId === myPlayerId || (!s.played.length && !s.bought.length)) return;
        setSummary(s);
    }, [logs, myPlayerId]);

    useEffect(() => {
        if (!summary) return;
        const t = setTimeout(() => setSummary(cur => (cur?.key === summary.key ? null : cur)), SHOW_MS);
        return () => clearTimeout(t);
    }, [summary]);

    const player = summary ? players.find(p => p.id === summary.playerId) : undefined;
    const chips = (list: { cardId: string; count: number }[]) => list.slice(0, 6).map(c => (
        <span key={c.cardId} className="turn-summary-chip">
            <span className="turn-summary-thumb" style={{ backgroundImage: `url(${cardImageUrl(c.cardId)})` }} />
            {c.count > 1 && <b>{c.count}×</b>} {CardRegistry.get(c.cardId)?.name ?? c.cardId}
        </span>
    ));

    return (
        <AnimatePresence>
            {summary && player && (
                <motion.div
                    key={summary.key}
                    className="turn-summary"
                    style={{ ['--pc' as any]: player.color }}
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.25 }}
                    onClick={() => setSummary(null)}
                    title="Cliquer pour fermer"
                >
                    <div className="turn-summary-title">Tour de <span>{player.name}</span></div>
                    {summary.played.length > 0 && (
                        <div className="turn-summary-line"><em>A joué</em> {chips(summary.played)}</div>
                    )}
                    <div className="turn-summary-line">
                        <em>A acheté</em> {summary.bought.length ? chips(summary.bought) : <span className="turn-summary-none">rien</span>}
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
};
