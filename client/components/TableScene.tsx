/**
 * The scenery behind the board, alive (fx/sceneStage.ts). Where no card nor button is, it can be touched:
 * candles go out, the fire flares up, the water ripples. It stays dark enough to read the cards.
 */
import React, { useEffect, useRef, useState } from 'react';
import { SCENES, type Scene } from '../fx/scenes';
import { SceneStage, type SceneEvent } from '../fx/sceneStage';
import { soundManager } from '../managers/SoundManager';
import { fx, rand } from '../fx/fx';
import { usePreference } from '../utils/preferences';
import { useDevice } from '../utils/device';
import { tint } from '../fx/day';
import { dress } from '../flore/lieu';
import { bare, sceneTouched } from '../surprises/decor';
import './TableScene.css';

/** What is heard in the game is felt in the place */
const FEELS: Record<string, SceneEvent | undefined> = {
    attack: 'flare', siege: 'flare', fire: 'flare', forge: 'flare', steel: 'gust', ride: 'gust', nature: 'gust',
    curse: 'dark', ghost: 'dark', shadow: 'dark', dark: 'dark', sea: 'wave',
    province: 'glory', victory: 'glory', exploit: 'glory', holy: 'glory', royal: 'glory',
};

export const TableScene: React.FC<{ scene: Scene; day?: number; /** The end coming closer, 0..1 */ suspense?: number }> = ({ scene, day, suspense = 0 }) => {
    const still = usePreference('animations') !== 'full';
    const phone = useDevice() !== 'desktop';
    const place = SCENES[scene];
    const holder = useRef<HTMLDivElement>(null);
    const creatures = useRef<HTMLDivElement>(null);
    const stage = useRef<SceneStage | null>(null);
    const [alive, setAlive] = useState(false);
    const night = Math.max(0, ((day ?? 0.3) - 0.5) * 2) * (place.inside ? 0.45 : 0.8);
    const nightNow = useRef(night);
    nightNow.current = night;

    useEffect(() => {
        const board = holder.current?.closest('.board-layout');
        if (still || !board) return;
        // A new canvas each time: one whose drawing was given up cannot be used again
        const el = document.createElement('canvas');
        el.className = 'scene-canvas';
        holder.current!.prepend(el);
        let gone = false, over = -1;
        SceneStage.create(el, place, phone, () => setAlive(false))
            .then(s => {
                if (gone) { s.dispose(); return; }
                stage.current = s;
                s.night = nightNow.current;
                setAlive(true);
            })
            .catch(e => console.warn('[fx] décor animé indisponible', e));

        const onDown = (e: Event) => {
            const p = e as PointerEvent;
            if (!stage.current || p.button || !bare(p.target, board)) return;
            const what = stage.current.touch(p.clientX, p.clientY);
            if (what === 'fire') {
                soundManager.playWorld('fire', 0.3);
                fx.emit('spark', 26, () => ({ x: p.clientX + rand(-20, 20), y: p.clientY + rand(-6, 6), vx: rand(-110, 110), vy: rand(-420, -120), ay: 160, drag: 1.1, life: rand(600, 1700), size: rand(4, 9), sizeEnd: 0, color: 0xffa040, light: true }));
            } else if (what === 'candle-out') {
                soundManager.play('fx_whoosh', 0.12);
                fx.emit('smoke', 7, i => ({ x: p.clientX + rand(-2, 2), y: p.clientY, vx: rand(-9, 9), vy: rand(-46, -24), life: rand(1300, 2300), wait: i * 110, size: 7, sizeEnd: 38, color: 0xb8b8c0, alpha: 0.2, fadeIn: 0.2 }));
            } else if (what === 'candle-lit') soundManager.play('fx_orb', 0.12);
            else if (what === 'water') soundManager.playWorld('sea', 0.12);
            if (creatures.current) sceneTouched(scene, what, creatures.current, p.clientX, p.clientY, stage.current);
        };
        // A flame under the pointer: the hand shows that it can be touched
        const onMove = (e: Event) => {
            const p = e as PointerEvent;
            if (!stage.current || p.pointerType !== 'mouse') return;
            const at = bare(p.target, board) ? stage.current.flameAt(p.clientX, p.clientY) : -1;
            if ((at >= 0) !== (over >= 0)) board.classList.toggle('on-flame', at >= 0);
            over = at;
        };
        board.addEventListener('pointerdown', onDown);
        board.addEventListener('pointermove', onMove, { passive: true });
        const deaf = soundManager.onEffect(effect => { const f = FEELS[effect]; if (f) stage.current?.feel(f); });
        return () => {
            gone = true;
            deaf();
            board.classList.remove('on-flame');
            board.removeEventListener('pointerdown', onDown);
            board.removeEventListener('pointermove', onMove);
            stage.current?.dispose();
            stage.current = null;
            el.remove();
            setAlive(false);
        };
    }, [scene, still, phone]);
    useEffect(() => { if (stage.current) stage.current.night = night; }, [night]);
    // The interface takes the colours of the place (styles/lieu-medieval.css), windows included
    useEffect(() => {
        document.documentElement.dataset.lieu = scene;
        const undress = dress(scene);
        return () => { undress(); delete document.documentElement.dataset.lieu; };
    }, [scene]);
    // A draught makes the flames waver, more and more often
    useEffect(() => {
        if (!alive || suspense < 0.4) return;
        let n = 0;
        const t = setInterval(() => stage.current?.feel(n++ % 3 ? 'gust' : 'flare'), 14_000 - suspense * 8_000);
        return () => clearInterval(t);
    }, [alive, suspense]);

    return (
        <div className={`table-scene is-${scene}`} aria-hidden="true">
            <img src={place.image} alt="" draggable={false} />
            <div ref={holder} />
            {day !== undefined && <div className={`scene-hour${place.inside ? ' inside' : ''}${alive ? ' lit' : ''}`} style={{ backgroundColor: tint(day) }} />}
            <div className="surprise-decor" ref={creatures} />
        </div>
    );
};
