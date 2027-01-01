import { type Anchor, type BlendMode, type Length, type ResolvedTransform, type Transform } from './transform.js';
/** A 2D point in scene CSS pixels (origin top-left, y down). */
export type ScenePoint = {
    /** Horizontal CSS pixel coordinate from the scene's left edge. */
    x: number;
    /** Vertical CSS pixel coordinate from the scene's top edge (y down). */
    y: number;
};
/** Clockwise box corners in scene CSS pixels: TL, TR, BR, BL. */
export type HitCorners = readonly [ScenePoint, ScenePoint, ScenePoint, ScenePoint];
/** Hit regions classified on a projected layer box. */
export type HitRegion = 'body' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw';
/** Resize CSS cursor names used by hit-region feedback. */
export type ResizeCursor = 'ew-resize' | 'ns-resize' | 'nwse-resize' | 'nesw-resize';
/** Placement proposal for a free layer (`width`/`height`). */
export type ProposedFreeBox = {
    anchor: Anchor;
    x: Length;
    y: Length;
    width: Length;
    height: Length;
};
/** Placement proposal for a locked-dimension layer (square `size`). */
export type ProposedLockedBox = {
    anchor: Anchor;
    x: Length;
    y: Length;
    size: Length;
};
/** Placement proposal emitted by manipulation helpers and events: free box or locked square box. */
export type ProposedBox = ProposedFreeBox | ProposedLockedBox;
/** High-level layer interaction stream kind. */
export type LayerInteractionKind = 'move' | 'resize';
/** High-level layer interaction event phase. */
export type LayerInteractionPhase = 'start' | 'change' | 'end' | 'cancel';
/** Euclidean movement in CSS pixels required before a layer gesture emits `start`. */
export declare const LAYER_INTERACTION_SLOP = 5;
/** Default soft scene-edge snap tolerance in screen CSS pixels. */
export declare const SCENE_SNAP_TOLERANCE = 8;
/** Default perpendicular edge-resize hit band in CSS pixels. */
export declare const RESIZE_EDGE_BAND = 8;
/** Default corner-resize hit zone radius in CSS pixels. */
export declare const RESIZE_CORNER_SIZE = 12;
/** Minimum resolved box dimension/size in CSS pixels. */
export declare const MIN_BOX_SIZE = 1;
/** Options for hit-region classification. */
export type HitRegionOptions = {
    /** Set `false` to disable edge/corner regions (for example when the layer outline lacks `resizeCursor`); default `true`. */
    enabled?: boolean;
    /** Perpendicular band width in CSS pixels around each edge; default `RESIZE_EDGE_BAND` (`8`). */
    edgeBand?: number;
    /** Corner zone radius in CSS pixels from each corner; default `RESIZE_CORNER_SIZE` (`12`). */
    cornerSize?: number;
};
/** Minimal hit shape accepted by `hitRegionFromHit` (structurally compatible with `LayerHit`). */
export type HitRegionSource = {
    corners: readonly ScenePoint[];
    u?: number;
    v?: number;
    width?: number;
    height?: number;
};
/** Scene size input shared by manipulation helpers (finite values clamp to at least `1`). */
export type ManipulationScene = {
    width: number;
    height: number;
};
/** Projected press geometry and context describing the start box for move/resize proposals. */
export type ProposalGeometry = {
    /** Projected box corners at press/start (TL, TR, BR, BL) in scene CSS pixels. */
    corners: readonly [ScenePoint, ScenePoint, ScenePoint, ScenePoint];
    /** Resolved start box width in CSS pixels (used for local-to-screen basis scaling). */
    width: number;
    /** Resolved start box height in CSS pixels (used for local-to-screen basis scaling). */
    height: number;
    /** Start box rotation in degrees, positive clockwise around the box centre; default `0`. */
    rotation?: number;
    /** Current scene size in CSS pixels. */
    scene: ManipulationScene;
    /** Whether the layer uses locked-dimension square sizing; default `false`. */
    locked?: boolean;
};
/** Input for `proposeMove`. */
export type MoveProposalInput = {
    /** Pre-gesture placement box (units are preserved in the returned proposal). */
    box: ProposedBox;
    /** Press hit/projection geometry and scene context. */
    geometry: ProposalGeometry;
    /** Press pointer position in scene CSS pixels. */
    from: ScenePoint;
    /** Current pointer position in scene CSS pixels. */
    to: ScenePoint;
    /** Override locked-dimension mode; defaults to `geometry.locked` or box shape. */
    locked?: boolean;
    /** Apply soft scene-edge snapping; default `true`. Pass `false` to disable. */
    snap?: boolean;
    /** Scene-edge snap tolerance in screen CSS pixels; default `SCENE_SNAP_TOLERANCE` (`8`). */
    snapTolerance?: number;
};
/** Input for `proposeResize`. */
export type ResizeProposalInput = MoveProposalInput & {
    /** Hit region being dragged (`body` returns the start box unchanged). */
    region: HitRegion;
};
/** Input for `snapProposedBox`. */
export type SnapProposalInput = {
    /** Proposed placement box to snap. */
    box: ProposedBox;
    /** Geometry/context for projection-aware tolerance; scene size is required. */
    geometry: ProposalGeometry;
    /** `'move'` translates the box when an edge snaps; `'resize'` moves only dragged edges; default `'move'`. */
    kind?: LayerInteractionKind;
    /** Drag region for resize snapping (determines which edges are dragged); default `'body'`. */
    region?: HitRegion;
    /** Snap tolerance in screen CSS pixels; default `SCENE_SNAP_TOLERANCE` (`8`). */
    tolerance?: number;
    /** Override locked-dimension mode; defaults to `geometry.locked` or box shape. */
    locked?: boolean;
};
/** True when a proposed box is the locked-dimension `size` variant. */
export declare function isLockedProposedBox(box: ProposedBox): box is ProposedLockedBox;
/** Convert a transform into a normalized placement box, carrying `width`/`height` or locked `size`. */
export declare function boxFromTransform(transform: Transform | undefined | null, lockedDimensions?: boolean): ProposedBox;
/**
 * Normalize a proposed box into its canonical shape/units for the selected mode: valid anchor, normalized lengths
 * and free width/height or locked size only. Never mutates the input.
 */
