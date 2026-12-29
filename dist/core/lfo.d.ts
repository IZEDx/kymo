/**
 * Supported `lfo` rate options in cycles per beat: fractions are slower than one cycle per beat and `'2'`/`'4'`/`'8'`
 * are faster. `'1'` is one cycle per beat.
 */
export declare const LFO_RATES: readonly ["1/8", "1/4", "1/2", "1", "2", "4", "8"];
/** One `lfo` rate option: cycles per beat. */
export type LfoRate = (typeof LFO_RATES)[number];
/** Supported `lfo` waveform shapes, all unipolar `0..1`. */
export declare const LFO_SHAPES: readonly ["saw-up", "saw-down", "triangle", "square", "sine", "random"];
/** One `lfo` waveform shape. */
export type LfoShape = (typeof LFO_SHAPES)[number];
/** Optional parameters for the built-in `lfo` signal; omitted or invalid fields fall back to the defaults. */
export type LfoSignalParams = {
    /** Tempo-synced rate in cycles per beat; defaults to `'1'`. */
    rate?: LfoRate;
    /** Waveform shape; defaults to `'saw-up'`. */
    shape?: LfoShape;
};
/** Default `lfo` rate (`'1'`, one cycle per beat, matching the retired `beatPhase` saw ramp). */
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
 * `cycles = ((playhead - offset) / (60 / bpm)) * rate`, phase `cycles - floor(cycles)` and the selected unipolar
 * shape in `0..1`. Invalid/missing params fall back to rate `'1'`, shape `'saw-up'`.
 */
export declare function computeLfoSignal(params: unknown, context: LfoContext): number;
