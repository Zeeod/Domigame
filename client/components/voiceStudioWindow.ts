/** Opens the studio of the voices (VoiceStudio.tsx) from anywhere: it stays open when the card seen big goes away */
interface Asked { n: number; cardId: string; voiceId?: string; /** On the voices of the player */ list?: boolean }
let now: Asked | null = null, n = 0;
const listeners = new Set<() => void>();
const set = (a: Asked | null) => { now = a; listeners.forEach(l => l()); };
export const asked = () => now;
export const onStudio = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const openStudio = (cardId: string, voiceId?: string, list?: boolean) => set({ n: ++n, cardId, voiceId, list });
export const closeStudio = () => set(null);
