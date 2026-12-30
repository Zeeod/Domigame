/** The voices recorded by the players: what the page sends and what the server accepts */
export const RECORDING_RATE = 24000;
/** What is said into the microphone, then the whole sound once slowed down, echoing, with noises around it */
export const MAX_RECORDING_MS = 8000;
export const MAX_VOICE_MS = 15000;
/** Everything said for one voice, one recording after the other */
export const MAX_SOURCE_MS = 24000;
export const MAX_CLIPS = 6;
export const MAX_EFFECTS = 4;
export const MAX_VOICE_NAME = 24;
export const MAX_NOISES = 8;

/** One of the voices of the sound: a piece of what was said, who says it, and when. Two may speak at once */
export interface VoiceClip {
    character: string; pitch: number; size: number; speed: number; magic: number;
    /** The piece, in seconds of what was said */ from: number; to: number;
    /** When it is heard, in seconds */ at: number;
    /** 0 to 150 % */ volume: number;
    /** Said backwards */ back?: boolean;
    effects: { id: string; /** 0 to 100 */ force: number }[];
}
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
    noises: { id: string; /** seconds */ at: number; /** 0 to 150 %, 100 when absent */ volume?: number }[];
    /** Several voices, or one with effects: then the character, its settings and "start" above are not used */
    clips?: VoiceClip[];
}
export const PLAIN: VoiceLook = { character: 'naturel', pitch: 0, size: 0, speed: 100, magic: 0, place: 'aucun', ambience: 40, start: 0, noises: [] };

/** Nothing was changed: the sound is the original */
export const isPlain = (l: VoiceLook) => !l.clips?.length && !l.pitch && !l.size && l.speed === 100 && !l.magic && l.place === PLAIN.place && !l.noises.length;

/** What a page sent, with only known fields and possible values; null when it is not a look */
export function cleanLook(x: any): VoiceLook | null {
    if (!x || typeof x !== 'object') return null;
    const n = (v: unknown, min: number, max: number, usual: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v * 100) / 100)) : usual);
    const word = (v: unknown, usual: string) => (typeof v === 'string' && /^[a-z_]{1,20}$/.test(v) ? v : usual);
    const list = (l: unknown, most: number): any[] => (Array.isArray(l) ? l : []).slice(0, most);
    const who = (c: any) => ({ character: word(c.character, PLAIN.character), pitch: n(c.pitch, -12, 12, 0), size: n(c.size, -10, 10, 0), speed: n(c.speed, 60, 150, 100), magic: n(c.magic, 0, 100, 0) });
    const clips: VoiceClip[] = list(x.clips, MAX_CLIPS).filter(c => c && typeof c === 'object').map(c => ({
        ...who(c), from: n(c.from, 0, MAX_SOURCE_MS / 1000, 0), to: n(c.to, 0, MAX_SOURCE_MS / 1000, 0), at: n(c.at, 0, MAX_VOICE_MS / 1000, 0), volume: n(c.volume, 0, 150, 100), ...(c.back === true ? { back: true } : {}),
        effects: list(c.effects, MAX_EFFECTS).map(e => ({ id: word(e?.id, ''), force: n(e?.force, 0, 100, 50) })).filter(e => e.id),
    })).filter(c => c.to - c.from >= 0.05);
    return {
        ...who(x),
        place: word(x.place, PLAIN.place), ambience: n(x.ambience, 0, 100, PLAIN.ambience), start: n(x.start, 0, 3, 0),
        noises: list(x.noises, MAX_NOISES).map(s => ({ id: word(s?.id, ''), at: n(s?.at, 0, MAX_VOICE_MS / 1000, 0), ...(typeof s?.volume === 'number' ? { volume: n(s.volume, 0, 150, 100) } : {}) })).filter(s => s.id),
        ...(clips.length ? { clips } : {}),
    };
}

export interface RecordedVoice {
    id: string; /** The character ("Le pirate"), or the player's name */ name: string; by: string; ms: number;
    /** The player who asks may remove it: theirs, or they own the game */ removable: boolean;
    /** Recorded by the player who asks: they may change it */ own?: boolean; look?: VoiceLook;
}
