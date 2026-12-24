/** The castle behind the home page, alive (fx/sceneStage.ts): the water moves, the mist drifts, the light falls */
import React, { useEffect, useRef } from 'react';
import { HOME } from '../fx/scenes';
import { SceneStage } from '../fx/sceneStage';
import { usePreference } from '../utils/preferences';
import { useDevice } from '../utils/device';
import './HomeScene.css';

export const HomeScene: React.FC = () => {
    const still = usePreference('animations') !== 'full';
    const phone = useDevice() !== 'desktop';
    const holder = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (still || !holder.current) return;
        // A new canvas each time: one whose drawing was given up cannot be used again
        const el = document.createElement('canvas');
        el.className = 'scene-canvas';
        holder.current.append(el);
        let gone = false, stage: SceneStage | null = null;
        SceneStage.create(el, HOME, phone, () => undefined)
            .then(s => { if (gone) s.dispose(); else stage = s; })
            .catch(e => console.warn('[fx] accueil animé indisponible', e));
        return () => {
            gone = true;
            stage?.dispose();
            el.remove();
        };
    }, [still, phone]);

    return (
        <div className="home-scene" aria-hidden="true">
            <img src={HOME.image} alt="" draggable={false} />
            <div ref={holder} />
        </div>
    );
};
