/**
 * Chat of the room during a game: always at the bottom of the right column, apart from the log.
 * Also says who lost the connection.
 */
import React, { useEffect, useRef, useState } from 'react';
import type { ChatMessage } from '../hooks/useSocket';
import './RoomChat.css';

interface RoomChatProps {
    messages: ChatMessage[];
    players: { id: string; name: string; isConnected: boolean; isBot?: boolean }[];
    myPlayerId: string | null;
    onSend: (text: string) => void;
}

export const RoomChat: React.FC<RoomChatProps> = ({ messages, players, myPlayerId, onSend }) => {
    const [draft, setDraft] = useState('');
    const listRef = useRef<HTMLDivElement>(null);
    const away = players.filter(p => !p.isBot && !p.isConnected && p.id !== myPlayerId);

    useEffect(() => {
        if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
    }, [messages.length, away.length]);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!draft.trim()) return;
        onSend(draft);
        setDraft('');
    };

    return (
        <div className="room-chat">
            <h3>Chat</h3>
            {away.length > 0 && (
                <div className="room-chat-away">⚠ {away.map(p => p.name).join(', ')} : déconnecté(e){away.length > 1 ? 's' : ''}</div>
            )}
            <div className="room-chat-list" ref={listRef}>
                {messages.length === 0 && <div className="room-chat-empty">Pas encore de message.</div>}
                {messages.map(m => m.system ? (
                    <div key={m.id} className={`chat-system ${m.system}`}>{m.text}</div>
                ) : (
                    <div key={m.id} className="chat-entry">
                        <span className="chat-author" style={{ color: m.color }}>{m.name}</span>
                        <span className="chat-text">{m.text}</span>
                    </div>
                ))}
            </div>
            <form className="chat-input-row" onSubmit={submit}>
                <input
                    className="chat-input"
                    value={draft}
                    onChange={e => setDraft(e.target.value)}
                    onKeyDown={e => e.stopPropagation()}
                    placeholder="Écrire aux autres joueurs…"
                    maxLength={300}
                />
                <button type="submit" className="chat-send" disabled={!draft.trim()} title="Envoyer">➤</button>
            </form>
        </div>
    );
};
