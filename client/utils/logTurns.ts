/** The log as it is shown in the medieval theme: one block per turn, and what a card gave as tags on its line */
import type { LogEntry } from '../../shared/types/Log';

export type LogLine<T extends LogEntry = LogEntry> = T & { gains?: string[] };
export interface LogTurn<T extends LogEntry = LogEntry> { key: string; start?: LogLine<T>; lines: LogLine<T>[] }

/** « Alix gagne +2 Actions. » → « +2 Actions » ; anything else → null */
export function gainOf(message: string): string | null {
    const gain = /gagne \+(\d+) (Actions?|Achats?|💰)\.?$/.exec(message);
    if (gain) return `+${gain[1]} ${gain[2]}`;
    const draw = /pioche (\d+) (cartes?)\.?$/.exec(message);
    return draw ? `+${draw[1]} ${draw[2]}` : null;
}

export function logTurns<T extends LogEntry>(entries: T[]): LogTurn<T>[] {
    const turns: LogTurn<T>[] = [];
    let open: LogLine<T> | null = null;
    for (const e of entries) {
        if (e.type === 'TURN_START') {
            turns.push({ key: e.id, start: e, lines: [] });
            open = null;
            continue;
        }
        if (!turns.length) turns.push({ key: 'before', lines: [] });
        const lines = turns[turns.length - 1].lines;
        const gain = e.type === 'TEXT' && open && open.playerId === e.playerId ? gainOf(e.payload?.text || e.message || '') : null;
        if (gain && open) {
            open.gains = [...(open.gains || []), gain];
            continue;
        }
        const line: LogLine<T> = { ...e };
        lines.push(line);
        open = e.type === 'PLAY_CARD' ? line : null;
    }
    return turns;
}
