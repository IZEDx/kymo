/** Default 3D view enabled state (`false`: flat 2D rendering unless enabled by config or the debug 3D button). */
export declare const VIEW3D_DEFAULT_ENABLED = false;
/** Default camera yaw in degrees (`-20`; negative places the camera on the LEFT/negative-x side). */
export declare const VIEW3D_DEFAULT_YAW = -20;
/** Default camera pitch in degrees above the horizon (`28`). */
export declare const VIEW3D_DEFAULT_PITCH = 28;
/** Default orthographic zoom factor (`1`). */
export declare const VIEW3D_DEFAULT_ZOOM = 1;
/** Minimum accepted orthographic zoom factor (`0.25`). */
export declare const VIEW3D_ZOOM_MIN = 0.25;
/** Maximum accepted orthographic zoom factor (`4`). */
export declare const VIEW3D_ZOOM_MAX = 4;
/** Minimum accepted camera pitch in degrees (`-85`). */
export declare const VIEW3D_PITCH_MIN = -85;
/** Maximum accepted camera pitch in degrees (`85`). */
export declare const VIEW3D_PITCH_MAX = 85;
/** Supported rotate-drag mouse button names, ordered to match DOM `MouseEvent.button` 0/1/2. */
export declare const VIEW3D_ROTATE_BUTTONS: readonly ["primary", "middle", "secondary"];
/** Rotate-drag button name from `VIEW3D_ROTATE_BUTTONS`; defaults to `'primary'` (DOM button `0`). */
export type View3DRotateButton = (typeof VIEW3D_ROTATE_BUTTONS)[number];
/** Default rotate-drag button (`'primary'`, DOM button `0`). */
export declare const VIEW3D_DEFAULT_ROTATE_BUTTON: View3DRotateButton;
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
    /** Mouse button used for drag rotation (`primary`/`middle`/`secondary`); defaults to `'primary'`. */
    rotateButton?: View3DRotateButton;
};
/** Normalized, fully resolved 3D view state exposed by `Scene.view3D`. */
export type ResolvedView3D = {
    /** Whether 3D rendering and camera controls are active. */
    enabled: boolean;
    /** Wrapped yaw and clamped pitch in degrees. */
    angle: {
        yaw: number;
        pitch: number;
    };
    /** Zoom factor clamped `0.25..4`. */
    zoom: number;
    /** Whether pointer drag rotation is active. */
    rotate: boolean;
    /** Whether wheel zooming is active. */
    zoomControl: boolean;
    /** Mouse button used for drag rotation. */
    rotateButton: View3DRotateButton;
};
/** A 2D point in scene CSS pixel coordinates (origin top-left, y down). */
export type LayerPoint = {
    x: number;
    y: number;
};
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
export type LayerPointerEventType = 'pointerdown' | 'pointermove' | 'pointerup' | 'pointerenter' | 'pointerleave';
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
/** Wrap a finite yaw angle in degrees to `(-180, 180]`. */
export declare function normalizeView3DYaw(yaw: number): number;
/** Clamp a finite pitch angle in degrees to `-85..85`. */
export declare function clampView3DPitch(pitch: number): number;
/** Clamp a finite zoom factor to `0.25..4`. */
export declare function clampView3DZoom(zoom: number): number;
/** Map a rotate button name to its DOM `MouseEvent.button` index (`primary` 0, `middle` 1, `secondary` 2). */
export declare function rotateButtonToDomButton(button: View3DRotateButton): number;
/** Alias of {@link rotateButtonToDomButton} with explicit `view3D` naming. */
export declare function view3DRotateButtonToDomButton(button: View3DRotateButton): number;
/**
 * Normalize 3D view input: `false` disables; `true` enables; an object uses its boolean `enabled` when present and
 * otherwise `fallbackEnabled`; `null`/`undefined` use `fallbackEnabled` (default `false`). Angles/zoom clamp or wrap
 * with finite fallbacks, non-boolean toggles fall back to `true`, and invalid rotate buttons fall back to `'primary'`.
 */
export declare function normalizeView3DOptions(input?: boolean | View3DOptions | null, fallbackEnabled?: boolean): ResolvedView3D;
/**
 * Unit direction from the orbit center toward the camera in world coordinates (x right, y up, z toward viewer).
 * Negative yaw places the camera on negative x (left); positive pitch raises it above the horizon.
 */
export declare function view3DCameraDirection(yaw: number, pitch: number): {
    x: number;
    y: number;
    z: number;
};
/**
 * Robust point-in-convex-polygon test for a quadrilateral ordered around its perimeter (either winding). Boundary
 * points count as inside; degenerate zero-area quads return `false`.
 */
export declare function pointInConvexQuad(point: LayerPoint, corners: readonly [LayerPoint, LayerPoint, LayerPoint, LayerPoint] | readonly LayerPoint[], epsilon?: number): boolean;
/**
 * Solve the affine mapping from a parallelogram defined by TL/TR/BR/BL corners: returns `{ u, v }` with
 * `p = TL + u * (TR - TL) + v * (BL - TL)`, or `null` for a degenerate quad. `u` and `v` are not clamped.
 */
export declare function quadLocalCoordinates(point: LayerPoint, corners: readonly [LayerPoint, LayerPoint, LayerPoint, LayerPoint]): {
    u: number;
    v: number;
} | null;
/** Clamp a pointer `u`/`v` fraction into `0..1` (non-finite values become `0`). */
export declare function clampHitFraction(value: number): number;
