import type {
	HitRegion,
	LayerInteractionKind,
	LayerInteractionPhase,
	ProposedBox,
	SnapGuide
} from '../core/manipulation.js';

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
export const VIEW3D_ROTATE_BASE_BUTTONS = ['left', 'middle', 'right'] as const;
/** Base rotate-drag mouse button (`left` DOM 0, `middle` DOM 1, `right` DOM 2). */
export type View3DRotateBaseButton = (typeof VIEW3D_ROTATE_BASE_BUTTONS)[number];
/** Supported rotate-drag modifier prefixes (`shift`, `ctrl`, `alt`; meta is intentionally ignored). */
export const VIEW3D_ROTATE_MODIFIERS = ['shift', 'ctrl', 'alt'] as const;
/** Rotate-drag modifier prefix name. */
export type View3DRotateModifier = (typeof VIEW3D_ROTATE_MODIFIERS)[number];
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
] as const;
/** Rotate-drag combo name from `VIEW3D_ROTATE_BUTTONS`. */
export type View3DRotateButton = (typeof VIEW3D_ROTATE_BUTTONS)[number];
/** Default rotate-drag combo (`'left'`, DOM button `0`, no modifiers); normalized default is `['left']`. */
export const VIEW3D_DEFAULT_ROTATE_BUTTON: View3DRotateButton = 'left';
/** Default normalized rotate-drag combo list (`['left']`). */
export const VIEW3D_DEFAULT_ROTATE_BUTTONS: readonly View3DRotateButton[] = ['left'];

/** Parsed rotate combo: base DOM button plus its exact required modifier set. */
export type ParsedView3DRotateButton = {
	/** Base DOM button name (`left`/`middle`/`right`). */
	button: View3DRotateBaseButton;
	/** Whether Shift is part of the combo. */
	shift: boolean;
	/** Whether Control is part of the combo. */
	ctrl: boolean;
	/** Whether Alt is part of the combo. */
	alt: boolean;
};

