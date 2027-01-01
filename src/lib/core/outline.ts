// Per-layer outline option resolution and pure SVG geometry helpers shared by the engine, Svelte overlay and tests.
// Outlines are non-interactive chrome over the scene: the engine supplies each visible outlined layer's resolved
// box/rotation and these helpers turn it into an SVG path primitive.

import { colorCss, resolveColor, type ColorInput, type ResolvedColor } from './paint.js';

/** Supported outline stroke treatments: `solid` border, `dotted` dashed border, or four `corners` brackets. */
export const OUTLINE_STYLES = ['solid', 'dotted', 'corners'] as const;

/** Outline treatment name from `OUTLINE_STYLES`; unknown runtime values fall back to `'solid'`. */
export type OutlineStyle = (typeof OUTLINE_STYLES)[number];

/**
 * Per-layer outline options. Every field is optional; omitted fields use the documented defaults. Colors accept
 * `ColorInput` (`string | Color | Gradient`) and resolve through the core OKLCh color model; gradients are sampled at
 * their midpoint (`t = 0.5`) into one solid stroke color because SVG overlay paths use a single stroke paint.
 */
export type OutlineOptions = {
	/** Stroke color input; defaults to `DEFAULT_OUTLINE_COLOR` (`#f4f6ff`). Gradients sample their midpoint. */
	color?: ColorInput;
	/** Stroke width in CSS pixels, clamped `1..16`; default `DEFAULT_OUTLINE_THICKNESS` (`2`). Non-finite values fall back to `2`. */
	thickness?: number;
	/** Outline treatment; default `'solid'`. Unknown runtime values fall back to `'solid'`. */
	style?: OutlineStyle;
	/**
	 * Opt-in pointer-resize feedback for this layer's outline; default `false`. When true, hovering near the projected
	 * box edges/corners exposes resize hit regions and sets the canvas resize cursor (no handles or DOM are drawn).
	 * Only the topmost hovered layer's outline controls resize regions/cursors; layers without it classify every hit
	 * as body.
	 */
	resizeCursor?: boolean;
};

/** Layer/config outline input: `false`/omitted disables the outline, `true` enables defaults, an object overrides fields. */
export type OutlineInput = boolean | OutlineOptions;

/** Default outline treatment (`'solid'`). */
export const DEFAULT_OUTLINE_STYLE: OutlineStyle = 'solid';
/** Default outline thickness in CSS pixels (`2`). */
export const DEFAULT_OUTLINE_THICKNESS = 2;
/** Default outline color input (`#f4f6ff`, a light near-white with strong contrast on dark scenes). */
export const DEFAULT_OUTLINE_COLOR = '#f4f6ff';
/** Minimum accepted outline thickness in CSS pixels (`1`). */
export const OUTLINE_THICKNESS_MIN = 1;
/** Maximum accepted outline thickness in CSS pixels (`16`). */
export const OUTLINE_THICKNESS_MAX = 16;
/** Minimum corner-bracket arm length in CSS pixels (`8`). */
export const OUTLINE_CORNER_ARM_MIN = 8;
/** Maximum corner-bracket arm length in CSS pixels (`24`). */
export const OUTLINE_CORNER_ARM_MAX = 24;
/** Fraction of the source outline's alpha kept by the muted 3D scene-bounds outline (`0.4`). */
export const SCENE_OUTLINE_ALPHA_FACTOR = 0.4;
/** Fraction of neutral luminance mixed into the source outline colour for the muted 3D scene-bounds outline (`0.5`). */
export const SCENE_OUTLINE_MUTE_RATIO = 0.5;

/** Outline geometry scope: a layer's own projected box (`'layer'`) or the 3D-only scene frame derived from it (`'scene'`). */
export type OutlineScope = 'layer' | 'scene';

/**
 * Normalized outline ready for rendering. `stroke` is a CSS `rgba(...)` color sampled from `color` at `t = 0.5`, so
 * solid and gradient inputs both produce deterministic SVG stroke paint.
 */
export type ResolvedOutline = {
	/** Resolved treatment (`solid`, `dotted` or `corners`). */
	style: OutlineStyle;
	/** Clamped thickness in CSS pixels (`1..16`). */
	thickness: number;
	/** Resolved color ramp for the outline stroke. */
	color: ResolvedColor;
	/** CSS `rgba(r, g, b, a)` stroke color sampled from `color` at `t = 0.5`. */
	stroke: string;
	/** Whether pointer-resize feedback (`OutlineOptions.resizeCursor`) is enabled; default `false`. */
	resizeCursor: boolean;
};

