// Pure angular/seam math shared by the radial-spectrum shader and its unit tests.
// The shader keeps the exact same constants and formulas: both stereo halves map bottom -> top, meeting at the top
// and bottom joins. A smooth angular band near those joins blends the left/right channel levels and colour ramps so
// the curve is continuous where the halves meet while stereo separation stays intact away from the seam.

/** Fractional inset of the low end of each half-circle sweep (`t = inset + u * (1 - inset)`). */
export const RADIAL_T_INSET = 0.025;

/**
 * Angular half-width of the seam blend band in half-circle coordinate units (`u` spans `0..1` across each half).
 * The shader and CPU helpers use `smoothstep(0, RADIAL_SEAM_WIDTH, min(u, 1 - u))`.
 */
export const RADIAL_SEAM_WIDTH = 0.05;

/** Fraction of each radial bar band left empty as an angular gap (18%). */
export const RADIAL_BAR_GAP = 0.18;

const HALF_PI = Math.PI / 2;
const PI = Math.PI;
const TAU = Math.PI * 2;

/**
 * Normalized half-circle coordinate for an `atan2(y, x)` angle in `[-PI, PI]`: `0` at the bottom join, `0.5` at
 * the outer side of the half and `1` at the top join, on both the right (`x >= 0`) and left (`x < 0`) halves.
 * Non-finite angles deterministically return `0`.
 */
export function radialHalfCoordinate(angle: number, rightHalf: boolean): number {
	if (!Number.isFinite(angle)) return 0;
	let u: number;
	if (rightHalf) {
		u = (angle + HALF_PI) / PI;
	} else {
		const a = angle > 0 ? angle - TAU : angle;
		u = (-HALF_PI - a) / PI;
	}
	return Math.min(1, Math.max(0, u));
}

/**
 * Remap a raw half-circle coordinate `u` into the layer's band coordinate: apply the bottom inset and optionally
 * mirror (`1 - t`). Non-finite or out-of-range `u` clamps deterministically into `0..1` first.
 */
export function radialBandCoordinate(u: number, mirror: boolean): number {
	const clamped = Number.isFinite(u) ? Math.min(1, Math.max(0, u)) : 0;
	const t = RADIAL_T_INSET + clamped * (1 - RADIAL_T_INSET);
	return mirror ? 1 - t : t;
}

/**
 * Seam blend weight for raw half-circle coordinate `u`: `0` at the top/bottom joins (`u = 0` or `1`), rising with a
 * cubic smoothstep to `1` at `width` and beyond. Degenerate `width <= 0` is `0` only at the exact joins and `1`
 * elsewhere; non-finite inputs return `0`.
 */
export function radialSeamWeight(u: number, width: number = RADIAL_SEAM_WIDTH): number {
	const clamped = Number.isFinite(u) ? Math.min(1, Math.max(0, u)) : 0;
	const distance = Math.min(clamped, 1 - clamped);
	const span = Number.isFinite(width) && width > 0 ? width : 0;
	if (span <= 0) return distance > 0 ? 1 : 0;
	const x = Math.min(1, Math.max(0, distance / span));
	return x * x * (3 - 2 * x);
}

/**
 * Right-channel weight for a point: `0.5` at both seam joins (shared midpoint between left and right), approaching
 * `1` on the right half and `0` on the left half outside the seam band.
 */
export function radialSideMix(
	u: number,
	rightHalf: boolean,
	width: number = RADIAL_SEAM_WIDTH
): number {
	const weight = radialSeamWeight(u, width);
	return 0.5 + (rightHalf ? 0.5 : -0.5) * weight;
}

/**
 * Mix a left/right channel value by a side weight (`0` = left, `1` = right, `0.5` = seam average), matching GLSL
 * `mix(left, right, sideMix)`. Non-finite values fall back deterministically (`sideMix` to `0.5`, channels to `0`).
 */
export function radialBlend(left: number, right: number, sideMix: number): number {
	const t = Number.isFinite(sideMix) ? Math.min(1, Math.max(0, sideMix)) : 0.5;
	const l = Number.isFinite(left) ? left : 0;
	const r = Number.isFinite(right) ? right : 0;
	return l + (r - l) * t;
}

/** Resolved radial bar lookup for a band coordinate and band count. */
export type RadialBarSample = {
	/** Clamped zero-based band index used to sample the band centre. */
	index: number;
	/** Fractional position inside the band (`0..1`), used for the angular gap mask. */
	local: number;
	/** Normalized texture coordinate of the sampled band centre. */
	center: number;
};

/**
 * Resolve a radial bar band coordinate `t` against `bandCount` bands, matching the shader: bands floor to at least
 * one, `index` clamps to `0..bands-1` while `local` stays the raw fractional position so the final band edge keeps
 * its angular gap.
 */
