/** "Créer une voix": the player speaks, listens, starts again or shares it with everybody */
import React, { useEffect, useRef, useState } from 'react';
import { sendRecording } from '../fx/voices';
import { soundManager } from '../managers/SoundManager';
import { MAX_RECORDING_MS, MAX_VOICE_NAME, RECORDING_RATE } from '../../shared/voiceRecording';
import { micError, record, Recorder, toWav } from '../utils/recording';

type Step = 'idle' | 'asking' | 'recording' | 'working' | 'ready' | 'sending';

export const VoiceRecorder: React.FC<{ cardId: string }> = ({ cardId }) => {
    const [step, setStep] = useState<Step>('idle');
    const [sound, setSound] = useState<Float32Array<ArrayBuffer> | null>(null);
    const [name, setName] = useState('');
    const [note, setNote] = useState('');
    const [left, setLeft] = useState(MAX_RECORDING_MS / 1000);
    const mic = useRef<Recorder | null>(null), gone = useRef(false), meter = useRef<HTMLElement>(null);

    // The card is closed: the microphone too
    useEffect(() => {
        gone.current = false;
        return () => { gone.current = true; mic.current?.cancel(); mic.current = null; soundManager.silence(false); };
    }, []);

    const listen = (s: Float32Array<ArrayBuffer>) => setNote(soundManager.tryVoice(s, RECORDING_RATE) ? '' : 'Le son des voix est coupé dans vos options.');
    const start = async () => {
        setStep('asking'); setNote(''); setSound(null);
        soundManager.silence(true);
        try {
            const m = await record();
            if (gone.current) { m.cancel(); return; }
            mic.current = m;
            setLeft(MAX_RECORDING_MS / 1000);
            setStep('recording');
        } catch (e) {
            soundManager.silence(false);
            if (!gone.current) { setNote(micError(e)); setStep('idle'); }
        }
    };
    const stop = async () => {
        const m = mic.current;
        if (!m) return;
        mic.current = null;
        setStep('working');
        const s = await m.stop().catch(() => null);
        soundManager.silence(false);
        if (gone.current) return;
        if (!s) { setNote('Je n’ai rien entendu. Parlez plus près du micro.'); setStep('idle'); return; }
        setSound(s); setStep('ready'); listen(s);
    };
    useEffect(() => {
        if (step !== 'recording') return;
        const t0 = Date.now();
        const t = setInterval(() => {
            const ms = Date.now() - t0;
            if (meter.current && mic.current) meter.current.style.transform = `scaleX(${mic.current.level().toFixed(2)})`;
            setLeft(Math.max(0, Math.ceil((MAX_RECORDING_MS - ms) / 1000)));
            if (ms >= MAX_RECORDING_MS) stop();
        }, 60);
        return () => clearInterval(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [step]);

    const send = async () => {
        if (!sound) return;
        setStep('sending'); setNote('');
        try {
            await sendRecording(cardId, name, toWav(sound));
            if (gone.current) return;
            setSound(null); setName(''); setStep('idle'); setNote('C’est en ligne : tout le monde l’a.');
        } catch (e: any) { if (!gone.current) { setNote(e.message); setStep('ready'); } }
    };

    return (
        <div className="voice-recorder">
            {(step === 'idle' || step === 'asking') && <button type="button" className="voice-record" disabled={step === 'asking'} onClick={start}><i aria-hidden="true" />{step === 'asking' ? 'Autorisez le micro…' : 'Créer une voix'}</button>}
            {(step === 'recording' || step === 'working') && (
                <button type="button" className="voice-record on" disabled={step === 'working'} onClick={stop}>
                    <i aria-hidden="true" />{step === 'working' ? 'Un instant…' : `Parlez… ${left} s · Terminer`}
                    <b className="voice-meter" ref={meter} aria-hidden="true" />
                </button>
            )}
            {(step === 'ready' || step === 'sending') && sound && (
                <form onSubmit={e => { e.preventDefault(); send(); }}>
                    <input value={name} maxLength={MAX_VOICE_NAME} placeholder="Nom du personnage (facultatif)" aria-label="Nom de la voix" onChange={e => setName(e.target.value)} />
                    <div className="voice-choices">
                        <button type="button" onClick={() => listen(sound)}>▶ Écouter</button>
                        <button type="button" disabled={step === 'sending'} onClick={start}>Refaire</button>
                        <button type="submit" className="send" disabled={step === 'sending'}>{step === 'sending' ? 'Envoi…' : 'Partager'}</button>
                    </div>
                </form>
            )}
            {note && <p role="status">{note}</p>}
        </div>
    );
};