/**
 * Resolve a layer outline input: `false`/`null`/`undefined` returns `null` (no outline), `true` returns the defaults,
 * and an object merges over defaults with tolerant fallbacks (`style` unknown -> `'solid'`, thickness clamped
 * `1..16` and non-finite -> `2`, color resolved through `resolveColor` with `DEFAULT_OUTLINE_COLOR` fallback).
 */
export function normalizeOutline(input: OutlineInput | null | undefined): ResolvedOutline | null {
	if (input === false || input === null || input === undefined) return null;
	const options: OutlineOptions = input === true || typeof input !== 'object' ? {} : input;
	const style = OUTLINE_STYLES.includes(options.style as OutlineStyle)
		? (options.style as OutlineStyle)
		: DEFAULT_OUTLINE_STYLE;
	const thickness =
		typeof options.thickness === 'number' && Number.isFinite(options.thickness)
			? Math.min(OUTLINE_THICKNESS_MAX, Math.max(OUTLINE_THICKNESS_MIN, options.thickness))
			: DEFAULT_OUTLINE_THICKNESS;
	const color = resolveColor(options.color ?? DEFAULT_OUTLINE_COLOR, DEFAULT_OUTLINE_COLOR);
	const resizeCursor = options.resizeCursor === true;
	return {
		style,
		thickness,
		color,
		stroke: colorCss(color, 0.5),
		resizeCursor
	};
}

/** A 2D point in scene CSS pixel coordinates (origin top-left, y down). */
export type OutlinePoint = {
	/** Horizontal CSS pixel coordinate from the scene's left edge. */
	x: number;
	/** Vertical CSS pixel coordinate from the scene's top edge (y down). */
	y: number;
};

/** Clockwise TL/TR/BR/BL corners of the axis-aligned scene frame in scene CSS pixels `(0,0),(W,0),(W,H),(0,H)`. */
export function outlineSceneCorners(
	width: number,
	height: number
): [OutlinePoint, OutlinePoint, OutlinePoint, OutlinePoint] {
	const w = Number.isFinite(width) ? Math.max(0, width) : 0;
	const h = Number.isFinite(height) ? Math.max(0, height) : 0;
	return [
		{ x: 0, y: 0 },
		{ x: w, y: 0 },
		{ x: w, y: h },
		{ x: 0, y: h }
	];
}

/**
 * Mute an outline `rgba(...)` stroke for the 3D scene-bounds frame: blend RGB halfway toward its neutral luminance
 * and keep `SCENE_OUTLINE_ALPHA_FACTOR` of the source alpha (rounded to three decimals). Non-matching strings are
 * returned unchanged.
 */
export function muteOutlineColor(stroke: string): string {
	if (typeof stroke !== 'string') return stroke;
	const match =
		/^rgba?\(\s*([+-]?\d*\.?\d+)\s*,\s*([+-]?\d*\.?\d+)\s*,\s*([+-]?\d*\.?\d+)(?:\s*,\s*([+-]?\d*\.?\d+))?\s*\)$/.exec(
			stroke.trim()
		);
	if (!match) return stroke;
	const r = Math.min(255, Math.max(0, Number(match[1])));
	const g = Math.min(255, Math.max(0, Number(match[2])));
	const b = Math.min(255, Math.max(0, Number(match[3])));
	const alpha = match[4] === undefined ? 1 : Math.min(1, Math.max(0, Number(match[4])));
	if (![r, g, b, alpha].every(Number.isFinite)) return stroke;
	const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
	const mix = (channel: number): number =>
		Math.round(channel * (1 - SCENE_OUTLINE_MUTE_RATIO) + luma * SCENE_OUTLINE_MUTE_RATIO);
	const mutedAlpha = Math.round(alpha * SCENE_OUTLINE_ALPHA_FACTOR * 1000) / 1000;
	return `rgba(${mix(r)}, ${mix(g)}, ${mix(b)}, ${mutedAlpha.toFixed(3)})`;
}

