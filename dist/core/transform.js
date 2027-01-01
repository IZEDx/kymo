// Shared layer placement: nine point anchors select a scene reference point, layer anchor point and growth
// direction. Placement is an absolute box in mixed px/% lengths with inward-positive offsets; rotation/mirror/
// opacity and blend are generic layer properties. No layer implements placement itself.
/**
 * Canonical 3x3 point anchors. Each anchor selects the scene reference point, the matching layer anchor point and
 * the direction width/height grow from it. `fill` and the old full-row/full-column names (`top`, `bottom`, `left`,
 * `right`) are removed; use a point anchor with the desired size/offsets.
 */
export const ANCHORS = [
    'topLeft',
    'topCenter',
    'topRight',
    'leftCenter',
    'center',
    'rightCenter',
    'bottomLeft',
    'bottomCenter',
    'bottomRight'
];
const ANCHOR_POINTS = {
    topLeft: { x: 0, y: 0 },
    topCenter: { x: 0.5, y: 0 },
    topRight: { x: 1, y: 0 },
    leftCenter: { x: 0, y: 0.5 },
    center: { x: 0.5, y: 0.5 },
    rightCenter: { x: 1, y: 0.5 },
    bottomLeft: { x: 0, y: 1 },
    bottomCenter: { x: 0.5, y: 1 },
    bottomRight: { x: 1, y: 1 }
};
/** Return true when `value` is one of the nine canonical `ANCHORS`. */
export function isAnchor(value) {
    return typeof value === 'string' && ANCHORS.includes(value);
}
/** Normalize an anchor input, falling back to `'center'` for missing/unknown runtime values. */
export function normalizeAnchor(value) {
    return isAnchor(value) ? value : 'center';
}
/** Fractional reference point of an anchor (`{ x, y }` each in `0`, `0.5`, `1`); unknown/undefined -> centre. */
export function anchorPoint(anchor) {
    const point = ANCHOR_POINTS[normalizeAnchor(anchor)];
    return { x: point.x, y: point.y };
}
/**
 * Inward-positive offset signs for an anchor: left and centre columns use `+x` right; the right column uses `+x`
 * left. Top and middle rows use `+y` down; the bottom row uses `+y` up. Unknown/undefined -> centre (`+1, +1`).
 */
export function anchorSigns(anchor) {
    const point = anchorPoint(anchor);
    return {
        x: point.x === 1 ? -1 : 1,
        y: point.y === 1 ? -1 : 1
    };
}
const LENGTH_PATTERN = /^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)\s*(%|px)?$/;
/** Round a finite value to at most three decimal places and normalize `-0` to `0`. */
function roundLength(value) {
    if (!Number.isFinite(value))
        return 0;
    const rounded = Math.round(value * 1000) / 1000;
    return Object.is(rounded, -0) ? 0 : rounded;
}
/**
 * Parse a length input: finite numbers (CSS px), `'N%'` strings, `'Npx'` strings and bare numeric strings (treated
 * as px). Returns `null` for empty, non-finite or unparseable input.
 */
export function parseLength(input) {
    if (typeof input === 'number') {
        return Number.isFinite(input) ? { value: input, unit: 'px' } : null;
    }
    if (typeof input !== 'string')
        return null;
    const match = LENGTH_PATTERN.exec(input.trim());
    if (!match)
        return null;
    const value = Number(match[1]);
    if (!Number.isFinite(value))
        return null;
    return { value, unit: match[2] === '%' ? '%' : 'px' };
}
/** Format a numeric magnitude in a unit: px returns a rounded number, `%` returns a rounded `'N%'` string. */
export function formatLength(value, unit = 'px') {
    const rounded = roundLength(value);
    if (unit === '%')
        return `${rounded}%`;
    return rounded;
}
/**
 * Normalize an arbitrary length input to a `Length` in its stored unit: px and px strings become numbers, percent
 * strings are kept as rounded `'N%'` strings, and missing/invalid input returns `fallback` (normalized).
 */
