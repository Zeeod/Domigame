/** The end of the game coming closer, told once at each step. Pure: compares two snapshots of the Supply */
type Piles = Record<string, { count: number }>;

const emptied = (s: Piles) => Object.values(s).filter(p => p.count === 0).length;
const BIG = [['province', 'Province'], ['colony', 'Colonie']] as const;

/** Three or fewer Provinces (or Colonies) left, or two empty piles */
export const isFinale = (s: Piles): boolean => BIG.some(([id]) => s[id] && s[id].count <= 3) || emptied(s) >= 2;

/**
 * How close the end is, from what everybody can see: 0 as long as nothing shows it, 1 when it may come at this turn.
 * The Provinces (or Colonies) count from the moment 60 % are left; the empty piles from the first one.
 */
export function suspenseOf(s: Piles, players: number): number {
    const full = players <= 2 ? 8 : players >= 5 ? 15 : 12, limit = players >= 5 ? 4 : 3;
    const big = Math.max(0, ...BIG.filter(([id]) => s[id]).map(([id]) => (full * 0.6 - s[id].count) / (full * 0.6 - 1)));
    const piles = [0, 0.3, 0.85][Math.max(0, emptied(s) - (limit - 3))] ?? 1;
    return Math.min(1, Math.max(big, piles));
}

export function endMoment(before: Piles, now: Piles): string | null {
    for (const [id, name] of BIG) {
        const n = now[id]?.count, was = before[id]?.count;
        if (n === undefined || was === undefined || n >= was || n > 3 || n === 0) continue;
        return n === 1 ? `Dernière ${name} !` : `Plus que ${n} ${name}s !`;
    }
    const n = emptied(now);
    return n === 2 && emptied(before) < 2 ? 'Deux piles vides : encore une et c’est fini !' : null;
}
