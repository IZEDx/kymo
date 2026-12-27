// Continuous peak-envelope resampling for the lookahead waveform. Source buckets are treated as envelope
// samples at bucket centers so scrolling the window moves every output column continuously instead of snapping
// to the next source bucket. Edges fade to zero over the half-bucket boundary to keep pre-roll and end transitions
// continuous as well. Pure and allocation-free so it can run every frame and be tested without WebGL.

/** Number of output envelope columns (and peak texture width) used by the lookahead waveform. */
export const PEAK_BUCKETS = 1024;

/**
 * A pre-analysis peak tier reduced to parallel min/max envelope arrays plus their bucket rate. `min` and `max` are
 * aligned per bucket (typically within `-1..1`, `min <= max`); mismatched lengths use the shorter length and
 * non-finite values are sanitized when resampled.
 */
export type PeakEnvelopeSource = {
	/** Peak buckets per second (e.g. a 128 Hz tier has ~7.8 ms buckets); non-positive/non-finite yields an empty window. */
	peaksPerSecond: number;
	/** Per-bucket minimum sample value; bucket `i` is centered at `(i + 0.5) / peaksPerSecond` seconds. */
	min: ArrayLike<number>;
	/** Per-bucket maximum sample value aligned with `min`. */
	max: ArrayLike<number>;
};

function clampUnit(value: number): number {
	if (!Number.isFinite(value)) return 0;
	if (value > 1) return 1;
	if (value < -1) return -1;
	return value === 0 ? 0 : value;
}

function resetWindow(out: Float32Array, columns: number): void {
	for (let i = 0; i < columns; i += 1) {
		const base = i * 4;
		out[base] = 0;
		out[base + 1] = 0;
		out[base + 2] = 0;
		out[base + 3] = 1;
	}
}

/**
 * Fill `out` (RGBA floats per column: min, max, 0, 1) with the peak envelope over `[startTime, endTime]`.
 * Uses linear interpolation between neighboring source bucket centers, clamped to [-1, 1] with non-finite values
 * replaced by zero. Empty or invalid tiers produce an all-zero window with alpha 1. Columns are centered at
 * `start + ((i + 0.5) / width) * span`; times before 0 or after the track end stay zero, while the first and last
 * half-bucket fade linearly toward the adjacent bucket center so edges are continuous. `columns` defaults to
 * `floor(out.length / 4)` and is clamped to the available output capacity and at least zero.
 */
export function fillPeakWindow(
	tier: PeakEnvelopeSource | null | undefined,
	startTime: number,
	endTime: number,
	out: Float32Array,
	columns = Math.floor(out.length / 4)
): void {
	const width = Math.max(0, Math.min(Math.floor(columns), Math.floor(out.length / 4)));
	if (width === 0) return;
	resetWindow(out, width);

	if (!tier || !(tier.peaksPerSecond > 0) || !Number.isFinite(tier.peaksPerSecond)) return;
	const count = Math.min(tier.min.length, tier.max.length);
	if (count <= 0) return;

	const safeStart = Number.isFinite(startTime) ? startTime : 0;
	const safeEnd = Number.isFinite(endTime) ? endTime : safeStart + 1e-6;
	const span = Math.max(1e-6, safeEnd - safeStart);
	const pps = tier.peaksPerSecond;
	const bucketTime = 1 / pps;
	const halfBucket = bucketTime * 0.5;
	const totalTime = count * bucketTime;
	const minValues = tier.min;
	const maxValues = tier.max;

	for (let i = 0; i < width; i += 1) {
		const t = safeStart + ((i + 0.5) / width) * span;
		if (!(t > 0) || t >= totalTime) continue;

		let lo: number;
		let hi: number;
		if (t < halfBucket) {
			// Fade in from zero at t = 0 to bucket 0 at its center.
			const f = t / halfBucket;
			lo = minValues[0] * f;
			hi = maxValues[0] * f;
		} else if (t >= totalTime - halfBucket) {
			// Fade out from the last bucket center to zero at the track end.
			const f = (totalTime - t) / halfBucket;
			lo = minValues[count - 1] * f;
			hi = maxValues[count - 1] * f;
		} else {
			const position = t * pps - 0.5;
			const lower = Math.floor(position);
			const f = position - lower;
			const upper = lower + 1 < count ? lower + 1 : lower;
			const minLower = clampUnit(minValues[lower]);
			const minUpper = clampUnit(minValues[upper]);
			const maxLower = clampUnit(maxValues[lower]);
			const maxUpper = clampUnit(maxValues[upper]);
			lo = minLower + (minUpper - minLower) * f;
			hi = maxLower + (maxUpper - maxLower) * f;
		}

		const base = i * 4;
		out[base] = clampUnit(lo);
		out[base + 1] = clampUnit(hi);
		out[base + 2] = 0;
		out[base + 3] = 1;
	}
}
