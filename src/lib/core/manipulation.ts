// Pure layer manipulation geometry: hit-region classification, resize cursors, move/resize placement proposals
// (flat and 3D projected), anchor-pivot locked square resizing and soft scene start/centre/end-line snapping with
// guides. Node-safe and shared by the
// render engine and host applications; nothing here mutates a layer or emits events.

import {
	anchorPoint,
	anchorSigns,
	formatLength,
	lengthUnit,
	normalizeAnchor,
	normalizeLength,
	normalizeTransform,
	resolveTransform,
	type Anchor,
	type BlendMode,
	type Length,
	type LengthUnit,
	type ResolvedTransform,
	type Transform
} from './transform.js';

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

/** Axis of a snapping guide in scene CSS pixels. */
export type SnapGuideAxis = 'x' | 'y';

/** Scene snap line targeted by a guide: scene start edge (`0`), centre (`size / 2`) or end edge (`size`). */
export type SnapGuideTarget = 'edgeStart' | 'center' | 'edgeEnd';

/** Box line aligned with the snapping target: box start edge, box centre or box end edge. */
export type SnapGuideSource = 'start' | 'center' | 'end';

/**
 * Active snapping guide exposed on proposals and interaction events. `position` is the scene CSS pixel coordinate of
 * the target line (vertical line for `axis: 'x'` at `0`, `W / 2` or `W`; horizontal for `axis: 'y'` at `0`, `H / 2`
 * or `H`), and `source` names the box line that landed on it (`center` only occurs for move centre-to-centre snaps).
 */
export type SnapGuide = {
	/** Axis of the scene line (`x` is a vertical guide, `y` is a horizontal guide). */
	axis: SnapGuideAxis;
	/** Target line position in scene CSS pixels. */
	position: number;
	/** Which scene target line was snapped to. */
	target: SnapGuideTarget;
	/** Which box line aligned with the target line. */
	source: SnapGuideSource;
};

/** Result of a snapping-aware proposal: the placement box and the guides active for it. */
export type SnapProposalResult = {
	/** Proposed placement box after snapping. */
	box: ProposedBox;
	/** Active scene-line guides (`[]` when nothing snapped or snapping is disabled). */
	guides: SnapGuide[];
};

/** High-level layer interaction stream kind. */
export type LayerInteractionKind = 'move' | 'resize';

/** High-level layer interaction event phase. */
export type LayerInteractionPhase = 'start' | 'change' | 'end' | 'cancel';

/** Euclidean movement in CSS pixels required before a layer gesture emits `start`. */
export const LAYER_INTERACTION_SLOP = 5;
/** Default soft scene-line snap tolerance in screen CSS pixels. */
export const SCENE_SNAP_TOLERANCE = 8;
/** Default perpendicular edge-resize hit band in CSS pixels. */
export const RESIZE_EDGE_BAND = 8;
/** Default corner-resize hit zone radius in CSS pixels. */
export const RESIZE_CORNER_SIZE = 12;
/** Minimum resolved box dimension/size in CSS pixels. */
export const MIN_BOX_SIZE = 1;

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

/** Input for `proposeMove` / `proposeMoveWithGuides`. */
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
	/** Apply soft scene-line snapping; default `true`. Pass `false` to disable. */
	snap?: boolean;
	/** Scene-line snap tolerance in screen CSS pixels; default `SCENE_SNAP_TOLERANCE` (`8`). */
	snapTolerance?: number;
};

/** Input for `proposeResize` / `proposeResizeWithGuides`. */
export type ResizeProposalInput = MoveProposalInput & {
	/** Hit region being dragged (`body` returns the start box unchanged). */
	region: HitRegion;
};

/** Input for `snapProposedBox` / `snapProposedBoxWithGuides`. */
export type SnapProposalInput = {
	/** Proposed placement box to snap. */
	box: ProposedBox;
	/** Geometry/context for projection-aware tolerance; scene size is required. */
	geometry: ProposalGeometry;
	/** `'move'` translates the box when a line snaps; `'resize'` moves only dragged edges/pivots; default `'move'`. */
	kind?: LayerInteractionKind;
	/** Drag region for resize snapping (determines which edges are dragged); default `'body'`. */
	region?: HitRegion;
	/** Snap tolerance in screen CSS pixels; default `SCENE_SNAP_TOLERANCE` (`8`). */
	tolerance?: number;
	/** Override locked-dimension mode; defaults to `geometry.locked` or box shape. */
	locked?: boolean;
};

/** True when a proposed box is the locked-dimension `size` variant. */
export function isLockedProposedBox(box: ProposedBox): box is ProposedLockedBox {
	return Object.prototype.hasOwnProperty.call(box, 'size');
}

