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
/** Fraction of the source outline's alpha kept by the muted 3D scene-bounds outline (`0.4`). */
export const SCENE_OUTLINE_ALPHA_FACTOR = 0.4;
/** Fraction of neutral luminance mixed into the source outline colour for the muted 3D scene-bounds outline (`0.5`). */
export const SCENE_OUTLINE_MUTE_RATIO = 0.5;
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
    const resizeCursor = options.resizeCursor === true;
    return {
        style,
        thickness,
        color,
        stroke: colorCss(color, 0.5),
        resizeCursor
    };
}
/** Clockwise TL/TR/BR/BL corners of the axis-aligned scene frame in scene CSS pixels `(0,0),(W,0),(W,H),(0,H)`. */
export function outlineSceneCorners(width, height) {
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
export function muteOutlineColor(stroke) {
    if (typeof stroke !== 'string')
        return stroke;
    const match = /^rgba?\(\s*([+-]?\d*\.?\d+)\s*,\s*([+-]?\d*\.?\d+)\s*,\s*([+-]?\d*\.?\d+)(?:\s*,\s*([+-]?\d*\.?\d+))?\s*\)$/.exec(stroke.trim());
    if (!match)
        return stroke;
    const r = Math.min(255, Math.max(0, Number(match[1])));
    const g = Math.min(255, Math.max(0, Number(match[2])));
    const b = Math.min(255, Math.max(0, Number(match[3])));
    const alpha = match[4] === undefined ? 1 : Math.min(1, Math.max(0, Number(match[4])));
    if (![r, g, b, alpha].every(Number.isFinite))
        return stroke;
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const mix = (channel) => Math.round(channel * (1 - SCENE_OUTLINE_MUTE_RATIO) + luma * SCENE_OUTLINE_MUTE_RATIO);
    const mutedAlpha = Math.round(alpha * SCENE_OUTLINE_ALPHA_FACTOR * 1000) / 1000;
    return `rgba(${mix(r)}, ${mix(g)}, ${mix(b)}, ${mutedAlpha.toFixed(3)})`;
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
function normaliseCorners(corners) {
    const points = [0, 1, 2, 3].map((index) => {
        const point = corners[index];
        return {
            x: round(point?.x ?? 0),
            y: round(point?.y ?? 0)
        };
    });
    return points;
}
/** Derive clockwise TL, TR, BR, BL corners from a resolved centered box/rotation (flat-mode fallback). */
export function outlineBoxCorners(centerX, centerY, width, height, rotation) {
    const halfWidth = Math.max(0, width) / 2;
    const halfHeight = Math.max(0, height) / 2;
    const radians = (rotation * Math.PI) / 180;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    const map = (dx, dy) => ({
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
export function outlineQuadPath(corners) {
    const [tl, tr, br, bl] = normaliseCorners(corners);
    return `M ${n(tl.x)} ${n(tl.y)} L ${n(tr.x)} ${n(tr.y)} L ${n(br.x)} ${n(br.y)} L ${n(bl.x)} ${n(bl.y)} Z`;
}
/**
 * Four L-shaped corner bracket subpaths along the quad's adjacent edges, not a full border. Arm length is
 * `clamp(thickness * 4, 8, 24)` along each edge, capped at half the adjacent edge length so small/edge-on quads keep
 * separate corners and brackets stay aligned with the projected (rotated/skewed) edges.
 */
export function outlineQuadCornersPath(corners, thickness) {
    const points = normaliseCorners(corners);
    const requested = Math.max(OUTLINE_CORNER_ARM_MIN, Math.min(OUTLINE_CORNER_ARM_MAX, Math.max(0, round(thickness)) * 4));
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
        const prevPoint = prevLen > 1e-9
            ? {
                x: corner.x + (prevDx / prevLen) * prevArm,
                y: corner.y + (prevDy / prevLen) * prevArm
            }
            : corner;
        const nextPoint = nextLen > 1e-9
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
export function outlineDashArray(style, thickness) {
    if (style !== 'dotted')
        return null;
    const dot = Math.max(1, round(thickness) * 0.6);
    const gap = Math.max(2, round(thickness) * 1.8);
    return `${n(dot)} ${n(gap)}`;
}
/** Convert one engine outline geometry snapshot into an SVG path primitive in absolute scene CSS coordinates. */
export function buildOutlinePrimitive(geometry) {
    const thickness = Math.max(OUTLINE_THICKNESS_MIN, round(geometry.thickness));
    const corners = normaliseCorners(Array.isArray(geometry.corners) && geometry.corners.length === 4
        ? geometry.corners
        : outlineBoxCorners(geometry.centerX, geometry.centerY, geometry.width, geometry.height, geometry.rotation));
    const d = geometry.style === 'corners'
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
export function buildOutlinePrimitives(geometries) {
    return geometries.map(buildOutlinePrimitive);
}
