// Shared layer placement: anchors resolve to a box, offsets move it, scale changes its size, rotation/mirror/opacity
// and z are generic layer properties. No layer implements placement itself.

/**
 * Placement presets for `Transform.anchor`. Each preset is a fractional canvas box independent of layer content,
 * with overlapping boxes rather than a partition:
 * - `fill`: the whole canvas (`0..1` on both axes).
 * - `top`/`bottom`: the full-width top/bottom row (whole width, top/bottom half height).
 * - `left`/`right`: the full-height left/right column (left/right half width, whole height).
 * - `topLeft`/`topRight`/`bottomLeft`/`bottomRight`: the corresponding canvas quarter.
 * - `center`: the middle half in both axes (`0.25..0.75`).
 * - `topCenter`/`bottomCenter`: the center column (middle half width, `0.25..0.75`) of the top/bottom row.
 * - `leftCenter`/`rightCenter`: the center row (middle half height, `0.25..0.75`) of the left/right column.
 */
export const ANCHORS = [
	'fill',
	'topLeft',
	'top',
	'topCenter',
	'topRight',
	'left',
	'leftCenter',
	'center',
	'rightCenter',
	'right',
	'bottomLeft',
	'bottom',
	'bottomCenter',
	'bottomRight'
] as const;

/** Placement preset name from `ANCHORS`; invalid runtime values fall back to `'fill'`. */
export type Anchor = (typeof ANCHORS)[number];

/**
 * Supported layer blend modes; `normal` is the default and unknown runtime values (including the unsupported
 * `'overlay'` string) fall back to it.
 */
export const BLEND_MODES = ['normal', 'add', 'screen', 'multiply'] as const;
/** A layer blend mode name from `BLEND_MODES`. */
export type BlendMode = (typeof BLEND_MODES)[number];

/**
 * Declarative layer placement and compositing input consumed by `resolveTransform`. All fields are optional and
 * tolerant of invalid values; the engine resolves them into pixel geometry plus rig state each frame.
 */
export type Transform = {
	/** Base placement box preset from `ANCHORS` (fractional canvas box independent of layer content; see `ANCHORS` for each preset's box). Default `'fill'`; unknown values fall back to `'fill'`. */
	anchor?: Anchor;
	/** Offset of the box centre in canvas fractions; positive `x` is right and positive `y` is up (canvas y counts down). Each component clamps to `-1..1`, non-finite values default to `0`, and the resulting centre is clamped inside the canvas. */
	offset?: {
		/** Horizontal offset fraction; positive is right. Clamped `-1..1`, same bounds as `OFFSET_LIMIT`. */
		x?: number;
		/** Vertical offset fraction; positive is up (canvas y counts down). Clamped `-1..1`, same bounds as `OFFSET_LIMIT`. */
		y?: number;
	};
	/** Scale factor relative to the anchor's box: one number applies to both axes; `{ x, y }` scales per axis with missing/invalid `y` falling back to `x`. Default `1`; clamped to `0.05..8`. */
	scale?:
		| number
		| {
				/** Horizontal scale factor; defaults to `1`, clamped `SCALE_MIN..SCALE_MAX`. */
				x?: number;
				/** Vertical scale factor; defaults to `x` when omitted/non-finite, clamped `SCALE_MIN..SCALE_MAX`. */
				y?: number;
		  };
	/** Rotation in degrees; positive is clockwise like CSS, applied around the box centre. Default `0`; non-finite falls back to `0`. */
	rotation?: number;
	/** Mirror horizontally/vertically around the box centre. Boolean applies to both axes; object defaults omitted axes to `false`. Default no mirror. */
	mirror?:
		| boolean
		| {
				/** Mirror horizontally when true; default `false`. */
				x?: boolean;
				/** Mirror vertically when true; default `false`. */
				y?: boolean;
		  };
	/** Layer opacity clamped `0..1`; default `1`, non-finite falls back to `1`. */
	opacity?: number;
	/** Draw order within the scene: backdrops sort below data layers, then ascending `z`, then insertion order. Default `0`; non-finite falls back to `0`. */
	z?: number;
	/** Blend mode used when rendering the layer; default `'normal'` and unknown/unsupported runtime values fall back to `'normal'`. */
	blend?: BlendMode;
};

/**
 * Resolved pixel-space placement and rig state produced by `resolveTransform` for a canvas size. Widths/heights are
 * unsigned pixels; `x`/`y` are the unrotated, unmirrored top-left box in canvas coordinates (y down).
 */
