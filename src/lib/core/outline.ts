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
	return {
		style,
		thickness,
		color,
		stroke: colorCss(color, 0.5)
	};
}

/**
 * Per-frame resolved outline geometry emitted by the render `Scene` for one visible layer with an active outline.
 * Coordinates are CSS pixels in the scene wrapper (origin top-left, y down) matching the canvas box.
 */
export type LayerOutlineGeometry = {
	/** Layer id assigned by the scene (configured id or generated `<type>-<n>`). */
	layerId: string;
	/** Layer type key. */
	type: string;
	/** Layer box center x in CSS pixels. */
	centerX: number;
	/** Layer box center y in CSS pixels (y down). */
	centerY: number;
	/** Layer box width in CSS pixels (positive, after transform/anchor/scale). */
	width: number;
	/** Layer box height in CSS pixels (positive, after transform/anchor/scale). */
	height: number;
	/** Resolved rotation in degrees, positive clockwise. */
	rotation: number;
	/** Outline treatment. */
	style: OutlineStyle;
	/** Outline thickness in CSS pixels. */
	thickness: number;
	/** CSS stroke color (sampled from the outline color input). */
	color: string;
};

/** SVG primitive rendered in the scene wrapper's outline overlay for one outlined layer. */
export type OutlinePrimitive = {
	/** Source layer id; exposed as `data-layer-id` for tests/styling. */
	layerId: string;
	/** Outline treatment; exposed as `data-outline-style`. */
	style: OutlineStyle;
	/** SVG path data in the layer's centered coordinate space. */
	d: string;
	/** SVG `transform` placing the path at the layer center and rotation. */
	transform: string;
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

/** Closed rectangle path centered on the origin with the given width/height (zero sizes collapse cleanly). */
export function outlineRectPath(width: number, height: number): string {
	const halfWidth = Math.max(0, round(width)) / 2;
	const halfHeight = Math.max(0, round(height)) / 2;
	return `M ${n(-halfWidth)} ${n(-halfHeight)} L ${n(halfWidth)} ${n(-halfHeight)} L ${n(halfWidth)} ${n(halfHeight)} L ${n(-halfWidth)} ${n(halfHeight)} Z`;
}

/**
 * Four L-shaped corner bracket subpaths centered on the origin, not a full border. Arm length is
 * `clamp(thickness * 4, 8, 24)` capped at half the box width/height so small layers keep separate corners.
 */
export function outlineCornersPath(width: number, height: number, thickness: number): string {
	const halfWidth = Math.max(0, round(width)) / 2;
	const halfHeight = Math.max(0, round(height)) / 2;
	const requested = Math.max(
		OUTLINE_CORNER_ARM_MIN,
		Math.min(OUTLINE_CORNER_ARM_MAX, Math.max(0, round(thickness)) * 4)
	);
	const arm = Math.min(requested, halfWidth, halfHeight);
	const left = -halfWidth;
	const right = halfWidth;
	const top = -halfHeight;
	const bottom = halfHeight;
	if (arm <= 0) {
		return `M ${n(left)} ${n(top)} M ${n(right)} ${n(top)} M ${n(right)} ${n(bottom)} M ${n(left)} ${n(bottom)}`;
	}
	return [
		`M ${n(left)} ${n(top + arm)} L ${n(left)} ${n(top)} L ${n(left + arm)} ${n(top)}`,
		`M ${n(right - arm)} ${n(top)} L ${n(right)} ${n(top)} L ${n(right)} ${n(top + arm)}`,
		`M ${n(right)} ${n(bottom - arm)} L ${n(right)} ${n(bottom)} L ${n(right - arm)} ${n(bottom)}`,
		`M ${n(left + arm)} ${n(bottom)} L ${n(left)} ${n(bottom)} L ${n(left)} ${n(bottom - arm)}`
	].join(' ');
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

/** Convert one engine outline geometry snapshot into an SVG path primitive in centered layer coordinates. */
export function buildOutlinePrimitive(geometry: LayerOutlineGeometry): OutlinePrimitive {
	const thickness = Math.max(OUTLINE_THICKNESS_MIN, round(geometry.thickness));
	const width = Math.max(0, geometry.width);
	const height = Math.max(0, geometry.height);
	const d =
		geometry.style === 'corners'
			? outlineCornersPath(width, height, thickness)
			: outlineRectPath(width, height);
	const dashArray = outlineDashArray(geometry.style, thickness);
	return {
		layerId: geometry.layerId,
		style: geometry.style,
		d,
		transform: `translate(${n(geometry.centerX)} ${n(geometry.centerY)}) rotate(${n(geometry.rotation)})`,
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
