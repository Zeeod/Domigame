/**
 * Access to the particle stage. It is loaded the first time a game is shown; until then, or where WebGL
 * is missing, every call does nothing: the cards still move and the sounds still play.
 */
import { isPhone } from '../utils/device';
import type { FxStage, ParticleOptions, Tex } from './stage';

let stage: FxStage | null = null;
let loading: Promise<void> | null = null;

export function loadFx(): Promise<void> {
    loading ??= import('./stage')
        .then(m => m.FxStage.create(isPhone()))
        .then(s => { stage = s; })
        .catch(e => { console.warn('[fx] effets indisponibles', e); });
    return loading;
}

/** Fewer particles on a phone */
const amount = (n: number) => Math.max(1, Math.round(isPhone() ? n * 0.5 : n));

export const rand = (a: number, b: number) => a + Math.random() * (b - a);

export const fx = {
    emit(tex: Tex, n: number, make: (i: number, n: number) => ParticleOptions) {
        if (!stage || document.hidden) return;
        const count = amount(n);
        for (let i = 0; i < count; i++) stage.particle(tex, make(i, count));
    },
    /** One particle whatever the device (rings, flashes) */
    one(tex: Tex, o: ParticleOptions) {
        if (stage && !document.hidden) stage.particle(tex, o);
    },
    actor(tex: Tex, ms: number, light: boolean, update: Parameters<FxStage['actor']>[3]) {
        if (stage && !document.hidden) stage.actor(tex, ms, light, update);
    },
};
