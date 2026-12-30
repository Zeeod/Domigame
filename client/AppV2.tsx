/**
 * AppV2 - Main application component (new multiplayer version)
 */

import React, { Suspense, lazy, useMemo, useState, useEffect, useSyncExternalStore } from 'react';
import { CardRegistry } from '../shared/cards/index';
import { useSocket } from './hooks/useSocket';
import { Lobby } from './components/Lobby';
import { BoardLayout } from './components/BoardLayout';
import { CardInspectProvider } from './context/CardInspectContext';
import { CardTooltip } from './components/CardTooltip';
import { BigCardView } from './components/BigCardView';
import { RewindVoteOverlay } from './components/RewindVoteOverlay';
import { VoiceVote } from './components/VoiceVote';
import { setVoteRoom } from './components/voiceVoteRoom';
import { setOwner, useKeeper } from './components/voiceKeeperWindow';
import { setVillageRoom } from './village/store';
import { CardLibrary } from './components/CardLibrary';
import { BugReport, CrashScreen } from './components/BugReport';
import { canFullscreen, playFullscreen, useDevice } from './utils/device';
import './AppV2.css';
import { useMember } from './hooks/useMember';
import { FriendsWindow, Welcome } from './components/Friends';
import { ReactionBubbles } from './components/Reactions';
import { ExploitToast, ExploitsModal } from './components/Souvenirs';
import { StatsModal } from './components/Stats';
import { HomePlayers } from './components/HomePlayers';
import { ArmsContext, BlasonWorkshop, PlayerArms } from './components/Blason';
import { ChallengeModal } from './components/Challenge';
import { api, MEMBER_CHANGED } from './hooks/useMember';
import type { Blason } from '../shared/blason';
import { Icone } from './components/Icone';
import { AppearanceModal } from './components/Appearance';
import { HomeScene } from './components/HomeScene';
import { OrneAccueil } from './flore/OrneAccueil';
import { usePreference } from './utils/preferences';
import { setTunePlace } from './fx/tunes';
import { TuneButton } from './components/TuneButton';
import { asked as studioAsked, onStudio } from './components/voiceStudioWindow';

