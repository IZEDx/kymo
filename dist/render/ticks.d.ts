/** One frequency grid tick on a spectrum scale, positioned by its logarithmic frequency coordinate. */
export type FrequencyTick = {
    /** Tick frequency in Hz. */
    hz: number;
    /** Compact display label from {@link frequencyLabel} (integers below 1 kHz, one-decimal kHz above). */
    label: string;
    /** Normalized horizontal position in `0..1` on the log-frequency axis, matching the analyzer's band mapping. */
    position: number;
    /** Major ticks carry labels and stronger lines; minor ticks are the lighter in-between ladder. */
    major: boolean;
};
/** One dB level grid tick on a spectrum scale, positioned linearly between the dB floor and ceiling. */
export type LevelTick = {
    /** Tick level in dBFS (or dB after weighting), aligned to a multiple of the requested step. */
    db: number;
    /** Plain numeric display label (JavaScript number formatting of `db`). */
    label: string;
    /** Normalized vertical position in `0..1` where `0` is the low floor and `1` is the high ceiling. */
    position: number;
};
/**
 * Compact spectrum-axis frequency label: integers below 1 kHz (rounded), one-decimal kHz values at or above 1 kHz
 * (`1000` → `'1.0k'`). Non-finite or negative input returns an empty string.
 */
export declare function frequencyLabel(hz: number): string;
/**
 * Major/minor frequency ladder across a log-frequency range. Major ticks follow the 1-2-3-4-6 spacing per
 * decade; 5-7-8-9 fill the lighter minor ladder. Positions match mapBands' log mapping of minHz..maxHz. Only ticks
 * inside `minHz..maxHz` are returned in ascending order; invalid, non-positive or inverted ranges (or `minHz <= 0`)
 * return an empty array.
 */
export declare function frequencyTicks(minHz: number, maxHz: number): FrequencyTick[];
/**
 * Evenly spaced dB level ticks at multiples of `step` between floor and ceiling (low to high). The default 6 dB
 * step matches the reference analyzer; positions run 0 at the low floor to 1 at the high ceiling. Ticks are anchored
 * to zero multiples (e.g. `-80, -70, ...`), include range endpoints only when they land on a multiple, and are capped
 * at roughly 2048 iterations. Inverted floor/ceiling are normalized; invalid input or `step <= 0` returns no ticks.
 */
export declare function levelTicks(floorDb: number, ceilingDb: number, step?: number): LevelTick[];