/**
 * Per-frame resolved outline geometry emitted by the render `Scene` for one visible layer with an active outline.
 * Coordinates are CSS pixels in the scene wrapper (origin top-left, y down) matching the canvas box. The box fields
 * (`centerX`/`centerY`/`width`/`height`/`rotation`) describe the resolved 2D box; `corners` are the box's projected
 * corners in clockwise TL, TR, BR, BL order (equal to the rotated 2D box corners in flat mode and projected through
 * the 3D camera at the layer's depth when 3D is enabled).
 */
export type LayerOutlineGeometry = {
	/**
	 * Geometry scope: `'layer'` (also the default when omitted in literals) is the layer's own projected box;
	 * `'scene'` is the 3D-only muted scene-frame outline derived from this source layer's outline options.
	 */
	scope?: OutlineScope;
	/** Source layer id assigned by the scene (configured id or generated `<type>-<n>`). */
	layerId: string;
	/** Source layer type key. */
	type: string;
	/** Layer box center x in CSS pixels (resolved 2D box). */
	centerX: number;
	/** Layer box center y in CSS pixels (y down; resolved 2D box). */
	centerY: number;
	/** Layer box width in CSS pixels (positive, after resolved transform/scale; resolved 2D box). */
	width: number;
	/** Layer box height in CSS pixels (positive, after resolved transform/scale; resolved 2D box). */
	height: number;
	/** Resolved rotation in degrees, positive clockwise (resolved 2D box). */
	rotation: number;
	/** Projected box corners in clockwise TL, TR, BR, BL order in scene CSS pixels. */
	corners: [OutlinePoint, OutlinePoint, OutlinePoint, OutlinePoint];
	/** Outline treatment. */
	style: OutlineStyle;
	/** Outline thickness in CSS pixels. */
	thickness: number;
	/** CSS stroke color (sampled from the outline color input). */
	color: string;
	/** Whether resize cursor/region feedback is enabled for this outline (`resizeCursor: true`). */
	resizeCursor: boolean;
};

/** SVG primitive rendered in the scene wrapper's outline overlay for one outlined layer or scene frame. */
export type OutlinePrimitive = {
	/** Geometry scope; exposed as `data-outline-scope` (`'layer'` or `'scene'`). */
	scope: OutlineScope;
	/** Source layer id; exposed as `data-layer-id` for tests/styling (shared by a layer entry and its scene entry). */
	layerId: string;
	/** Outline treatment; exposed as `data-outline-style`. */
	style: OutlineStyle;
	/** SVG path data in absolute scene CSS pixel coordinates (origin top-left). */
	d: string;
	/** CSS stroke color. */
	color: string;
	/** Stroke width in CSS pixels. */
	thickness: number;
	/** Dash pattern for `'dotted'`; `null` for solid/dotted-free strokes. */
	dashArray: string | null;
	/** Stroke line cap (`round` for dots, `butt` otherwise). */
	lineCap: 'butt' | 'round';
};

function round(value: number): number {
	if (!Number.isFinite(value)) return 0;
	const rounded = Math.round(value * 1000) / 1000;
	return Object.is(rounded, -0) ? 0 : rounded;
}

function n(value: number): string {
	return String(round(value));
}

type QuadCorners = readonly [OutlinePoint, OutlinePoint, OutlinePoint, OutlinePoint];

function normaliseCorners(corners: readonly OutlinePoint[]): QuadCorners {
	const points = [0, 1, 2, 3].map((index) => {
		const point = corners[index];
		return {
			x: round(point?.x ?? 0),
			y: round(point?.y ?? 0)
		};
	});
	return points as unknown as QuadCorners;
}

/** Derive clockwise TL, TR, BR, BL corners from a resolved centered box/rotation (flat-mode fallback). */
export function outlineBoxCorners(
	centerX: number,
	centerY: number,
	width: number,
	height: number,
	rotation: number
): [OutlinePoint, OutlinePoint, OutlinePoint, OutlinePoint] {
	const halfWidth = Math.max(0, width) / 2;
	const halfHeight = Math.max(0, height) / 2;
	const radians = (rotation * Math.PI) / 180;
	const cos = Math.cos(radians);
	const sin = Math.sin(radians);
	const map = (dx: number, dy: number): OutlinePoint => ({
		x: round(centerX + dx * cos - dy * sin),
		y: round(centerY + dx * sin + dy * cos)
	});
	return [
		map(-halfWidth, -halfHeight),
		map(halfWidth, -halfHeight),
		map(halfWidth, halfHeight),
		map(-halfWidth, halfHeight)
	];
}