export declare function normalizeProposedBox(box: ProposedBox, lockedDimensions?: boolean): ProposedBox;
/**
 * Apply a proposed box's placement fields (`anchor`/`x`/`y`/`width`/`height` or `anchor`/`x`/`y`/`size`) onto a
 * transform, preserving rotation, mirror, opacity and blend. Detects locked mode from the box shape unless
 * `lockedDimensions` is supplied.
 */
export declare function applyProposedBox(transform: Transform | undefined | null, box: ProposedBox, lockedDimensions?: boolean): Transform;
/** Resolve a proposed box to its unrotated pixel box for the scene size. */
export declare function resolveProposedBox(box: ProposedBox, scene: ManipulationScene, lockedDimensions?: boolean): ResolvedTransform;
/**
 * Classify a pointer point over a projected box quad into `body`, an edge (`n`/`e`/`s`/`w`) or a corner
 * (`nw`/`ne`/`se`/`sw`). Edge bands are perpendicular CSS-pixel distances (`edgeBand`, default 8); corner zones are
 * Euclidean CSS-pixel distances from each corner (`cornerSize`, default 12) and win over edges. Degenerate, tiny
 * (either average side <= 2 CSS px) or edge-on quads fall back to `body`; `enabled: false` always returns `body`.
 */
export declare function classifyHitRegion(corners: readonly ScenePoint[] | undefined | null, point: ScenePoint | undefined | null, options?: HitRegionOptions): HitRegion;
/**
 * Classify a hit into a region. Uses the supplied pointer point when given, otherwise derives one from the hit's
 * `u`/`v` fractions on its projected corners. Accepts any `LayerHit`-shaped object; pass `enabled: false` for
 * layers whose outline lacks `resizeCursor`.
 */
export declare function hitRegionFromHit(hit: HitRegionSource, point?: ScenePoint | null, options?: HitRegionOptions): HitRegion;
/**
 * Map a hit region and projected quad corners to the CSS resize cursor for its edge/diagonal direction, continuous
 * through rotation and 3D projection (nearest of `ew-resize`, `ns-resize`, `nwse-resize`, `nesw-resize`). Returns
 * `null` for `body` or invalid corners.
 */
export declare function hitRegionCursor(region: HitRegion, corners: readonly ScenePoint[] | undefined | null): ResizeCursor | null;
/**
 * Softly snap a proposed box to the four scene edges (left/right/top/bottom) within `tolerance` screen CSS pixels.
 * Never clamps: pointers can leave the snap zone and boxes can pass off-canvas. In 3D the tolerance is converted
 * through the projected plane basis so it stays in screen CSS pixels. `kind: 'move'` translates the box; `'resize'`
 * moves dragged edges only (free boxes change width/height with opposite edges fixed; locked squares recompute the
 * square size with dragged edges fixed and perpendicular growth from the anchor).
 */
export declare function snapProposedBox(input: SnapProposalInput): ProposedBox;
/**
 * Propose a moved placement box for the current pointer position. The grabbed point follows the pointer in the
 * layer's local plane (flat and 3D via the inverse projected affine basis), units of `x`/`y` are preserved, sizes
 * are unchanged, and soft scene-edge snapping is applied unless `snap: false`.
 */
export declare function proposeMove(input: MoveProposalInput): ProposedBox;
/**
 * Propose a resized placement box for a dragged edge/corner region. Keeps the opposite edge/corner fixed in scene
 * space, works in the layer's local axes for rotated and 3D-projected boxes, preserves stored units and
 * rotation/mirror, clamps dimensions to at least 1 CSS px, and resizes locked-dimension layers as squares with the
 * perpendicular dimension growing from the anchor's growth origin. Soft scene-edge snapping is applied unless
 * `snap: false`. `body` returns the start box unchanged.
 */
export declare function proposeResize(input: ResizeProposalInput): ProposedBox;
/** Re-exported helper type alias for consumers that build transforms from proposed boxes. */
export type ManipulationTransformDefaults = {
    anchor: Anchor;
    blend?: BlendMode;
    rotation?: number;
};
/** Resolve a proposed box to pixel box geometry (thin wrapper documented for host consumers). */
export declare function resolveProposedBounds(box: ProposedBox, scene: ManipulationScene, lockedDimensions?: boolean): Pick<ResolvedTransform, 'x' | 'y' | 'width' | 'height' | 'centerX' | 'centerY'>;
