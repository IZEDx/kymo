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
];
/**
 * Supported layer blend modes; `normal` is the default and unknown runtime values (including the unsupported
 * `'overlay'` string) fall back to it.
 */
export const BLEND_MODES = ['normal', 'add', 'screen', 'multiply'];
const PRESETS = {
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
/** Fully resolved default `Transform` input: `fill` anchor, zero offset, scale `{ x: 1, y: 1 }`, rotation `0`, no mirror, opacity `1`, `z: 0`, blend `'normal'`. */
export const DEFAULT_TRANSFORM = {
    anchor: 'fill',
    offset: { x: 0, y: 0 },
    scale: { x: 1, y: 1 },
    rotation: 0,
    mirror: { x: false, y: false },
    opacity: 1,
    z: 0,
    blend: 'normal'
};
function finiteOr(value, fallback) {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}
function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
}
/** Fractional `{ x, y, width, height }` box preset (all values in `0..1` canvas fractions) for an anchor; invalid/undefined anchors fall back to `fill`. */
export function presetBox(anchor) {
    return PRESETS[anchor] ?? PRESETS.fill;
}
/**
 * Resolve a `Transform` input against a canvas size (finite sizes clamped to at least `1` pixel) into pixel-space
 * placement and rig state. Applies defaults and tolerant fallbacks for unknown anchors/blends and non-finite
 * numbers, clamps scale to `0.05..8`, offsets to `-1..1`, keeps the box centre inside the canvas (converting API
 * up-positive `y` to canvas down-positive coordinates) and folds mirror flags into signed `scaleX`/`scaleY`. Pure
 * and shared by every layer; the scene applies the result to its transform rig.
 */
export function resolveTransform(transform, canvas) {
    const t = transform ?? {};
    const anchor = ANCHORS.includes(t.anchor) ? t.anchor : 'fill';
    const box = presetBox(anchor);
    const width = Math.max(1, finiteOr(canvas.width, 1));
    const height = Math.max(1, finiteOr(canvas.height, 1));
    let scaleX = 1;
    let scaleY = 1;
    if (typeof t.scale === 'number') {
        scaleX = finiteOr(t.scale, 1);
        scaleY = scaleX;
    }
    else if (t.scale && typeof t.scale === 'object') {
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
    const blend = BLEND_MODES.includes(t.blend) ? t.blend : 'normal';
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
