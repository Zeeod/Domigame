import { GameState, StateSnapshot, getCurrentPlayer } from './GameState.js';
import { LogEventType, LogEntry } from '../types/Log.js';
import { GameLogStore } from './GameLogStore.js';


export class Logger {
    /**
     * Legacy centralized logging (keeping for compatibility during transition)
     */
    static log(state: GameState, message: string, playerId: string | null = null, privateMessage?: string, privateData?: any) {
        // Fallback to structure log if possible
        this.logEvent(state, {
            actionType: 'TEXT',
            activePlayerId: playerId || state.players[state.currentPlayerIndex]?.id || 'system',
            message,
            privateMessage,
            privateData,
            payload: { text: message }
        });
    }

    /** A line about the game itself (start, going back…): shown without a player's name, never a point to go back to */
    static system(state: GameState, message: string) {
        this.logEvent(state, { actionType: 'TEXT', activePlayerId: 'system', message, payload: { text: message } });
    }

    /**
     * New Structured Logging (Source of Truth)
     */
    static logEvent(state: GameState, params: {
        actionType: LogEventType;
        activePlayerId?: string;
        sourceCard?: string;
        sourceEffect?: string;
        payload?: any;
        message?: string;
        privateMessage?: string;
        privateData?: any;
    }) {
        const activePlayer = params.activePlayerId
            ? state.players.find(p => p.id === params.activePlayerId)
            : getCurrentPlayer(state);

        const event: LogEntry = {
            id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            timestamp: Date.now(),
            type: params.actionType,
            playerId: activePlayer?.id || 'system',
            cardId: params.sourceCard,
            message: params.message || '',
            payload: params.payload,
            privateData: params.privateData || (params.privateMessage ? {
                message: params.privateMessage,
                forPlayerId: params.activePlayerId || 'system'
            } : undefined)
        };

        // Static store instead of internal state array
        GameLogStore.addLog(state.id, event);

        // Populate state.history for backward compatibility (Tests / Client)
        if (state.history) {
            state.history.push(event);
        }

    }
}
