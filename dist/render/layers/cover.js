// Pure cover-fit geometry shared by the radial cover shader and its unit tests.
// The radial layer maps the inner disc in its min-dimension coordinate space; the disc's bounding square is the
// square target region for centre-cropped `object-fit: cover` image sampling.
function validDimension(value) {
    return Number.isFinite(value) && value > 0 ? value : 1;
}
/**
 * UV scale for a centre-cropped square target; image aspect is preserved without stretching or letterboxing.
 * Wide images crop horizontally (`scaleX = height / width`, `scaleY = 1`); tall images crop vertically
 * (`scaleX = 1`, `scaleY = width / height`). Non-positive or non-finite dimensions are treated as 1.
 */
export function coverFitScale(imageWidth, imageHeight) {
    const width = validDimension(imageWidth);
    const height = validDimension(imageHeight);
    if (width >= height)
        return { scaleX: height / width, scaleY: 1 };
    return { scaleX: 1, scaleY: width / height };
}
/**
 * Map a point in the square target region (`[0,1] x [0,1]`, centre `(0.5, 0.5)`) to the source image UV for
 * centre-cropped cover fit. The centre maps to `(0.5, 0.5)`; edge coordinates stay inside the cropped source range.
 */
export function coverFitUv(x, y, imageWidth, imageHeight) {
    const scale = coverFitScale(imageWidth, imageHeight);
    return {
        u: 0.5 + (x - 0.5) * scale.scaleX,
        v: 0.5 + (y - 0.5) * scale.scaleY
    };
}
/** Minimum radial-spectrum base radius (fraction of the min-dimension coordinate space), shared with the shader. */
export const RADIAL_RADIUS_MIN = 0.08;
/** Maximum radial-spectrum base radius (fraction of the min-dimension coordinate space), shared with the shader. */
export const RADIAL_RADIUS_MAX = 0.46;
/**
 * Effective base radius used by both the radial spectrum shader and the cover clip circle: clamps finite `radius` to
 * `RADIAL_RADIUS_MIN..RADIAL_RADIUS_MAX` (`0.08..0.46`) and falls back to `0.32` for non-finite input.
 */
export function radialBaseRadius(radius) {
    const value = Number.isFinite(radius) ? radius : 0.32;
    return Math.max(RADIAL_RADIUS_MIN, Math.min(RADIAL_RADIUS_MAX, value));
}
