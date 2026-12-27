/**
 * Convert a note name into its pitch class in `0..11` (C = 0, C#/Db = 1, ... B = 11).
 *
 * Accepts case-insensitive natural, sharp and flat names, trims whitespace and understands both `#` and `♯` as
 * well as `b`/`B` and `♭` spellings. Throws `TypeError` for non-string input and `Error` for unknown note names.
 */
export declare function noteToPitchClass(tonic: string): number;
/**
 * Map a tonic note and mode onto Open Key notation (for example `C major` -> `1d`, `A minor` -> `1m`).
 *
 * Open Key is the DJ key-label convention used by Native Instruments Traktor and Beatport: circle-of-fifths
 * numbers `1..12` with a `d` (dur/major) or `m` (moll/minor) suffix, where C major is `1d` and A minor is `1m`
 * (relative major/minor keys share a number). It is implemented from the factual pitch-class table (Native
 * Instruments Traktor manual, Open Key notation) without copying any chart or artwork.
 *
 * Notes are normalised by `noteToPitchClass`; the mode must be exactly `'major'` or `'minor'` or the call throws.
 */
export declare function openKeyOf(tonic: string, mode: 'major' | 'minor'): string;
