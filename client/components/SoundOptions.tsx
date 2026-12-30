/** Options: effects, voices and ambience, each with its volume, and a box to do without it */
import React from 'react';
import { hasVoices, hearVoice } from '../fx/voices';
import { useTunes } from '../fx/tunes';
import { openKeeper, useKeeper } from './voiceKeeperWindow';
import { safeStorage } from '../utils/safeStorage';

type Volumes = { sfx: number; voice: number; music: number; tune: number };
const USUAL: Volumes = { sfx: 1, voice: 0.8, music: 0.35, tune: 0.4 };

export const SoundOptions: React.FC<{ muted: boolean; volumes: Volumes; hasMusic: boolean; onChange: (v: Partial<Volumes>) => void; onTry: () => void }> = ({ muted, volumes, hasMusic, onChange, onTry }) => {
    const { tunes } = useTunes(), { owner } = useKeeper();
    const rows: { key: keyof Volumes; label: string; onTry?: () => void }[] = [
        { key: 'sfx', label: 'Effets', onTry },
        ...(hasVoices() ? [{ key: 'voice' as const, label: 'Voix', onTry: () => hearVoice('witch') }] : []),
        ...(hasMusic ? [{ key: 'music' as const, label: 'Ambiance' }] : []),
        ...(tunes.length ? [{ key: 'tune' as const, label: 'Musique' }] : []),
    ];
    // Back to the volume it had
    const toggle = (key: keyof Volumes, on: boolean) => {
        const kept = `dominion_${key}_volume_before`;
        if (!on) safeStorage.set(kept, String(volumes[key]));
        onChange({ [key]: on ? parseFloat(safeStorage.get(kept) ?? '') || USUAL[key] : 0 });
    };
    return <>
        {rows.map(({ key, label, onTry: hear }) => (
            <div key={key} className="options-row options-volume">
                <label><input type="checkbox" checked={volumes[key] > 0} disabled={muted} onChange={e => toggle(key, e.target.checked)} />{label}</label>
                <input type="range" min={0} max={1} step={0.05} value={volumes[key]} disabled={muted} aria-label={`Volume : ${label}`}
                    onChange={e => onChange({ [key]: parseFloat(e.target.value) })} onPointerUp={hear} />
            </div>
        ))}
        {owner && <div className="options-row options-anim">
            <span>Voix sur le serveur<small>Vous seul voyez ce réglage : les écouter, voir leur poids, en supprimer.</small></span>
            <div className="options-segmented"><button type="button" onClick={openKeeper}>Gérer les voix</button></div>
        </div>}
    </>;
};
