/** The end of the game coming closer, told once at each step. Pure: compares two snapshots of the Supply */
type Piles = Record<string, { count: number }>;

const emptied = (s: Piles) => Object.values(s).filter(p => p.count === 0).length;
const BIG = [['province', 'Province'], ['colony', 'Colonie']] as const;

/** Three or fewer Provinces (or Colonies) left, or two empty piles */
export const isFinale = (s: Piles): boolean => BIG.some(([id]) => s[id] && s[id].count <= 3) || emptied(s) >= 2;

export function endMoment(before: Piles, now: Piles): string | null {
    for (const [id, name] of BIG) {
        const n = now[id]?.count, was = before[id]?.count;
        if (n === undefined || was === undefined || n >= was || n > 3 || n === 0) continue;
        return n === 1 ? `Dernière ${name} !` : `Plus que ${n} ${name}s !`;
    }
    const n = emptied(now);
    return n === 2 && emptied(before) < 2 ? 'Deux piles vides : encore une et c’est fini !' : null;
}
