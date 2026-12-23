/** The scenery behind the board. On a computer it lives (firelight, water, mist); it stays dark enough to read the cards */
import React from 'react';
import { SCENES, type Scene } from '../fx/scenes';
import { usePreference } from '../utils/preferences';
import { useDevice } from '../utils/device';
import { LivingArt } from './LivingArt';
import './TableScene.css';

export const TableScene: React.FC<{ scene: Scene }> = ({ scene }) => {
    const still = usePreference('animations') !== 'full';
    const phone = useDevice() !== 'desktop';
    return (
        <div className={`table-scene is-${scene}`} aria-hidden="true">
            <img src={SCENES[scene].image} alt="" draggable={false} />
            {!still && !phone && <LivingArt key={scene} theme={SCENES[scene].life} />}
        </div>
    );
};