function finiteOr(value: unknown, fallback: number): number {
	return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function normalizeScene(scene: ManipulationScene | undefined | null): ManipulationScene {
	return {
		width: Math.max(1, finiteOr(scene?.width, 1)),
		height: Math.max(1, finiteOr(scene?.height, 1))
	};
}

function isFinitePoint(point: ScenePoint | undefined | null): point is ScenePoint {
	return (
		!!point &&
		typeof point.x === 'number' &&
		Number.isFinite(point.x) &&
		typeof point.y === 'number' &&
		Number.isFinite(point.y)
	);
}

/** Convert a transform into a normalized placement box, carrying `width`/`height` or locked `size`. */
export function boxFromTransform(
	transform: Transform | undefined | null,
	lockedDimensions = false
): ProposedBox {
	const normalized = normalizeTransform(transform, lockedDimensions);
	if (lockedDimensions) {
		return {
			anchor: normalizeAnchor(normalized.anchor),
			x: normalizeLength(normalized.x, 0),
			y: normalizeLength(normalized.y, 0),
			size: normalizeLength(normalized.size, '100%')
		};
	}
	return {
		anchor: normalizeAnchor(normalized.anchor),
		x: normalizeLength(normalized.x, 0),
		y: normalizeLength(normalized.y, 0),
		width: normalizeLength(normalized.width, '100%'),
		height: normalizeLength(normalized.height, '100%')
	};
}

/**
 * Normalize a proposed box into its canonical shape/units for the selected mode: valid anchor, normalized lengths
 * and free width/height or locked size only. Never mutates the input.
 */
export function normalizeProposedBox(box: ProposedBox, lockedDimensions?: boolean): ProposedBox {
	const locked =
		typeof lockedDimensions === 'boolean' ? lockedDimensions : isLockedProposedBox(box);
	const anchor = normalizeAnchor(box.anchor);
	const x = normalizeLength(box.x, 0);
	const y = normalizeLength(box.y, 0);
	if (locked) {
		const source = box as Partial<ProposedLockedBox>;
		return { anchor, x, y, size: normalizeLength(source.size, '100%') };
	}
	const source = box as Partial<ProposedFreeBox>;
	return {
		anchor,
		x,
		y,
		width: normalizeLength(source.width, '100%'),
		height: normalizeLength(source.height, '100%')
	};
}

/**
 * Apply a proposed box's placement fields (`anchor`/`x`/`y`/`width`/`height` or `anchor`/`x`/`y`/`size`) onto a
 * transform, preserving rotation, mirror, opacity and blend. Detects locked mode from the box shape unless
 * `lockedDimensions` is supplied.
 */
export function applyProposedBox(
	transform: Transform | undefined | null,
	box: ProposedBox,
	lockedDimensions?: boolean
): Transform {
	const locked =
		typeof lockedDimensions === 'boolean' ? lockedDimensions : isLockedProposedBox(box);
	const base = normalizeTransform(transform, locked);
	const normalizedBox = normalizeProposedBox(box, locked);
	if (locked) {
		const lockedBox = normalizedBox as ProposedLockedBox;
		return {
			...base,
			anchor: lockedBox.anchor,
			x: lockedBox.x,
			y: lockedBox.y,
			size: lockedBox.size
		};
	}
	const freeBox = normalizedBox as ProposedFreeBox;
	return {
		...base,
		anchor: freeBox.anchor,
		x: freeBox.x,
		y: freeBox.y,
		width: freeBox.width,
		height: freeBox.height
	};
}

/** Resolve a proposed box to its unrotated pixel box for the scene size. */
export function resolveProposedBox(
	box: ProposedBox,
	scene: ManipulationScene,
	lockedDimensions?: boolean
): ResolvedTransform {
	const locked =
		typeof lockedDimensions === 'boolean' ? lockedDimensions : isLockedProposedBox(box);
	return resolveTransform(box, normalizeScene(scene), { lockedDimensions: locked });
}

function distance(a: ScenePoint, b: ScenePoint): number {
	return Math.hypot(a.x - b.x, a.y - b.y);
}

function pointSegmentDistance(
	point: ScenePoint,
	a: ScenePoint,
	b: ScenePoint
): { distance: number; t: number } {
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const lengthSquared = dx * dx + dy * dy;
	if (!(lengthSquared > 1e-12)) return { distance: distance(point, a), t: 0 };
	const t = Math.min(
		1,
		Math.max(0, ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared)
	);
	const px = a.x + dx * t;
	const py = a.y + dy * t;
	return { distance: Math.hypot(point.x - px, point.y - py), t };
}

function normaliseQuad(corners: readonly ScenePoint[] | undefined | null): HitCorners | null {
	if (!corners || corners.length < 4) return null;
	const points: ScenePoint[] = [];
	for (let index = 0; index < 4; index += 1) {
		const point = corners[index];
		if (!isFinitePoint(point)) return null;
		points.push({ x: point.x, y: point.y });
	}
	return points as unknown as HitCorners;
}

/**
 * Classify a pointer point over a projected box quad into `body`, an edge (`n`/`e`/`s`/`w`) or a corner
 * (`nw`/`ne`/`se`/`sw`). Edge bands are perpendicular CSS-pixel distances (`edgeBand`, default 8); corner zones are
 * Euclidean CSS-pixel distances from each corner (`cornerSize`, default 12) and win over edges. Degenerate, tiny
 * (either average side <= 2 CSS px) or edge-on quads fall back to `body`; `enabled: false` always returns `body`.
 */
export function classifyHitRegion(
	corners: readonly ScenePoint[] | undefined | null,
	point: ScenePoint | undefined | null,
	options: HitRegionOptions = {}
): HitRegion {
	if (options.enabled === false) return 'body';
	if (!isFinitePoint(point)) return 'body';
	const quad = normaliseQuad(corners);
	if (!quad) return 'body';
	const edgeBand =
		typeof options.edgeBand === 'number' && Number.isFinite(options.edgeBand)
			? Math.max(0, options.edgeBand)
			: RESIZE_EDGE_BAND;
	const cornerSize =
		typeof options.cornerSize === 'number' && Number.isFinite(options.cornerSize)
			? Math.max(0, options.cornerSize)
			: RESIZE_CORNER_SIZE;
	const [tl, tr, br, bl] = quad;
	const averageWidth = (distance(tl, tr) + distance(bl, br)) / 2;
	const averageHeight = (distance(tl, bl) + distance(tr, br)) / 2;
	const area = Math.abs(
		(tl.x * tr.y -
			tr.x * tl.y +
			tr.x * br.y -
			br.x * tr.y +
			br.x * bl.y -
			bl.x * br.y +
			bl.x * tl.y -
			tl.x * bl.y) /
			2
	);
	const tinyThreshold = Math.max(2, 2 * edgeBand);
	if (
		!Number.isFinite(averageWidth) ||
		!Number.isFinite(averageHeight) ||
		!Number.isFinite(area) ||
		averageWidth <= tinyThreshold ||
		averageHeight <= tinyThreshold ||
		area <= 1e-6
	) {
		return 'body';
	}
	if (cornerSize > 0) {
		const cornerRegions: HitRegion[] = ['nw', 'ne', 'se', 'sw'];
		let nearest: HitRegion | null = null;
		let nearestDistance = Number.POSITIVE_INFINITY;
		for (let index = 0; index < 4; index += 1) {
			const d = distance(point, quad[index]);
			if (d <= cornerSize && d < nearestDistance) {
				nearestDistance = d;
				nearest = cornerRegions[index];
			}
		}
		if (nearest) return nearest;
	}
	if (edgeBand > 0) {
		const edges: Array<{ region: HitRegion; a: ScenePoint; b: ScenePoint }> = [
			{ region: 'n', a: tl, b: tr },
			{ region: 'e', a: tr, b: br },
			{ region: 's', a: br, b: bl },
			{ region: 'w', a: bl, b: tl }
		];
		let nearest: HitRegion | null = null;
		let nearestDistance = Number.POSITIVE_INFINITY;
		for (const edge of edges) {
			const { distance: d } = pointSegmentDistance(point, edge.a, edge.b);
			if (d <= edgeBand && d < nearestDistance) {
				nearestDistance = d;
				nearest = edge.region;
			}
		}
		if (nearest) return nearest;
	}
	return 'body';
}

/**
 * Classify a hit into a region. Uses the supplied pointer point when given, otherwise derives one from the hit's
 * `u`/`v` fractions on its projected corners. Accepts any `LayerHit`-shaped object; pass `enabled: false` for
 * layers whose outline lacks `resizeCursor`.
 */
export function hitRegionFromHit(
	hit: HitRegionSource,
	point?: ScenePoint | null,
	options: HitRegionOptions = {}
): HitRegion {
	if (options.enabled === false) return 'body';
	const quad = normaliseQuad(hit?.corners);
	if (!quad) return 'body';
	let target = point;
	if (!isFinitePoint(target)) {
		const u = finiteOr(hit.u, 0);
		const v = finiteOr(hit.v, 0);
		const [tl, tr, , bl] = quad;
		target = {
			x: tl.x + u * (tr.x - tl.x) + v * (bl.x - tl.x),
			y: tl.y + u * (tr.y - tl.y) + v * (bl.y - tl.y)
		};
	}
	return classifyHitRegion(quad, target, options);
}

/** Map a resize direction vector (screen CSS px, y down) to the nearest of the four CSS resize cursors. */
function cursorForDirection(dx: number, dy: number, fallback: ResizeCursor): ResizeCursor {
	if (!Number.isFinite(dx) || !Number.isFinite(dy) || Math.hypot(dx, dy) <= 1e-9) {
		return fallback;
	}
	let degrees = (Math.atan2(dy, dx) * 180) / Math.PI;
	degrees = ((degrees % 180) + 180) % 180;
	if (degrees <= 22.5 || degrees > 157.5) return 'ew-resize';
	if (degrees <= 67.5) return 'nwse-resize';
	if (degrees <= 112.5) return 'ns-resize';
	return 'nesw-resize';
}

const DEFAULT_REGION_CURSOR: Record<Exclude<HitRegion, 'body'>, ResizeCursor> = {
	n: 'ns-resize',
	s: 'ns-resize',
	e: 'ew-resize',
	w: 'ew-resize',
	nw: 'nwse-resize',
	se: 'nwse-resize',
	ne: 'nesw-resize',
	sw: 'nesw-resize'
};

/**
 * Map a hit region and projected quad corners to the CSS resize cursor for its edge/diagonal direction, continuous
 * through rotation and 3D projection (nearest of `ew-resize`, `ns-resize`, `nwse-resize`, `nesw-resize`). Returns
 * `null` for `body` or invalid corners.
 */
export function hitRegionCursor(
	region: HitRegion,
	corners: readonly ScenePoint[] | undefined | null
): ResizeCursor | null {
	if (region === 'body') return null;
	const fallback = DEFAULT_REGION_CURSOR[region];
	const quad = normaliseQuad(corners);
	if (!quad) return fallback;
	const [tl, tr, br, bl] = quad;
	if (region === 'n') return cursorForDirection(-(tr.y - tl.y), tr.x - tl.x, fallback);
	if (region === 'e') return cursorForDirection(-(br.y - tr.y), br.x - tr.x, fallback);
	if (region === 's') return cursorForDirection(-(bl.y - br.y), bl.x - br.x, fallback);
	if (region === 'w') return cursorForDirection(-(tl.y - bl.y), tl.x - bl.x, fallback);
	if (region === 'nw') return cursorForDirection(tl.x - br.x, tl.y - br.y, fallback);
	if (region === 'se') return cursorForDirection(br.x - tl.x, br.y - tl.y, fallback);
	if (region === 'ne') return cursorForDirection(tr.x - bl.x, tr.y - bl.y, fallback);
	return cursorForDirection(bl.x - tr.x, bl.y - tr.y, fallback);
}

type Basis = {
	valid: boolean;
	rotationRadians: number;
	cos: number;
	sin: number;
	toLocal(delta: ScenePoint): ScenePoint | null;
	toScene(local: ScenePoint): ScenePoint;
	jWorldX: ScenePoint;
	jWorldY: ScenePoint;
};

function rotateVector(vector: ScenePoint, cos: number, sin: number): ScenePoint {
	return {
		x: vector.x * cos - vector.y * sin,
		y: vector.x * sin + vector.y * cos
	};
}

function makeBasis(
	corners: readonly ScenePoint[] | undefined | null,
	width: number,
	height: number,
	rotationDegrees: number
): Basis {
	const rotationRadians = (finiteOr(rotationDegrees, 0) * Math.PI) / 180;
	const cos = Math.cos(rotationRadians);
	const sin = Math.sin(rotationRadians);
	const safeWidth = finiteOr(width, 0);
	const safeHeight = finiteOr(height, 0);
	const quad = normaliseQuad(corners);
	let axisX: ScenePoint = { x: cos, y: sin };
	let axisY: ScenePoint = { x: -sin, y: cos };
	let valid = safeWidth > 1e-9 && safeHeight > 1e-9 && quad !== null;
	if (quad && valid) {
		const [tl, tr, , bl] = quad;
		axisX = { x: (tr.x - tl.x) / safeWidth, y: (tr.y - tl.y) / safeWidth };
		axisY = { x: (bl.x - tl.x) / safeHeight, y: (bl.y - tl.y) / safeHeight };
	}
	const det = axisX.x * axisY.y - axisY.x * axisX.y;
	const scale = Math.max(1, Math.hypot(axisX.x, axisX.y) * Math.hypot(axisY.x, axisY.y));
	if (!Number.isFinite(det) || Math.abs(det) <= 1e-9 * scale) {
		valid = valid && false;
	}
	// J_world = [axisX axisY] * R(rotation)^T maps scene-plane deltas to screen deltas.
	const jWorldX: ScenePoint = {
		x: axisX.x * cos - axisY.x * sin,
		y: axisX.y * cos - axisY.y * sin
	};
	const jWorldY: ScenePoint = {
		x: axisX.x * sin + axisY.x * cos,
		y: axisX.y * sin + axisY.y * cos
	};
	return {
		valid,
		rotationRadians,
		cos,
		sin,
		toLocal(delta: ScenePoint): ScenePoint | null {
			if (!valid) return null;
			const localX = (axisY.y * delta.x - axisY.x * delta.y) / det;
			const localY = (-axisX.y * delta.x + axisX.x * delta.y) / det;
			if (!Number.isFinite(localX) || !Number.isFinite(localY)) return null;
			return { x: localX, y: localY };
		},
		toScene(local: ScenePoint): ScenePoint {
			return rotateVector(local, cos, sin);
		},
		jWorldX,
		jWorldY
	};
}

function projectionSnapFactors(basis: Basis): { x: number; y: number } {
	if (!basis.valid) return { x: 1, y: 1 };
	const det = basis.jWorldX.x * basis.jWorldY.y - basis.jWorldY.x * basis.jWorldX.y;
	const lenX = Math.hypot(basis.jWorldX.x, basis.jWorldX.y);
	const lenY = Math.hypot(basis.jWorldY.x, basis.jWorldY.y);
	if (
		!Number.isFinite(det) ||
		!Number.isFinite(lenX) ||
		!Number.isFinite(lenY) ||
		lenX <= 1e-9 ||
		lenY <= 1e-9 ||
		Math.abs(det) <= 1e-9
	) {
		return { x: 1, y: 1 };
	}
	// Perpendicular screen distance between parallel scene-x/-y edge lines per scene CSS px.
	const factorX = Math.abs(det) / lenY;
	const factorY = Math.abs(det) / lenX;
	return {
		x: Number.isFinite(factorX) && factorX > 1e-6 ? factorX : 1,
		y: Number.isFinite(factorY) && factorY > 1e-6 ? factorY : 1
	};
}

function pxToLength(
	px: number,
	basis: number,
	template: Length | undefined,
	fallback: Length
): Length {
	const unit: LengthUnit = lengthUnit(template, fallback);
	const safePx = Number.isFinite(px) ? px : 0;
	if (unit === '%') {
		const safeBasis = Number.isFinite(basis) && basis !== 0 ? basis : 0;
		if (safeBasis === 0) return formatLength(0, '%');
		return formatLength((safePx / safeBasis) * 100, '%');
	}
	return formatLength(safePx, 'px');
}

function placementFromBounds(
	anchorInput: Anchor,
	bounds: { left: number; top: number; width: number; height: number },
	scene: ManipulationScene,
	locked: boolean,
	templates: ProposedBox
): ProposedBox {
	const anchor = normalizeAnchor(anchorInput);
	const point = anchorPoint(anchor);
	const signs = anchorSigns(anchor);
	const width = Math.max(MIN_BOX_SIZE, finiteOr(bounds.width, MIN_BOX_SIZE));
	const height = Math.max(MIN_BOX_SIZE, finiteOr(bounds.height, MIN_BOX_SIZE));
	const left = finiteOr(bounds.left, 0);
	const top = finiteOr(bounds.top, 0);
	const anchorSceneX = left + point.x * width;
	const anchorSceneY = top + point.y * height;
	const referenceX = point.x * scene.width;
	const referenceY = point.y * scene.height;
	const xPx = signs.x * (anchorSceneX - referenceX);
	const yPx = signs.y * (anchorSceneY - referenceY);
	const freeTemplates = templates as Partial<ProposedFreeBox>;
	const lockedTemplates = templates as Partial<ProposedLockedBox>;
	const x = pxToLength(xPx, scene.width, templates.x, 0);
	const y = pxToLength(yPx, scene.height, templates.y, 0);
	if (locked) {
		const sizePx = width;
		const size = pxToLength(
			sizePx,
			Math.min(scene.width, scene.height),
			lockedTemplates.size,
			'100%'
		);
		return { anchor, x, y, size };
	}
	return {
		anchor,
		x,
		y,
		width: pxToLength(width, scene.width, freeTemplates.width, '100%'),
		height: pxToLength(height, scene.height, freeTemplates.height, '100%')
	};
}

type SceneSnapTarget = {
	target: SnapGuideTarget;
	position: number;
};

type MoveSnapCandidate = {
	source: SnapGuideSource;
	target: SnapGuideTarget;
	position: number;
	delta: number;
	distance: number;
};

function sceneSnapTargets(scene: ManipulationScene, axis: SnapGuideAxis): SceneSnapTarget[] {
	const size = axis === 'x' ? scene.width : scene.height;
	return [
		{ target: 'edgeStart', position: 0 },
		{ target: 'center', position: size / 2 },
		{ target: 'edgeEnd', position: size }
	];
}

function nearestSceneTarget(
	edge: number,
	targets: readonly SceneSnapTarget[],
	tolerance: number
): SceneSnapTarget | null {
	let best: SceneSnapTarget | null = null;
	let bestDistance = Number.POSITIVE_INFINITY;
	for (const target of targets) {
		const distance = Math.abs(edge - target.position);
		if (distance <= tolerance && distance < bestDistance) {
			best = target;
			bestDistance = distance;
		}
	}
	return best;
}

function nearestMoveSnap(
	axis: SnapGuideAxis,
	layout: { start: number; center: number; end: number; size: number },
	scene: ManipulationScene,
	tolerance: number
): MoveSnapCandidate | null {
	const targets = sceneSnapTargets(scene, axis);
	const edgeStart = targets[0];
	const center = targets[1];
	const edgeEnd = targets[2];
	// Deterministic candidate order (ties keep the earlier pair): edges first as before, then centre-target
	// alignments for box start, box centre (key case) and box end.
	const candidates: Array<{
		source: SnapGuideSource;
		target: SnapGuideTarget;
		position: number;
		line: number;
	}> = [
		{ source: 'start', target: 'edgeStart', position: edgeStart.position, line: layout.start },
		{ source: 'end', target: 'edgeEnd', position: edgeEnd.position, line: layout.end },
		{ source: 'start', target: 'center', position: center.position, line: layout.start },
		{ source: 'center', target: 'center', position: center.position, line: layout.center },
		{ source: 'end', target: 'center', position: center.position, line: layout.end }
	];
	let best: MoveSnapCandidate | null = null;
	let bestDistance = Number.POSITIVE_INFINITY;
	for (const candidate of candidates) {
		const delta = candidate.line - candidate.position;
		const distance = Math.abs(delta);
		if (distance <= tolerance && distance < bestDistance) {
			best = {
				source: candidate.source,
				target: candidate.target,
				position: candidate.position,
				delta,
				distance
			};
			bestDistance = distance;
		}
	}
	return best;
}

/**
 * Snap a proposed box and report the active scene guides. Scene snap targets per axis are the scene start edge
 * (`0`), scene centre (`size / 2`) and scene end edge (`size`), chosen near the pointer within `tolerance` screen CSS
 * pixels (converted through the projected plane basis in 3D). Never clamps: pointers can leave a snap zone and boxes
 * can pass off-canvas. `kind: 'move'` translates the box so a box edge/centre aligns to a target (start/end edges to
 * scene start/end edges as before, plus box start/centre/end to the scene centre line). `kind: 'resize'` snaps the
 * dragged edge(s) to all three targets per axis using the pivot-relative rule: outer-column/row anchors keep the
 * opposite edge fixed, centre-column/row anchors keep the box centre fixed so the width/height becomes twice the
 * signed pivot-to-target distance, and locked squares derive one size from the snapped dragged-edge targets (larger
 * candidate on corners, minimum 1 CSS px) and position it around the anchor pivot. Guides contain only targets whose
 * box line actually landed on the target line (for example the smaller axis of a locked corner snap does not).
 */
export function snapProposedBoxWithGuides(input: SnapProposalInput): SnapProposalResult {
	const locked = input.locked ?? input.geometry?.locked ?? isLockedProposedBox(input.box);
	const normalized = normalizeProposedBox(input.box, locked);
	const scene = normalizeScene(input.geometry?.scene);
	const empty: SnapProposalResult = { box: normalized, guides: [] };
	const tolerance =
		typeof input.tolerance === 'number' && Number.isFinite(input.tolerance)
			? input.tolerance
			: SCENE_SNAP_TOLERANCE;
	if (!(tolerance > 0)) return empty;
	const width0 = finiteOr(input.geometry?.width, 0);
	const height0 = finiteOr(input.geometry?.height, 0);
	const rotation = finiteOr(input.geometry?.rotation, 0);
	const basis = makeBasis(input.geometry?.corners, width0, height0, rotation);
	const factors = projectionSnapFactors(basis);
	const toleranceX = tolerance / factors.x;
	const toleranceY = tolerance / factors.y;
	const resolved = resolveProposedBox(normalized, scene, locked);
	const left = resolved.x;
	const top = resolved.y;
	const right = left + resolved.width;
	const bottom = top + resolved.height;
	const point = anchorPoint(normalized.anchor);
	const kind = input.kind ?? 'move';
	const region = input.region ?? 'body';

	if (kind === 'move') {
		const snapX = nearestMoveSnap(
			'x',
			{ start: left, center: resolved.centerX, end: right, size: scene.width },
			scene,
			toleranceX
		);
		const snapY = nearestMoveSnap(
			'y',
			{ start: top, center: resolved.centerY, end: bottom, size: scene.height },
			scene,
			toleranceY
		);
		if (!snapX && !snapY) return empty;
		const dx = snapX ? -snapX.delta : 0;
		const dy = snapY ? -snapY.delta : 0;
		const box = placementFromBounds(
			normalized.anchor,
			{
				left: left + dx,
				top: top + dy,
				width: resolved.width,
				height: resolved.height
			},
			scene,
			locked,
			normalized
		);
		const guides: SnapGuide[] = [];
		if (snapX) {
			guides.push({
				axis: 'x',
				position: snapX.position,
				target: snapX.target,
				source: snapX.source
			});
		}
		if (snapY) {
			guides.push({
				axis: 'y',
				position: snapY.position,
				target: snapY.target,
				source: snapY.source
			});
		}
		return { box, guides };
	}

	const flags = regionFlags(region);
	const movesLeft = flags.left;
	const movesRight = flags.right;
	const movesTop = flags.top;
	const movesBottom = flags.bottom;
	const horizontalDragged = movesLeft || movesRight;
	const verticalDragged = movesTop || movesBottom;
	if (!horizontalDragged && !verticalDragged) return empty;

	const targetsX = sceneSnapTargets(scene, 'x');
	const targetsY = sceneSnapTargets(scene, 'y');
	const snapX = horizontalDragged
		? nearestSceneTarget(movesLeft ? left : right, targetsX, toleranceX)
		: null;
	const snapY = verticalDragged
		? nearestSceneTarget(movesTop ? top : bottom, targetsY, toleranceY)
		: null;
	if (!snapX && !snapY) return empty;

	const makeGuide = (
		axis: SnapGuideAxis,
		snap: SceneSnapTarget,
		source: SnapGuideSource
	): SnapGuide => ({ axis, position: snap.position, target: snap.target, source });
	const sourceX: SnapGuideSource = movesLeft ? 'start' : 'end';
	const sourceY: SnapGuideSource = movesTop ? 'start' : 'end';

	if (!locked) {
		let nextLeft = left;
		let nextTop = top;
		let nextWidth = resolved.width;
		let nextHeight = resolved.height;
		let guideX: SnapGuide | null = null;
		let guideY: SnapGuide | null = null;
		if (snapX && horizontalDragged) {
			let candidateLeft: number;
			let candidateWidth: number;
			if (point.x === 0.5) {
				const pivotX = resolved.centerX;
				const extent = movesRight ? snapX.position - pivotX : pivotX - snapX.position;
				candidateWidth = Math.max(MIN_BOX_SIZE, 2 * extent);
				candidateLeft = pivotX - candidateWidth / 2;
			} else if (movesLeft) {
				candidateWidth = Math.max(MIN_BOX_SIZE, right - snapX.position);
				candidateLeft = right - candidateWidth;
			} else {
				candidateWidth = Math.max(MIN_BOX_SIZE, snapX.position - left);
				candidateLeft = left;
			}
			const actualEdge = movesLeft ? candidateLeft : candidateLeft + candidateWidth;
			if (Math.abs(actualEdge - snapX.position) <= 1e-6) {
				nextLeft = candidateLeft;
				nextWidth = candidateWidth;
				guideX = makeGuide('x', snapX, sourceX);
			}
		}
		if (snapY && verticalDragged) {
			let candidateTop: number;
			let candidateHeight: number;
			if (point.y === 0.5) {
				const pivotY = resolved.centerY;
				const extent = movesBottom ? snapY.position - pivotY : pivotY - snapY.position;
				candidateHeight = Math.max(MIN_BOX_SIZE, 2 * extent);
				candidateTop = pivotY - candidateHeight / 2;
			} else if (movesTop) {
				candidateHeight = Math.max(MIN_BOX_SIZE, bottom - snapY.position);
				candidateTop = bottom - candidateHeight;
			} else {
				candidateHeight = Math.max(MIN_BOX_SIZE, snapY.position - top);
				candidateTop = top;
			}
			const actualEdge = movesTop ? candidateTop : candidateTop + candidateHeight;
			if (Math.abs(actualEdge - snapY.position) <= 1e-6) {
				nextTop = candidateTop;
				nextHeight = candidateHeight;
				guideY = makeGuide('y', snapY, sourceY);
			}
		}
		if (!guideX && !guideY) return empty;
		const box = placementFromBounds(
			normalized.anchor,
			{ left: nextLeft, top: nextTop, width: nextWidth, height: nextHeight },
			scene,
			false,
			normalized
		);
		return {
			box,
			guides: [guideX, guideY].filter((guide): guide is SnapGuide => guide !== null)
		};
	}

	// Locked square resize snapping: derive per-axis size candidates from dragged-edge targets, pick the larger
	// candidate (minimum 1 CSS px), then position around the anchor pivot.
	let candidateX: number | null = null;
	if (snapX && horizontalDragged) {
		if (point.x === 0.5) {
			const pivotX = resolved.centerX;
			candidateX = movesRight ? 2 * (snapX.position - pivotX) : 2 * (pivotX - snapX.position);
		} else if (movesLeft) {
			candidateX = right - snapX.position;
		} else {
			candidateX = snapX.position - left;
		}
	}
	let candidateY: number | null = null;
	if (snapY && verticalDragged) {
		if (point.y === 0.5) {
			const pivotY = resolved.centerY;
			candidateY = movesBottom
				? 2 * (snapY.position - pivotY)
				: 2 * (pivotY - snapY.position);
		} else if (movesTop) {
			candidateY = bottom - snapY.position;
		} else {
			candidateY = snapY.position - top;
		}
	}
	const rawCandidates: number[] = [];
	if (candidateX !== null) rawCandidates.push(candidateX);
	if (candidateY !== null) rawCandidates.push(candidateY);
	if (rawCandidates.length === 0) return empty;
	const newSize = Math.max(
		MIN_BOX_SIZE,
		...rawCandidates.map((candidate) => finiteOr(candidate, MIN_BOX_SIZE))
	);
	let nextLeft: number;
	if (point.x === 0.5) {
		nextLeft = resolved.centerX - newSize / 2;
	} else if (movesLeft) {
		nextLeft = right - newSize;
	} else if (movesRight) {
		nextLeft = left;
	} else if (point.x === 0) {
		nextLeft = left;
	} else {
		nextLeft = right - newSize;
	}
	let nextTop: number;
	if (point.y === 0.5) {
		nextTop = resolved.centerY - newSize / 2;
	} else if (movesTop) {
		nextTop = bottom - newSize;
	} else if (movesBottom) {
		nextTop = top;
	} else if (point.y === 0) {
		nextTop = top;
	} else {
		nextTop = bottom - newSize;
	}
	const guides: SnapGuide[] = [];
	if (snapX && candidateX !== null) {
		const actualEdge = movesLeft ? nextLeft : nextLeft + newSize;
		if (Math.abs(actualEdge - snapX.position) <= 1e-6) {
			guides.push(makeGuide('x', snapX, sourceX));
		}
	}
	if (snapY && candidateY !== null) {
		const actualEdge = movesTop ? nextTop : nextTop + newSize;
		if (Math.abs(actualEdge - snapY.position) <= 1e-6) {
			guides.push(makeGuide('y', snapY, sourceY));
		}
	}
	if (guides.length === 0) return empty;
	const box = placementFromBounds(
		normalized.anchor,
		{ left: nextLeft, top: nextTop, width: newSize, height: newSize },
		scene,
		true,
		normalized
	);
	return { box, guides };
}

/** Softly snap a proposed box to scene start/centre/end lines; see {@link snapProposedBoxWithGuides} for guides. */
export function snapProposedBox(input: SnapProposalInput): ProposedBox {
	return snapProposedBoxWithGuides(input).box;
}

function regionFlags(region: HitRegion): {
	left: boolean;
	right: boolean;
	top: boolean;
	bottom: boolean;
} {
	return {
		left: region === 'w' || region === 'nw' || region === 'sw',
		right: region === 'e' || region === 'ne' || region === 'se',
		top: region === 'n' || region === 'nw' || region === 'ne',
		bottom: region === 's' || region === 'sw' || region === 'se'
	};
}

/**
 * Propose a moved placement box and active snap guides for the current pointer position. The grabbed point follows
 * the pointer in the layer's local plane (flat and 3D via the inverse projected affine basis), units of `x`/`y` are
 * preserved, sizes are unchanged, and soft scene-line snapping (start/centre/end) is applied unless `snap: false`.
 */
export function proposeMoveWithGuides(input: MoveProposalInput): SnapProposalResult {
	const locked = input.locked ?? input.geometry?.locked ?? isLockedProposedBox(input.box);
	const startBox = normalizeProposedBox(input.box, locked);
	if (!isFinitePoint(input.from) || !isFinitePoint(input.to)) {
		return { box: startBox, guides: [] };
	}
	const scene = normalizeScene(input.geometry?.scene);
	const startResolved = resolveProposedBox(startBox, scene, locked);
	const basis = makeBasis(
		input.geometry?.corners,
		finiteOr(input.geometry?.width, startResolved.width),
		finiteOr(input.geometry?.height, startResolved.height),
		finiteOr(input.geometry?.rotation, startResolved.rotation)
	);
	const screenDelta = {
		x: input.to.x - input.from.x,
		y: input.to.y - input.from.y
	};
	let sceneDelta = screenDelta;
	const localDelta = basis.toLocal(screenDelta);
	if (localDelta) sceneDelta = basis.toScene(localDelta);
	const point = anchorPoint(startBox.anchor);
	const signs = anchorSigns(startBox.anchor);
	const startAnchorX = startResolved.x + point.x * startResolved.width;
	const startAnchorY = startResolved.y + point.y * startResolved.height;
	const nextAnchorX = startAnchorX + sceneDelta.x;
	const nextAnchorY = startAnchorY + sceneDelta.y;
	const nextXPx = signs.x * (nextAnchorX - point.x * scene.width);
	const nextYPx = signs.y * (nextAnchorY - point.y * scene.height);
	const nextX = pxToLength(nextXPx, scene.width, startBox.x, 0);
	const nextY = pxToLength(nextYPx, scene.height, startBox.y, 0);
	let moved: ProposedBox;
	if (locked) {
		const source = startBox as ProposedLockedBox;
		moved = {
			anchor: startBox.anchor,
			x: nextX,
			y: nextY,
			size: source.size
		};
	} else {
		const source = startBox as ProposedFreeBox;
		moved = {
			anchor: startBox.anchor,
			x: nextX,
			y: nextY,
			width: source.width,
			height: source.height
		};
	}
	if (input.snap === false) return { box: moved, guides: [] };
	return snapProposedBoxWithGuides({
		box: moved,
		geometry: { ...input.geometry, scene, locked },
		kind: 'move',
		tolerance: input.snapTolerance,
		locked
	});
}

/** Propose a moved placement box; see {@link proposeMoveWithGuides} for the active snap guides. */
export function proposeMove(input: MoveProposalInput): ProposedBox {
	return proposeMoveWithGuides(input).box;
}

/**
 * Propose a resized placement box and active snap guides for a dragged edge/corner region. The resize is
 * pivot-relative to the layer's point anchor, per axis:
 * - outer column/row anchors keep the opposite edge fixed while the dragged edge tracks the pointer (so `x`/`y`
 *   changes only when the dragged edge is the anchor edge itself: left-column left drags, right-column right drags,
 *   top-row top drags, bottom-row bottom drags);
 * - centre column/row anchors keep the box centre (the anchor point) fixed and grow/shrink symmetrically
 *   (`width`/`height` delta is twice the local pointer delta, so `x`/`y` never changes).
 * Works in the layer's local axes for rotated and 3D-projected boxes, preserves stored units and rotation/mirror,
 * and clamps dimensions to at least 1 CSS px. Locked-dimension layers stay square: each dragged axis derives a size
 * candidate (doubled on centre-column/row axes, single on outer axes), corners pick the larger candidate, and the
 * perpendicular axis follows the same anchor-pivot positioning rule. Soft scene start/centre/end-line snapping is
 * applied unless `snap: false`. `body` returns the start box unchanged with no guides.
 */
export function proposeResizeWithGuides(input: ResizeProposalInput): SnapProposalResult {
	const locked = input.locked ?? input.geometry?.locked ?? isLockedProposedBox(input.box);
	const startBox = normalizeProposedBox(input.box, locked);
	const region = input.region;
	if (region === 'body') return { box: startBox, guides: [] };
	if (!isFinitePoint(input.from) || !isFinitePoint(input.to)) {
		return { box: startBox, guides: [] };
	}
	const scene = normalizeScene(input.geometry?.scene);
	const startResolved = resolveProposedBox(startBox, scene, locked);
	const width0 = startResolved.width;
	const height0 = startResolved.height;
	const rotation = finiteOr(input.geometry?.rotation, startResolved.rotation);
	const basis = makeBasis(input.geometry?.corners, width0, height0, rotation);
	const localDeltaRaw = basis.toLocal({
		x: input.to.x - input.from.x,
		y: input.to.y - input.from.y
	});
	if (!basis.valid || !localDeltaRaw) return { box: startBox, guides: [] };
	const du = localDeltaRaw.x;
	const dv = localDeltaRaw.y;
	const flags = regionFlags(region);
	const horizontalDragged = flags.left || flags.right;
	const verticalDragged = flags.top || flags.bottom;
	const point = anchorPoint(startBox.anchor);
	const centerCol = point.x === 0.5;
	const centerRow = point.y === 0.5;

	let left: number;
	let top: number;
	let width: number;
	let height: number;
	if (!locked) {
		left = 0;
		top = 0;
		width = width0;
		height = height0;
		if (horizontalDragged) {
			if (centerCol) {
				const delta = flags.left ? -du : du;
				width = Math.max(MIN_BOX_SIZE, width0 + 2 * delta);
				left = width0 / 2 - width / 2;
			} else if (flags.left) {
				width = Math.max(MIN_BOX_SIZE, width0 - du);
				left = width0 - width;
			} else {
				width = Math.max(MIN_BOX_SIZE, width0 + du);
				left = 0;
			}
		}
		if (verticalDragged) {
			if (centerRow) {
				const delta = flags.top ? -dv : dv;
				height = Math.max(MIN_BOX_SIZE, height0 + 2 * delta);
				top = height0 / 2 - height / 2;
			} else if (flags.top) {
				height = Math.max(MIN_BOX_SIZE, height0 - dv);
				top = height0 - height;
			} else {
				height = Math.max(MIN_BOX_SIZE, height0 + dv);
				top = 0;
			}
		}
	} else {
		const candidates: number[] = [];
		if (horizontalDragged) {
			const delta = flags.left ? -du : du;
			candidates.push(centerCol ? width0 + 2 * delta : width0 + delta);
		}
		if (verticalDragged) {
			const delta = flags.top ? -dv : dv;
			candidates.push(centerRow ? height0 + 2 * delta : height0 + delta);
		}
		const size =
			candidates.length > 0
				? Math.max(
						MIN_BOX_SIZE,
						...candidates.map((candidate) => finiteOr(candidate, MIN_BOX_SIZE))
					)
				: width0;
		if (centerCol) {
			left = width0 / 2 - size / 2;
		} else if (horizontalDragged) {
			left = flags.left ? width0 - size : 0;
		} else {
			left = point.x === 0 ? 0 : width0 - size;
		}
		if (centerRow) {
			top = height0 / 2 - size / 2;
		} else if (verticalDragged) {
			top = flags.top ? height0 - size : 0;
		} else {
			top = point.y === 0 ? 0 : height0 - size;
		}
		width = size;
		height = size;
	}

	const oldCenterLocal = { x: width0 / 2, y: height0 / 2 };
	const newCenterLocal = { x: left + width / 2, y: top + height / 2 };
	const centerDeltaLocal = {
		x: newCenterLocal.x - oldCenterLocal.x,
		y: newCenterLocal.y - oldCenterLocal.y
	};
	const centerDeltaScene = basis.toScene(centerDeltaLocal);
	const newCenterX = startResolved.centerX + centerDeltaScene.x;
	const newCenterY = startResolved.centerY + centerDeltaScene.y;
	const newLeft = newCenterX - width / 2;
	const newTop = newCenterY - height / 2;
	const resized = placementFromBounds(
		startBox.anchor,
		{ left: newLeft, top: newTop, width, height },
		scene,
		locked,
		startBox
	);
	if (input.snap === false) return { box: resized, guides: [] };
	return snapProposedBoxWithGuides({
		box: resized,
		geometry: { ...input.geometry, scene, locked },
		kind: 'resize',
		region,
		tolerance: input.snapTolerance,
		locked
	});
}

/** Propose a resized placement box; see {@link proposeResizeWithGuides} for the pivot rule and active guides. */
export function proposeResize(input: ResizeProposalInput): ProposedBox {
	return proposeResizeWithGuides(input).box;
}

/** Re-exported helper type alias for consumers that build transforms from proposed boxes. */
export type ManipulationTransformDefaults = {
	anchor: Anchor;
	blend?: BlendMode;
	rotation?: number;
};

/** Resolve a proposed box to pixel box geometry (thin wrapper documented for host consumers). */
export function resolveProposedBounds(
	box: ProposedBox,
	scene: ManipulationScene,
	lockedDimensions?: boolean
): Pick<ResolvedTransform, 'x' | 'y' | 'width' | 'height' | 'centerX' | 'centerY'> {
	const resolved = resolveProposedBox(box, scene, lockedDimensions);
	return {
		x: resolved.x,
		y: resolved.y,
		width: resolved.width,
		height: resolved.height,
		centerX: resolved.centerX,
		centerY: resolved.centerY
	};
}
