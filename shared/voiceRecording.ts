/** The voices recorded by the players: what the page sends and what the server accepts */
export const RECORDING_RATE = 24000;
/** What is said into the microphone, then the whole sound once slowed down, echoing, with noises around it */
export const MAX_RECORDING_MS = 8000;
export const MAX_VOICE_MS = 12000;
export const MAX_VOICE_NAME = 24;
export const MAX_NOISES = 6;

/** The settings of the studio (client/fx/voiceStudio.ts): kept with the original, so that a voice can be changed later */
export interface VoiceLook {
    character: string;
    /** Half tones, -12 to 12 */ pitch: number;
    /** Small (-10) to huge (10) body */ size: number;
    /** 60 to 150 % */ speed: number;
    /** Strength of what is special about the character, 0 to 100 */ magic: number;
    place: string;
    /** Loudness of the place, 0 to 100 */ ambience: number;
    /** When the player speaks, in seconds */ start: number;
    noises: { id: string; /** seconds */ at: number }[];
}
export const PLAIN: VoiceLook = { character: 'naturel', pitch: 0, size: 0, speed: 100, magic: 0, place: 'aucun', ambience: 40, start: 0, noises: [] };

/** Nothing was changed: the sound is the original */
export const isPlain = (l: VoiceLook) => !l.pitch && !l.size && l.speed === 100 && !l.magic && l.place === PLAIN.place && !l.noises.length;

/** What a page sent, with only known fields and possible values; null when it is not a look */
export function cleanLook(x: any): VoiceLook | null {
    if (!x || typeof x !== 'object') return null;
    const n = (v: unknown, min: number, max: number, usual: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v * 100) / 100)) : usual);
    const word = (v: unknown, usual: string) => (typeof v === 'string' && /^[a-z_]{1,20}$/.test(v) ? v : usual);
    return {
        character: word(x.character, PLAIN.character), pitch: n(x.pitch, -12, 12, 0), size: n(x.size, -10, 10, 0), speed: n(x.speed, 60, 150, 100), magic: n(x.magic, 0, 100, 0),
        place: word(x.place, PLAIN.place), ambience: n(x.ambience, 0, 100, PLAIN.ambience), start: n(x.start, 0, 3, 0),
        noises: (Array.isArray(x.noises) ? x.noises : []).slice(0, MAX_NOISES).map((s: any) => ({ id: word(s?.id, ''), at: n(s?.at, 0, MAX_VOICE_MS / 1000, 0) })).filter((s: { id: string }) => s.id),
    };
}

export interface RecordedVoice {
    id: string; /** The character ("Le pirate"), or the player's name */ name: string; by: string; ms: number;
    /** The player who asks may remove it: theirs, or they own the game */ removable: boolean;
    /** Recorded by the player who asks: they may change it */ own?: boolean; look?: VoiceLook;
}
