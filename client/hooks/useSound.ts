/**
 * useSound - Hook to play game sound effects using SoundManager
 */
import { useCallback, useState, useEffect } from 'react';
import { soundManager, SoundEffect } from '../managers/SoundManager';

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
    const setVolumes = useCallback((v: { sfx?: number; music?: number; voice?: number }) => {
        soundManager.setVolumes(v);
        setVolumeState(soundManager.getVolumes());
    }, []);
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

    return { playSound, playCardSound, isMuted, toggleMute, volumes, setVolumes, hasMusic };
}
