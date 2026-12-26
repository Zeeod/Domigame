/** The voices recorded by the players: what the page sends and what the server accepts */
export const RECORDING_RATE = 24000;
export const MAX_RECORDING_MS = 8000;
export const MAX_VOICE_NAME = 24;

export interface RecordedVoice { id: string; /** The character ("Le pirate"), or the player's name */ name: string; by: string; ms: number; /** The player who asks may remove it: theirs, or they own the game */ removable: boolean }
