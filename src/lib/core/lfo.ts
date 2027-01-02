// Tempo-synced LFO signal helpers: ordered note-length rate table, shape option constants, tolerant param
// resolution and deterministic unipolar 0..1 waveform evaluation from pre-analysis BPM/offset and the analyzer
// playhead.

/**
 * Ordered `lfo` rate table: stored cycles-per-beat value and its note-length label (whole-note fraction). The
 * stored value stays cycles per beat for backward compatibility with persisted reaction configs; the label is the
 * user-facing note length. Note length `L = 1 / (4 * cyclesPerBeat)` and `cyclesPerBeat = 1 / (4 * L)`, so one
 * cycle per beat is a `1/4` note, two cycles per beat is a `1/8` note, half a cycle per beat is a `1/2` note and a
 * quarter cycle per beat is a whole note. Order runs from shortest note length (`1/128`) to longest (`8`).
 */
const LFO_RATE_DEFINITIONS = [
	{ rate: '32', label: '1/128' },
	{ rate: '16', label: '1/64' },
	{ rate: '8', label: '1/32' },
	{ rate: '4', label: '1/16' },
	{ rate: '2', label: '1/8' },
	{ rate: '1', label: '1/4' },
	{ rate: '1/2', label: '1/2' },
	{ rate: '1/4', label: '1' },
	{ rate: '1/8', label: '2' },
	{ rate: '1/16', label: '4' },
	{ rate: '1/32', label: '8' }
] as const;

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
export function lfoNoteLengthToCyclesPerBeat(noteLength: number): number {
	if (typeof noteLength !== 'number' || !Number.isFinite(noteLength) || noteLength <= 0) return 0;
	const cyclesPerBeat = 1 / (4 * noteLength);
	return Number.isFinite(cyclesPerBeat) ? cyclesPerBeat : 0;
}

/** Convert cycles per beat to a whole-note fraction (`1 / (4 * cyclesPerBeat)`); non-positive/non-finite yields `0`. */
export function lfoCyclesPerBeatToNoteLength(cyclesPerBeat: number): number {
	if (typeof cyclesPerBeat !== 'number' || !Number.isFinite(cyclesPerBeat) || cyclesPerBeat <= 0)
		return 0;
	const noteLength = 1 / (4 * cyclesPerBeat);
	return Number.isFinite(noteLength) ? noteLength : 0;
}

function parseRateCyclesPerBeat(rate: string): number {
	const parts = rate.split('/');
	const numerator = Number(parts[0]);
	const denominator = parts.length === 2 ? Number(parts[1]) : 1;
	if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) return 1;
	const value = numerator / denominator;
	return Number.isFinite(value) && value > 0 ? value : 1;
}

/**
 * Ordered `lfo` rate options from shortest to longest note length (`1/128`..`8`), each carrying its stored
 * cycles-per-beat value, note-length label and computed numeric note length/cycles-per-beat. Frozen; the single
 * source of truth for `LfoRate`, validation, UI option lists and label/rate helpers.
 */
export const LFO_RATE_OPTIONS: readonly LfoRateOption[] = Object.freeze(
	LFO_RATE_DEFINITIONS.map(({ rate, label }) => {
		const cyclesPerBeat = parseRateCyclesPerBeat(rate);
		return Object.freeze({
			rate,
			label,
			cyclesPerBeat,
			noteLength: lfoCyclesPerBeatToNoteLength(cyclesPerBeat)
		});
	})
);

/** Ordered stored cycles-per-beat values derived from `LFO_RATE_OPTIONS` (note lengths `1/128`..`8`). */
export const LFO_RATES: readonly LfoRate[] = Object.freeze(
	LFO_RATE_OPTIONS.map((option) => option.rate)
);

/** Ordered note-length labels derived from `LFO_RATE_OPTIONS` (`'1/128'`..`'8'`). */
export const LFO_NOTE_LENGTHS: readonly LfoNoteLength[] = Object.freeze(
	LFO_RATE_OPTIONS.map((option) => option.label)
);

const LFO_RATE_OPTION_BY_RATE = new Map<string, LfoRateOption>(
	LFO_RATE_OPTIONS.map((option) => [option.rate, option])
);

/** Look up an `lfo` rate option by its stored cycles-per-beat value; invalid or non-string input returns `undefined`. */
export function getLfoRateOption(rate: unknown): LfoRateOption | undefined {
	return typeof rate === 'string' ? LFO_RATE_OPTION_BY_RATE.get(rate) : undefined;
}

/** Supported `lfo` waveform shapes, all unipolar `0..1`. */
export const LFO_SHAPES = ['saw-up', 'saw-down', 'triangle', 'square', 'sine', 'random'] as const;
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
export const DEFAULT_LFO_RATE: LfoRate = '1';
/** Default `lfo` shape (`'saw-up'`). */
export const DEFAULT_LFO_SHAPE: LfoShape = 'saw-up';

/** Resolved `lfo` params after tolerant runtime fallback for missing or invalid fields. */
export type ResolvedLfoSignalParams = {
	/** Validated rate option. */
	rate: LfoRate;
	/** Validated shape option. */
	shape: LfoShape;
};

/** Note-length label for a stored `lfo` rate; unknown runtime values fall back to the default `1/4` label. */
export function lfoRateLabel(rate: string): LfoNoteLength {
	return (getLfoRateOption(rate) ?? getLfoRateOption(DEFAULT_LFO_RATE))!.label;
}

/** Cycles-per-beat multiplier for a validated `lfo` rate; unknown runtime values fall back to `1`. */
export function lfoRateFactor(rate: LfoRate): number {
	return getLfoRateOption(rate)?.cyclesPerBeat ?? 1;
}

/**
 * Resolve `lfo` params from untrusted input: missing/non-object input and invalid or missing `rate`/`shape` values
 * fall back to `'1'` and `'saw-up'`.
 */
export function resolveLfoSignalParams(input: unknown): ResolvedLfoSignalParams {
	const raw =
		typeof input === 'object' && input !== null && !Array.isArray(input)
			? (input as Record<string, unknown>)
			: {};
	const rate = getLfoRateOption(raw.rate)?.rate ?? DEFAULT_LFO_RATE;
	const shape =
		typeof raw.shape === 'string' && (LFO_SHAPES as readonly string[]).includes(raw.shape)
			? (raw.shape as LfoShape)
			: DEFAULT_LFO_SHAPE;
	return { rate, shape };
}

/**
 * Deterministic `0..1` value for an integer cycle index, computed with a fixed 32-bit integer hash (no
 * `Math.random`, no mutable state). Negative and large cycle indices are hashed deterministically.
 */
export function lfoHashCycle(cycle: number): number {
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
export function lfoShapeValue(shape: LfoShape, cycles: number): number {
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
export function computeLfoSignal(params: unknown, context: LfoContext): number {
	const bpm = Number.isFinite(context.bpm) ? context.bpm : 0;
	if (bpm <= 0) return 0;
	const playhead = Number.isFinite(context.playhead) ? context.playhead : 0;
	const offset = Number.isFinite(context.offset) ? context.offset : 0;
	const { rate, shape } = resolveLfoSignalParams(params);
	const interval = 60 / bpm;
	const cycles = ((playhead - offset) / interval) * lfoRateFactor(rate);
	const value = lfoShapeValue(shape, cycles);
	return Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
}
