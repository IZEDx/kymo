/** GLSL declarations matching {@link monotoneTangent} and {@link monotoneCubic}. */
export declare const CURVE_GLSL = "\n\tfloat monotoneTangent(float dPrev, float dNext) {\n\t\tif (dPrev * dNext <= 0.0) return 0.0;\n\t\treturn 2.0 * dPrev * dNext / (dPrev + dNext);\n\t}\n\n\tfloat monotoneCubic(float yPrev, float y0, float y1, float yNext, float s) {\n\t\tfloat d0 = y1 - y0;\n\t\tfloat m0 = monotoneTangent(y0 - yPrev, d0);\n\t\tfloat m1 = monotoneTangent(d0, yNext - y1);\n\t\tif (abs(d0) > 1e-6) {\n\t\t\tfloat alpha = m0 / d0;\n\t\t\tfloat beta = m1 / d0;\n\t\t\tfloat norm = alpha * alpha + beta * beta;\n\t\t\tif (norm > 9.0) {\n\t\t\t\tfloat scale = 3.0 / sqrt(norm);\n\t\t\t\tm0 = scale * alpha * d0;\n\t\t\t\tm1 = scale * beta * d0;\n\t\t\t}\n\t\t}\n\t\tfloat s2 = s * s;\n\t\tfloat s3 = s2 * s;\n\t\treturn (2.0 * s3 - 3.0 * s2 + 1.0) * y0 + (s3 - 2.0 * s2 + s) * m0\n\t\t\t+ (-2.0 * s3 + 3.0 * s2) * y1 + (s3 - s2) * m1;\n\t}\n";
/**
 * Monotone Hermite tangent from the left/right secants: harmonic mean when both secants share a sign, otherwise
 * `0` (local extremum or flat run). Non-finite inputs return `0`.
 */
export declare function monotoneTangent(dPrev: number, dNext: number): number;
/**
 * Evaluate one Fritsch-Carlson limited cubic Hermite interval at local fraction `s` (`0..1`) from four consecutive
 * values (`yPrev`, `y0`, `y1`, `yNext`). Returns `y0` at `s = 0` and `y1` at `s = 1`; the result never leaves
 * `[min(y0, y1), max(y0, y1)]` because tangents are zero at sign changes/flat runs and limited to the monotonicity
 * region. Non-finite values are treated as `0`, and `s` is clamped to `0..1`.
 */
export declare function monotoneCubic(yPrev: number, y0: number, y1: number, yNext: number, s: number): number;
/**
 * Sample a 1D value sequence with uniform knots at `i / (count - 1)` using monotone cubic Hermite smoothing.
 * `x` is clamped to `0..1`; `count === 0` returns `0`, `count === 1` returns the single (sanitized) value, and
 * endpoints/two-point sequences use clamped neighbor duplicates (zero end tangents). Non-finite entries become `0`.
 */
export declare function sampleMonotoneCubic(values: ArrayLike<number>, x: number): number;
/**
 * Sample a stereo pair of sequences and blend them by `sideMix` (`0` left, `1` right, `0.5` midpoint). Each channel
 * is smoothed independently before mixing, matching the radial shader's smooth channel curves across the seam.
 */
export declare function sampleMonotoneCubicPair(left: ArrayLike<number>, right: ArrayLike<number>, x: number, sideMix: number): number;
