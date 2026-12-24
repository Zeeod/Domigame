/** The scenery behind the board. On a computer it lives (firelight, water, mist); it stays dark enough to read the cards */
import React from 'react';
import { SCENES, type Scene } from '../fx/scenes';
import { usePreference } from '../utils/preferences';
import { useDevice } from '../utils/device';
import { LivingArt } from './LivingArt';
import { Weather } from './Weather';
import { tint, type Weather as Kind } from '../fx/day';
import './TableScene.css';

/** Under a roof: neither rain nor snow, and less of the light of the hour */
const INSIDE = new Set<Scene>(['taverne', 'chateau']);

export const TableScene: React.FC<{ scene: Scene; day?: number; weather?: Kind }> = ({ scene, day, weather = 'clair' }) => {
    const still = usePreference('animations') !== 'full';
    const phone = useDevice() !== 'desktop';
    return (
        <div className={`table-scene is-${scene}`} aria-hidden="true">
            <img src={SCENES[scene].image} alt="" draggable={false} />
            {!still && !phone && <LivingArt key={scene} theme={SCENES[scene].life} />}
            {day !== undefined && <div className={`scene-hour${INSIDE.has(scene) ? ' inside' : ''}`} style={{ backgroundColor: tint(day) }} />}
            {!still && !phone && weather !== 'clair' && !INSIDE.has(scene) && <Weather kind={weather} amount={0.8} />}
        </div>
    );
};
