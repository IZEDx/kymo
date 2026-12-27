// Pure axis tick generation for spectrum scale grids; the renderer draws these into a cached CanvasTexture.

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

const MAJOR_MULTIPLIERS = new Set([1, 2, 3, 4, 6]);
const DEFAULT_LEVEL_STEP = 6;
const EPSILON = 1e-9;

function finiteNumber(value: number): boolean {
	return typeof value === 'number' && Number.isFinite(value);
}

function cleanNumber(value: number): number {
	const rounded = Math.round(value * 1e6) / 1e6;
	return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * Compact spectrum-axis frequency label: integers below 1 kHz (rounded), one-decimal kHz values at or above 1 kHz
 * (`1000` → `'1.0k'`). Non-finite or negative input returns an empty string.
 */
export function frequencyLabel(hz: number): string {
	if (!finiteNumber(hz) || hz < 0) return '';
	if (hz < 1000) return `${Math.round(hz)}`;
	return `${(hz / 1000).toFixed(1)}k`;
}

function clamp01(value: number): number {
	return Math.min(1, Math.max(0, value));
}

/**
 * Major/minor frequency ladder across a log-frequency range. Major ticks follow the 1-2-3-4-6 spacing per
 * decade; 5-7-8-9 fill the lighter minor ladder. Positions match mapBands' log mapping of minHz..maxHz. Only ticks
 * inside `minHz..maxHz` are returned in ascending order; invalid, non-positive or inverted ranges (or `minHz <= 0`)
 * return an empty array.
 */
export function frequencyTicks(minHz: number, maxHz: number): FrequencyTick[] {
	if (!finiteNumber(minHz) || !finiteNumber(maxHz) || minHz <= 0 || !(maxHz > minHz)) return [];
	const low = minHz;
	const high = maxHz;
	const logLow = Math.log(low);
	const logSpan = Math.log(high) - logLow;
	if (!(logSpan > 0) || !Number.isFinite(logSpan)) return [];

	const startExponent = Math.floor(Math.log10(low));
	const endExponent = Math.ceil(Math.log10(high));
	const out: FrequencyTick[] = [];
	for (let exponent = startExponent; exponent <= endExponent; exponent += 1) {
		const decade = Math.pow(10, exponent);
		for (let multiplier = 1; multiplier <= 9; multiplier += 1) {
			const hz = cleanNumber(decade * multiplier);
			if (hz < low - EPSILON || hz > high + EPSILON) continue;
			const position = clamp01((Math.log(hz) - logLow) / logSpan);
			const major = MAJOR_MULTIPLIERS.has(multiplier);
			out.push({ hz, label: frequencyLabel(hz), position, major });
		}
	}
	return out;
}

/**
 * Evenly spaced dB level ticks at multiples of `step` between floor and ceiling (low to high). The default 6 dB
 * step matches the reference analyzer; positions run 0 at the low floor to 1 at the high ceiling. Ticks are anchored
 * to zero multiples (e.g. `-80, -70, ...`), include range endpoints only when they land on a multiple, and are capped
 * at roughly 2048 iterations. Inverted floor/ceiling are normalized; invalid input or `step <= 0` returns no ticks.
 */
export function levelTicks(
	floorDb: number,
	ceilingDb: number,
	step: number = DEFAULT_LEVEL_STEP
): LevelTick[] {
	if (!finiteNumber(floorDb) || !finiteNumber(ceilingDb) || !finiteNumber(step) || step <= 0) {
		return [];
	}
	const low = Math.min(floorDb, ceilingDb);
	const high = Math.max(floorDb, ceilingDb);
	const span = high - low;
	if (!(span > 0) || !Number.isFinite(span)) return [];

	const start = Math.ceil(low / step - EPSILON) * step;
	const out: LevelTick[] = [];
	const guard = Math.min(2048, Math.floor(span / step) + 4);
	for (let index = 0; index <= guard; index += 1) {
		const db = cleanNumber(start + index * step);
		if (db > high + EPSILON) break;
		if (db < low - EPSILON) continue;
		out.push({
			db,
			label: `${db}`,
			position: clamp01((db - low) / span)
		});
	}
	return out;
}
