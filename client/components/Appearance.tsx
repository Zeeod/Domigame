/** Look of the interface and its icons: the same settings on the home screen and in the options of the game */
import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { setPreference, usePreference } from '../utils/preferences';

export const AppearanceSettings: React.FC = () => {
    const theme = usePreference('theme');
    const icons = usePreference('iconSet');
    return (
        <>
            <div className="options-row options-anim options-theme">
                <span>Apparence<small>Habillage de l'interface, modifiable à tout moment.</small></span>
                <div className="options-segmented">
                    {([['classic', 'Classique'], ['medieval', 'Médiévale']] as const).map(([v, label]) => (
                        <button key={v} className={theme === v ? 'active' : ''} aria-pressed={theme === v} onClick={() => setPreference('theme', v)}>{label}</button>
                    ))}
                </div>
            </div>
            <div className="options-row options-anim options-icons">
                <span>Icônes<small>Dessins au trait, objets peints, ou émojis comme avant.</small></span>
                <div className="options-segmented">
                    {([['line', 'Épurées'], ['painted', 'Peintes'], ['simple', 'Émojis']] as const).map(([v, label]) => (
                        <button key={v} className={icons === v ? 'active' : ''} aria-pressed={icons === v} onClick={() => setPreference('iconSet', v)}>{label}</button>
                    ))}
                </div>
            </div>
        </>
    );
};

/** The window opened from the home screen: the change is seen behind it at once */
export const AppearanceModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
    useEffect(() => {
        const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', key);
        return () => window.removeEventListener('keydown', key);
    }, [onClose]);
    return createPortal(
        <div className="appearance-overlay" onClick={onClose}>
            <div className="options-panel" role="dialog" aria-label="Style du jeu" onClick={e => e.stopPropagation()}>
                <div className="options-title">
                    Style du jeu
                    <button className="options-close" onClick={onClose} aria-label="Fermer">✕</button>
                </div>
                <AppearanceSettings />
                <div className="options-hint">Gardé dans ce navigateur. Aussi dans les options pendant une partie.</div>
            </div>
        </div>, document.body);
};
