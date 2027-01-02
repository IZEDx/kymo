/**
 * Ordered `lfo` rate table: stored cycles-per-beat value and its note-length label (whole-note fraction). The
 * stored value stays cycles per beat for backward compatibility with persisted reaction configs; the label is the
 * user-facing note length. Note length `L = 1 / (4 * cyclesPerBeat)` and `cyclesPerBeat = 1 / (4 * L)`, so one
 * cycle per beat is a `1/4` note, two cycles per beat is a `1/8` note, half a cycle per beat is a `1/2` note and a
 * quarter cycle per beat is a whole note. Order runs from shortest note length (`1/128`) to longest (`8`).
 */
declare const LFO_RATE_DEFINITIONS: readonly [{
    readonly rate: "32";
    readonly label: "1/128";
}, {
    readonly rate: "16";
    readonly label: "1/64";
}, {
    readonly rate: "8";
    readonly label: "1/32";
}, {
    readonly rate: "4";
    readonly label: "1/16";
}, {
    readonly rate: "2";
    readonly label: "1/8";
}, {
    readonly rate: "1";
    readonly label: "1/4";
}, {
    readonly rate: "1/2";
    readonly label: "1/2";
}, {
    readonly rate: "1/4";
    readonly label: "1";
}, {
    readonly rate: "1/8";
    readonly label: "2";
}, {
    readonly rate: "1/16";
    readonly label: "4";
}, {
    readonly rate: "1/32";
    readonly label: "8";
}];
/** One `lfo` rate option: stored cycles-per-beat value. */
export type LfoRate = (typeof LFO_RATE_DEFINITIONS)[number]['rate'];
/** One `lfo` note-length label (whole-note fraction), e.g. `'1/4'` for one beat. */
export type LfoNoteLength = (typeof LFO_RATE_DEFINITIONS)[number]['label'];
/** One entry of the ordered `lfo` rate option table. */
export type LfoRateOption = {
    /** Stored cycles-per-beat value accepted by `lfo.rate` and persisted configs. */
    readonly rate: LfoRate;
    /** User-facing note-length label (`'1/128'`..`'8'`). */
    readonly label: LfoNoteLength;
    /** Numeric cycles per beat (`1 / (4 * noteLength)`). */
    readonly cyclesPerBeat: number;
    /** Computed whole-note fraction (`1 / (4 * cyclesPerBeat)`). */
    readonly noteLength: number;
};
/** Convert a whole-note fraction to cycles per beat (`1 / (4 * noteLength)`); non-positive/non-finite yields `0`. */
export declare function lfoNoteLengthToCyclesPerBeat(noteLength: number): number;
/** Convert cycles per beat to a whole-note fraction (`1 / (4 * cyclesPerBeat)`); non-positive/non-finite yields `0`. */
export declare function lfoCyclesPerBeatToNoteLength(cyclesPerBeat: number): number;
/**
 * Ordered `lfo` rate options from shortest to longest note length (`1/128`..`8`), each carrying its stored
 * cycles-per-beat value, note-length label and computed numeric note length/cycles-per-beat. Frozen; the single
 * source of truth for `LfoRate`, validation, UI option lists and label/rate helpers.
 */
export declare const LFO_RATE_OPTIONS: readonly LfoRateOption[];
/** Ordered stored cycles-per-beat values derived from `LFO_RATE_OPTIONS` (note lengths `1/128`..`8`). */
export declare const LFO_RATES: readonly LfoRate[];
/** Ordered note-length labels derived from `LFO_RATE_OPTIONS` (`'1/128'`..`'8'`). */
export declare const LFO_NOTE_LENGTHS: readonly LfoNoteLength[];
/** Look up an `lfo` rate option by its stored cycles-per-beat value; invalid or non-string input returns `undefined`. */
export declare function getLfoRateOption(rate: unknown): LfoRateOption | undefined;
/** Supported `lfo` waveform shapes, all unipolar `0..1`. */
export declare const LFO_SHAPES: readonly ["saw-up", "saw-down", "triangle", "square", "sine", "random"];
/** One `lfo` waveform shape. */
export type LfoShape = (typeof LFO_SHAPES)[number];
/** Optional parameters for the built-in `lfo` signal; omitted or invalid fields fall back to the defaults. */
export type LfoSignalParams = {
    /** Tempo-synced rate stored in cycles per beat; defaults to `'1'` (a `1/4` note). */
    rate?: LfoRate;
    /** Waveform shape; defaults to `'saw-up'`. */
    shape?: LfoShape;
};
/** Default `lfo` rate (`'1'`, one cycle per beat / `1/4` note, matching the retired `beatPhase` saw ramp). */
export declare const DEFAULT_LFO_RATE: LfoRate;
/** Default `lfo` shape (`'saw-up'`). */
export declare const DEFAULT_LFO_SHAPE: LfoShape;
/** Resolved `lfo` params after tolerant runtime fallback for missing or invalid fields. */
export type ResolvedLfoSignalParams = {
    /** Validated rate option. */
    rate: LfoRate;
    /** Validated shape option. */
    shape: LfoShape;
};
/** Note-length label for a stored `lfo` rate; unknown runtime values fall back to the default `1/4` label. */
export declare function lfoRateLabel(rate: string): LfoNoteLength;
/** Cycles-per-beat multiplier for a validated `lfo` rate; unknown runtime values fall back to `1`. */
export declare function lfoRateFactor(rate: LfoRate): number;
/**
 * Resolve `lfo` params from untrusted input: missing/non-object input and invalid or missing `rate`/`shape` values
 * fall back to `'1'` and `'saw-up'`.
 */
export declare function resolveLfoSignalParams(input: unknown): ResolvedLfoSignalParams;
/**
 * Deterministic `0..1` value for an integer cycle index, computed with a fixed 32-bit integer hash (no
 * `Math.random`, no mutable state). Negative and large cycle indices are hashed deterministically.
 */
export declare function lfoHashCycle(cycle: number): number;
/**
 * Evaluate a unipolar `0..1` LFO shape at a possibly fractional `cycles` position. `random` interpolates
 * `lfoHashCycle(floor(cycles))` toward `lfoHashCycle(floor(cycles) + 1)` by the fractional phase, so it is
 * continuous across cycle boundaries.
 */
export declare function lfoShapeValue(shape: LfoShape, cycles: number): number;
/** Tempo/playhead inputs used to evaluate the `lfo` signal. */
export type LfoContext = {
    /** Current playback position in seconds. */
    playhead: number;
    /** Pre-analysis beat grid offset in seconds. */
    offset: number;
    /** Pre-analysis tempo in BPM; `<= 0` or non-finite returns `0` for every shape. */
    bpm: number;
};
/**
 * Evaluate the built-in `lfo` signal: `0` when BPM is non-finite or `<= 0`; otherwise
 * `cycles = ((playhead - offset) / (60 / bpm)) * cyclesPerBeat`, phase `cycles - floor(cycles)` and the selected
 * unipolar shape in `0..1`. Invalid/missing params fall back to rate `'1'` (`1/4` note), shape `'saw-up'`.
 */
export declare function computeLfoSignal(params: unknown, context: LfoContext): number;
export {};
