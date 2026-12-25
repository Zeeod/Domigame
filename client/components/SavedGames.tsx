/** The games left unfinished: a window opened from the lobby (host only) */
import React from 'react';
import { CardRegistry } from '../../shared/cards';
import type { SavedGameConfig } from '../hooks/useSocket';
import { cardImageUrl, versionedImage } from '../utils/cardImage';
import { Modal } from './Souvenirs';
import './SavedGames.css';

const day = (at: string) => new Date(at.replace(' ', 'T') + 'Z').toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

export const SavedGamesModal: React.FC<{ games: SavedGameConfig[]; onClose: () => void; onResume: (id: string) => void }> = ({ games, onClose, onResume }) => (
    <Modal title="Reprendre une partie" onClose={onClose}>
        <div className="saved-games">
            {games.map(g => (
                <div key={g.id} className="saved-game">
                    <div className="saved-game-who"><b>{g.playerNames.join(' contre ')}</b><small>Tour {g.turnNumber} · {day(g.updatedAt)}</small></div>
                    <div className="saved-game-cards">
                        {(g.kingdom || []).filter(Boolean).slice(0, 10).map((id, i) => {
                            const card = CardRegistry.get(id!);
                            return <img key={i} src={card?.image ? versionedImage(card.image) : cardImageUrl(id!)} alt="" title={card?.name} loading="lazy" onError={e => { e.currentTarget.style.display = 'none'; }} />;
                        })}
                    </div>
                    <button className="open-room-join" onClick={() => onResume(g.id)}>Reprendre</button>
                </div>
            ))}
        </div>
    </Modal>
);
