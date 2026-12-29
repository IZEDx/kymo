// Per-layer outline option resolution and pure SVG geometry helpers shared by the engine, Svelte overlay and tests.
// Outlines are non-interactive chrome over the scene: the engine supplies each visible outlined layer's resolved
// box/rotation and these helpers turn it into an SVG path primitive.
import { colorCss, resolveColor } from './paint.js';
/** Supported outline stroke treatments: `solid` border, `dotted` dashed border, or four `corners` brackets. */
export const OUTLINE_STYLES = ['solid', 'dotted', 'corners'];
/** Default outline treatment (`'solid'`). */
export const DEFAULT_OUTLINE_STYLE = 'solid';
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
 * Resolve a layer outline input: `false`/`null`/`undefined` returns `null` (no outline), `true` returns the defaults,
 * and an object merges over defaults with tolerant fallbacks (`style` unknown -> `'solid'`, thickness clamped
 * `1..16` and non-finite -> `2`, color resolved through `resolveColor` with `DEFAULT_OUTLINE_COLOR` fallback).
 */
export function normalizeOutline(input) {
    if (input === false || input === null || input === undefined)
        return null;
    const options = input === true || typeof input !== 'object' ? {} : input;
    const style = OUTLINE_STYLES.includes(options.style)
        ? options.style
        : DEFAULT_OUTLINE_STYLE;
    const thickness = typeof options.thickness === 'number' && Number.isFinite(options.thickness)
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
function round(value) {
    if (!Number.isFinite(value))
        return 0;
    const rounded = Math.round(value * 1000) / 1000;
    return Object.is(rounded, -0) ? 0 : rounded;
}
function n(value) {
    return String(round(value));
}
/** Closed rectangle path centered on the origin with the given width/height (zero sizes collapse cleanly). */
export function outlineRectPath(width, height) {
    const halfWidth = Math.max(0, round(width)) / 2;
    const halfHeight = Math.max(0, round(height)) / 2;
    return `M ${n(-halfWidth)} ${n(-halfHeight)} L ${n(halfWidth)} ${n(-halfHeight)} L ${n(halfWidth)} ${n(halfHeight)} L ${n(-halfWidth)} ${n(halfHeight)} Z`;
}
/**
 * Four L-shaped corner bracket subpaths centered on the origin, not a full border. Arm length is
 * `clamp(thickness * 4, 8, 24)` capped at half the box width/height so small layers keep separate corners.
 */
export function outlineCornersPath(width, height, thickness) {
    const halfWidth = Math.max(0, round(width)) / 2;
    const halfHeight = Math.max(0, round(height)) / 2;
    const requested = Math.max(OUTLINE_CORNER_ARM_MIN, Math.min(OUTLINE_CORNER_ARM_MAX, Math.max(0, round(thickness)) * 4));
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
export function outlineDashArray(style, thickness) {
    if (style !== 'dotted')
        return null;
    const dot = Math.max(1, round(thickness) * 0.6);
    const gap = Math.max(2, round(thickness) * 1.8);
    return `${n(dot)} ${n(gap)}`;
}
/** Convert one engine outline geometry snapshot into an SVG path primitive in centered layer coordinates. */
export function buildOutlinePrimitive(geometry) {
    const thickness = Math.max(OUTLINE_THICKNESS_MIN, round(geometry.thickness));
    const width = Math.max(0, geometry.width);
    const height = Math.max(0, geometry.height);
    const d = geometry.style === 'corners'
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
export function buildOutlinePrimitives(geometries) {
    return geometries.map(buildOutlinePrimitive);
}
