/** All the voices on the server, for the owner of the game: what they weigh, and which ones to remove */
export interface ShelfVoice {
    /** "j12ab…" for a voice of a player, "witch/novice" for one that came with the game */ key: string;
    id: string; cardId: string; name: string; ms: number; bytes: number; hearts: number;
    /** Recorded by a player */ by?: string; at?: number;
}
export interface VoiceShelfView { voices: ShelfVoice[]; /** What is left on the disk of the server, in bytes */ free: number | null }
