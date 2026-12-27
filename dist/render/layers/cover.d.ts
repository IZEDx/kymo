/**
 * Center-cropped cover-fit UV scale for a square target region: the fraction of the source texture width/height
 * sampled across the full target square. The longer image axis is scaled below 1 to crop, preserving aspect ratio
 * without stretching or letterboxing.
 */
export type CoverFitScale = {
    /** Fraction of the source texture width sampled across the square target. */
    scaleX: number;
    /** Fraction of the source texture height sampled across the square target. */
    scaleY: number;
};
/**
 * UV scale for a centre-cropped square target; image aspect is preserved without stretching or letterboxing.
 * Wide images crop horizontally (`scaleX = height / width`, `scaleY = 1`); tall images crop vertically
 * (`scaleX = 1`, `scaleY = width / height`). Non-positive or non-finite dimensions are treated as 1.
 */
export declare function coverFitScale(imageWidth: number, imageHeight: number): CoverFitScale;
/**
 * Map a point in the square target region (`[0,1] x [0,1]`, centre `(0.5, 0.5)`) to the source image UV for
 * centre-cropped cover fit. The centre maps to `(0.5, 0.5)`; edge coordinates stay inside the cropped source range.
 */
export declare function coverFitUv(x: number, y: number, imageWidth: number, imageHeight: number): {
    /** Source image horizontal UV coordinate, centered in the cropped range (0..1). */
    u: number;
    /** Source image vertical UV coordinate, centered in the cropped range (0..1). */
    v: number;
};
/** Minimum radial-spectrum base radius (fraction of the min-dimension coordinate space), shared with the shader. */
export declare const RADIAL_RADIUS_MIN = 0.08;
/** Maximum radial-spectrum base radius (fraction of the min-dimension coordinate space), shared with the shader. */
export declare const RADIAL_RADIUS_MAX = 0.46;
/**
 * Effective base radius used by both the radial spectrum shader and the cover clip circle: clamps finite `radius` to
 * `RADIAL_RADIUS_MIN..RADIAL_RADIUS_MAX` (`0.08..0.46`) and falls back to `0.32` for non-finite input.
 */
export declare function radialBaseRadius(radius: number): number;
