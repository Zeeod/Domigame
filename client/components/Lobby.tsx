/**
 * Lobby - Pre-game lobby component
 */

import { openBugReport } from '../utils/bugReport';
import React, { useState, useEffect } from 'react';
import { PlayerArms } from './Blason';
import { PersonaTooltip, personaFor } from './PersonaTooltip';
import { RoomState, ChatMessage } from '../hooks/useSocket';
import { RoomLinks } from './Friends';
import './RoomChat.css';
import './Lobby.css';

import { SavedGameConfig } from '../hooks/useSocket';
import { SavedGamesModal } from './SavedGames';

interface LobbyProps {
    roomState: RoomState;
    playerId: string | null;
    isHost: boolean;
    onToggleReady: () => void;
    onStartGame: (kingdomCards?: (string | null)[] | null) => void;
    onSyncKingdom: (kingdomCards: (string | null)[] | null) => void;
    onLeave: () => void;
    onAddBot: (botType: 'random' | 'greedy') => void;
    onRemoveBot: (botId: string) => void;
    onChangeColor: (color: string) => void;
    onSetupChange?: (options: {
        prosperityMode?: 'always' | 'never' | 'random',
        sheltersMode?: 'always' | 'never' | 'random',
        enabledExpansions?: string[],
        landscapeInstructions?: string[],
        turnTimeoutMs?: number,
        hideScores?: boolean,
        village?: boolean,
        isPublic?: boolean,
        spectatorsSeeHands?: boolean,
        bannedCards?: string[],
        setupOverrides?: any
    }) => void;
    savedGames?: SavedGameConfig[];
    onListSavedGames?: () => void;
    onResumeGame?: (gameId: string) => void;
    chatMessages?: ChatMessage[];
    onSendChat?: (text: string) => void;
}

const COLOR_PALETTE = [
    '#e74c3c', '#2ecc71', '#3498db', '#f1c40f',
    '#9b59b6', '#e67e22', '#1abc9c', '#e91e63',
    '#badc58', '#7ed6df', '#be2edd', '#c49a6c',
    '#7f9fd1', '#bdc3c7', '#ecf0f1', '#ff9f9f'
];

import { LobbyKingdomSelector } from './LobbyKingdomSelector';
import { Icone } from './Icone';
import { TuneButton } from './TuneButton';
import { useDevice } from '../utils/device';

const TIMER_OPTIONS = [
    { ms: 0, label: 'Aucun' },
    { ms: 60000, label: '1 min' },
    { ms: 120000, label: '2 min' },
    { ms: 300000, label: '5 min' },
];

