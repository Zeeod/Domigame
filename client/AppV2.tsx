/**
 * AppV2 - Main application component (new multiplayer version)
 */

import React, { Suspense, lazy, useState, useEffect } from 'react';
import { CardRegistry } from '../shared/cards/index';
import { useSocket } from './hooks/useSocket';
import { Lobby } from './components/Lobby';
import { BoardLayout } from './components/BoardLayout';
import { CardInspectProvider } from './context/CardInspectContext';
import { CardTooltip } from './components/CardTooltip';
import { BigCardView } from './components/BigCardView';
import { RewindVoteOverlay } from './components/RewindVoteOverlay';
import { CardLibrary } from './components/CardLibrary';
import { BugReport, CrashScreen } from './components/BugReport';
import { canFullscreen, playFullscreen, useDevice } from './utils/device';
import './AppV2.css';
import { safeStorage } from './utils/safeStorage';

/** Loaded only when asked: it brings the rules of the game with it */
const Tutorial = lazy(() => import('./tutorial/Tutorial'));

/** A game is played with the phone held sideways */
const RotatePhone: React.FC = () => (
    <div className="rotate-phone">
        <div className="rotate-phone-icon">📱</div>
        <div className="rotate-phone-title">Tournez votre téléphone</div>
        <p>Le plateau se joue à l'horizontale, comme une vidéo.</p>
        {canFullscreen() && <button onClick={() => playFullscreen()}>Passer en plein écran</button>}
        <small>Rien ne bouge ? Désactivez le verrouillage de la rotation.</small>
    </div>
);