/** Loaded only when asked: it brings the rules of the game with it */
const VoiceKeeper = lazy(() => import('./components/VoiceKeeper'));
const VoiceStudio = lazy(() => import('./components/VoiceStudio'));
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
    const medieval = usePreference('theme') === 'medieval';
    const { state: memberState, member, link, setLink, look, enter, rename, refresh } = useMember();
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
        lastReaction,
        react,
        exploits,
        exploitShown,
        keepKingdom,
        reportBug,
        reportImage,
        voteRewind,
        askVoiceVote,
        answerVoiceVote,
        villages,
        isReconnecting,
        forceEndGame,
        returnToLobby,
        changeSetup,
        savedGames,
        listSavedGames,
        resumeGame,
        configureSpectator,
        publicRooms,
        refreshRooms,
        createRoom,
        startChallenge
    } = useSocket(memberState === 'member', refresh);
    // At least two players: the voices of the others can be put to the vote
    const people = roomState?.players.filter(p => !p.isBot && !p.isSpectator && p.isConnected) ?? [];
    const mayVote = people.length > 1 && people.some(p => p.id === playerId);
    useEffect(() => { setVoteRoom(mayVote ? { ask: askVoiceVote } : null); return () => setVoteRoom(null); }, [mayVote, askVoiceVote]);

    const keeper = useKeeper(), ownsGame = !!member?.owner;
    useEffect(() => { setOwner(ownsGame); }, [ownsGame]);
    const [showFriends, setShowFriends] = useState(false);
    const studio = useSyncExternalStore(onStudio, studioAsked);
    const [showExploits, setShowExploits] = useState(false);
    const [showStats, setShowStats] = useState(false);
    const [showBlason, setShowBlason] = useState(false);
    const [showChallenge, setShowChallenge] = useState(false);
    const [myArms, setMyArms] = useState<Blason | undefined>();
    useEffect(() => {
        if (memberState !== 'member') return;
        const read = () => { api('/blason').then(r => setMyArms(r.blason ?? undefined)).catch(() => undefined); };
        read();
        window.addEventListener(MEMBER_CHANGED, read);
        return () => window.removeEventListener(MEMBER_CHANGED, read);
    }, [memberState]);
    const roomPlayers = roomState?.players;
    const arms = useMemo(() => Object.fromEntries((roomPlayers ?? []).map(p => [p.id, p.blason])), [roomPlayers]);
    const [showLibrary, setShowLibrary] = useState(false);
    const [showStyle, setShowStyle] = useState(false);
    const [showTutorial, setShowTutorial] = useState(false);

    // Home page: the open rooms, refreshed every few seconds
    useEffect(() => {
        if (roomState || !isConnected) return;
        refreshRooms();
        const t = setInterval(refreshRooms, 4000);
        return () => clearInterval(t);
    }, [roomState, isConnected, refreshRooms]);


    // The link of a room was followed (first out of the one we are in, if any)
    useEffect(() => {
        if (!isConnected || !link.salle || link.appareil) return;
        if (!roomState && sessionStorage.getItem('dominion_current_room')) return; // coming back to our room first: a game may be going on there
        if (roomState && roomState.id !== link.salle && isGameStarted) return; // not in the middle of a game
        if (roomState?.id !== link.salle) joinRoom(link.salle);
        setLink({});
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isConnected, link, !!roomState, isGameStarted]);

    const learn = (
        <>
            <div className="join-learn">
                <button className="secondary-btn" onClick={() => setShowTutorial(true)}><Icone name="parchemin" simple="🎓" /> Comment jouer</button>
                <button className="secondary-btn" onClick={() => setShowLibrary(true)}><Icone name="cartes" /> Les cartes</button>
            </div>
            <div className="join-learn">
                <button className="secondary-btn" onClick={() => setShowStyle(true)} title="Apparence classique ou médiévale, icônes simples ou peintes"><Icone name="plume" simple="🎨" /> Style du jeu</button>
            </div>
        </>
    );
    /** A new device link is followed, or the device is nobody's */
    const welcoming = memberState === 'guest' || (memberState === 'member' && !!link.appareil);

    /** Outside a game, the medieval style is that of the pages of the menu (styles/accueil-medieval.css) */
    const outside = medieval && !showTutorial && !(roomState && isGameStarted);
    const ornaments = outside && !showLibrary && <OrneAccueil name={member?.name} arms={myArms} page={`${!!roomState}-${memberState}-${isConnected}-${welcoming}`} />;
    useEffect(() => {
        if (!outside) return;
        document.documentElement.dataset.accueil = '';
        return () => { delete document.documentElement.dataset.accueil; };
    }, [outside]);

    const over = isGameStarted && gameState?.public.phase === 'GAME_OVER';
    const inMenu = !roomState ? !showTutorial : !isGameStarted;
    const playing = !!roomState && isGameStarted, withVillages = roomState?.village !== false;
    useEffect(() => { setVillageRoom(playing && withVillages ? villages : null); }, [playing, withVillages, villages]);
    useEffect(() => {
        setTunePlace(inMenu ? (roomState ? 'salon' : 'accueil') : over ? 'fin' : 'partie');
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [inMenu, !!roomState, over]);

    // Handle leave (confirmation moved to button in BoardLayout)
    const handleLeaveGame = () => {
        leaveRoom('surrender');
    };

    // Unified layout with inspection provider at root
    return (
        <ArmsContext.Provider value={arms}>
        <CardInspectProvider>
            <div className="app-container">
                {device === 'desktop' && ornaments}
                {/* Join screen */}
                {!roomState && !showTutorial && (
                    <div className={`join-screen${medieval ? ' has-scene' : ''}${medieval && !showLibrary ? ' is-home' : ''}`}>
                        {medieval && <HomeScene />}
                        {/* On a phone the home page scrolls: its vines are in it, and move with it */}
                        {device !== 'desktop' && ornaments}
                        {device !== 'desktop' && !showLibrary && <TuneButton inline />}
                        <h1>Dominion</h1>
                        {!showLibrary && <p className="join-tagline">Bâtissez votre royaume, entre amis</p>}
                        {!showLibrary && (memberState === 'loading' || memberState === 'offline' || (memberState === 'member' && !isConnected && !welcoming)) && <p className="connecting">Connexion...</p>}
                        {welcoming && !showLibrary && (
                            <Welcome link={link} look={look} member={member} onEnter={async (name, useDevice) => {
                                await enter(name, useDevice);
                                // Another name than the one this page was connected with
                                if (member) window.location.reload();
                            }} onCancel={member ? () => setLink({}) : undefined}>{learn}</Welcome>
                        )}
                        {memberState === 'member' && member && isConnected && !welcoming && !showLibrary && (
                            <div className="home-columns">
                            <div className="join-form">
                                <div className="join-me">
                                    <button className="join-arms" onClick={() => setShowBlason(true)} title="Changer votre blason" aria-label="Changer votre blason"><PlayerArms name={member.name} arms={myArms} size={44} /></button>
                                    <div><span className="join-label">Vous jouez en tant que</span><b>{member.name}</b></div>
                                    <button onClick={() => setShowFriends(true)} title="Inviter des amis, relier un appareil, changer de nom"><Icone name="etendard" /> Amis</button>
                                </div>
                                <button className="join-primary" onClick={createRoom}>Créer une salle</button>
                                <button className="secondary-btn" onClick={() => setShowChallenge(true)}><Icone name="epees" /> Le défi de la semaine</button>
                                <div className="home-pair">
                                    <button className="secondary-btn" onClick={() => setShowStats(true)}><Icone name="livre" simple="📊" /> Stats</button>
                                    <button className="secondary-btn" onClick={() => setShowExploits(true)}><Icone name="medaille" /> Exploits</button>
                                </div>
                                {learn}
                            </div>

                            <div className="home-side">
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
                                                                    {pl.isHost && <><Icone name="couronne" /> </>}{pl.name}
                                                                </span>
                                                            ))}
                                                            {bots > 0 && <span className="open-room-bots">+ {bots} bot{bots > 1 ? 's' : ''}</span>}
                                                        </div>
                                                        <div className="open-room-status">
                                                            {room.isStarted ? `Partie en cours${room.turn ? ` · tour ${room.turn}` : ''}` : 'Dans le salon, en attente'}
                                                        </div>
                                                    </div>
                                                    <button
                                                        className="open-room-join"
                                                        title={room.isStarted ? 'Regarder la partie en cours' : 'Rejoindre cette salle'}
                                                        onClick={() => joinRoom(room.id)}
                                                    >
                                                        {room.isStarted ? 'Regarder' : 'Rejoindre'}
                                                    </button>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                            <HomePlayers seen={`${member.name}-${showFriends}-${showBlason}`} onStats={() => setShowStats(true)} />
                            </div>
                            </div>
                        )}
                        {showLibrary && (
                            <CardLibrary onClose={() => setShowLibrary(false)} />
                        )}
                        {showStyle && <AppearanceModal onClose={() => setShowStyle(false)} />}
                        {showStats && <StatsModal onClose={() => setShowStats(false)} />}
                        {showChallenge && <ChallengeModal onStart={() => { setShowChallenge(false); startChallenge(); }} onClose={() => setShowChallenge(false)} />}
                        {showBlason && member && <BlasonWorkshop name={member.name} onRename={rename} onSaved={setMyArms} onClose={() => setShowBlason(false)} />}
                        {showExploits && <ExploitsModal onClose={() => setShowExploits(false)} />}
                        {showFriends && member && <FriendsWindow me={member} onRename={rename} onClose={() => setShowFriends(false)} />}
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
                {roomState && !isGameStarted && medieval && <HomeScene />}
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
                                onReact={react}
                                onKeepKingdom={keepKingdom}
                                roomState={roomState}
                                onConfigureSpectator={configureSpectator}
                            />
                            </CrashScreen>
                            </>
                        )}
                    </>
                )}

                {device === 'desktop' && (inMenu || over) && <TuneButton over={!inMenu} />}

                {keeper.owner && keeper.open && <Suspense fallback={null}><VoiceKeeper /></Suspense>}
                {studio && <Suspense fallback={null}><VoiceStudio /></Suspense>}

                {roomState?.voiceVote && <VoiceVote vote={roomState.voiceVote} players={roomState.players} me={playerId || ''} onVote={answerVoiceVote} />}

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

                {roomState && isGameStarted && <ReactionBubbles last={lastReaction} myPlayerId={playerId} />}
                <ExploitToast queue={exploits} onDone={exploitShown} />
                <CardTooltip gameState={gameState} />
                <BigCardView reportImage={reportImage} />
            </div>
        </CardInspectProvider>
        </ArmsContext.Provider>
    );
};
