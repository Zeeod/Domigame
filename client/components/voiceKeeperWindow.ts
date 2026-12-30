/** The voices kept on the server (VoiceKeeper.tsx): opened from the friends' window and from the options of the game, by the owner only */
import { useSyncExternalStore } from 'react';
let state = { owner: false, open: false };
const listeners = new Set<() => void>();
const set = (s: Partial<typeof state>) => { state = { ...state, ...s }; listeners.forEach(l => l()); };
export const useKeeper = () => useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l); }; }, () => state);
export const setOwner = (owner: boolean) => { if (owner !== state.owner) set({ owner, open: false }); };
export const openKeeper = () => set({ open: true });
export const closeKeeper = () => set({ open: false });