export const AppV2: React.FC = () => {
    const device = useDevice();
    const {
        isConnected,
        playerId,
        isHost,
        roomState,
        gameState,
        isGameStarted,
        error,
        clearError,
        joinRoom,
        toggleReady,
        startGame,
        sendAction,
        leaveRoom,
        addBot,
        removeBot,
        changeColor,
        changeKingdom,
        requestRewind,
        chatMessages,
        sendChat,
        reportBug,
        voteRewind,
        isReconnecting,
        forceEndGame,
        returnToLobby,
        changeSetup,
        savedGames,
        listSavedGames,
        resumeGame,
        configureSpectator,
        publicRooms,
        refreshRooms
    } = useSocket();

    const [playerName, setPlayerName] = useState(() => {
        return safeStorage.get('dominion_player_name_pref') || '';
    });
    const [roomId, setRoomId] = useState('');
    const [showLibrary, setShowLibrary] = useState(false);
    const [showTutorial, setShowTutorial] = useState(false);

    // Home page: the open rooms, refreshed every few seconds
    useEffect(() => {
        if (roomState || !isConnected) return;
        refreshRooms();
        const t = setInterval(refreshRooms, 4000);
        return () => clearInterval(t);
    }, [roomState, isConnected, refreshRooms]);


    // Save name on change
    const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const name = e.target.value;
        setPlayerName(name);
        safeStorage.set('dominion_player_name_pref', name);
    };

    // Handle leave (confirmation moved to button in BoardLayout)
    const handleLeaveGame = () => {
        leaveRoom('surrender');
    };

    // Unified layout with inspection provider at root
    return (
        <CardInspectProvider>
            <div className="app-container">
                {/* Join screen */}
                {!roomState && !showTutorial && (
                    <div className="join-screen">
                        <h1>Dominion</h1>
                        {!showLibrary && <p className="join-tagline">Bâtissez votre royaume, entre amis</p>}
                        {!isConnected && <p className="connecting">Connexion...</p>}
                        {isConnected && !showLibrary && (
                            <div className="home-columns">
                            <div className="join-form">
                                <label className="join-label" htmlFor="join-name">Votre nom</label>
                                <input
                                    id="join-name"
                                    type="text"
                                    placeholder="Votre nom"
                                    value={playerName}
                                    onChange={handleNameChange}
                                    maxLength={20}
                                />
                                <button
                                    className="join-primary"
                                    onClick={() => joinRoom(Math.random().toString(36).substring(2, 6).toUpperCase(), playerName || 'Joueur', '#ffd700')}
                                    disabled={!playerName.trim()}
                                    title={!playerName.trim() ? 'Entrez d\'abord votre nom' : undefined}
                                >
                                    Créer une salle
                                </button>

                                <div className="join-or"><span>ou rejoindre des amis</span></div>
                                <div className="join-row">
                                    <input
                                        type="text"
                                        placeholder="Code de la salle"
                                        value={roomId}
                                        maxLength={8}
                                        onChange={e => setRoomId(e.target.value.toUpperCase())}
                                        onKeyDown={e => { if (e.key === 'Enter' && roomId.trim() && playerName.trim()) joinRoom(roomId.trim(), playerName, '#ffd700'); }}
                                    />
                                    <button
                                        onClick={() => joinRoom(roomId.trim(), playerName || 'Joueur', '#ffd700')}
                                        disabled={!playerName.trim() || !roomId.trim()}
                                        title={!playerName.trim() ? 'Entrez d\'abord votre nom' : !roomId.trim() ? 'Entrez le code donné par vos amis' : undefined}
                                    >
                                        Rejoindre
                                    </button>
                                </div>

                                <div className="join-learn">
                                    <button className="secondary-btn" onClick={() => setShowTutorial(true)}>Comment jouer</button>
                                    <button className="secondary-btn" onClick={() => setShowLibrary(true)}>Les cartes</button>
                                </div>
                            </div>

                            {/* Rooms already open: join friends in one click */}
                            <div className="open-rooms">
                                <div className="open-rooms-title">Salles ouvertes</div>
                                {publicRooms.length === 0 ? (
                                    <div className="open-rooms-empty">Aucune salle pour le moment.<br />Créez-en une : vos amis la verront ici.</div>
                                ) : (
                                    <div className="open-rooms-list">
                                        {publicRooms.map(room => {
                                            const humans = room.players.filter(p => !p.isBot);
                                            const bots = room.players.filter(p => p.isBot).length;
                                            return (
                                                <div key={room.id} className="open-room">
                                                    <div className="open-room-info">
                                                        <div className="open-room-players">
                                                            {humans.map((pl, i) => (
                                                                <span key={i} style={{ color: pl.color }} className={pl.isConnected ? '' : 'away'}>
                                                                    {pl.isHost ? '👑 ' : ''}{pl.name}
                                                                </span>
                                                            ))}
                                                            {bots > 0 && <span className="open-room-bots">+ {bots} bot{bots > 1 ? 's' : ''}</span>}
                                                        </div>
                                                        <div className="open-room-status">
                                                            {room.isStarted ? `Partie en cours${room.turn ? ` · tour ${room.turn}` : ''}` : 'Dans le salon, en attente'} · <span className="open-room-code">{room.id}</span>
                                                        </div>
                                                    </div>
                                                    <button
                                                        className="open-room-join"
                                                        disabled={!playerName.trim()}
                                                        title={!playerName.trim() ? 'Entrez d\'abord votre nom' : room.isStarted ? 'Regarder la partie en cours' : 'Rejoindre cette salle'}
                                                        onClick={() => joinRoom(room.id, playerName, '#ffd700')}
                                                    >
                                                        {room.isStarted ? 'Regarder' : 'Rejoindre'}
                                                    </button>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                            </div>
                        )}
                        {isConnected && showLibrary && (
                            <CardLibrary onClose={() => setShowLibrary(false)} />
                        )}
                        {error && (
                            <div className="error-message" onClick={clearError}>
                                {error}
                            </div>
                        )}
                    </div>
                )}

                {!roomState && showTutorial && (
                    <Suspense fallback={<div className="loading-screen"><div className="loading-spinner"></div><p>Chargement du tutoriel...</p></div>}>
                        <Tutorial onClose={() => setShowTutorial(false)} />
                    </Suspense>
                )}

                {/* Lobby */}
                {roomState && !isGameStarted && (
                    <Lobby
                        roomState={roomState}
                        playerId={playerId}
                        isHost={isHost}
                        onToggleReady={toggleReady}
                        onStartGame={startGame}
                        onLeave={() => leaveRoom('leave')}
                        onAddBot={addBot}
                        onRemoveBot={removeBot}
                        onChangeColor={changeColor}
                        onSyncKingdom={changeKingdom}
                        onSetupChange={changeSetup}
                        savedGames={savedGames}
                        onListSavedGames={listSavedGames}
                        onResumeGame={resumeGame}
                        chatMessages={chatMessages}
                        onSendChat={sendChat}
                    />
                )}

                {/* Game board */}
                {roomState && isGameStarted && (
                    <>
                        {!gameState ? (
                            <div className="loading-screen">
                                <div className="loading-spinner"></div>
                                <p>Chargement de la partie...</p>
                            </div>
                        ) : (
                            <>
                            {device === 'phone-portrait' && <RotatePhone />}
                            <CrashScreen send={reportBug}>
                            <BoardLayout
                                gameState={gameState}
                                playerId={playerId}
                                isHost={isHost}
                                onPlayCard={(instanceId, wayId) => sendAction({ type: 'PLAY_CARD', cardInstanceId: instanceId, ...(wayId ? { wayId } : {}) } as any)}
                                onBuyCard={(cardId) => {
                                    // Events and Projects are bought with their own actions (they are not Supply piles)
                                    const types = CardRegistry.get(cardId)?.types || [];
                                    if (types.includes('PROJECT' as any)) sendAction({ type: 'BUY_PROJECT', projectId: cardId });
                                    else if (types.includes('EVENT' as any)) sendAction({ type: 'BUY_LANDSCAPE', landscapeId: cardId } as any);
                                    else sendAction({ type: 'BUY_CARD', cardId });
                                }}
                                onEndPhase={() => sendAction({ type: 'END_PHASE' })}
                                onChoose={(choiceId, payload) => sendAction({ type: 'CHOOSE', choiceId, payload })}
                                onToggleReady={() => sendAction({ type: 'TOGGLE_READY' })}
                                onLeaveGame={handleLeaveGame}
                                onForceEndGame={forceEndGame}
                                onReturnToLobby={returnToLobby}
                                onAcknowledgeReveal={() => sendAction({ type: 'ACKNOWLEDGE_REVEAL' })}
                                onPlayAllTreasures={() => sendAction({ type: 'PLAY_ALL_TREASURES' })}
                                onPayDebt={(amount) => sendAction({ type: 'PAY_DEBT', amount })}
                                onSpendCoffers={(amount) => sendAction({ type: 'SPEND_COFFERS', amount } as any)}
                                onSpendVillagers={(amount) => sendAction({ type: 'SPEND_VILLAGERS', amount } as any)}
                                onRequestRewind={requestRewind}
                                chatMessages={chatMessages}
                                onSendChat={sendChat}
                                roomState={roomState}
                                onConfigureSpectator={configureSpectator}
                            />
                            </CrashScreen>
                            </>
                        )}
                    </>
                )}

                {/* Rewind Voting */}
                {roomState?.activeRewindRequest && (
                    <RewindVoteOverlay
                        request={roomState.activeRewindRequest}
                        players={roomState.players}
                        myPlayerId={playerId || ''}
                        onVote={voteRewind}
                    />
                )}

                {isReconnecting && (
                    <div className="reconnecting-overlay">
                        <div className="spinner"></div>
                        <p>Tentative de reconnexion...</p>
                    </div>
                )}

                {error && (
                    <div className="error-toast" onClick={clearError}>
                        {error}
                    </div>
                )}

                {roomState && <BugReport gameState={gameState} send={reportBug} />}

                <CardTooltip gameState={gameState} />
                <BigCardView />
            </div>
        </CardInspectProvider>
    );
};
