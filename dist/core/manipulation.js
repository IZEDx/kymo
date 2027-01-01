// Pure layer manipulation geometry: hit-region classification, resize cursors, move/resize placement proposals
// (flat and 3D projected), anchor-pivot locked square resizing and soft scene start/centre/end-line snapping with
// guides. Node-safe and shared by the
// render engine and host applications; nothing here mutates a layer or emits events.
import { anchorPoint, anchorSigns, formatLength, lengthUnit, normalizeAnchor, normalizeLength, normalizeTransform, resolveTransform } from './transform.js';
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
/** True when a proposed box is the locked-dimension `size` variant. */
export function isLockedProposedBox(box) {
    return Object.prototype.hasOwnProperty.call(box, 'size');
}
function finiteOr(value, fallback) {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}
function normalizeScene(scene) {
    return {
        width: Math.max(1, finiteOr(scene?.width, 1)),
        height: Math.max(1, finiteOr(scene?.height, 1))
    };
}
function isFinitePoint(point) {
    return (!!point &&
        typeof point.x === 'number' &&
        Number.isFinite(point.x) &&
        typeof point.y === 'number' &&
        Number.isFinite(point.y));
}
/** Convert a transform into a normalized placement box, carrying `width`/`height` or locked `size`. */
export function boxFromTransform(transform, lockedDimensions = false) {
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
export function normalizeProposedBox(box, lockedDimensions) {
    const locked = typeof lockedDimensions === 'boolean' ? lockedDimensions : isLockedProposedBox(box);
    const anchor = normalizeAnchor(box.anchor);
    const x = normalizeLength(box.x, 0);
    const y = normalizeLength(box.y, 0);
    if (locked) {
        const source = box;
        return { anchor, x, y, size: normalizeLength(source.size, '100%') };
    }
    const source = box;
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
export function applyProposedBox(transform, box, lockedDimensions) {
    const locked = typeof lockedDimensions === 'boolean' ? lockedDimensions : isLockedProposedBox(box);
    const base = normalizeTransform(transform, locked);
    const normalizedBox = normalizeProposedBox(box, locked);
    if (locked) {
        const lockedBox = normalizedBox;
        return {
            ...base,
            anchor: lockedBox.anchor,
            x: lockedBox.x,
            y: lockedBox.y,
            size: lockedBox.size
        };
    }
    const freeBox = normalizedBox;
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
export function resolveProposedBox(box, scene, lockedDimensions) {
    const locked = typeof lockedDimensions === 'boolean' ? lockedDimensions : isLockedProposedBox(box);
    return resolveTransform(box, normalizeScene(scene), { lockedDimensions: locked });
}
function distance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
}
function pointSegmentDistance(point, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSquared = dx * dx + dy * dy;
    if (!(lengthSquared > 1e-12))
        return { distance: distance(point, a), t: 0 };
    const t = Math.min(1, Math.max(0, ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared));
    const px = a.x + dx * t;
    const py = a.y + dy * t;
    return { distance: Math.hypot(point.x - px, point.y - py), t };
}
function normaliseQuad(corners) {
    if (!corners || corners.length < 4)
        return null;
    const points = [];
    for (let index = 0; index < 4; index += 1) {
        const point = corners[index];
        if (!isFinitePoint(point))
            return null;
        points.push({ x: point.x, y: point.y });
    }
    return points;
}
/**
 * Classify a pointer point over a projected box quad into `body`, an edge (`n`/`e`/`s`/`w`) or a corner
 * (`nw`/`ne`/`se`/`sw`). Edge bands are perpendicular CSS-pixel distances (`edgeBand`, default 8); corner zones are
 * Euclidean CSS-pixel distances from each corner (`cornerSize`, default 12) and win over edges. Degenerate, tiny
 * (either average side <= 2 CSS px) or edge-on quads fall back to `body`; `enabled: false` always returns `body`.
 */
export function classifyHitRegion(corners, point, options = {}) {
    if (options.enabled === false)
        return 'body';
    if (!isFinitePoint(point))
        return 'body';
    const quad = normaliseQuad(corners);
    if (!quad)
        return 'body';
    const edgeBand = typeof options.edgeBand === 'number' && Number.isFinite(options.edgeBand)
        ? Math.max(0, options.edgeBand)
        : RESIZE_EDGE_BAND;
    const cornerSize = typeof options.cornerSize === 'number' && Number.isFinite(options.cornerSize)
        ? Math.max(0, options.cornerSize)
        : RESIZE_CORNER_SIZE;
    const [tl, tr, br, bl] = quad;
    const averageWidth = (distance(tl, tr) + distance(bl, br)) / 2;
    const averageHeight = (distance(tl, bl) + distance(tr, br)) / 2;
    const area = Math.abs((tl.x * tr.y -
        tr.x * tl.y +
        tr.x * br.y -
        br.x * tr.y +
        br.x * bl.y -
        bl.x * br.y +
        bl.x * tl.y -
        tl.x * bl.y) /
        2);
    const tinyThreshold = Math.max(2, 2 * edgeBand);
    if (!Number.isFinite(averageWidth) ||
        !Number.isFinite(averageHeight) ||
        !Number.isFinite(area) ||
        averageWidth <= tinyThreshold ||
        averageHeight <= tinyThreshold ||
        area <= 1e-6) {
        return 'body';
    }
    if (cornerSize > 0) {
        const cornerRegions = ['nw', 'ne', 'se', 'sw'];
        let nearest = null;
        let nearestDistance = Number.POSITIVE_INFINITY;
        for (let index = 0; index < 4; index += 1) {
            const d = distance(point, quad[index]);
            if (d <= cornerSize && d < nearestDistance) {
                nearestDistance = d;
                nearest = cornerRegions[index];
            }
        }
        if (nearest)
            return nearest;
    }
    if (edgeBand > 0) {
        const edges = [
            { region: 'n', a: tl, b: tr },
            { region: 'e', a: tr, b: br },
            { region: 's', a: br, b: bl },
            { region: 'w', a: bl, b: tl }
        ];
        let nearest = null;
        let nearestDistance = Number.POSITIVE_INFINITY;
        for (const edge of edges) {
            const { distance: d } = pointSegmentDistance(point, edge.a, edge.b);
            if (d <= edgeBand && d < nearestDistance) {
                nearestDistance = d;
                nearest = edge.region;
            }
        }
        if (nearest)
            return nearest;
    }
    return 'body';
}
/**
 * Classify a hit into a region. Uses the supplied pointer point when given, otherwise derives one from the hit's
 * `u`/`v` fractions on its projected corners. Accepts any `LayerHit`-shaped object; pass `enabled: false` for
 * layers whose outline lacks `resizeCursor`.
 */
export function hitRegionFromHit(hit, point, options = {}) {
    if (options.enabled === false)
        return 'body';
    const quad = normaliseQuad(hit?.corners);
    if (!quad)
        return 'body';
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
function cursorForDirection(dx, dy, fallback) {
    if (!Number.isFinite(dx) || !Number.isFinite(dy) || Math.hypot(dx, dy) <= 1e-9) {
        return fallback;
    }
    let degrees = (Math.atan2(dy, dx) * 180) / Math.PI;
    degrees = ((degrees % 180) + 180) % 180;
    if (degrees <= 22.5 || degrees > 157.5)
        return 'ew-resize';
    if (degrees <= 67.5)
        return 'nwse-resize';
    if (degrees <= 112.5)
        return 'ns-resize';
    return 'nesw-resize';
}
const DEFAULT_REGION_CURSOR = {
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
export function hitRegionCursor(region, corners) {
    if (region === 'body')
        return null;
    const fallback = DEFAULT_REGION_CURSOR[region];
    const quad = normaliseQuad(corners);
    if (!quad)
        return fallback;
    const [tl, tr, br, bl] = quad;
    if (region === 'n')
        return cursorForDirection(-(tr.y - tl.y), tr.x - tl.x, fallback);
    if (region === 'e')
        return cursorForDirection(-(br.y - tr.y), br.x - tr.x, fallback);
    if (region === 's')
        return cursorForDirection(-(bl.y - br.y), bl.x - br.x, fallback);
    if (region === 'w')
        return cursorForDirection(-(tl.y - bl.y), tl.x - bl.x, fallback);
    if (region === 'nw')
        return cursorForDirection(tl.x - br.x, tl.y - br.y, fallback);
    if (region === 'se')
        return cursorForDirection(br.x - tl.x, br.y - tl.y, fallback);
    if (region === 'ne')
        return cursorForDirection(tr.x - bl.x, tr.y - bl.y, fallback);
    return cursorForDirection(bl.x - tr.x, bl.y - tr.y, fallback);
}
function rotateVector(vector, cos, sin) {
    return {
        x: vector.x * cos - vector.y * sin,
        y: vector.x * sin + vector.y * cos
    };
}
function makeBasis(corners, width, height, rotationDegrees) {
    const rotationRadians = (finiteOr(rotationDegrees, 0) * Math.PI) / 180;
    const cos = Math.cos(rotationRadians);
    const sin = Math.sin(rotationRadians);
    const safeWidth = finiteOr(width, 0);
    const safeHeight = finiteOr(height, 0);
    const quad = normaliseQuad(corners);
    let axisX = { x: cos, y: sin };
    let axisY = { x: -sin, y: cos };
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
    const jWorldX = {
        x: axisX.x * cos - axisY.x * sin,
        y: axisX.y * cos - axisY.y * sin
    };
    const jWorldY = {
        x: axisX.x * sin + axisY.x * cos,
        y: axisX.y * sin + axisY.y * cos
    };
    return {
        valid,
        rotationRadians,
        cos,
        sin,
        toLocal(delta) {
            if (!valid)
                return null;
            const localX = (axisY.y * delta.x - axisY.x * delta.y) / det;
            const localY = (-axisX.y * delta.x + axisX.x * delta.y) / det;
            if (!Number.isFinite(localX) || !Number.isFinite(localY))
                return null;
            return { x: localX, y: localY };
        },
        toScene(local) {
            return rotateVector(local, cos, sin);
        },
        jWorldX,
        jWorldY
    };
}
function projectionSnapFactors(basis) {
    if (!basis.valid)
        return { x: 1, y: 1 };
    const det = basis.jWorldX.x * basis.jWorldY.y - basis.jWorldY.x * basis.jWorldX.y;
    const lenX = Math.hypot(basis.jWorldX.x, basis.jWorldX.y);
    const lenY = Math.hypot(basis.jWorldY.x, basis.jWorldY.y);
    if (!Number.isFinite(det) ||
        !Number.isFinite(lenX) ||
        !Number.isFinite(lenY) ||
        lenX <= 1e-9 ||
        lenY <= 1e-9 ||
        Math.abs(det) <= 1e-9) {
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
function pxToLength(px, basis, template, fallback) {
    const unit = lengthUnit(template, fallback);
    const safePx = Number.isFinite(px) ? px : 0;
    if (unit === '%') {
        const safeBasis = Number.isFinite(basis) && basis !== 0 ? basis : 0;
        if (safeBasis === 0)
            return formatLength(0, '%');
        return formatLength((safePx / safeBasis) * 100, '%');
    }
    return formatLength(safePx, 'px');
}
function placementFromBounds(anchorInput, bounds, scene, locked, templates) {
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
    const freeTemplates = templates;
    const lockedTemplates = templates;
    const x = pxToLength(xPx, scene.width, templates.x, 0);
    const y = pxToLength(yPx, scene.height, templates.y, 0);
    if (locked) {
        const sizePx = width;
        const size = pxToLength(sizePx, Math.min(scene.width, scene.height), lockedTemplates.size, '100%');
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
function sceneSnapTargets(scene, axis) {
    const size = axis === 'x' ? scene.width : scene.height;
    return [
        { target: 'edgeStart', position: 0 },
        { target: 'center', position: size / 2 },
        { target: 'edgeEnd', position: size }
    ];
}
function nearestSceneTarget(edge, targets, tolerance) {
    let best = null;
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
function nearestMoveSnap(axis, layout, scene, tolerance) {
    const targets = sceneSnapTargets(scene, axis);
    const edgeStart = targets[0];
    const center = targets[1];
    const edgeEnd = targets[2];
    // Deterministic candidate order (ties keep the earlier pair): edges first as before, then centre-target
    // alignments for box start, box centre (key case) and box end.
    const candidates = [
        { source: 'start', target: 'edgeStart', position: edgeStart.position, line: layout.start },
        { source: 'end', target: 'edgeEnd', position: edgeEnd.position, line: layout.end },
        { source: 'start', target: 'center', position: center.position, line: layout.start },
        { source: 'center', target: 'center', position: center.position, line: layout.center },
        { source: 'end', target: 'center', position: center.position, line: layout.end }
    ];
    let best = null;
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
export function snapProposedBoxWithGuides(input) {
    const locked = input.locked ?? input.geometry?.locked ?? isLockedProposedBox(input.box);
    const normalized = normalizeProposedBox(input.box, locked);
    const scene = normalizeScene(input.geometry?.scene);
    const empty = { box: normalized, guides: [] };
    const tolerance = typeof input.tolerance === 'number' && Number.isFinite(input.tolerance)
        ? input.tolerance
        : SCENE_SNAP_TOLERANCE;
    if (!(tolerance > 0))
        return empty;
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
        const snapX = nearestMoveSnap('x', { start: left, center: resolved.centerX, end: right, size: scene.width }, scene, toleranceX);
        const snapY = nearestMoveSnap('y', { start: top, center: resolved.centerY, end: bottom, size: scene.height }, scene, toleranceY);
        if (!snapX && !snapY)
            return empty;
        const dx = snapX ? -snapX.delta : 0;
        const dy = snapY ? -snapY.delta : 0;
        const box = placementFromBounds(normalized.anchor, {
            left: left + dx,
            top: top + dy,
            width: resolved.width,
            height: resolved.height
        }, scene, locked, normalized);
        const guides = [];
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
    if (!horizontalDragged && !verticalDragged)
        return empty;
    const targetsX = sceneSnapTargets(scene, 'x');
    const targetsY = sceneSnapTargets(scene, 'y');
    const snapX = horizontalDragged
        ? nearestSceneTarget(movesLeft ? left : right, targetsX, toleranceX)
        : null;
    const snapY = verticalDragged
        ? nearestSceneTarget(movesTop ? top : bottom, targetsY, toleranceY)
        : null;
    if (!snapX && !snapY)
        return empty;
    const makeGuide = (axis, snap, source) => ({ axis, position: snap.position, target: snap.target, source });
    const sourceX = movesLeft ? 'start' : 'end';
    const sourceY = movesTop ? 'start' : 'end';
    if (!locked) {
        let nextLeft = left;
        let nextTop = top;
        let nextWidth = resolved.width;
        let nextHeight = resolved.height;
        let guideX = null;
        let guideY = null;
        if (snapX && horizontalDragged) {
            let candidateLeft;
            let candidateWidth;
            if (point.x === 0.5) {
                const pivotX = resolved.centerX;
                const extent = movesRight ? snapX.position - pivotX : pivotX - snapX.position;
                candidateWidth = Math.max(MIN_BOX_SIZE, 2 * extent);
                candidateLeft = pivotX - candidateWidth / 2;
            }
            else if (movesLeft) {
                candidateWidth = Math.max(MIN_BOX_SIZE, right - snapX.position);
                candidateLeft = right - candidateWidth;
            }
            else {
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
            let candidateTop;
            let candidateHeight;
            if (point.y === 0.5) {
                const pivotY = resolved.centerY;
                const extent = movesBottom ? snapY.position - pivotY : pivotY - snapY.position;
                candidateHeight = Math.max(MIN_BOX_SIZE, 2 * extent);
                candidateTop = pivotY - candidateHeight / 2;
            }
            else if (movesTop) {
                candidateHeight = Math.max(MIN_BOX_SIZE, bottom - snapY.position);
                candidateTop = bottom - candidateHeight;
            }
            else {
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
        if (!guideX && !guideY)
            return empty;
        const box = placementFromBounds(normalized.anchor, { left: nextLeft, top: nextTop, width: nextWidth, height: nextHeight }, scene, false, normalized);
        return {
            box,
            guides: [guideX, guideY].filter((guide) => guide !== null)
        };
    }
    // Locked square resize snapping: derive per-axis size candidates from dragged-edge targets, pick the larger
    // candidate (minimum 1 CSS px), then position around the anchor pivot.
    let candidateX = null;
    if (snapX && horizontalDragged) {
        if (point.x === 0.5) {
            const pivotX = resolved.centerX;
            candidateX = movesRight ? 2 * (snapX.position - pivotX) : 2 * (pivotX - snapX.position);
        }
        else if (movesLeft) {
            candidateX = right - snapX.position;
        }
        else {
            candidateX = snapX.position - left;
        }
    }
    let candidateY = null;
    if (snapY && verticalDragged) {
        if (point.y === 0.5) {
            const pivotY = resolved.centerY;
            candidateY = movesBottom
                ? 2 * (snapY.position - pivotY)
                : 2 * (pivotY - snapY.position);
        }
        else if (movesTop) {
            candidateY = bottom - snapY.position;
        }
        else {
            candidateY = snapY.position - top;
        }
    }
    const rawCandidates = [];
    if (candidateX !== null)
        rawCandidates.push(candidateX);
    if (candidateY !== null)
        rawCandidates.push(candidateY);
    if (rawCandidates.length === 0)
        return empty;
    const newSize = Math.max(MIN_BOX_SIZE, ...rawCandidates.map((candidate) => finiteOr(candidate, MIN_BOX_SIZE)));
    let nextLeft;
    if (point.x === 0.5) {
        nextLeft = resolved.centerX - newSize / 2;
    }
    else if (movesLeft) {
        nextLeft = right - newSize;
    }
    else if (movesRight) {
        nextLeft = left;
    }
    else if (point.x === 0) {
        nextLeft = left;
    }
    else {
        nextLeft = right - newSize;
    }
    let nextTop;
    if (point.y === 0.5) {
        nextTop = resolved.centerY - newSize / 2;
    }
    else if (movesTop) {
        nextTop = bottom - newSize;
    }
    else if (movesBottom) {
        nextTop = top;
    }
    else if (point.y === 0) {
        nextTop = top;
    }
    else {
        nextTop = bottom - newSize;
    }
    const guides = [];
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
    if (guides.length === 0)
        return empty;
    const box = placementFromBounds(normalized.anchor, { left: nextLeft, top: nextTop, width: newSize, height: newSize }, scene, true, normalized);
    return { box, guides };
}
/** Softly snap a proposed box to scene start/centre/end lines; see {@link snapProposedBoxWithGuides} for guides. */
export function snapProposedBox(input) {
    return snapProposedBoxWithGuides(input).box;
}
function regionFlags(region) {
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
export function proposeMoveWithGuides(input) {
    const locked = input.locked ?? input.geometry?.locked ?? isLockedProposedBox(input.box);
    const startBox = normalizeProposedBox(input.box, locked);
    if (!isFinitePoint(input.from) || !isFinitePoint(input.to)) {
        return { box: startBox, guides: [] };
    }
    const scene = normalizeScene(input.geometry?.scene);
    const startResolved = resolveProposedBox(startBox, scene, locked);
    const basis = makeBasis(input.geometry?.corners, finiteOr(input.geometry?.width, startResolved.width), finiteOr(input.geometry?.height, startResolved.height), finiteOr(input.geometry?.rotation, startResolved.rotation));
    const screenDelta = {
        x: input.to.x - input.from.x,
        y: input.to.y - input.from.y
    };
    let sceneDelta = screenDelta;
    const localDelta = basis.toLocal(screenDelta);
    if (localDelta)
        sceneDelta = basis.toScene(localDelta);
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
    let moved;
    if (locked) {
        const source = startBox;
        moved = {
            anchor: startBox.anchor,
            x: nextX,
            y: nextY,
            size: source.size
        };
    }
    else {
        const source = startBox;
        moved = {
            anchor: startBox.anchor,
            x: nextX,
            y: nextY,
            width: source.width,
            height: source.height
        };
    }
    if (input.snap === false)
        return { box: moved, guides: [] };
    return snapProposedBoxWithGuides({
        box: moved,
        geometry: { ...input.geometry, scene, locked },
        kind: 'move',
        tolerance: input.snapTolerance,
        locked
    });
}
/** Propose a moved placement box; see {@link proposeMoveWithGuides} for the active snap guides. */
export function proposeMove(input) {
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
export function proposeResizeWithGuides(input) {
    const locked = input.locked ?? input.geometry?.locked ?? isLockedProposedBox(input.box);
    const startBox = normalizeProposedBox(input.box, locked);
    const region = input.region;
    if (region === 'body')
        return { box: startBox, guides: [] };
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
    if (!basis.valid || !localDeltaRaw)
        return { box: startBox, guides: [] };
    const du = localDeltaRaw.x;
    const dv = localDeltaRaw.y;
    const flags = regionFlags(region);
    const horizontalDragged = flags.left || flags.right;
    const verticalDragged = flags.top || flags.bottom;
    const point = anchorPoint(startBox.anchor);
    const centerCol = point.x === 0.5;
    const centerRow = point.y === 0.5;
    let left;
    let top;
    let width;
    let height;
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
            }
            else if (flags.left) {
                width = Math.max(MIN_BOX_SIZE, width0 - du);
                left = width0 - width;
            }
            else {
                width = Math.max(MIN_BOX_SIZE, width0 + du);
                left = 0;
            }
        }
        if (verticalDragged) {
            if (centerRow) {
                const delta = flags.top ? -dv : dv;
                height = Math.max(MIN_BOX_SIZE, height0 + 2 * delta);
                top = height0 / 2 - height / 2;
            }
            else if (flags.top) {
                height = Math.max(MIN_BOX_SIZE, height0 - dv);
                top = height0 - height;
            }
            else {
                height = Math.max(MIN_BOX_SIZE, height0 + dv);
                top = 0;
            }
        }
    }
    else {
        const candidates = [];
        if (horizontalDragged) {
            const delta = flags.left ? -du : du;
            candidates.push(centerCol ? width0 + 2 * delta : width0 + delta);
        }
        if (verticalDragged) {
            const delta = flags.top ? -dv : dv;
            candidates.push(centerRow ? height0 + 2 * delta : height0 + delta);
        }
        const size = candidates.length > 0
            ? Math.max(MIN_BOX_SIZE, ...candidates.map((candidate) => finiteOr(candidate, MIN_BOX_SIZE)))
            : width0;
        if (centerCol) {
            left = width0 / 2 - size / 2;
        }
        else if (horizontalDragged) {
            left = flags.left ? width0 - size : 0;
        }
        else {
            left = point.x === 0 ? 0 : width0 - size;
        }
        if (centerRow) {
            top = height0 / 2 - size / 2;
        }
        else if (verticalDragged) {
            top = flags.top ? height0 - size : 0;
        }
        else {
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
    const resized = placementFromBounds(startBox.anchor, { left: newLeft, top: newTop, width, height }, scene, locked, startBox);
    if (input.snap === false)
        return { box: resized, guides: [] };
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
export function proposeResize(input) {
    return proposeResizeWithGuides(input).box;
}
/** Resolve a proposed box to pixel box geometry (thin wrapper documented for host consumers). */
export function resolveProposedBounds(box, scene, lockedDimensions) {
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