/** Closed quadrilateral path through the four corners in order. */
export function outlineQuadPath(corners: readonly OutlinePoint[]): string {
	const [tl, tr, br, bl] = normaliseCorners(corners);
	return `M ${n(tl.x)} ${n(tl.y)} L ${n(tr.x)} ${n(tr.y)} L ${n(br.x)} ${n(br.y)} L ${n(bl.x)} ${n(bl.y)} Z`;
}

/**
 * Four L-shaped corner bracket subpaths along the quad's adjacent edges, not a full border. Arm length is
 * `clamp(thickness * 4, 8, 24)` along each edge, capped at half the adjacent edge length so small/edge-on quads keep
 * separate corners and brackets stay aligned with the projected (rotated/skewed) edges.
 */
export function outlineQuadCornersPath(
	corners: readonly OutlinePoint[],
	thickness: number
): string {
	const points = normaliseCorners(corners);
	const requested = Math.max(
		OUTLINE_CORNER_ARM_MIN,
		Math.min(OUTLINE_CORNER_ARM_MAX, Math.max(0, round(thickness)) * 4)
	);
	return points
		.map((corner, index) => {
			const prev = points[(index + 3) % 4];
			const next = points[(index + 1) % 4];
			const prevDx = prev.x - corner.x;
			const prevDy = prev.y - corner.y;
			const nextDx = next.x - corner.x;
			const nextDy = next.y - corner.y;
			const prevLen = Math.hypot(prevDx, prevDy);
			const nextLen = Math.hypot(nextDx, nextDy);
			const prevArm = Math.min(requested, prevLen / 2);
			const nextArm = Math.min(requested, nextLen / 2);
			if (prevLen <= 1e-9 && nextLen <= 1e-9) {
				return `M ${n(corner.x)} ${n(corner.y)}`;
			}
			const prevPoint =
				prevLen > 1e-9
					? {
							x: corner.x + (prevDx / prevLen) * prevArm,
							y: corner.y + (prevDy / prevLen) * prevArm
						}
					: corner;
			const nextPoint =
				nextLen > 1e-9
					? {
							x: corner.x + (nextDx / nextLen) * nextArm,
							y: corner.y + (nextDy / nextLen) * nextArm
						}
					: corner;
			return `M ${n(prevPoint.x)} ${n(prevPoint.y)} L ${n(corner.x)} ${n(corner.y)} L ${n(nextPoint.x)} ${n(nextPoint.y)}`;
		})
		.join(' ');
}

/**
 * Dash array for an outline style: `'dotted'` uses a round-capped dot/dash pattern of `max(1, thickness*0.6)` on
 * `max(2, thickness*1.8)`; other styles return `null`.
 */
export function outlineDashArray(style: OutlineStyle, thickness: number): string | null {
	if (style !== 'dotted') return null;
	const dot = Math.max(1, round(thickness) * 0.6);
	const gap = Math.max(2, round(thickness) * 1.8);
	return `${n(dot)} ${n(gap)}`;
}

/** Convert one engine outline geometry snapshot into an SVG path primitive in absolute scene CSS coordinates. */
export function buildOutlinePrimitive(geometry: LayerOutlineGeometry): OutlinePrimitive {
	const thickness = Math.max(OUTLINE_THICKNESS_MIN, round(geometry.thickness));
	const corners = normaliseCorners(
		Array.isArray(geometry.corners) && geometry.corners.length === 4
			? geometry.corners
			: outlineBoxCorners(
					geometry.centerX,
					geometry.centerY,
					geometry.width,
					geometry.height,
					geometry.rotation
				)
	);
	const d =
		geometry.style === 'corners'
			? outlineQuadCornersPath(corners, thickness)
			: outlineQuadPath(corners);
	const dashArray = outlineDashArray(geometry.style, thickness);
	return {
		scope: geometry.scope === 'scene' ? 'scene' : 'layer',
		layerId: geometry.layerId,
		style: geometry.style,
		d,
		color: geometry.color,
		thickness,
		dashArray,
		lineCap: geometry.style === 'dotted' ? 'round' : 'butt'
	};
}

/** Convert a snapshot of engine outline geometry into SVG primitives. */
export function buildOutlinePrimitives(
	geometries: readonly LayerOutlineGeometry[]
): OutlinePrimitive[] {
	return geometries.map(buildOutlinePrimitive);
}
