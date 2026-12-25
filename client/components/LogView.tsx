/**
 * LogView - Game log display
 */

import React, { useEffect, useRef, useMemo, useState } from 'react';
import { LogEntry } from '../../shared/types/Log';
import { PublicPlayerState } from '../../shared/types/SerializedState';
import { RichLogEntry } from './RichLogEntry';
import { CardRegistry } from '../../shared/cards';
import './LogView.css';
import { Icone } from './Icone';
import { PlayerArms } from './Blason';
import { Lettrine } from '../flore/Drapeaux';
import { usePreference } from '../utils/preferences';
import { shadeVars } from '../utils/playerShades';
import { logTurns, type LogLine } from '../utils/logTurns';

interface LogViewProps {
    logs: LogEntry[];
    history?: any[]; // For structured history
    players: PublicPlayerState[];
    myPlayerId: string | null;
    /** Clicking a player's line offers to go back to just before it */
    canRewind?: boolean;
    onRequestRewind?: (logId: string) => void;
}

export const LogView: React.FC<LogViewProps> = ({ logs, history, players, canRewind, onRequestRewind }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const medieval = usePreference('theme') === 'medieval';
    const [selectedLogId, setSelectedLogId] = useState<string | null>(null);
    useEffect(() => { if (!canRewind) setSelectedLogId(null); }, [canRewind]);

    useEffect(() => {
        if (containerRef.current) {
            containerRef.current.scrollTop = containerRef.current.scrollHeight;
        }
    }, [logs, history]);

    // Combine logs and history, removing duplicates while preserving order
    const allEntries = useMemo(() => {
        const entries: (LogEntry & { isRewindable?: boolean; sequenceOrder?: number; _skip?: boolean; indent?: number; message?: string })[] = [];
        const seenIds = new Set<string>();

        const addEntry = (entry: LogEntry, isHistory: boolean, index: number) => {
            // "X made a choice" says nothing: the effect itself logs what was chosen
            if ((entry.type as string) === 'EFFECT_CHOICE' && !(entry.payload as any)?.text) return;
            // De-dupe by ID if present
            if (entry.id && seenIds.has(entry.id)) return;
            if (entry.id) seenIds.add(entry.id);

            entries.push({
                ...entry,
                isRewindable: (entry as any).isRewindable ?? isHistory,
                sequenceOrder: index
            });
        };

        // Add log entries first (real-time logs)
        if (logs) {
            logs.forEach((log, i) => addEntry(log, false, i));
        }

        const logsCount = entries.length;

        // Then add history entries
        if (history) {
            history.forEach((event, i) => {
                addEntry(event as LogEntry, true, logsCount + i);
            });
        }

        // Sort by timestamp if available, else sequence
        entries.sort((a, b) => {
            if (a.timestamp && b.timestamp) return a.timestamp - b.timestamp;
            return (a.sequenceOrder || 0) - (b.sequenceOrder || 0);
        });

        // The same Treasure played several times in a row by the same player: one line "joue 3 × Cuivre"
        // (going back on that line goes back before the first of them)
        const grouped: typeof entries = [];
        for (const e of entries) {
            const prev = grouped[grouped.length - 1];
            const p: any = e.payload;
            if (prev && e.type === 'PLAY_CARD' && prev.type === 'PLAY_CARD' && p?.cardId && !p.wayId
                && prev.playerId === e.playerId && (prev.payload as any)?.cardId === p.cardId && !(prev.payload as any)?.wayId
                && (prev.indent || 0) === (e.indent || 0)
                && CardRegistry.get(p.cardId)?.types?.includes('TREASURE')) {
                const pp: any = prev.payload;
                const coinsOf = (x: any) => typeof x?.coins === 'number' ? x.coins : (CardRegistry.get(p.cardId)?.treasureValue || 0) * (x?.count || 1);
                grouped[grouped.length - 1] = {
                    ...prev,
                    payload: { ...pp, count: (pp.count || 1) + (p.count || 1), coins: coinsOf(pp) + coinsOf(p) } as any,
                };
                continue;
            }
            grouped.push(e);
        }
        return grouped;
    }, [logs, history]);

    /** Medieval theme: one block per turn, in the colour of its player */
    const turns = useMemo(() => (medieval ? logTurns(allEntries) : []), [medieval, allEntries]);

    const line = (entry: LogLine<(typeof allEntries)[number]>, key: React.Key, turnOf?: string) => (
        <React.Fragment key={key}>
            <RichLogEntry
                entry={entry}
                players={players}
                illustrated={medieval}
                gains={entry.gains}
                hideName={!!turnOf && entry.playerId === turnOf}
                isRewindable={!!canRewind && !!onRequestRewind && !!entry.isRewindable}
                isSelected={selectedLogId === entry.id}
                onSelect={() => entry.id && setSelectedLogId(prev => prev === entry.id ? null : entry.id!)}
            />
            {selectedLogId && selectedLogId === entry.id && (
                <div className="log-rewind-confirm">
                    <button
                        className="log-rewind-go"
                        onClick={() => { onRequestRewind?.(entry.id!); setSelectedLogId(null); }}
                        title="Les autres joueurs devront accepter"
                    >
                        <Icone name="sablier" simple="⏪" /> Revenir avant ce coup
                    </button>
                    <button className="log-rewind-cancel" onClick={() => setSelectedLogId(null)}>Annuler</button>
                </div>
            )}
        </React.Fragment>
    );

    return (
        <div className="log-view">
            <div className="log-view-header">
                <h3>{medieval ? <Lettrine word="Journal" /> : 'Journal'}</h3>
            </div>

            <div className="log-entries" ref={containerRef}>
                    {!medieval && allEntries.map((entry, i) => line(entry, entry.id || i))}
                    {turns.map((turn, t) => {
                        const player = players.find(p => p.id === turn.start?.playerId);
                        return (
                            <section key={turn.key || t} className={`log-turn ${turn.start ? '' : 'before'}`} style={shadeVars(player?.color)}>
                                {turn.start && (
                                    <header className="log-turn-title">
                                        {player && <PlayerArms id={player.id} name={player.name} size={27} />}
                                        <span>{player?.name ?? turn.start.message}</span>
                                        <small>Tour {turn.start.payload?.index ?? '?'}</small>
                                    </header>
                                )}
                                <div className="log-turn-lines">{turn.lines.map((entry, i) => line(entry, entry.id || i, player?.id))}</div>
                            </section>
                        );
                    })}
            </div>
        </div>
    );
};