export function radialBarSample(t: number, bandCount: number): RadialBarSample {
	const bands = Number.isFinite(bandCount) ? Math.max(1, Math.floor(bandCount)) : 1;
	const clamped = Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : 0;
	const scaled = clamped * bands;
	const rawIndex = Math.floor(scaled);
	const local = scaled - rawIndex;
	const index = Math.min(bands - 1, Math.max(0, rawIndex));
	return { index, local, center: (index + 0.5) / bands };
}

/**
 * Angular bar mask for a fractional band position `local`: `1` inside the bar and `0` inside the centred gap
 * (`gap` fraction of the band, default `RADIAL_BAR_GAP = 0.18`). Matches the shader's
 * `step(abs(local - 0.5), 0.5 - gap * 0.5)`.
 */
export function radialBarMask(local: number, gap: number = RADIAL_BAR_GAP): number {
	const clampedLocal = Number.isFinite(local) ? local : 0;
	const safeGap = Number.isFinite(gap) ? Math.min(1, Math.max(0, gap)) : RADIAL_BAR_GAP;
	return Math.abs(clampedLocal - 0.5) <= 0.5 - safeGap * 0.5 ? 1 : 0;
}

/**
 * Angular offset in radians of a fractional band position `local` (`0..1`, `0.5` = band centre) from the bar's
 * radial centreline in the layer's half-circle sweep; mirrors the shader's band-span math (`PI / (bands * (1 - inset))`
 * per band). Non-finite inputs fall back deterministically.
 */
export function radialBarAngleOffset(
	local: number,
	bandCount: number,
	bandInset: number = RADIAL_T_INSET
): number {
	const bands = Number.isFinite(bandCount) ? Math.max(1, Math.floor(bandCount)) : 1;
	const inset = Number.isFinite(bandInset)
		? Math.min(0.999, Math.max(0, bandInset))
		: RADIAL_T_INSET;
	const clamped = Number.isFinite(local) ? Math.min(1, Math.max(0, local)) : 0;
	return (Math.abs(clamped - 0.5) / (bands * (1 - inset))) * PI;
}

/**
 * Maximum allowed angular half-width in radians for a radial bar inside its band slot after reserving `gap` (default
 * `RADIAL_BAR_GAP = 0.18`) as an angular gap between adjacent bars.
 */
export function radialBarSlotHalfAngle(
	bandCount: number,
	gap: number = RADIAL_BAR_GAP,
	bandInset: number = RADIAL_T_INSET
): number {
	const bands = Number.isFinite(bandCount) ? Math.max(1, Math.floor(bandCount)) : 1;
	const inset = Number.isFinite(bandInset)
		? Math.min(0.999, Math.max(0, bandInset))
		: RADIAL_T_INSET;
	const safeGap = Number.isFinite(gap) ? Math.min(1, Math.max(0, gap)) : RADIAL_BAR_GAP;
	return ((0.5 * (1 - safeGap)) / (bands * (1 - inset))) * PI;
}

/**
 * Perpendicular distance from a radial bar's centreline at normalized radius `r` (`0..0.5`) for band-local position
 * `local` (see {@link radialBarAngleOffset}); matches the shader's `r * sin(delta)` bar width mask.
 */
export function radialBarDistance(
	r: number,
	local: number,
	bandCount: number,
	bandInset: number = RADIAL_T_INSET
): number {
	const radius = Number.isFinite(r) ? Math.max(0, r) : 0;
	const delta = radialBarAngleOffset(local, bandCount, bandInset);
	return radius * Math.sin(Math.min(delta, HALF_PI));
}

/**
 * Effective normalized half-width of a radial bar: the requested stroke half-width
 * (`max(thicknessPx * 0.5, 0.75) / minDim`) capped at the band slot's gap-ready perpendicular half-width
 * (`r * sin(slotHalfAngle)`). Increasing `thicknessPx` widens bars until the 18% angular slot gap is reached; it
 * never closes the gap or overlaps adjacent bands.
 */
export function radialBarHalfWidth(
	r: number,
	thicknessPx: number,
	minDim: number,
	bandCount: number,
	gap: number = RADIAL_BAR_GAP,
	bandInset: number = RADIAL_T_INSET
): number {
	const radius = Number.isFinite(r) ? Math.max(0, r) : 0;
	const thickness = Number.isFinite(thicknessPx) ? Math.max(0, thicknessPx) : 0;
	const dim = Number.isFinite(minDim) ? Math.max(1, minDim) : 1;
	const strokeHalf = Math.max(thickness * 0.5, 0.75) / dim;
	const slotHalf = radialBarSlotHalfAngle(bandCount, gap, bandInset);
	const maxHalf = radius * Math.sin(Math.min(slotHalf, HALF_PI));
	return Math.min(strokeHalf, maxHalf);
}
