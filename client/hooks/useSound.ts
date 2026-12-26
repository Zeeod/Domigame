/**
 * useSound - Hook to play game sound effects using SoundManager
 */
import { useCallback, useState, useEffect } from 'react';
import { soundManager, SoundEffect } from '../managers/SoundManager';
import { safeStorage } from '../utils/safeStorage';

export type { SoundEffect };

export function useSound() {
    // Sync local state with manager for reactivity if needed (mostly for UI toggles)
    const [isMuted, setIsMuted] = useState(soundManager.getMute());

    const toggleMute = useCallback(() => {
        const newState = !soundManager.getMute();
        soundManager.setMute(newState);
        setIsMuted(newState);
    }, []);

    const [volumes, setVolumeState] = useState(soundManager.getVolumes());
    const setVolumes = useCallback((v: { sfx?: number; music?: number; voice?: number; tune?: number }) => {
        soundManager.setVolumes(v);
        setVolumeState(soundManager.getVolumes());
    }, []);
    /** The tunes, on or off; turned on, the sound of the game comes back too */
    const setTune = useCallback((on: boolean) => {
        if (on && soundManager.getMute()) { soundManager.setMute(false); setIsMuted(false); }
        const { tune } = soundManager.getVolumes();
        if (!on) safeStorage.set('dominion_tune_volume_before', String(tune));
        setVolumes({ tune: !on ? 0 : tune || parseFloat(safeStorage.get('dominion_tune_volume_before') ?? '') || 0.4 });
    }, [setVolumes]);
    // The list of recorded sounds arrives a moment after the page: check again shortly
    const [hasMusic, setHasMusic] = useState(soundManager.hasMusic());
    useEffect(() => {
        if (hasMusic) return;
        const t = setTimeout(() => setHasMusic(soundManager.hasMusic()), 1500);
        return () => clearTimeout(t);
    }, [hasMusic]);

    const playSound = useCallback((effect: SoundEffect, volume: number = 0.5) => {
        soundManager.play(effect, volume);
    }, []);

    const playCardSound = useCallback((cardId: string) => {
        soundManager.playCardSound(cardId);
    }, []);

    return { playSound, playCardSound, isMuted, toggleMute, volumes, setVolumes, setTune, hasMusic };
}
