/**
 * Chat of the room during a game: always at the bottom of the right column, apart from the log.
 * Also says who lost the connection.
 */
import React, { useEffect, useRef, useState } from 'react';
import type { ChatMessage } from '../hooks/useSocket';
import './RoomChat.css';
import { PlayerArms } from './Blason';
import { Lettrine } from '../flore/Drapeaux';
import { usePreference } from '../utils/preferences';
import { shadeVars } from '../utils/playerShades';

interface RoomChatProps {
    messages: ChatMessage[];
    players: { id: string; name: string; isConnected: boolean; isBot?: boolean }[];
    myPlayerId: string | null;
    onSend: (text: string) => void;
}

export const RoomChat: React.FC<RoomChatProps> = ({ messages, players, myPlayerId, onSend }) => {
    const [draft, setDraft] = useState('');
    const medieval = usePreference('theme') === 'medieval';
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
            <h3>{medieval ? <Lettrine word="Discussion" tint="gueules" /> : 'Chat'}</h3>
            {away.length > 0 && (
                <div className="room-chat-away">⚠ {away.map(p => p.name).join(', ')} : déconnecté(e){away.length > 1 ? 's' : ''}</div>
            )}
            <div className="room-chat-list" ref={listRef}>
                {messages.length === 0 && <div className="room-chat-empty">Pas encore de message.</div>}
                {messages.map(m => m.system ? (
                    <div key={m.id} className={`chat-system ${m.system}`}>{m.text}</div>
                ) : (
                    <div key={m.id} className={`chat-entry ${m.playerId === myPlayerId ? 'mine' : ''}`} style={shadeVars(m.color)}>
                        {medieval && <PlayerArms id={m.playerId} name={m.name} size={26} />}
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
