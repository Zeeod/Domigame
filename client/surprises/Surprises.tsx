/**
 * The surprises of the interface (flags, roses, letters…), the word said when one is found, and the notebook.
 * Clicks are only listened to, never taken: whatever is useful on the board keeps working the same.
 */
import React, { useEffect, useRef, useState } from 'react';
import { fx, rand } from '../fx/fx';
import { soundManager } from '../managers/SoundManager';
import { Modal } from '../components/Souvenirs';
import { usePreference } from '../utils/preferences';
import * as betes from './betes';
import { ornamentAt } from './ornements';
import { find, NAMES, onFound, SURPRISES, useFound } from './carnet';
import './Surprises.css';

const USEFUL = 'button, a, input, select, textarea, label, [role="button"], [data-card-id], [data-instance-id], .card-frame, .options-panel, .draggable-window, [class*="modal"], [class*="overlay"]';
const FORMULA = 'dominion';
const LEAVES = [0x58b57e, 0x43a070, 0x83c98b];
const PETALS = [0xea5b74, 0xfbeed2, 0xf4b942];

/** Again from the start, even when it is still moving */
const move = (el: Element, frames: Keyframe[], ms: number, delay = 0) => {
    el.getAnimations().filter(a => a.id === 'surprise').forEach(a => a.cancel());
    el.animate(frames, { duration: ms, delay, easing: 'ease-out', id: 'surprise' });
};
const scatter = (x: number, y: number, n: number, colors: number[], size: [number, number]) => fx.emit('leaf', n, i => ({
    x, y, vx: rand(-90, 90), vy: rand(-110, 10), ay: 95, drag: 1.1, life: rand(1300, 2300), size: rand(...size), color: colors[i % colors.length], rotation: rand(0, 6), spin: rand(-2, 2), flip: rand(0.4, 1),
}));

