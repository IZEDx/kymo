// 3D view configuration, projection/camera constants and pure pointer/hit-test helpers shared by the render
// `Scene`, Svelte `<Scene>` and tests. No three.js/Svelte imports so normalization and geometry stay Node-safe.
/** Default 3D view enabled state (`false`: flat 2D rendering unless enabled by config or the debug 3D button). */
export const VIEW3D_DEFAULT_ENABLED = false;
/** Default camera yaw in degrees (`-20`; negative places the camera on the LEFT/negative-x side). */
export const VIEW3D_DEFAULT_YAW = -20;
/** Default camera pitch in degrees above the horizon (`28`). */
export const VIEW3D_DEFAULT_PITCH = 28;
/** Default orthographic zoom factor (`1`). */
export const VIEW3D_DEFAULT_ZOOM = 1;
/** Minimum accepted orthographic zoom factor (`0.25`). */
export const VIEW3D_ZOOM_MIN = 0.25;
/** Maximum accepted orthographic zoom factor (`4`). */
export const VIEW3D_ZOOM_MAX = 4;
/** Minimum accepted camera pitch in degrees (`-85`). */
export const VIEW3D_PITCH_MIN = -85;
/** Maximum accepted camera pitch in degrees (`85`). */
export const VIEW3D_PITCH_MAX = 85;
/** Supported rotate-drag mouse button names, ordered to match DOM `MouseEvent.button` 0/1/2. */
export const VIEW3D_ROTATE_BUTTONS = ['primary', 'middle', 'secondary'];
/** Default rotate-drag button (`'primary'`, DOM button `0`). */
export const VIEW3D_DEFAULT_ROTATE_BUTTON = 'primary';
function finiteNumber(value, fallback) {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}
/** Wrap a finite yaw angle in degrees to `(-180, 180]`. */
export function normalizeView3DYaw(yaw) {
    const wrapped = ((((yaw + 180) % 360) + 360) % 360) - 180;
    const result = wrapped === -180 ? 180 : wrapped;
    return Object.is(result, -0) ? 0 : result;
}
/** Clamp a finite pitch angle in degrees to `-85..85`. */
export function clampView3DPitch(pitch) {
    return Math.min(VIEW3D_PITCH_MAX, Math.max(VIEW3D_PITCH_MIN, pitch));
}
/** Clamp a finite zoom factor to `0.25..4`. */
export function clampView3DZoom(zoom) {
    return Math.min(VIEW3D_ZOOM_MAX, Math.max(VIEW3D_ZOOM_MIN, zoom));
}
/** Map a rotate button name to its DOM `MouseEvent.button` index (`primary` 0, `middle` 1, `secondary` 2). */
export function rotateButtonToDomButton(button) {
    return VIEW3D_ROTATE_BUTTONS.indexOf(button);
}
/** Alias of {@link rotateButtonToDomButton} with explicit `view3D` naming. */
export function view3DRotateButtonToDomButton(button) {
    return rotateButtonToDomButton(button);
}
/**
 * Normalize 3D view input: `false` disables; `true` enables; an object uses its boolean `enabled` when present and
 * otherwise `fallbackEnabled`; `null`/`undefined` use `fallbackEnabled` (default `false`). Angles/zoom clamp or wrap
 * with finite fallbacks, non-boolean toggles fall back to `true`, and invalid rotate buttons fall back to `'primary'`.
 */
export function normalizeView3DOptions(input, fallbackEnabled = VIEW3D_DEFAULT_ENABLED) {
    const fallback = typeof fallbackEnabled === 'boolean' ? fallbackEnabled : VIEW3D_DEFAULT_ENABLED;
    let enabled = fallback;
    let options = {};
    if (input === true) {
        enabled = true;
    }
    else if (input === false) {
        enabled = false;
    }
    else if (input && typeof input === 'object') {
        options = input;
        enabled = typeof options.enabled === 'boolean' ? options.enabled : fallback;
    }
    const rawAngle = options.angle && typeof options.angle === 'object' ? options.angle : {};
    const yaw = normalizeView3DYaw(finiteNumber(rawAngle.yaw, VIEW3D_DEFAULT_YAW));
    const pitch = clampView3DPitch(finiteNumber(rawAngle.pitch, VIEW3D_DEFAULT_PITCH));
    const zoom = clampView3DZoom(finiteNumber(options.zoom, VIEW3D_DEFAULT_ZOOM));
    const rotate = typeof options.rotate === 'boolean' ? options.rotate : true;
    const zoomControl = typeof options.zoomControl === 'boolean' ? options.zoomControl : true;
    const rotateButton = VIEW3D_ROTATE_BUTTONS.includes(options.rotateButton)
        ? options.rotateButton
        : VIEW3D_DEFAULT_ROTATE_BUTTON;
    return {
        enabled,
        angle: { yaw, pitch },
        zoom,
        rotate,
        zoomControl,
        rotateButton
    };
}
/**
 * Unit direction from the orbit center toward the camera in world coordinates (x right, y up, z toward viewer).
 * Negative yaw places the camera on negative x (left); positive pitch raises it above the horizon.
 */
export function view3DCameraDirection(yaw, pitch) {
    const yawRad = (yaw * Math.PI) / 180;
    const pitchRad = (pitch * Math.PI) / 180;
    const cosPitch = Math.cos(pitchRad);
    return {
        x: Math.sin(yawRad) * cosPitch,
        y: Math.sin(pitchRad),
        z: Math.cos(yawRad) * cosPitch
    };
}
/**
 * Robust point-in-convex-polygon test for a quadrilateral ordered around its perimeter (either winding). Boundary
 * points count as inside; degenerate zero-area quads return `false`.
 */
export function pointInConvexQuad(point, corners, epsilon = 1e-7) {
    const count = corners.length;
    if (count < 3)
        return false;
    let sign = 0;
    let nonZero = false;
    for (let index = 0; index < count; index += 1) {
        const a = corners[index];
        const b = corners[(index + 1) % count];
        const cross = (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x);
        if (Math.abs(cross) <= epsilon)
            continue;
        const current = cross > 0 ? 1 : -1;
        if (sign === 0) {
            sign = current;
            nonZero = true;
        }
        else if (sign !== current) {
            return false;
        }
    }
    return nonZero;
}
/**
 * Solve the affine mapping from a parallelogram defined by TL/TR/BR/BL corners: returns `{ u, v }` with
 * `p = TL + u * (TR - TL) + v * (BL - TL)`, or `null` for a degenerate quad. `u` and `v` are not clamped.
 */
export function quadLocalCoordinates(point, corners) {
    const [tl, tr, , bl] = corners;
    const ax = tr.x - tl.x;
    const ay = tr.y - tl.y;
    const bx = bl.x - tl.x;
    const by = bl.y - tl.y;
    const det = ax * by - ay * bx;
    if (!Number.isFinite(det) || Math.abs(det) < 1e-9)
        return null;
    const qx = point.x - tl.x;
    const qy = point.y - tl.y;
    const u = (qx * by - qy * bx) / det;
    const v = (ax * qy - ay * qx) / det;
    if (!Number.isFinite(u) || !Number.isFinite(v))
        return null;
    return { u, v };
}
/** Clamp a pointer `u`/`v` fraction into `0..1` (non-finite values become `0`). */
export function clampHitFraction(value) {
    if (!Number.isFinite(value))
        return 0;
    return Math.min(1, Math.max(0, value));
}
