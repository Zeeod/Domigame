/** A raider on his way: the warning with its button, then how it ended. Also what my own raider brings back */
import React, { useEffect, useState } from 'react';
import { soundManager } from '../managers/SoundManager';
import { raidNews, takeShelter, useVillages } from './store';

export const RaidNote: React.FC<{ still?: boolean }> = ({ still }) => {
    useVillages();
    const news = raidNews(), key = news?.id, [, tick] = useState(0);
    const coming = !!news?.at, left = news?.at ? Math.max(0, Math.ceil((news.at - Date.now()) / 1000)) : 0;
    useEffect(() => { if (!coming) return; void soundManager.playNamed('steel', 0.22); const t = setInterval(() => tick(n => n + 1), 500); return () => clearInterval(t); }, [key, coming]);
    if (!news) return null;
    return (
        <div className={`raid-note${coming && !news.safe ? ' coming' : ''}${still ? ' still' : ''}`} role="status">
            <span>{news.text}</span>
            {coming && (news.safe ? <b>Tout le monde est à l’abri</b> : <button type="button" onClick={takeShelter}>Tous aux abris ! <i>{left}</i></button>)}
        </div>
    );
};