function buildComboInfo(): Record<View3DRotateButton, ParsedView3DRotateButton> {
	const entries = {} as Record<View3DRotateButton, ParsedView3DRotateButton>;
	for (const button of VIEW3D_ROTATE_BASE_BUTTONS) {
		entries[button] = { button, shift: false, ctrl: false, alt: false };
		for (const modifier of VIEW3D_ROTATE_MODIFIERS) {
			entries[`${modifier}_${button}` as View3DRotateButton] = {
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
export function parseView3DRotateButton(value: unknown): ParsedView3DRotateButton | null {
	if (typeof value !== 'string') return null;
	const info = COMBO_INFO[value as View3DRotateButton];
	return info ? { ...info } : null;
}

/** Normalize a rotateButton option (single combo or array) to a non-empty array: invalid entries are dropped and omitted/empty/all-invalid falls back to `['left']`. */
export function normalizeRotateButtons(input: unknown): View3DRotateButton[] {
	const source = Array.isArray(input)
		? input
		: input === undefined || input === null
			? []
			: [input];
	const result: View3DRotateButton[] = [];
	for (const entry of source) {
		if (typeof entry === 'string' && COMBO_INFO[entry as View3DRotateButton]) {
			result.push(entry as View3DRotateButton);
		}
	}
	return result.length > 0 ? result : [...VIEW3D_DEFAULT_ROTATE_BUTTONS];
}

/** True when two rotate-button arrays contain the same combos in the same order. */
export function rotateButtonListsEqual(
	a: readonly View3DRotateButton[],
	b: readonly View3DRotateButton[]
): boolean {
	if (a.length !== b.length) return false;
	for (let index = 0; index < a.length; index += 1) {
		if (a[index] !== b[index]) return false;
	}
	return true;
}

/** Mouse/pointer event fields used to match a rotate combo. */
export type View3DRotateEventInput = {
	/** DOM `MouseEvent.button` number (`0` left, `1` middle, `2` right). */
	button: number;
	/** Shift modifier state. */
	shiftKey?: boolean;
	/** Control modifier state. */
	ctrlKey?: boolean;
	/** Alt modifier state. */
	altKey?: boolean;
};

/**
 * Match a rotate combo against a pointer/mouse press: the DOM button must match and the pressed shift/ctrl/alt
 * set must equal the combo's modifier set exactly (`shift_left` requires Shift held and Ctrl/Alt not held). Meta is
 * ignored rather than blocking a match.
 */
export function rotateButtonMatchesEvent(
	combo: View3DRotateButton,
	event: View3DRotateEventInput
): boolean {
	const info = COMBO_INFO[combo];
	if (!info) return false;
	const button = VIEW3D_ROTATE_BASE_BUTTONS.indexOf(info.button);
	if (event.button !== button) return false;
	return (
		Boolean(event.shiftKey) === info.shift &&
		Boolean(event.ctrlKey) === info.ctrl &&
		Boolean(event.altKey) === info.alt
	);
}

/**
 * True when any configured rotate combo matches a press (single combo or array accepted; invalid entries ignored,
 * omitted/all-invalid falls back to `['left']`).
 */
export function view3DMatchesRotateButton(
	rotateButton: View3DRotateButton | readonly View3DRotateButton[] | undefined,
	event: View3DRotateEventInput
): boolean {
	return normalizeRotateButtons(rotateButton).some((combo) =>
		rotateButtonMatchesEvent(combo, event)
	);
}

/**
 * True when the currently held shift/ctrl/alt modifier set matches a configured rotate combo that requires at
 * least one modifier (used for grabby hover cursor feedback while a modifier is held over the scene).
 */
export function rotateModifiersActive(
	rotateButton: readonly View3DRotateButton[],
	modifiers: { shiftKey?: boolean; ctrlKey?: boolean; altKey?: boolean }
): boolean {
	const shift = Boolean(modifiers.shiftKey);
	const ctrl = Boolean(modifiers.ctrlKey);
	const alt = Boolean(modifiers.altKey);
	for (const combo of rotateButton) {
		const info = COMBO_INFO[combo];
		if (!info) continue;
		if (!info.shift && !info.ctrl && !info.alt) continue;
		if (info.shift === shift && info.ctrl === ctrl && info.alt === alt) return true;
	}
	return false;
}

/** Camera orbit angles in degrees: yaw wraps to `(-180, 180]`, pitch clamps to `-85..85`. */
export type View3DAngle = {
	/** Horizontal orbit angle in degrees; negative puts the camera on the negative-x (left) side. */
	yaw?: number;
	/** Vertical orbit angle in degrees above the horizon; clamped `-85..85`. */
	pitch?: number;
};

/**
 * 3D view configuration input. Every field is optional; omitted/invalid fields use the documented defaults.
 * `enabled` defaults to `false` (flat 2D); an explicit boolean `true` or `enabled: true` enables the 3D view.
 */
export type View3DOptions = {
	/** Whether the 3D view is enabled; defaults to `false`. */
	enabled?: boolean;
	/** Initial/orbit camera angles in degrees; defaults to yaw `-20` (camera on the left) and pitch `28`. */
	angle?: View3DAngle;
	/** Orthographic zoom factor clamped `0.25..4`; defaults to `1`. */
	zoom?: number;
	/** Whether pointer drag rotation is active; defaults to `true`. */
	rotate?: boolean;
	/** Whether wheel zooming is active; defaults to `true`. */
	zoomControl?: boolean;
	/**
	 * Mouse button combo(s) used for drag rotation: a single `View3DRotateButton` or an array (for example
	 * `['middle', 'shift_left']`). A single value is normalized to a one-element array; invalid entries are dropped;
	 * omitted/all-invalid/empty becomes `['left']`. Combos match DOM button plus exact shift/ctrl/alt modifier set
	 * (`meta` ignored). Default `['left']`.
	 */
	rotateButton?: View3DRotateButton | readonly View3DRotateButton[];
};

/** Normalized, fully resolved 3D view state exposed by `Scene.view3D`. */
export type ResolvedView3D = {
	/** Whether 3D rendering and camera controls are active. */
	enabled: boolean;
	/** Wrapped yaw and clamped pitch in degrees. */
	angle: { yaw: number; pitch: number };
	/** Zoom factor clamped `0.25..4`. */
	zoom: number;
	/** Whether pointer drag rotation is active. */
	rotate: boolean;
	/** Whether wheel zooming is active. */
	zoomControl: boolean;
	/** Normalized non-empty rotate-drag combo array (default `['left']`). */
	rotateButton: View3DRotateButton[];
};

/** A 2D point in scene CSS pixel coordinates (origin top-left, y down). */
export type LayerPoint = { x: number; y: number };

/**
 * One visible layer under a pointer position: `corners` are the layer box's projected corners in scene CSS pixels
 * ordered clockwise TL, TR, BR, BL; `localX`/`localY` are layer-local CSS pixels from the box's top-left in
 * unrotated box space and `u`/`v` are their `0..1` normalized fractions.
 */
export type LayerHit = {
	/** Layer id assigned by the scene. */
	id: string;
	/** Layer type key. */
	type: string;
	/** Effective numeric draw-order key (ties resolve by registration sequence). */
	orderId: number;
	/** Projected box corners in clockwise TL, TR, BR, BL order. */
	corners: [LayerPoint, LayerPoint, LayerPoint, LayerPoint];
	/** Local x in CSS pixels from the box's top-left. */
	localX: number;
	/** Local y in CSS pixels from the box's top-left. */
	localY: number;
	/** Horizontal fraction `localX / width` in `0..1`. */
	u: number;
	/** Vertical fraction `localY / height` in `0..1`. */
	v: number;
	/** Resolved box width in CSS pixels. */
	width: number;
	/** Resolved box height in CSS pixels. */
	height: number;
};

/** Layer pointer event names emitted by the engine and forwarded by `<Scene>`. */
export type LayerPointerEventType =
	'pointerdown' | 'pointermove' | 'pointerup' | 'pointerenter' | 'pointerleave';

/**
 * Layer pointer event payload emitted by `Scene.subscribeLayerPointer` (and `<Scene>` callbacks).
 * `layer` is the topmost hit or `null` on miss; `hits` is the complete topmost-first hit stack (`[]` on miss).
 * `x`/`y` are scene CSS pixels (origin top-left, y down) and `originalEvent` is the native `PointerEvent`.
 */
export type LayerPointerEvent = {
	/** Event name (`pointercancel` maps to `pointerup`; hover transitions emit `pointerenter`/`pointerleave`). */
	type: LayerPointerEventType;
	/** Topmost hit layer or `null` when the pointer misses every visible layer. */
	layer: LayerHit | null;
	/** Every visible layer under the pointer, ordered topmost first. */
	hits: LayerHit[];
	/** Scene CSS x coordinate (origin left). */
	x: number;
	/** Scene CSS y coordinate (origin top, y down). */
	y: number;
	/** Native client x coordinate in viewport pixels. */
	clientX: number;
	/** Native client y coordinate in viewport pixels. */
	clientY: number;
	/** Native pointer id. */
	pointerId: number;
	/** Native pointer type (`mouse`, `touch`, `pen`, ...). */
	pointerType: string;
	/** Native button number (`0` primary, `1` middle, `2` secondary). */
	button: number;
	/** Native pressed-button bitmask. */
	buttons: number;
	/** Shift modifier state. */
	shiftKey: boolean;
	/** Control modifier state. */
	ctrlKey: boolean;
	/** Alt modifier state. */
	altKey: boolean;
	/** Meta modifier state. */
	metaKey: boolean;
	/** The native `PointerEvent` that produced this event. */
	originalEvent: PointerEvent;
};

/**
 * High-level layer manipulation event payload emitted by `Scene.subscribeLayerMove`/`subscribeLayerResize` and
 * forwarded by `<Scene onlayermove onlayerresize>`. `hit` is the press hit snapshot; `start` is the pre-gesture
 * placement snapshot; `box` is the current proposed placement including soft scene start/centre/end-line snapping;
 * `guides` lists the active snapped scene lines (`[]` when none; `start`/`change`/`end` carry the guides of that
 * proposal and `cancel` carries the last known guides of the cancelled gesture). `locked` is true for
 * locked-dimension layers (`box` then carries `size` instead of `width`/`height`). Kymo never mutates transforms.
 */
export type LayerInteractionEvent = {
	/** Which event stream produced this payload: body drag `move` or edge/corner drag `resize`. */
	kind: LayerInteractionKind;
	/** Gesture phase: `start` on first crossing the 5 CSS px slop, `change` on later moves, `end` on release, `cancel` on cancellation. */
	phase: LayerInteractionPhase;
	/** Layer id being manipulated. */
	layerId: string;
	/** Hit region at press (`body` for layers without `outline.resizeCursor: true`, otherwise edge/corner regions). */
	region: HitRegion;
	/** Active pointer id (second pointers are ignored). */
	pointerId: number;
	/** Native pointer type (`mouse`, `touch`, `pen`, ...). */
	pointerType: string;
	/** Current pointer scene CSS x coordinate. */
	x: number;
	/** Current pointer scene CSS y coordinate. */
	y: number;
	/** Hit geometry snapshot at press (projected corners, u/v, width/height). */
	hit: LayerHit;
	/** Placement snapshot before the gesture started. */
	start: ProposedBox;
	/** Proposed placement for the current pointer including snapping. */
	box: ProposedBox;
	/** Active scene snap guides for this proposal (`[]` when nothing snapped or snapping is disabled). */
	guides: SnapGuide[];
	/** True when the layer uses locked-dimension square sizing (`size` box). */
	locked: boolean;
};

function finiteNumber(value: unknown, fallback: number): number {
	return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** Wrap a finite yaw angle in degrees to `(-180, 180]`. */
export function normalizeView3DYaw(yaw: number): number {
	const wrapped = ((((yaw + 180) % 360) + 360) % 360) - 180;
	const result = wrapped === -180 ? 180 : wrapped;
	return Object.is(result, -0) ? 0 : result;
}

/** Clamp a finite pitch angle in degrees to `-85..85`. */
export function clampView3DPitch(pitch: number): number {
	return Math.min(VIEW3D_PITCH_MAX, Math.max(VIEW3D_PITCH_MIN, pitch));
}

/** Clamp a finite zoom factor to `0.25..4`. */
export function clampView3DZoom(zoom: number): number {
	return Math.min(VIEW3D_ZOOM_MAX, Math.max(VIEW3D_ZOOM_MIN, zoom));
}

/** Map a rotate combo name to its base DOM `MouseEvent.button` index (`left` 0, `middle` 1, `right` 2; unknown `-1`). */
export function rotateButtonToDomButton(button: View3DRotateButton): number {
	const info = COMBO_INFO[button];
	return info ? VIEW3D_ROTATE_BASE_BUTTONS.indexOf(info.button) : -1;
}

/** Alias of {@link rotateButtonToDomButton} with explicit `view3D` naming. */
export function view3DRotateButtonToDomButton(button: View3DRotateButton): number {
	return rotateButtonToDomButton(button);
}

/**
 * Normalize 3D view input: `false` disables; `true` enables; an object uses its boolean `enabled` when present and
 * otherwise `fallbackEnabled`; `null`/`undefined` use `fallbackEnabled` (default `false`). Angles/zoom clamp or wrap
 * with finite fallbacks, non-boolean toggles fall back to `true`, and rotate buttons normalize to a non-empty array
 * (single values accepted, invalid entries dropped, empty/all-invalid/omitted -> `['left']`).
 */
export function normalizeView3DOptions(
	input?: boolean | View3DOptions | null,
	fallbackEnabled = VIEW3D_DEFAULT_ENABLED
): ResolvedView3D {
	const fallback =
		typeof fallbackEnabled === 'boolean' ? fallbackEnabled : VIEW3D_DEFAULT_ENABLED;
	let enabled = fallback;
	let options: View3DOptions = {};
	if (input === true) {
		enabled = true;
	} else if (input === false) {
		enabled = false;
	} else if (input && typeof input === 'object') {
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
export function view3DCameraDirection(
	yaw: number,
	pitch: number
): {
	x: number;
	y: number;
	z: number;
} {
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
export function pointInConvexQuad(
	point: LayerPoint,
	corners: readonly [LayerPoint, LayerPoint, LayerPoint, LayerPoint] | readonly LayerPoint[],
	epsilon = 1e-7
): boolean {
	const count = corners.length;
	if (count < 3) return false;
	let sign = 0;
	let nonZero = false;
	for (let index = 0; index < count; index += 1) {
		const a = corners[index];
		const b = corners[(index + 1) % count];
		const cross = (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x);
		if (Math.abs(cross) <= epsilon) continue;
		const current = cross > 0 ? 1 : -1;
		if (sign === 0) {
			sign = current;
			nonZero = true;
		} else if (sign !== current) {
			return false;
		}
	}
	return nonZero;
}

/**
 * Solve the affine mapping from a parallelogram defined by TL/TR/BR/BL corners: returns `{ u, v }` with
 * `p = TL + u * (TR - TL) + v * (BL - TL)`, or `null` for a degenerate quad. `u` and `v` are not clamped.
 */
export function quadLocalCoordinates(
	point: LayerPoint,
	corners: readonly [LayerPoint, LayerPoint, LayerPoint, LayerPoint]
): { u: number; v: number } | null {
	const [tl, tr, , bl] = corners;
	const ax = tr.x - tl.x;
	const ay = tr.y - tl.y;
	const bx = bl.x - tl.x;
	const by = bl.y - tl.y;
	const det = ax * by - ay * bx;
	if (!Number.isFinite(det) || Math.abs(det) < 1e-9) return null;
	const qx = point.x - tl.x;
	const qy = point.y - tl.y;
	const u = (qx * by - qy * bx) / det;
	const v = (ax * qy - ay * qx) / det;
	if (!Number.isFinite(u) || !Number.isFinite(v)) return null;
	return { u, v };
}

/** Clamp a pointer `u`/`v` fraction into `0..1` (non-finite values become `0`). */
export function clampHitFraction(value: number): number {
	if (!Number.isFinite(value)) return 0;
	return Math.min(1, Math.max(0, value));
}
