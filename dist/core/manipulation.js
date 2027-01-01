// Pure layer manipulation geometry: hit-region classification, resize cursors, move/resize placement proposals
// (flat and 3D projected), locked-depth square resizing and soft scene-edge snapping. Node-safe and shared by the
// render engine and host applications; nothing here mutates a layer or emits events.
import { anchorPoint, anchorSigns, formatLength, lengthUnit, normalizeAnchor, normalizeLength, normalizeTransform, resolveTransform } from './transform.js';
/** Euclidean movement in CSS pixels required before a layer gesture emits `start`. */
export const LAYER_INTERACTION_SLOP = 5;
/** Default soft scene-edge snap tolerance in screen CSS pixels. */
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
/**
 * Softly snap a proposed box to the four scene edges (left/right/top/bottom) within `tolerance` screen CSS pixels.
 * Never clamps: pointers can leave the snap zone and boxes can pass off-canvas. In 3D the tolerance is converted
 * through the projected plane basis so it stays in screen CSS pixels. `kind: 'move'` translates the box; `'resize'`
 * moves dragged edges only (free boxes change width/height with opposite edges fixed; locked squares recompute the
 * square size with dragged edges fixed and perpendicular growth from the anchor).
 */
export function snapProposedBox(input) {
    const locked = input.locked ?? input.geometry?.locked ?? isLockedProposedBox(input.box);
    const normalized = normalizeProposedBox(input.box, locked);
    const scene = normalizeScene(input.geometry?.scene);
    const tolerance = typeof input.tolerance === 'number' && Number.isFinite(input.tolerance)
        ? input.tolerance
        : SCENE_SNAP_TOLERANCE;
    if (!(tolerance > 0))
        return normalized;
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
    const kind = input.kind ?? 'move';
    const region = input.region ?? 'body';
    const movesLeft = region === 'w' || region === 'nw' || region === 'sw';
    const movesRight = region === 'e' || region === 'ne' || region === 'se';
    const movesTop = region === 'n' || region === 'nw' || region === 'ne';
    const movesBottom = region === 's' || region === 'sw' || region === 'se';
    const canLeft = kind === 'move' || movesLeft;
    const canRight = kind === 'move' || movesRight;
    const canTop = kind === 'move' || movesTop;
    const canBottom = kind === 'move' || movesBottom;
    const candidatesX = [];
    if (canLeft) {
        const delta = left;
        if (Math.abs(delta) <= toleranceX)
            candidatesX.push({ side: 'left', distance: Math.abs(delta) });
    }
    if (canRight) {
        const delta = right - scene.width;
        if (Math.abs(delta) <= toleranceX)
            candidatesX.push({ side: 'right', distance: Math.abs(delta) });
    }
    const candidatesY = [];
    if (canTop) {
        const delta = top;
        if (Math.abs(delta) <= toleranceY)
            candidatesY.push({ side: 'top', distance: Math.abs(delta) });
    }
    if (canBottom) {
        const delta = bottom - scene.height;
        if (Math.abs(delta) <= toleranceY)
            candidatesY.push({ side: 'bottom', distance: Math.abs(delta) });
    }
    if (candidatesX.length === 0 && candidatesY.length === 0)
        return normalized;
    candidatesX.sort((a, b) => a.distance - b.distance);
    candidatesY.sort((a, b) => a.distance - b.distance);
    const snapX = candidatesX[0] ?? null;
    const snapY = candidatesY[0] ?? null;
    if (kind === 'move') {
        const dx = snapX?.side === 'left' ? -left : snapX?.side === 'right' ? scene.width - right : 0;
        const dy = snapY?.side === 'top' ? -top : snapY?.side === 'bottom' ? scene.height - bottom : 0;
        return placementFromBounds(normalized.anchor, {
            left: left + dx,
            top: top + dy,
            width: resolved.width,
            height: resolved.height
        }, scene, locked, normalized);
    }
    if (!locked) {
        let nextLeft = left;
        let nextRight = right;
        let nextTop = top;
        let nextBottom = bottom;
        if (snapX?.side === 'left' && movesLeft)
            nextLeft = 0;
        if (snapX?.side === 'right' && movesRight)
            nextRight = scene.width;
        if (snapY?.side === 'top' && movesTop)
            nextTop = 0;
        if (snapY?.side === 'bottom' && movesBottom)
            nextBottom = scene.height;
        const nextWidth = Math.max(MIN_BOX_SIZE, nextRight - nextLeft);
        const nextHeight = Math.max(MIN_BOX_SIZE, nextBottom - nextTop);
        return placementFromBounds(normalized.anchor, { left: nextLeft, top: nextTop, width: nextWidth, height: nextHeight }, scene, false, normalized);
    }
    // Locked square resize snapping.
    let sizeX = null;
    let sizeY = null;
    if (snapX?.side === 'left' && movesLeft)
        sizeX = right;
    if (snapX?.side === 'right' && movesRight)
        sizeX = scene.width - left;
    if (snapY?.side === 'top' && movesTop)
        sizeY = bottom;
    if (snapY?.side === 'bottom' && movesBottom)
        sizeY = scene.height - top;
    const sizeCandidates = [];
    if (sizeX !== null)
        sizeCandidates.push(sizeX);
    if (sizeY !== null)
        sizeCandidates.push(sizeY);
    if (sizeCandidates.length === 0)
        sizeCandidates.push(resolved.width);
    const newSize = Math.max(MIN_BOX_SIZE, ...sizeCandidates);
    const point = anchorPoint(normalized.anchor);
    const nextLeft = (() => {
        if (snapX?.side === 'left' && movesLeft)
            return right - newSize;
        if (snapX?.side === 'right' && movesRight)
            return left;
        if (point.x === 0)
            return left;
        if (point.x === 0.5)
            return left + resolved.width / 2 - newSize / 2;
        return right - newSize;
    })();
    const nextTop = (() => {
        if (snapY?.side === 'top' && movesTop)
            return bottom - newSize;
        if (snapY?.side === 'bottom' && movesBottom)
            return top;
        if (point.y === 0)
            return top;
        if (point.y === 0.5)
            return top + resolved.height / 2 - newSize / 2;
        return bottom - newSize;
    })();
    return placementFromBounds(normalized.anchor, { left: nextLeft, top: nextTop, width: newSize, height: newSize }, scene, true, normalized);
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
 * Propose a moved placement box for the current pointer position. The grabbed point follows the pointer in the
 * layer's local plane (flat and 3D via the inverse projected affine basis), units of `x`/`y` are preserved, sizes
 * are unchanged, and soft scene-edge snapping is applied unless `snap: false`.
 */
export function proposeMove(input) {
    const locked = input.locked ?? input.geometry?.locked ?? isLockedProposedBox(input.box);
    const startBox = normalizeProposedBox(input.box, locked);
    if (!isFinitePoint(input.from) || !isFinitePoint(input.to))
        return startBox;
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
        return moved;
    return snapProposedBox({
        box: moved,
        geometry: { ...input.geometry, scene, locked },
        kind: 'move',
        tolerance: input.snapTolerance,
        locked
    });
}
/**
 * Propose a resized placement box for a dragged edge/corner region. Keeps the opposite edge/corner fixed in scene
 * space, works in the layer's local axes for rotated and 3D-projected boxes, preserves stored units and
 * rotation/mirror, clamps dimensions to at least 1 CSS px, and resizes locked-dimension layers as squares with the
 * perpendicular dimension growing from the anchor's growth origin. Soft scene-edge snapping is applied unless
 * `snap: false`. `body` returns the start box unchanged.
 */
export function proposeResize(input) {
    const locked = input.locked ?? input.geometry?.locked ?? isLockedProposedBox(input.box);
    const startBox = normalizeProposedBox(input.box, locked);
    const region = input.region;
    if (region === 'body')
        return startBox;
    if (!isFinitePoint(input.from) || !isFinitePoint(input.to))
        return startBox;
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
        return startBox;
    const du = localDeltaRaw.x;
    const dv = localDeltaRaw.y;
    const flags = regionFlags(region);
    const horizontalDragged = flags.left || flags.right;
    const verticalDragged = flags.top || flags.bottom;
    const point = anchorPoint(startBox.anchor);
    let left;
    let top;
    let width;
    let height;
    if (!locked) {
        left = 0;
        top = 0;
        let right = width0;
        let bottom = height0;
        if (flags.left) {
            left = Math.min(du, right - MIN_BOX_SIZE);
        }
        if (flags.right) {
            right = Math.max(width0 + du, left + MIN_BOX_SIZE);
        }
        if (flags.top) {
            top = Math.min(dv, bottom - MIN_BOX_SIZE);
        }
        if (flags.bottom) {
            bottom = Math.max(height0 + dv, top + MIN_BOX_SIZE);
        }
        width = right - left;
        height = bottom - top;
    }
    else {
        let candidateWidth = width0;
        let candidateHeight = height0;
        if (flags.left || flags.right) {
            candidateWidth = flags.left ? width0 - du : width0 + du;
        }
        if (flags.top || flags.bottom) {
            candidateHeight = flags.top ? height0 - dv : height0 + dv;
        }
        candidateWidth = Math.max(MIN_BOX_SIZE, finiteOr(candidateWidth, MIN_BOX_SIZE));
        candidateHeight = Math.max(MIN_BOX_SIZE, finiteOr(candidateHeight, MIN_BOX_SIZE));
        let size;
        if (horizontalDragged && verticalDragged) {
            size = Math.max(candidateWidth, candidateHeight);
        }
        else if (horizontalDragged) {
            size = candidateWidth;
        }
        else if (verticalDragged) {
            size = candidateHeight;
        }
        else {
            size = width0;
        }
        if (flags.left) {
            left = width0 - size;
        }
        else if (flags.right) {
            left = 0;
        }
        else if (point.x === 0) {
            left = 0;
        }
        else if (point.x === 0.5) {
            left = width0 / 2 - size / 2;
        }
        else {
            left = width0 - size;
        }
        if (flags.top) {
            top = height0 - size;
        }
        else if (flags.bottom) {
            top = 0;
        }
        else if (point.y === 0) {
            top = 0;
        }
        else if (point.y === 0.5) {
            top = height0 / 2 - size / 2;
        }
        else {
            top = height0 - size;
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
        return resized;
    return snapProposedBox({
        box: resized,
        geometry: { ...input.geometry, scene, locked },
        kind: 'resize',
        region,
        tolerance: input.snapTolerance,
        locked
    });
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
