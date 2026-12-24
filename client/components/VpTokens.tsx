import React from 'react';
import { Icone } from './Icone';

/** A player's Victory tokens (worth 1 VP each), next to their score: public, even when the scores are hidden */
export const VpTokens: React.FC<{ player: any }> = ({ player }) => {
    const n = Math.max(Number(player?.vpTokens) || 0, Number(player?.tokens?.vp) || 0);
    if (n <= 0) return null;
    return <span className="vp-tokens" title={`${n} jeton${n > 1 ? 's' : ''} Victoire (1 PV chacun)`}><Icone name="ecu" />{n}</span>;
};