export type ResolvedTransform = {
	/** Resolved anchor preset (always a valid `Anchor`; defaults to `'fill'`). */
	anchor: Anchor;
	/** Left edge x of the unrotated, unmirrored pixel box in canvas coordinates (y down); matches the box's resolved top-left corner. */
	x: number;
	/** Top edge y of the unrotated, unmirrored pixel box in canvas coordinates (y down), matching the convention of `x`. */
	y: number;
	/** Scaled box width in pixels (always positive, after clamp `0.05..8`; mirror is represented separately, not here). */
	width: number;
	/** Scaled box height in pixels (always positive, after clamp `0.05..8`; mirror is represented separately, not here). */
	height: number;
	/** Box centre x in canvas pixels (y-down coordinates), clamped to the canvas. */
	centerX: number;
	/** Box centre y in canvas pixels (y-down coordinates), clamped to the canvas. */
	centerY: number;
	/** Rotation in degrees, positive clockwise like CSS; non-finite input resolves to `0`. */
	rotation: number;
	/** Whether horizontal mirroring is applied (`mirror: { x }` or boolean `mirror`); reflected in the sign of `scaleX`. */
	mirrorX: boolean;
	/** Whether vertical mirroring is applied (`mirror: { y }` or boolean `mirror`); reflected in the sign of `scaleY`. */
	mirrorY: boolean;
	/** Signed horizontal scale in `0.05..8`, negated when `mirrorX` is true (mirroring is folded into the scale sign). */
	scaleX: number;
	/** Signed vertical scale in `0.05..8`, negated when `mirrorY` is true (mirroring is folded into the scale sign). */
	scaleY: number;
	/** Opacity clamped `0..1`; default `1`. */
	opacity: number;
	/** Resolved render-order value (finite, default `0`). */
	z: number;
	/** Resolved blend mode (always a `BLEND_MODES` value; unknown/unsupported input defaults to `'normal'`). */
	blend: BlendMode;
};

type PresetBox = {
	/** Left edge of the anchor box as a fraction of canvas width (`0..1`). */
	x: number;
	/** Top edge of the anchor box as a fraction of canvas height (`0..1`). */
	y: number;
	/** Width of the anchor box as a fraction of canvas width (`0..1`). */
	width: number;
	/** Height of the anchor box as a fraction of canvas height (`0..1`). */
	height: number;
};

const PRESETS: Record<Anchor, PresetBox> = {
	fill: { x: 0, y: 0, width: 1, height: 1 },
	topLeft: { x: 0, y: 0, width: 0.5, height: 0.5 },
	top: { x: 0, y: 0, width: 1, height: 0.5 },
	topCenter: { x: 0.25, y: 0, width: 0.5, height: 0.5 },
	topRight: { x: 0.5, y: 0, width: 0.5, height: 0.5 },
	left: { x: 0, y: 0, width: 0.5, height: 1 },
	leftCenter: { x: 0, y: 0.25, width: 0.5, height: 0.5 },
	center: { x: 0.25, y: 0.25, width: 0.5, height: 0.5 },
	rightCenter: { x: 0.5, y: 0.25, width: 0.5, height: 0.5 },
	right: { x: 0.5, y: 0, width: 0.5, height: 1 },
	bottomLeft: { x: 0, y: 0.5, width: 0.5, height: 0.5 },
	bottom: { x: 0, y: 0.5, width: 1, height: 0.5 },
	bottomCenter: { x: 0.25, y: 0.5, width: 0.5, height: 0.5 },
	bottomRight: { x: 0.5, y: 0.5, width: 0.5, height: 0.5 }
};

/** Maximum absolute `Transform.offset` component in canvas fractions (`1`); offsets clamp to `-OFFSET_LIMIT..OFFSET_LIMIT`. */
export const OFFSET_LIMIT = 1;
/** Minimum resolved per-axis scale factor (`0.05`); scales below clamp to this value. */
export const SCALE_MIN = 0.05;
/** Maximum resolved per-axis scale factor (`8`); scales above clamp to this value. */
export const SCALE_MAX = 8;

/** Per-axis default scale factors stored in `DEFAULT_TRANSFORM.scale`: both axes default to `1` (100%). */
type DefaultTransformScale = {
	/** Default horizontal scale factor (`1`). */
	x: number;
	/** Default vertical scale factor (`1`). */
	y: number;
};

/** Per-axis default mirror flags stored in `DEFAULT_TRANSFORM.mirror`: both axes default to `false` (no mirroring). */
type DefaultTransformMirror = {
	/** Default horizontal mirror flag (`false`). */
	x: boolean;
	/** Default vertical mirror flag (`false`). */
	y: boolean;
};

