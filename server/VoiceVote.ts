/**
 * The vote of a room about one recorded voice: it goes when more than half of the players say so. Those who have a say
 * are the players present when it is asked: nobody wins by waiting for the others to leave. No answer counts as "keep".
 */
import { VOTE_MS, VotedVoice, VoiceVoteView } from '../shared/voiceVote.js';

export class VoiceVote {
    private answers = new Map<string, boolean>();
    private endsAt = Date.now() + VOTE_MS;
    result?: 'removed' | 'kept';
    constructor(readonly voice: VotedVoice, private requesterId: string, private voters: string[]) { this.answers.set(requesterId, true); }

    get needed() { return Math.floor(this.voters.length / 2) + 1; }
    private count(yes: boolean) { return [...this.answers.values()].filter(a => a === yes).length; }

    /** False when this player has no say, or the vote is over; an answer may be changed until then */
    answer(id: string, yes: boolean): boolean {
        if (this.result || !this.voters.includes(id)) return false;
        this.answers.set(id, yes);
        // Decided as soon as the others cannot change it
        if (this.count(true) >= this.needed) this.result = 'removed';
        else if (this.voters.length - this.count(false) < this.needed) this.result = 'kept';
        return true;
    }
    close() { this.result ??= 'kept'; }
    view(): VoiceVoteView {
        return {
            voice: this.voice, requesterId: this.requesterId, voters: this.voters, answered: [...this.answers.keys()],
            yes: this.count(true), no: this.count(false), needed: this.needed, left: Math.max(0, this.endsAt - Date.now()), result: this.result,
        };
    }
}
