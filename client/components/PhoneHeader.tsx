/**
 * Top of the board on a phone: the players in small chips, the trash, the Kingdom sheet and the menu
 * (log, chat and options, in a drawer).
 */
import React, { useEffect, useRef, useState } from 'react';
import type { ChatMessage } from '../hooks/useSocket';
import { canFullscreen, playFullscreen } from '../utils/device';
import { PersonaTooltip, personaFor } from './PersonaTooltip';
import { PlayerArms } from './Blason';
import { PlayerInventory } from './PlayerInventory';
import { Icone } from './Icone';

interface PhoneHeaderProps {
    players: any[];
    currentPlayerId?: string;
    myPlayerId: string | null;
    hideScores: boolean;
    isAway: (id: string) => boolean;
    trashCount: number;
    gameCardIds: string[];
    messages: ChatMessage[];
    menuOpen: boolean;
    onTrash: () => void;
    onKingdom: () => void;
    onMenu: () => void;
    onDurations: (playerId: string) => void;
    durationCount: (player: any) => number;
}

export const PhoneHeader: React.FC<PhoneHeaderProps> = p => {
    // Messages not read yet, and the last one shown for a moment
    const [read, setRead] = useState(p.messages.length);
    const [toast, setToast] = useState<ChatMessage | null>(null);
    const seen = useRef(p.messages.length);
    useEffect(() => { if (p.menuOpen) setRead(p.messages.length); }, [p.menuOpen, p.messages.length]);
    useEffect(() => {
        const last = p.messages[p.messages.length - 1];
        const fresh = p.messages.length > seen.current;
        seen.current = p.messages.length;
        if (!fresh || !last || p.menuOpen || last.playerId === p.myPlayerId && !last.system) return;
        setToast(last);
        const t = setTimeout(() => setToast(null), 4500);
        return () => clearTimeout(t);
    }, [p.messages, p.menuOpen, p.myPlayerId]);
    const [full, setFull] = useState(!!document.fullscreenElement);
    useEffect(() => {
        const f = () => setFull(!!document.fullscreenElement);
        document.addEventListener('fullscreenchange', f);
        return () => document.removeEventListener('fullscreenchange', f);
    }, []);
    const unread = Math.max(0, p.messages.length - read);
    const score = (pl: any) => (p.hideScores ? '?' : pl.score);

    return (
        <div className="phone-header">
            <div className="phone-chips">
                {p.players.filter(pl => pl.id !== p.myPlayerId).map(pl => {
                    const durations = p.durationCount(pl);
                    return (
                        <div key={pl.id} data-player-id={pl.id} data-seat={p.players.indexOf(pl)} className={`phone-chip ${pl.id === p.currentPlayerId ? 'is-current' : ''} ${p.isAway(pl.id) ? 'is-away' : ''}`} style={{ ['--pc' as any]: pl.color }}>
                            <div className="phone-chip-name"><PlayerArms id={pl.id} name={pl.name} size={18} /><PersonaTooltip persona={pl.isBot !== false ? personaFor(pl.name) : undefined} color={pl.color}>{pl.name}</PersonaTooltip>{p.isAway(pl.id) && <span className="phone-chip-away">déconnecté(e)</span>}</div>
                            <div className="phone-chip-info">
                                <span className="phone-vp">{score(pl)} PV</span>
                                <span className="opponent-hand-visual" title="Cartes en main"><Icone name="cartes" simple="✋" />{pl.handCount}</span>
                                <span className="phone-deck" title="Pioche">🂠{pl.deckCount}</span>
                                <span className="opponent-mini-pile discard" title="Défausse"><Icone name="parchemin" simple="♻️" />{pl.discardCount}</span>
                                {durations > 0 && <button className="phone-duration" onClick={() => p.onDurations(pl.id)}><Icone name="sablier" />{durations}</button>}
                                <PlayerInventory player={pl} gameCardIds={p.gameCardIds} />
                            </div>
                        </div>
                    );
                })}
            </div>
            <div className="phone-tools">
            <button className="phone-tool" data-anchor="trash" onClick={p.onTrash} aria-label="Écart"><Icone name="brasero" /><small>{p.trashCount}</small></button>
            <button className="phone-tool" onClick={p.onKingdom} aria-label="Cartes de la partie"><Icone name="chateau" /></button>
            <button className="phone-tool" onClick={p.onMenu} aria-label="Menu">☰{unread > 0 && <small className="unread">{unread}</small>}</button>
            {canFullscreen() && !full && <button className="phone-tool" onClick={() => playFullscreen()} aria-label="Plein écran">⛶</button>}
            </div>
            {toast && (
                <div className={`phone-toast ${toast.system ?? ''}`} onClick={() => { setToast(null); p.onMenu(); }}>
                    {!toast.system && <b style={{ color: toast.color }}>{toast.name} : </b>}{toast.text}
                </div>
            )}
        </div>
    );
};
