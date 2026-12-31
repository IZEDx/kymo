// Shared monotone cubic (Fritsch-Carlson / PCHIP-style) curve smoothing math for 1D visualizer traces.
// The GLSL snippet and TypeScript helpers use the same formulas so shaders and pure tests stay in lockstep.
// Tangents at interior knots are harmonic means of the adjacent secants (zero at extrema or flat runs) and are
// limited to the Fritsch-Carlson monotonicity region; each Hermite interval therefore stays between its endpoint
// values, preserving every knot/extremum exactly without overshoot.

/** GLSL declarations matching {@link monotoneTangent} and {@link monotoneCubic}. */
export const CURVE_GLSL = /* glsl */ `
	float monotoneTangent(float dPrev, float dNext) {
		if (dPrev * dNext <= 0.0) return 0.0;
		return 2.0 * dPrev * dNext / (dPrev + dNext);
	}

	float monotoneCubic(float yPrev, float y0, float y1, float yNext, float s) {
		float d0 = y1 - y0;
		float m0 = monotoneTangent(y0 - yPrev, d0);
		float m1 = monotoneTangent(d0, yNext - y1);
		if (abs(d0) > 1e-6) {
			float alpha = m0 / d0;
			float beta = m1 / d0;
			float norm = alpha * alpha + beta * beta;
			if (norm > 9.0) {
				float scale = 3.0 / sqrt(norm);
				m0 = scale * alpha * d0;
				m1 = scale * beta * d0;
			}
		}
		float s2 = s * s;
		float s3 = s2 * s;
		return (2.0 * s3 - 3.0 * s2 + 1.0) * y0 + (s3 - 2.0 * s2 + s) * m0
			+ (-2.0 * s3 + 3.0 * s2) * y1 + (s3 - s2) * m1;
	}
`;

function finite(value: number): number {
	return Number.isFinite(value) ? value : 0;
}

/**
 * Monotone Hermite tangent from the left/right secants: harmonic mean when both secants share a sign, otherwise
 * `0` (local extremum or flat run). Non-finite inputs return `0`.
 */
export function monotoneTangent(dPrev: number, dNext: number): number {
	const a = finite(dPrev);
	const b = finite(dNext);
	if (a * b <= 0) return 0;
	return (2 * a * b) / (a + b);
}

/**
 * Evaluate one Fritsch-Carlson limited cubic Hermite interval at local fraction `s` (`0..1`) from four consecutive
 * values (`yPrev`, `y0`, `y1`, `yNext`). Returns `y0` at `s = 0` and `y1` at `s = 1`; the result never leaves
 * `[min(y0, y1), max(y0, y1)]` because tangents are zero at sign changes/flat runs and limited to the monotonicity
 * region. Non-finite values are treated as `0`, and `s` is clamped to `0..1`.
 */
export function monotoneCubic(
	yPrev: number,
	y0: number,
	y1: number,
	yNext: number,
	s: number
): number {
	const p = finite(yPrev);
	const a = finite(y0);
	const b = finite(y1);
	const n = finite(yNext);
	const t = Number.isFinite(s) ? Math.min(1, Math.max(0, s)) : 0;
	const d0 = b - a;
	let m0 = monotoneTangent(a - p, d0);
	let m1 = monotoneTangent(d0, n - b);
	if (Math.abs(d0) > 1e-6) {
		const alpha = m0 / d0;
		const beta = m1 / d0;
		const norm = alpha * alpha + beta * beta;
		if (norm > 9) {
			const scale = 3 / Math.sqrt(norm);
			m0 = scale * alpha * d0;
			m1 = scale * beta * d0;
		}
	}
	const t2 = t * t;
	const t3 = t2 * t;
	return (
		(2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * b + (t3 - t2) * m1
	);
}

/**
 * Sample a 1D value sequence with uniform knots at `i / (count - 1)` using monotone cubic Hermite smoothing.
 * `x` is clamped to `0..1`; `count === 0` returns `0`, `count === 1` returns the single (sanitized) value, and
 * endpoints/two-point sequences use clamped neighbor duplicates (zero end tangents). Non-finite entries become `0`.
 */
export function sampleMonotoneCubic(values: ArrayLike<number>, x: number): number {
	const count = values.length;
	if (count === 0) return 0;
	if (count === 1) return finite(values[0] ?? 0);
	const clampedX = Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0;
	const pos = clampedX * (count - 1);
	const i0 = Math.floor(pos);
	const s = pos - i0;
	const last = count - 1;
	const i1 = Math.min(i0 + 1, last);
	const iPrev = Math.max(i0 - 1, 0);
	const iNext = Math.min(i1 + 1, last);
	return monotoneCubic(
		finite(values[iPrev] ?? 0),
		finite(values[i0] ?? 0),
		finite(values[i1] ?? 0),
		finite(values[iNext] ?? 0),
		s
	);
}

/**
 * Sample a stereo pair of sequences and blend them by `sideMix` (`0` left, `1` right, `0.5` midpoint). Each channel
 * is smoothed independently before mixing, matching the radial shader's smooth channel curves across the seam.
 */
export function sampleMonotoneCubicPair(
	left: ArrayLike<number>,
	right: ArrayLike<number>,
	x: number,
	sideMix: number
): number {
	const t = Number.isFinite(sideMix) ? Math.min(1, Math.max(0, sideMix)) : 0.5;
	const l = sampleMonotoneCubic(left, x);
	const r = sampleMonotoneCubic(right, x);
	return l + (r - l) * t;
}
