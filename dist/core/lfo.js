// Tempo-synced LFO signal helpers: rate/shape option constants, tolerant param resolution and deterministic
// unipolar 0..1 waveform evaluation from pre-analysis BPM/offset and the analyzer playhead.
/**
 * Supported `lfo` rate options in cycles per beat: fractions are slower than one cycle per beat and `'2'`/`'4'`/`'8'`
 * are faster. `'1'` is one cycle per beat.
 */
export const LFO_RATES = ['1/8', '1/4', '1/2', '1', '2', '4', '8'];
/** Supported `lfo` waveform shapes, all unipolar `0..1`. */
export const LFO_SHAPES = ['saw-up', 'saw-down', 'triangle', 'square', 'sine', 'random'];
/** Default `lfo` rate (`'1'`, one cycle per beat, matching the retired `beatPhase` saw ramp). */
export const DEFAULT_LFO_RATE = '1';
/** Default `lfo` shape (`'saw-up'`). */
export const DEFAULT_LFO_SHAPE = 'saw-up';
const LFO_RATE_FACTORS = {
    '1/8': 0.125,
    '1/4': 0.25,
    '1/2': 0.5,
    '1': 1,
    '2': 2,
    '4': 4,
    '8': 8
};
/** Cycles-per-beat multiplier for a validated `lfo` rate; unknown runtime values fall back to `1`. */
export function lfoRateFactor(rate) {
    return LFO_RATE_FACTORS[rate] ?? 1;
}
/**
 * Resolve `lfo` params from untrusted input: missing/non-object input and invalid or missing `rate`/`shape` values
 * fall back to `'1'` and `'saw-up'`.
 */
export function resolveLfoSignalParams(input) {
    const raw = typeof input === 'object' && input !== null && !Array.isArray(input)
        ? input
        : {};
    const rate = typeof raw.rate === 'string' && LFO_RATES.includes(raw.rate)
        ? raw.rate
        : DEFAULT_LFO_RATE;
    const shape = typeof raw.shape === 'string' && LFO_SHAPES.includes(raw.shape)
        ? raw.shape
        : DEFAULT_LFO_SHAPE;
    return { rate, shape };
}
/**
 * Deterministic `0..1` value for an integer cycle index, computed with a fixed 32-bit integer hash (no
 * `Math.random`, no mutable state). Negative and large cycle indices are hashed deterministically.
 */
export function lfoHashCycle(cycle) {
    const k = Math.floor(Number.isFinite(cycle) ? cycle : 0);
    const low = k | 0;
    const high = Math.floor(k / 4294967296) | 0;
    let h = Math.imul(low ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(high ^ 0x7f4a7c15, 0xc2b2ae35);
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
}
/**
 * Evaluate a unipolar `0..1` LFO shape at a possibly fractional `cycles` position. `random` interpolates
 * `lfoHashCycle(floor(cycles))` toward `lfoHashCycle(floor(cycles) + 1)` by the fractional phase, so it is
 * continuous across cycle boundaries.
 */
export function lfoShapeValue(shape, cycles) {
    const safeCycles = Number.isFinite(cycles) ? cycles : 0;
    const cycle = Math.floor(safeCycles);
    const phase = safeCycles - cycle;
    switch (shape) {
        case 'saw-down':
            return 1 - phase;
        case 'triangle':
            return phase < 0.5 ? phase * 2 : 2 - phase * 2;
        case 'square':
            return phase < 0.5 ? 1 : 0;
        case 'sine':
            return 0.5 - 0.5 * Math.cos(2 * Math.PI * phase);
        case 'random': {
            const from = lfoHashCycle(cycle);
            const to = lfoHashCycle(cycle + 1);
            return from + (to - from) * phase;
        }
        case 'saw-up':
        default:
            return phase;
    }
}
/**
 * Evaluate the built-in `lfo` signal: `0` when BPM is non-finite or `<= 0`; otherwise
 * `cycles = ((playhead - offset) / (60 / bpm)) * rate`, phase `cycles - floor(cycles)` and the selected unipolar
 * shape in `0..1`. Invalid/missing params fall back to rate `'1'`, shape `'saw-up'`.
 */
export function computeLfoSignal(params, context) {
    const bpm = Number.isFinite(context.bpm) ? context.bpm : 0;
    if (bpm <= 0)
        return 0;
    const playhead = Number.isFinite(context.playhead) ? context.playhead : 0;
    const offset = Number.isFinite(context.offset) ? context.offset : 0;
    const { rate, shape } = resolveLfoSignalParams(params);
    const interval = 60 / bpm;
    const cycles = ((playhead - offset) / interval) * lfoRateFactor(rate);
    const value = lfoShapeValue(shape, cycles);
    return Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
}