export function normalizeLength(input, fallback = 0) {
    const parsed = parseLength(input);
    if (parsed)
        return formatLength(parsed.value, parsed.unit);
    const fallbackParsed = parseLength(fallback);
    if (!fallbackParsed)
        return 0;
    return formatLength(fallbackParsed.value, fallbackParsed.unit);
}
/** Unit of a length input (normalized first); invalid/undefined input uses the fallback's unit (px if invalid). */
export function lengthUnit(length, fallback = 0) {
    const parsed = parseLength(length) ?? parseLength(fallback);
    return parsed?.unit ?? 'px';
}
/**
 * Resolve a length input to CSS pixels against a basis (scene width, height or minimum dimension). Missing/invalid
 * input uses `fallback`; non-finite bases resolve percent lengths to `0` and are treated as non-finite fallbacks.
 */
export function resolveLength(length, basis, fallback = 0) {
    const parsed = parseLength(length) ??
        parseLength(fallback) ?? { value: 0, unit: 'px' };
    const safeBasis = Number.isFinite(basis) ? basis : 0;
    if (parsed.unit === '%') {
        const resolved = (parsed.value / 100) * safeBasis;
        return Number.isFinite(resolved) ? resolved : 0;
    }
    return Number.isFinite(parsed.value) ? parsed.value : 0;
}
/**
 * Convert a length to a target unit (`px` or `%`) using the given basis, returning a normalized `Length` with
 * derived values rounded to at most three decimals. Missing/invalid input uses `fallback` first.
 */
export function convertLength(length, basis, unit, fallback = 0) {
    const px = resolveLength(length, basis, fallback);
    if (unit === 'px')
        return formatLength(px, 'px');
    const safeBasis = Number.isFinite(basis) && basis !== 0 ? basis : 0;
    if (safeBasis === 0)
        return formatLength(0, '%');
    return formatLength((px / safeBasis) * 100, '%');
}
/**
 * Supported layer blend modes; `normal` is the default and unknown runtime values (including the unsupported
 * `'overlay'` string) fall back to it.
 */
export const BLEND_MODES = ['normal', 'add', 'screen', 'multiply'];
/** Fully resolved default free `Transform`: `center` anchor, zero offsets, full-scene size, screen rotation, no mirror, opacity `1`, blend `'normal'`. */
export const DEFAULT_TRANSFORM = {
    anchor: 'center',
    x: 0,
    y: 0,
    width: '100%',
    height: '100%',
    rotation: 0,
    mirror: { x: false, y: false },
    opacity: 1,
    blend: 'normal'
};
/** Fully resolved default locked-dimension square placement: `center` anchor, zero offsets, `size: '100%'` of the scene's minimum dimension. */
export const DEFAULT_LOCKED_TRANSFORM = {
    anchor: 'center',
    x: 0,
    y: 0,
    size: '100%',
    rotation: 0,
    mirror: { x: false, y: false },
    opacity: 1,
    blend: 'normal'
};
function finiteOr(value, fallback) {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}
function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
}
/**
 * Normalize transform input into a canonical `Transform`: valid anchor (default `'center'`), lengths normalized in
 * their stored units, non-finite values falling back to defaults, `mirror` expanded to `{ x, y }`, opacity clamped
 * `0..1`, and blend validated. Free layers keep `width`/`height` (dropping `size`); locked-dimension layers keep
 * `size` (dropping `width`/`height`). Never mutates the input.
 */
export function normalizeTransform(transform, lockedDimensions = false) {
    const t = transform && typeof transform === 'object' ? transform : {};
    const anchor = normalizeAnchor(t.anchor);
    const x = normalizeLength(t.x, 0);
    const y = normalizeLength(t.y, 0);
    const rotation = finiteOr(t.rotation, 0);
    const mirror = typeof t.mirror === 'boolean'
        ? { x: t.mirror, y: t.mirror }
        : { x: Boolean(t.mirror?.x), y: Boolean(t.mirror?.y) };
    const opacity = clamp(finiteOr(t.opacity, 1), 0, 1);
    const blend = BLEND_MODES.includes(t.blend) ? t.blend : 'normal';
    if (lockedDimensions) {
        return {
            anchor,
            x,
            y,
            size: normalizeLength(t.size, '100%'),
            rotation,
            mirror,
            opacity,
            blend
        };
    }
    return {
        anchor,
        x,
        y,
        width: normalizeLength(t.width, '100%'),
        height: normalizeLength(t.height, '100%'),
        rotation,
        mirror,
        opacity,
        blend
    };
}
/**
 * Switch an anchor while keeping the current width/height (free) or size (locked) and resetting `x`/`y` to `0`,
 * snapping the box to the new anchor's scene reference point. Preserves rotation, mirror, opacity and blend.
 * Detects locked transforms from the presence of `size` without `width`/`height` unless `lockedDimensions` is
 * passed explicitly.
 */
