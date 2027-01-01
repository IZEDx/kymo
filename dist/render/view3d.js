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
/** Base rotate-drag mouse button names, ordered to match DOM `MouseEvent.button` 0/1/2. */
export const VIEW3D_ROTATE_BASE_BUTTONS = ['left', 'middle', 'right'];
/** Supported rotate-drag modifier prefixes (`shift`, `ctrl`, `alt`; meta is intentionally ignored). */
export const VIEW3D_ROTATE_MODIFIERS = ['shift', 'ctrl', 'alt'];
/**
 * Supported rotate-drag combos: bare buttons `left`/`middle`/`right` plus modifier variants
 * `shift_left`/`ctrl_left`/`alt_left`, `shift_middle`/`ctrl_middle`/`alt_middle` and
 * `shift_right`/`ctrl_right`/`alt_right`. Modifier sets match exactly on shift/ctrl/alt; meta is ignored.
 */
export const VIEW3D_ROTATE_BUTTONS = [
    'left',
    'middle',
    'right',
    'shift_left',
    'ctrl_left',
    'alt_left',
    'shift_middle',
    'ctrl_middle',
    'alt_middle',
    'shift_right',
    'ctrl_right',
    'alt_right'
];
/** Default rotate-drag combo (`'left'`, DOM button `0`, no modifiers); normalized default is `['left']`. */
export const VIEW3D_DEFAULT_ROTATE_BUTTON = 'left';
/** Default normalized rotate-drag combo list (`['left']`). */
export const VIEW3D_DEFAULT_ROTATE_BUTTONS = ['left'];
function buildComboInfo() {
    const entries = {};
    for (const button of VIEW3D_ROTATE_BASE_BUTTONS) {
        entries[button] = { button, shift: false, ctrl: false, alt: false };
        for (const modifier of VIEW3D_ROTATE_MODIFIERS) {
            entries[`${modifier}_${button}`] = {
                button,
                shift: modifier === 'shift',
                ctrl: modifier === 'ctrl',
                alt: modifier === 'alt'
            };
        }
    }
    return entries;
}
const COMBO_INFO = buildComboInfo();
/** Parse a rotate combo string into its base button and modifier set, or `null` when invalid. */
export function parseView3DRotateButton(value) {
    if (typeof value !== 'string')
        return null;
    const info = COMBO_INFO[value];
    return info ? { ...info } : null;
}
/** Normalize a rotateButton option (single combo or array) to a non-empty array: invalid entries are dropped and omitted/empty/all-invalid falls back to `['left']`. */
export function normalizeRotateButtons(input) {
    const source = Array.isArray(input)
        ? input
        : input === undefined || input === null
            ? []
            : [input];
    const result = [];
    for (const entry of source) {
        if (typeof entry === 'string' && COMBO_INFO[entry]) {
            result.push(entry);
        }
    }
    return result.length > 0 ? result : [...VIEW3D_DEFAULT_ROTATE_BUTTONS];
}
/** True when two rotate-button arrays contain the same combos in the same order. */
export function rotateButtonListsEqual(a, b) {
    if (a.length !== b.length)
        return false;
    for (let index = 0; index < a.length; index += 1) {
        if (a[index] !== b[index])
            return false;
    }
    return true;
}
/**
 * Match a rotate combo against a pointer/mouse press: the DOM button must match and the pressed shift/ctrl/alt
 * set must equal the combo's modifier set exactly (`shift_left` requires Shift held and Ctrl/Alt not held). Meta is
 * ignored rather than blocking a match.
 */
export function rotateButtonMatchesEvent(combo, event) {
    const info = COMBO_INFO[combo];
    if (!info)
        return false;
    const button = VIEW3D_ROTATE_BASE_BUTTONS.indexOf(info.button);
    if (event.button !== button)
        return false;
    return (Boolean(event.shiftKey) === info.shift &&
        Boolean(event.ctrlKey) === info.ctrl &&
        Boolean(event.altKey) === info.alt);
}
/**
 * True when any configured rotate combo matches a press (single combo or array accepted; invalid entries ignored,
 * omitted/all-invalid falls back to `['left']`).
 */
export function view3DMatchesRotateButton(rotateButton, event) {
    return normalizeRotateButtons(rotateButton).some((combo) => rotateButtonMatchesEvent(combo, event));
}
/**
 * True when the currently held shift/ctrl/alt modifier set matches a configured rotate combo that requires at
 * least one modifier (used for grabby hover cursor feedback while a modifier is held over the scene).
 */
export function rotateModifiersActive(rotateButton, modifiers) {
    const shift = Boolean(modifiers.shiftKey);
    const ctrl = Boolean(modifiers.ctrlKey);
    const alt = Boolean(modifiers.altKey);
    for (const combo of rotateButton) {
        const info = COMBO_INFO[combo];
        if (!info)
            continue;
        if (!info.shift && !info.ctrl && !info.alt)
            continue;
        if (info.shift === shift && info.ctrl === ctrl && info.alt === alt)
            return true;
    }
    return false;
}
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
/** Map a rotate combo name to its base DOM `MouseEvent.button` index (`left` 0, `middle` 1, `right` 2; unknown `-1`). */
export function rotateButtonToDomButton(button) {
    const info = COMBO_INFO[button];
    return info ? VIEW3D_ROTATE_BASE_BUTTONS.indexOf(info.button) : -1;
}
/** Alias of {@link rotateButtonToDomButton} with explicit `view3D` naming. */
export function view3DRotateButtonToDomButton(button) {
    return rotateButtonToDomButton(button);
}
/**
 * Normalize 3D view input: `false` disables; `true` enables; an object uses its boolean `enabled` when present and
 * otherwise `fallbackEnabled`; `null`/`undefined` use `fallbackEnabled` (default `false`). Angles/zoom clamp or wrap
 * with finite fallbacks, non-boolean toggles fall back to `true`, and rotate buttons normalize to a non-empty array
 * (single values accepted, invalid entries dropped, empty/all-invalid/omitted -> `['left']`).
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
    const rotateButton = normalizeRotateButtons(options.rotateButton);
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
