// Pure image fit geometry used by the built-in image layer shader and its unit tests. Coordinates and rects are
// normalized to the layer box (`0..1`, origin at the bottom-left to match three.js plane UVs); `none` uses natural
// image pixels as CSS pixels.
/** Supported object-fit modes for the built-in `image` layer. */
export const IMAGE_FIT_MODES = ['cover', 'contain', 'fill', 'none'];
function validDimension(value) {
    return Number.isFinite(value) && value > 0 ? value : 1;
}
function clamp01(value) {
    return Math.min(1, Math.max(0, value));
}
/**
 * Compute the normalized rectangle occupied by an image of `imageWidth` x `imageHeight` inside a
 * `targetWidth` x `targetHeight` box for `fit`. Aspect ratio is preserved for `cover`, `contain` and `none`; `fill`
 * always occupies the whole box. Non-finite or non-positive dimensions are treated as `1`; unknown runtime fit values
 * fall back to `cover`.
 */
export function imageFitRect(fit, targetWidth, targetHeight, imageWidth, imageHeight) {
    const boxWidth = validDimension(targetWidth);
    const boxHeight = validDimension(targetHeight);
    const imageW = validDimension(imageWidth);
    const imageH = validDimension(imageHeight);
    if (fit === 'fill')
        return { x: 0, y: 0, width: 1, height: 1 };
    let renderedWidth;
    let renderedHeight;
    if (fit === 'contain') {
        const scale = Math.min(boxWidth / imageW, boxHeight / imageH);
        renderedWidth = imageW * scale;
        renderedHeight = imageH * scale;
    }
    else if (fit === 'none') {
        renderedWidth = imageW;
        renderedHeight = imageH;
    }
    else {
        const scale = Math.max(boxWidth / imageW, boxHeight / imageH);
        renderedWidth = imageW * scale;
        renderedHeight = imageH * scale;
    }
    const width = renderedWidth / boxWidth;
    const height = renderedHeight / boxHeight;
    return { x: (1 - width) / 2, y: (1 - height) / 2, width, height };
}
/**
 * Map a normalized target point `(x, y)` (target UV, normally `0..1`) into source image UV for `fit`. Returns
 * clamped `u`/`v` so sampling never wraps or bleeds, plus `inside` indicating whether the point falls within the
 * placed image rect (transparent margins for `contain` and smaller `none` images return `inside: false`).
 */
export function imageFitUv(fit, x, y, targetWidth, targetHeight, imageWidth, imageHeight) {
    const rect = imageFitRect(fit, targetWidth, targetHeight, imageWidth, imageHeight);
    const localX = (x - rect.x) / rect.width;
    const localY = (y - rect.y) / rect.height;
    return {
        u: clamp01(localX),
        v: clamp01(localY),
        inside: localX >= 0 && localX <= 1 && localY >= 0 && localY <= 1
    };
}