export function switchAnchor(transform, anchor, lockedDimensions) {
    const t = transform && typeof transform === 'object' ? transform : {};
    const locked = typeof lockedDimensions === 'boolean'
        ? lockedDimensions
        : t.size !== undefined && t.width === undefined && t.height === undefined;
    const normalized = normalizeTransform(t, locked);
    return {
        ...normalized,
        anchor: normalizeAnchor(anchor),
        x: 0,
        y: 0
    };
}
/**
 * Resolve a `Transform` input against a scene size (finite sizes clamped to at least `1` pixel) into pixel-space
 * placement and rig state. Applies defaults and tolerant fallbacks for unknown anchors/blends and non-finite
 * numbers, resolves px/percent lengths against scene width/height (or minimum dimension for locked `size`),
 * clamps box dimensions to at least `1` CSS px (after optional transient scale multipliers), applies the
 * inward-positive anchor offset signs and growth direction, and never clamps position to the canvas. Rotation and
 * mirror are around the box centre. Pure and shared by every layer; the scene applies the result to its rig.
 */
export function resolveTransform(transform, canvas, options) {
    const locked = options?.lockedDimensions === true;
    const normalized = normalizeTransform(transform, locked);
    const width = Math.max(1, finiteOr(canvas.width, 1));
    const height = Math.max(1, finiteOr(canvas.height, 1));
    const minDim = Math.min(width, height);
    const scaleX = finiteOr(options?.scaleX, 1);
    const scaleY = finiteOr(options?.scaleY, 1);
    let boxWidth;
    let boxHeight;
    if (locked) {
        const resolvedSize = resolveLength(normalized.size, minDim, '100%');
        boxWidth = Math.max(1, resolvedSize * scaleX);
        boxHeight = boxWidth;
    }
    else {
        const resolvedWidth = resolveLength(normalized.width, width, '100%');
        const resolvedHeight = resolveLength(normalized.height, height, '100%');
        boxWidth = Math.max(1, resolvedWidth * scaleX);
        boxHeight = Math.max(1, resolvedHeight * scaleY);
    }
    const anchor = normalized.anchor ?? 'center';
    const point = anchorPoint(anchor);
    const signs = anchorSigns(anchor);
    const dx = resolveLength(normalized.x, width, 0);
    const dy = resolveLength(normalized.y, height, 0);
    const anchorX = point.x * width + signs.x * dx;
    const anchorY = point.y * height + signs.y * dy;
    const left = point.x === 0 ? anchorX : point.x === 0.5 ? anchorX - boxWidth / 2 : anchorX - boxWidth;
    const top = point.y === 0 ? anchorY : point.y === 0.5 ? anchorY - boxHeight / 2 : anchorY - boxHeight;
    const mirror = normalized.mirror;
    const mirrorX = typeof mirror === 'boolean' ? mirror : Boolean(mirror?.x);
    const mirrorY = typeof mirror === 'boolean' ? mirror : Boolean(mirror?.y);
    const blend = BLEND_MODES.includes(normalized.blend)
        ? normalized.blend
        : 'normal';
    return {
        anchor,
        x: left,
        y: top,
        width: boxWidth,
        height: boxHeight,
        centerX: left + boxWidth / 2,
        centerY: top + boxHeight / 2,
        rotation: finiteOr(normalized.rotation, 0),
        mirrorX,
        mirrorY,
        opacity: clamp(finiteOr(normalized.opacity, 1), 0, 1),
        blend
    };
}
