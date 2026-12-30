/** The room we are in, for the votes about the voices: a card seen big does not know it */
interface Room { ask: (voiceId: string) => Promise<{ success: boolean; error?: string }> }
let room: Room | null = null;
const listeners = new Set<() => void>();
/** null: alone, or only watching: nothing to vote */
export const setVoteRoom = (r: Room | null) => { room = r; listeners.forEach(l => l()); };
export const voteRoom = () => room;
export const onVoteRoom = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
