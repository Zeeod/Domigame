/** "Proposer de supprimer": the players of a room decide together about a voice recorded by one of them */
export interface VotedVoice { id: string; cardId: string; name: string; by: string }
export interface VoiceVoteView {
    voice: VotedVoice; requesterId: string;
    /** Who has a say (the players there when it was asked), and who answered: not what */
    voters: string[]; answered: string[];
    yes: number; no: number; /** How many "yes" remove it: more than half */ needed: number;
    /** Milliseconds left */ left: number;
    result?: 'removed' | 'kept';
}
export const VOTE_MS = 60_000;
