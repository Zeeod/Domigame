/** The hours of the villages: a day of five minutes with a short night, by the clock, so that every player sees the same sky */
const DAY = 210, DUSK = 15, NIGHT = 70, DAWN = 5, ALL = DAY + DUSK + NIGHT + DAWN;
/** 0: the morning; above DARK: the night */
export const DARK = 0.8;
export function villageDay(now = Date.now()): number {
    const s = (now / 1000) % ALL;
    if (s < DAY) return (s / DAY) * 0.72;
    if (s < DAY + DUSK) return 0.72 + ((s - DAY) / DUSK) * 0.16;
    if (s < ALL - DAWN) return 0.95;
    return 0.86 - ((s - (ALL - DAWN)) / DAWN) * 0.17;
}
