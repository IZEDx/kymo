/** Fractional inset of the low end of each half-circle sweep (`t = inset + u * (1 - inset)`). */
export declare const RADIAL_T_INSET = 0.025;
/**
 * Angular half-width of the seam blend band in half-circle coordinate units (`u` spans `0..1` across each half).
 * The shader and CPU helpers use `smoothstep(0, RADIAL_SEAM_WIDTH, min(u, 1 - u))`.
 */
export declare const RADIAL_SEAM_WIDTH = 0.05;
/** Fraction of each radial bar band left empty as an angular gap (18%). */
export declare const RADIAL_BAR_GAP = 0.18;
/**
 * Normalized half-circle coordinate for an `atan2(y, x)` angle in `[-PI, PI]`: `0` at the bottom join, `0.5` at
 * the outer side of the half and `1` at the top join, on both the right (`x >= 0`) and left (`x < 0`) halves.
 * Non-finite angles deterministically return `0`.
 */
export declare function radialHalfCoordinate(angle: number, rightHalf: boolean): number;
/**
 * Remap a raw half-circle coordinate `u` into the layer's band coordinate: apply the bottom inset and optionally
 * mirror (`1 - t`). Non-finite or out-of-range `u` clamps deterministically into `0..1` first.
 */
export declare function radialBandCoordinate(u: number, mirror: boolean): number;
/**
 * Seam blend weight for raw half-circle coordinate `u`: `0` at the top/bottom joins (`u = 0` or `1`), rising with a
 * cubic smoothstep to `1` at `width` and beyond. Degenerate `width <= 0` is `0` only at the exact joins and `1`
 * elsewhere; non-finite inputs return `0`.
 */
export declare function radialSeamWeight(u: number, width?: number): number;
/**
 * Right-channel weight for a point: `0.5` at both seam joins (shared midpoint between left and right), approaching
 * `1` on the right half and `0` on the left half outside the seam band.
 */
export declare function radialSideMix(u: number, rightHalf: boolean, width?: number): number;
/**
 * Mix a left/right channel value by a side weight (`0` = left, `1` = right, `0.5` = seam average), matching GLSL
 * `mix(left, right, sideMix)`. Non-finite values fall back deterministically (`sideMix` to `0.5`, channels to `0`).
 */
export declare function radialBlend(left: number, right: number, sideMix: number): number;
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
export declare function radialBarSample(t: number, bandCount: number): RadialBarSample;
/**
 * Angular bar mask for a fractional band position `local`: `1` inside the bar and `0` inside the centred gap
 * (`gap` fraction of the band, default `RADIAL_BAR_GAP = 0.18`). Matches the shader's
 * `step(abs(local - 0.5), 0.5 - gap * 0.5)`.
 */
export declare function radialBarMask(local: number, gap?: number): number;
/**
 * Angular offset in radians of a fractional band position `local` (`0..1`, `0.5` = band centre) from the bar's
 * radial centreline in the layer's half-circle sweep; mirrors the shader's band-span math (`PI / (bands * (1 - inset))`
 * per band). Non-finite inputs fall back deterministically.
 */
export declare function radialBarAngleOffset(local: number, bandCount: number, bandInset?: number): number;
/**
 * Maximum allowed angular half-width in radians for a radial bar inside its band slot after reserving `gap` (default
 * `RADIAL_BAR_GAP = 0.18`) as an angular gap between adjacent bars.
 */
export declare function radialBarSlotHalfAngle(bandCount: number, gap?: number, bandInset?: number): number;
/**
 * Perpendicular distance from a radial bar's centreline at normalized radius `r` (`0..0.5`) for band-local position
 * `local` (see {@link radialBarAngleOffset}); matches the shader's `r * sin(delta)` bar width mask.
 */
export declare function radialBarDistance(r: number, local: number, bandCount: number, bandInset?: number): number;
/**
 * Effective normalized half-width of a radial bar: the requested stroke half-width
 * (`max(thicknessPx * 0.5, 0.75) / minDim`) capped at the band slot's gap-ready perpendicular half-width
 * (`r * sin(slotHalfAngle)`). Increasing `thicknessPx` widens bars until the 18% angular slot gap is reached; it
 * never closes the gap or overlaps adjacent bands.
 */
export declare function radialBarHalfWidth(r: number, thicknessPx: number, minDim: number, bandCount: number, gap?: number, bandInset?: number): number;
