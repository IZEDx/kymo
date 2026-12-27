const NOTE_TO_PC = {
    C: 0,
    'C#': 1,
    DB: 1,
    D: 2,
    'D#': 3,
    EB: 3,
    E: 4,
    FB: 4,
    'E#': 5,
    F: 5,
    'F#': 6,
    GB: 6,
    G: 7,
    'G#': 8,
    AB: 8,
    A: 9,
    'A#': 10,
    BB: 10,
    B: 11,
    CB: 11,
    'B#': 0
};
const MAJOR_OPEN_KEY = ['1d', '8d', '3d', '10d', '5d', '12d', '7d', '2d', '9d', '4d', '11d', '6d'];
const MINOR_OPEN_KEY = ['10m', '5m', '12m', '7m', '2m', '9m', '4m', '11m', '6m', '1m', '8m', '3m'];
/**
 * Convert a note name into its pitch class in `0..11` (C = 0, C#/Db = 1, ... B = 11).
 *
 * Accepts case-insensitive natural, sharp and flat names, trims whitespace and understands both `#` and `♯` as
 * well as `b`/`B` and `♭` spellings. Throws `TypeError` for non-string input and `Error` for unknown note names.
 */
export function noteToPitchClass(tonic) {
    if (typeof tonic !== 'string') {
        throw new TypeError(`Invalid tonic note: ${String(tonic)}`);
    }
    const normalized = tonic.trim().toUpperCase().replace('♯', '#').replace('♭', 'B');
    const pc = NOTE_TO_PC[normalized];
    if (pc === undefined) {
        throw new Error(`Invalid tonic note: "${tonic}"`);
    }
    return pc;
}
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
export function openKeyOf(tonic, mode) {
    if (mode !== 'major' && mode !== 'minor') {
        throw new Error(`Invalid key mode: "${String(mode)}" (expected "major" or "minor")`);
    }
    const pc = noteToPitchClass(tonic);
    return mode === 'major' ? MAJOR_OPEN_KEY[pc] : MINOR_OPEN_KEY[pc];
}