export const Lobby: React.FC<LobbyProps> = ({
    roomState,
    playerId,
    isHost,
    onToggleReady,
    onStartGame,
    onSyncKingdom,
    onLeave,
    onAddBot,
    onRemoveBot,
    onChangeColor,
    onSetupChange,
    savedGames = [],
    onListSavedGames,
    onResumeGame,
    chatMessages = [],
    onSendChat
}) => {
    const [showColorPicker, setShowColorPicker] = useState(false);
    const [showSaved, setShowSaved] = useState(false);

    useEffect(() => {
        if (isHost && onListSavedGames) {
            onListSavedGames();
        }
    }, [isHost, onListSavedGames]);

    const myPlayer = roomState.players.find(p => p.id === playerId);
    const isReady = myPlayer?.isReady ?? false;
    const canAddBot = isHost && !roomState.isStarted && roomState.players.length < 5;

    // Source of truth for kingdom cards is now roomState (broadcast from server)
    // Local override ONLY for the host while editing to ensure responsiveness? 
    // Actually, socket is fast enough, let's try direct sync first.
    const kingdomCardsToDisplay = roomState.kingdomCards || null;

    const isRandomMode = kingdomCardsToDisplay === null;
    const validCardCount = kingdomCardsToDisplay ? kingdomCardsToDisplay.filter(c => c && c.length > 0).length : 0;
    const isCustomValid = !isRandomMode && validCardCount === 10;

    const isStartDisabled = !roomState.canStart;

    const handleKingdomSelectionChange = (cards: (string | null)[] | null) => {
        // Only host can change, and we sync to server immediately
        if (isHost) {
            onSyncKingdom(cards);
        } else {
            console.warn('[Lobby] Ignored kingdom change (not host)');
        }
    };

    const handleStartClick = () => {
        // Start game with current selection (already synced or null)
        onStartGame(kingdomCardsToDisplay);
    };

    const phone = useDevice() !== 'desktop';

    return (
        <div className="lobby">
            {/* Header removed as requested */}

            <div className={`lobby-content-wrapper`}>

                {/* Left Column: Kingdom Selection (Everyone sees it, only Host edits) */}
                <div className="lobby-left-col">
                    <LobbyKingdomSelector
                        onSelectionChange={handleKingdomSelectionChange}
                        currentSelection={kingdomCardsToDisplay}
                        readOnly={!isHost}
                        prosperityMode={roomState.prosperityMode}
                        sheltersMode={roomState.sheltersMode}
                        enabledExpansions={roomState.enabledExpansions}
                        landscapeInstructions={roomState.landscapeInstructions}
                        bannedCards={roomState.bannedCards || []}
                        onSetupChange={onSetupChange}
                    />

                </div>

                {/* Right Column: Players & Controls */}
                <div className="lobby-main">
                    {/* This part scrolls when the screen is short; the chat and the main button never lie over it */}
                    <div className="lobby-body">

                    {/* 1. Links to this room & Bot Button - Top of Right Column */}
                    <div className="lobby-controls-row">
                        <RoomLinks roomId={roomState.id} />
                        {phone && <TuneButton inline />}
                    </div>

                    {/* 2. Players List */}
                    <div className="players-list">
                        <h2>Joueurs ({roomState.players.length}/5)</h2>
                        {roomState.players.map(player => (
                            <div
                                key={player.id}
                                className={`player-row ${player.id === playerId ? 'is-me' : ''} ${player.isBot ? 'is-bot' : ''}`}
                                style={{ borderLeftColor: player.color, ['--pc' as any]: player.color }}
                            >
                                {/* Color Picker / Indicator */}
                                <div className="player-color-container">
                                    <div
                                        className={`player-color-circle ${player.id === playerId ? 'clickable' : ''}`}
                                        style={{ backgroundColor: player.color }}
                                        onClick={() => player.id === playerId && setShowColorPicker(!showColorPicker)}
                                        title={player.id === playerId ? "Changer de couleur" : "Couleur du joueur"}
                                    />

                                    {player.id === playerId && showColorPicker && (
                                        <div className="color-picker-popover">
                                            {COLOR_PALETTE.map(color => (
                                                <div
                                                    key={color}
                                                    className="color-option"
                                                    style={{ backgroundColor: color }}
                                                    onClick={() => {
                                                        onChangeColor(color);
                                                        setShowColorPicker(false);
                                                    }}
                                                />
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <PlayerArms id={player.id} name={player.name} size={34} />
                                <span className="player-name">
                                    {player.isBot ? <PersonaTooltip persona={personaFor(player.name)} color={player.color}>{player.name}</PersonaTooltip> : player.name}
                                    {player.isHost && <span className="host-badge"><Icone name="couronne" /></span>}
                                    {player.isBot && <span className="bot-badge"><Icone name="engrenage" simple="🤖" /></span>}
                                </span>
                                <div className="player-actions">
                                    <span className={`ready-status ${player.isReady || player.isHost ? 'ready' : 'not-ready'}`}>
                                        {(player.isReady || player.isHost) ? '✓ Prêt' : 'En attente'}
                                    </span>
                                    {isHost && player.isBot && (
                                        <button
                                            className="remove-bot-btn"
                                            onClick={() => onRemoveBot(player.id)}
                                            title="Retirer le bot"
                                        >
                                            ✕
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}

                        {!roomState.isStarted && roomState.players.length < 5 && (
                            <div className="free-seat">
                                <span>{roomState.players.length < 2 ? 'En attente d’un ami…' : 'Place libre'}</span>
                                {canAddBot && <button className="add-bot-button" onClick={() => onAddBot('greedy')}>Ajouter un Bot</button>}
                            </div>
                        )}
                    </div>

                    <div className="lobby-settings">
                    <h3>Réglages</h3>
                    {/* Turn timer (host chooses, everyone sees it) */}
                    <div className="lobby-timer-row">
                        <span className="lobby-timer-label" title="Passé ce délai, le jeu joue à la place du joueur"><Icone name="sablier" simple="⏱️" /> Minuteur par tour</span>
                        <div className="lobby-timer-options">
                            {TIMER_OPTIONS.map(opt => (
                                <button
                                    key={opt.ms}
                                    className={`lobby-timer-option ${(roomState.turnTimeoutMs || 0) === opt.ms ? 'active' : ''}`}
                                    disabled={!isHost}
                                    onClick={() => isHost && onSetupChange?.({ turnTimeoutMs: opt.ms })}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Scores visible during the game, or hidden until the end (suspense) */}
                    <div className="lobby-timer-row">
                        <span className="lobby-timer-label" title="Cachés : personne ne voit les points avant la fin de la partie"><Icone name="couronne" simple="🏆" /> Scores pendant la partie</span>
                        <div className="lobby-timer-options">
                            {([[false, 'Visibles'], [true, 'Cachés']] as const).map(([hide, label]) => (
                                <button
                                    key={label}
                                    className={`lobby-timer-option ${!!roomState.hideScores === hide ? 'active' : ''}`}
                                    disabled={!isHost}
                                    onClick={() => isHost && onSetupChange?.({ hideScores: hide })}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* The villages beside the game, or a serious game without them */}
                    <div className="lobby-timer-row">
                        <span className="lobby-timer-label" title="Avec : chacun fait vivre un village pendant le tour des autres. Sans : une partie plus sérieuse, rien que les cartes."><Icone name="chope" simple="🏡" /> Villages à côté du jeu</span>
                        <div className="lobby-timer-options">
                            {([[true, 'Avec'], [false, 'Sans']] as const).map(([on, label]) => (
                                <button
                                    key={label}
                                    className={`lobby-timer-option ${(roomState.village !== false) === on ? 'active' : ''}`}
                                    disabled={!isHost}
                                    onClick={() => isHost && onSetupChange?.({ village: on })}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Listed on the home page or not (visible by default) */}
                    <div className="lobby-timer-row">
                        <span className="lobby-timer-label" title="Visible : la salle apparaît sur l'accueil et vos amis la rejoignent en un clic. Privée : il faut le lien de la salle."><Icone name="chateau" simple="👁️" /> Salle sur l'accueil</span>
                        <div className="lobby-timer-options">
                            {([[true, 'Visible'], [false, 'Privée']] as const).map(([pub, label]) => (
                                <button
                                    key={label}
                                    className={`lobby-timer-option ${(roomState.isPublic !== false) === pub ? 'active' : ''}`}
                                    disabled={!isHost}
                                    onClick={() => isHost && onSetupChange?.({ isPublic: pub })}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Those who watch: the hands are hidden unless the host chose so */}
                    <div className="lobby-timer-row">
                        <span className="lobby-timer-label" title="Cachées : ceux qui regardent la partie ne voient pas les mains. Visibles : ils voient toutes les mains."><Icone name="lanterne" simple="👀" /> Mains (spectateurs)</span>
                        <div className="lobby-timer-options">
                            {([[false, 'Cachées'], [true, 'Visibles']] as const).map(([see, label]) => (
                                <button
                                    key={label}
                                    className={`lobby-timer-option ${!!roomState.spectatorsSeeHands === see ? 'active' : ''}`}
                                    disabled={!isHost}
                                    onClick={() => isHost && onSetupChange?.({ spectatorsSeeHands: see })}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>

                    </div>

                    {/* The Kingdom count (x/10) is shown above the cards */}
                    {!isHost && !isRandomMode && <div className="lobby-host-note">L'hôte configure le Royaume…</div>}
                    </div>

                    {isHost && savedGames.length > 0 && (
                        <button className="resume-open" onClick={() => setShowSaved(true)}>
                            <Icone name="livre" simple="💾" /> Reprendre une partie <b>{savedGames.length}</b>
                        </button>
                    )}
                    {showSaved && <SavedGamesModal games={savedGames} onClose={() => setShowSaved(false)} onResume={id => { setShowSaved(false); onResumeGame?.(id); }} />}

                    {/* Chat with the other players */}
                    {onSendChat && <LobbyChat messages={chatMessages} onSend={onSendChat} />}

                    {/* 3. Action Buttons - Below Player List */}
                    <div className="lobby-primary-actions">
                        {!isHost && (
                            <button
                                className={`ready-button ${isReady ? 'is-ready' : ''}`}
                                onClick={onToggleReady}
                            >
                                {isReady ? 'Annuler' : 'Je suis prêt'}
                            </button>
                        )}

                        {isHost && (
                            <button
                                className="start-button"
                                onClick={handleStartClick}
                                disabled={isStartDisabled}
                            >
                                Lancer la partie
                            </button>
                        )}
                        {!roomState.canStart && roomState.players.length >= 2 && (
                            <p className="waiting-ready">
                                Tous les joueurs doivent être prêts
                            </p>
                        )}
                        {isHost && roomState.players.length < 2 && (
                            <p className="waiting-ready">
                                Ajoutez un bot ou attendez un ami pour lancer la partie
                            </p>
                        )}
                        <div className="lobby-leave-row">
                            <button className="bug-link" onClick={openBugReport}>Signaler un bug</button>
                            <button className="leave-button" onClick={onLeave}>Quitter la salle</button>
                        </div>
                    </div>
                </div>
            </div>

        </div>
    );
};


/** Small chat of the room: the same messages carry on into the game log */
const LobbyChat: React.FC<{ messages: ChatMessage[]; onSend: (text: string) => void }> = ({ messages, onSend }) => {
    const [draft, setDraft] = useState('');
    const listRef = React.useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
    }, [messages.length]);
    return (
        <div className="lobby-chat">
            <div className="lobby-chat-list" ref={listRef}>
                {messages.length === 0 && <div className="lobby-chat-empty">Pas encore de message.</div>}
                {messages.map(m => (
                    m.system ? <div key={m.id} className={`chat-system ${m.system}`}>{m.text}</div> :
                    <div key={m.id} className="lobby-chat-msg">
                        <span className="lobby-chat-author" style={{ color: m.color }}>{m.name}</span> {m.text}
                    </div>
                ))}
            </div>
            <form
                className="lobby-chat-form"
                onSubmit={e => { e.preventDefault(); if (draft.trim()) { onSend(draft); setDraft(''); } }}
            >
                <input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Écrire aux autres joueurs…" maxLength={300} />
                <button type="submit" disabled={!draft.trim()}>➤</button>
            </form>
        </div>
    );
};
