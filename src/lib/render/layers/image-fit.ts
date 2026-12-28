// Pure image fit geometry used by the built-in image layer shader and its unit tests. Coordinates and rects are
// normalized to the layer box (`0..1`, origin at the bottom-left to match three.js plane UVs); `none` uses natural
// image pixels as CSS pixels.

/** Supported object-fit modes for the built-in `image` layer. */
export const IMAGE_FIT_MODES = ['cover', 'contain', 'fill', 'none'] as const;

/**
 * Image fit mode:
 * - `cover`: scale preserving aspect ratio until the image fills the box, cropping the overflowing axis.
 * - `contain`: scale preserving aspect ratio until the whole image fits inside the box (transparent margins).
 * - `fill`: stretch the image to the box, ignoring its aspect ratio.
 * - `none`: draw at the image's intrinsic pixel size (1 image pixel = 1 CSS pixel), centered and clipped to the box.
 */
export type ImageFit = (typeof IMAGE_FIT_MODES)[number];

/**
 * Placement of the image inside the normalized layer box: `x`/`y` are the bottom-left corner and `width`/`height`
 * the size in normalized box units. Cover and large `none` rects can extend outside `0..1`; contain rects sit inside
 * it. The image is sampled across the whole rect and clipped to the layer box.
 */
export type ImageFitRect = {
	/** Left edge of the image rectangle in normalized layer-box coordinates (may be negative for cover/cropped `none`). */
	x: number;
	/** Bottom edge of the image rectangle in normalized layer-box coordinates (may be negative for cover/cropped `none`). */
	y: number;
	/** Image rectangle width in normalized box units (always positive; may exceed `1` for cover/cropped `none`). */
	width: number;
	/** Image rectangle height in normalized box units (always positive; may exceed `1` for cover/cropped `none`). */
	height: number;
};

/** Mapping of one normalized target point through a fit mode into source image UV space. */
export type ImageFitUv = {
	/** Source image horizontal UV in `0..1`, clamped at the image edges. */
	u: number;
	/** Source image vertical UV in `0..1`, clamped at the image edges. */
	v: number;
	/** True when the target point lies inside the placed image rect (false for contain/`none` margins). */
	inside: boolean;
};

function validDimension(value: number): number {
	return Number.isFinite(value) && value > 0 ? value : 1;
}

function clamp01(value: number): number {
	return Math.min(1, Math.max(0, value));
}

/**
 * Compute the normalized rectangle occupied by an image of `imageWidth` x `imageHeight` inside a
 * `targetWidth` x `targetHeight` box for `fit`. Aspect ratio is preserved for `cover`, `contain` and `none`; `fill`
 * always occupies the whole box. Non-finite or non-positive dimensions are treated as `1`; unknown runtime fit values
 * fall back to `cover`.
 */
export function imageFitRect(
	fit: ImageFit,
	targetWidth: number,
	targetHeight: number,
	imageWidth: number,
	imageHeight: number
): ImageFitRect {
	const boxWidth = validDimension(targetWidth);
	const boxHeight = validDimension(targetHeight);
	const imageW = validDimension(imageWidth);
	const imageH = validDimension(imageHeight);

	if (fit === 'fill') return { x: 0, y: 0, width: 1, height: 1 };

	let renderedWidth: number;
	let renderedHeight: number;
	if (fit === 'contain') {
		const scale = Math.min(boxWidth / imageW, boxHeight / imageH);
		renderedWidth = imageW * scale;
		renderedHeight = imageH * scale;
	} else if (fit === 'none') {
		renderedWidth = imageW;
		renderedHeight = imageH;
	} else {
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
export function imageFitUv(
	fit: ImageFit,
	x: number,
	y: number,
	targetWidth: number,
	targetHeight: number,
	imageWidth: number,
	imageHeight: number
): ImageFitUv {
	const rect = imageFitRect(fit, targetWidth, targetHeight, imageWidth, imageHeight);
	const localX = (x - rect.x) / rect.width;
	const localY = (y - rect.y) / rect.height;
	return {
		u: clamp01(localX),
		v: clamp01(localY),
		inside: localX >= 0 && localX <= 1 && localY >= 0 && localY <= 1
	};
}