/** Axis-shaped overrides on `DEFAULT_TRANSFORM`: documents the per-axis `scale` and `mirror` members in declaration emit. */
type DefaultTransformAxes = {
	/** Default per-axis scale factors (`{ x: 1, y: 1 }`), equivalent to an unscaled anchor box. */
	scale: DefaultTransformScale;
	/** Default per-axis mirror flags (`{ x: false, y: false }`), meaning no horizontal or vertical mirroring. */
	mirror: DefaultTransformMirror;
};

/** Fully resolved default `Transform` input: `fill` anchor, zero offset, scale `{ x: 1, y: 1 }`, rotation `0`, no mirror, opacity `1`, `z: 0`, blend `'normal'`. */
export const DEFAULT_TRANSFORM: Required<Omit<Transform, 'scale' | 'mirror'>> &
	DefaultTransformAxes = {
	anchor: 'fill',
	offset: { x: 0, y: 0 },
	scale: { x: 1, y: 1 },
	rotation: 0,
	mirror: { x: false, y: false },
	opacity: 1,
	z: 0,
	blend: 'normal'
};

function finiteOr(value: unknown, fallback: number): number {
	return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value));
}

/** Fractional `{ x, y, width, height }` box preset (all values in `0..1` canvas fractions) for an anchor; invalid/undefined anchors fall back to `fill`. */
export function presetBox(anchor: Anchor | undefined): PresetBox {
	return PRESETS[anchor as Anchor] ?? PRESETS.fill;
}

/**
 * Resolve a `Transform` input against a canvas size (finite sizes clamped to at least `1` pixel) into pixel-space
 * placement and rig state. Applies defaults and tolerant fallbacks for unknown anchors/blends and non-finite
 * numbers, clamps scale to `0.05..8`, offsets to `-1..1`, keeps the box centre inside the canvas (converting API
 * up-positive `y` to canvas down-positive coordinates) and folds mirror flags into signed `scaleX`/`scaleY`. Pure
 * and shared by every layer; the scene applies the result to its transform rig.
 */
export function resolveTransform(
	transform: Transform | undefined | null,
	canvas: {
		/** Canvas/backing width in CSS pixels; finite values clamp to at least `1` and non-finite values fall back to `1`. */
		width: number;
		/** Canvas/backing height in CSS pixels; finite values clamp to at least `1` and non-finite values fall back to `1`. */
		height: number;
	}
): ResolvedTransform {
	const t = transform ?? {};
	const anchor = ANCHORS.includes(t.anchor as Anchor) ? (t.anchor as Anchor) : 'fill';
	const box = presetBox(anchor);
	const width = Math.max(1, finiteOr(canvas.width, 1));
	const height = Math.max(1, finiteOr(canvas.height, 1));

	let scaleX = 1;
	let scaleY = 1;
	if (typeof t.scale === 'number') {
		scaleX = finiteOr(t.scale, 1);
		scaleY = scaleX;
	} else if (t.scale && typeof t.scale === 'object') {
		scaleX = finiteOr(t.scale.x, 1);
		scaleY = finiteOr(t.scale.y, scaleX);
	}
	scaleX = clamp(scaleX, SCALE_MIN, SCALE_MAX);
	scaleY = clamp(scaleY, SCALE_MIN, SCALE_MAX);

	const scaledWidth = box.width * scaleX;
	const scaledHeight = box.height * scaleY;
	const offsetX = clamp(finiteOr(t.offset?.x, 0), -OFFSET_LIMIT, OFFSET_LIMIT);
	const offsetY = clamp(finiteOr(t.offset?.y, 0), -OFFSET_LIMIT, OFFSET_LIMIT);
	const centerXFrac = clamp(box.x + box.width / 2 + offsetX, 0, 1);
	// Positive Y is up in the transform API; canvas coordinates count down.
	const centerYFrac = clamp(box.y + box.height / 2 - offsetY, 0, 1);

	const mirrorX = typeof t.mirror === 'boolean' ? t.mirror : Boolean(t.mirror?.x);
	const mirrorY = typeof t.mirror === 'boolean' ? t.mirror : Boolean(t.mirror?.y);

	const blend = BLEND_MODES.includes(t.blend as BlendMode) ? (t.blend as BlendMode) : 'normal';

	return {
		anchor,
		x: (centerXFrac - scaledWidth / 2) * width,
		y: (centerYFrac - scaledHeight / 2) * height,
		width: scaledWidth * width,
		height: scaledHeight * height,
		centerX: centerXFrac * width,
		centerY: centerYFrac * height,
		rotation: finiteOr(t.rotation, 0),
		mirrorX,
		mirrorY,
		scaleX: scaleX * (mirrorX ? -1 : 1),
		scaleY: scaleY * (mirrorY ? -1 : 1),
		opacity: clamp(finiteOr(t.opacity, 1), 0, 1),
		z: finiteOr(t.z, 0),
		blend
	};
}