export const Surprises: React.FC = () => {
    const still = usePreference('animations') === 'off';
    const layer = useRef<HTMLDivElement>(null);
    const [note, setNote] = useState<{ id: string } | null>(null);

    useEffect(() => {
        let timer: ReturnType<typeof setTimeout>;
        const off = onFound(id => {
            if (!id) return;
            void soundManager.playNamed('fx_orb', 0.12);
            setNote({ id });
            clearTimeout(timer);
            timer = setTimeout(() => setNote(null), 3600);
        });
        return () => { off(); clearTimeout(timer); };
    }, []);

    useEffect(() => {
        if (still) return;
        const colours = new Set<string>();
        let roses = 0, letters = 0, shields = 0, banners = 0, typed = '', snailUntil = 0;
        const flags = () => [...document.querySelectorAll('.lianes .fanion')];
        const wave = () => flags().forEach((f, i) => move(f, [{ transform: 'none' }, { transform: 'translateY(-9px) rotate(14deg)' }, { transform: 'translateY(3px) rotate(-8deg)' }, { transform: 'none' }], 620, i * 34));

        const onClick = (e: MouseEvent) => {
            const t = e.target, { clientX: x, clientY: y } = e;
            if (!(t instanceof Element) || !t.closest('.board-layout') || t.closest(USEFUL)) return;
            const here = () => betes.spot(layer.current!, x, y);

            const letter = t.closest('.lettrine');
            if (letter) {
                move(letter, [{ transform: 'perspective(160px) rotateY(0)' }, { transform: 'perspective(160px) rotateY(180deg)', filter: 'hue-rotate(120deg)' }, { transform: 'perspective(160px) rotateY(360deg)' }], 900);
                soundManager.playWorld('scholar', 0.2);
                find('lettrine');
                if (++letters % 3 === 0 && performance.now() > snailUntil) {
                    snailUntil = performance.now() + 15_000;
                    const panel = letter.closest('.layout-col-right') ?? letter, r = letter.getBoundingClientRect(), p = panel.getBoundingClientRect();
                    const from = betes.spot(layer.current!, p.left + 14, r.bottom + 1), to = betes.spot(layer.current!, p.right - 24, r.bottom);
                    betes.snail(from, to.x - from.x);
                    find('escargot');
                }
                return;
            }
            const header = t.closest('.log-view-header');
            if (header && x > header.getBoundingClientRect().left + header.getBoundingClientRect().width / 2) {
                betes.butterfly(here(), ['#3f8fe0', '#ffe08a']);
                find('papillon');
                return;
            }
            const purse = t.closest('.res-group.coins');
            if (purse) {
                const n = Math.min(12, 3 + (parseInt(purse.textContent || '', 10) || 0));
                fx.emit('coin', n, i => ({ x: x + rand(-8, 8), y, vx: rand(-110, 110), vy: rand(-340, -210), ay: 900, wait: i * 30, life: 760, size: rand(16, 24), color: 0xffd45e, flip: rand(1.4, 2.6) }));
                soundManager.play('coins', 0.3);
                find('bourse');
                return;
            }

            const ornament = ornamentAt(x, y), is = (kind: string) => (ornament?.kind === kind ? ornament.el : null);
            const ribbon = is('ribbon');
            if (ribbon) {
                move(ribbon, [{ transform: 'none' }, { transform: 'scaleX(1.16) scaleY(.9)' }, { transform: 'scaleX(.94) scaleY(1.05)' }, { transform: 'none' }], 480);
                soundManager.play('fx_whoosh', 0.15);
                find('ruban');
                return;
            }
            const flag = is('flag');
            if (flag) {
                move(flag, [{ transform: 'rotateY(0) rotate(0)' }, { transform: 'rotateY(180deg) rotate(16deg)' }, { transform: 'rotateY(360deg) rotate(-9deg)' }, { transform: 'rotateY(360deg) rotate(0)' }], 800);
                soundManager.play('fx_whoosh', 0.1);
                find('fanion');
                colours.add(flag.getAttribute('data-couleur') ?? '');
                if (colours.size >= 6) { colours.clear(); setTimeout(wave, 350); void soundManager.playNamed('festive', 0.3); find('guirlande'); }
                return;
            }
            const rose = is('rose');
            if (rose) {
                move(rose, [{ transform: 'scale(1)' }, { transform: 'scale(.12) rotate(80deg)', offset: 0.18 }, { transform: 'scale(.12) rotate(80deg)', offset: 0.55 }, { transform: 'scale(1.15) rotate(-8deg)', offset: 0.85 }, { transform: 'scale(1)' }], 2200);
                const petal = PETALS[[...rose.parentElement!.parentElement!.children].indexOf(rose.parentElement!) % 3] ?? PETALS[0];
                scatter(x, y, 11, [petal, petal, 0xffffff], [8, 14]);
                find('rose');
                if (++roses % 5 === 0) { betes.bee(here()); find('abeille'); }
                return;
            }
            const banner = is('banner');
            if (banner) {
                const k = ++banners % 2 ? 1 : -1;
                move(banner, [{ transform: 'none' }, { transform: `rotate(${13 * k}deg) skewX(${6 * k}deg)` }, { transform: `rotate(${-9 * k}deg) skewX(${-4 * k}deg)` }, { transform: `rotate(${5 * k}deg)` }, { transform: `rotate(${-2 * k}deg)` }, { transform: 'none' }], 1900);
                soundManager.play('fx_whoosh', 0.2);
                find('etendard');
                return;
            }
            const arms = is('arms');
            if (arms) {
                const big = ++shields % 3 === 0;
                soundManager.playWorld('steel', big ? 0.45 : 0.25);
                fx.emit('spark', big ? 34 : 10, () => ({ x, y, vx: rand(-320, 320), vy: rand(-320, 160), ay: 500, drag: 1, life: rand(300, 750), size: rand(8, 18), sizeEnd: 2, color: 0xffe6a8, follow: true, light: true }));
                move(arms, big ? [{ transform: 'none' }, { transform: 'scale(1.18) rotate(-7deg)' }, { transform: 'scale(.95) rotate(5deg)' }, { transform: 'none' }] : [{ transform: 'none' }, { transform: 'scale(.94)' }, { transform: 'none' }], big ? 620 : 240);
                if (big) find('duel');
                return;
            }
            if (is('vine')) {
                scatter(x, y, 7, LEAVES, [11, 20]);
                soundManager.playWorld('nature', 0.12);
                find('feuillage');
            }
        };
        const onKey = (e: KeyboardEvent) => {
            const t = e.target;
            if (t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
            if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return;
            typed = (typed + e.key.toLowerCase()).slice(-FORMULA.length);
            if (typed !== FORMULA) return;
            typed = '';
            soundManager.playWorld('royal', 0.5);
            void soundManager.playNamed('festive', 0.35);
            wave();
            fx.emit('star', 60, i => ({ x: rand(innerWidth * 0.2, innerWidth * 0.8), y: rand(-20, innerHeight * 0.25), vx: rand(-20, 20), vy: rand(60, 170), wait: i * 26, life: rand(1600, 2600), size: rand(9, 20), sizeEnd: 3, color: 0xffd45e, spin: rand(-2, 2), light: true }));
            find('formule');
        };
        document.addEventListener('click', onClick, true);
        document.addEventListener('keydown', onKey);
        return () => { document.removeEventListener('click', onClick, true); document.removeEventListener('keydown', onKey); };
    }, [still]);

    return (
        <>
            <div className="surprises" ref={layer} aria-hidden="true" />
            {note && <div className="surprise-note" key={note.id} role="status"><b>{NAMES[note.id]}</b><small>Une surprise de plus dans votre carnet</small></div>}
        </>
    );
};

const PLACES: Record<keyof typeof SURPRISES, string> = {
    interface: 'Autour de la table', taverne: 'Taverne', forge: 'Forge', bibliotheque: 'Bibliothèque', chateau: 'Château', crypte: 'Crypte', port: 'Port',
    navire: 'Navire', marche: 'Marché', remparts: 'Remparts', campement: 'Campement', foret: 'Forêt', jardin: 'Jardin', village: 'Votre village',
};

/** In the options: those already found. Never how many are left, nor where: they are met by playing */
export const SurprisesRow: React.FC = () => {
    const mine = useFound();
    const [open, setOpen] = useState(false);
    return (
        <div className="options-row surprises-row">
            <span>Carnet des surprises<small>Vos découvertes, au fil des parties.</small></span>
            <button type="button" onClick={() => setOpen(true)}>Ouvrir</button>
            {open && (
                <Modal title="Le carnet des surprises" onClose={() => setOpen(false)}>
                    {!mine.length && <p className="surprise-none">Rien encore. Le royaume vous réserve quelques surprises.</p>}
                    <div className="surprise-book">
                        {(Object.keys(SURPRISES) as (keyof typeof SURPRISES)[]).map(place => {
                            const ids = Object.keys(SURPRISES[place]).filter(id => mine.includes(id));
                            if (!ids.length) return null;
                            return (
                                <section key={place}>
                                    <h4>{PLACES[place]}</h4>
                                    <ul>{ids.map(id => <li key={id}>{NAMES[id]}</li>)}</ul>
                                </section>
                            );
                        })}
                    </div>
                </Modal>
            )}
        </div>
    );
};
