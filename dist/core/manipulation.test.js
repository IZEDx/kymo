import { describe, expect, test } from 'bun:test';
import { outlineBoxCorners } from './outline.js';
import { applyProposedBox, boxFromTransform, classifyHitRegion, hitRegionCursor, hitRegionFromHit, proposeMove, proposeResize, resolveProposedBox, snapProposedBox } from './manipulation.js';
import { resolveTransform } from './transform.js';
const scene = { width: 1000, height: 500 };
function geometryFor(box, rotation = 0, options = {}) {
    const sceneSize = options.scene ?? scene;
    const locked = options.locked ?? 'size' in box;
    const resolved = resolveTransform(box, sceneSize, { lockedDimensions: locked });
    const flat = outlineBoxCorners(resolved.centerX, resolved.centerY, resolved.width, resolved.height, rotation);
    const corners = (options.project
        ? flat.map((corner) => options.project(corner))
        : flat);
    return {
        corners,
        width: resolved.width,
        height: resolved.height,
        rotation,
        scene: sceneSize,
        locked
    };
}
function affineProject(j, center = { x: 160, y: 90 }) {
    return (point) => ({
        x: center.x + j.xx * (point.x - center.x) + j.xy * (point.y - center.y),
        y: center.y + j.yx * (point.x - center.x) + j.yy * (point.y - center.y)
    });
}
const box200x100 = {
    anchor: 'center',
    x: 0,
    y: 0,
    width: 200,
    height: 100
};
describe('hit-region classification and cursors', () => {
    const corners = [
        { x: 100, y: 100 },
        { x: 300, y: 100 },
        { x: 300, y: 200 },
        { x: 100, y: 200 }
    ];
    test('classifies body, edges and corners with corner priority', () => {
        expect(classifyHitRegion(corners, { x: 200, y: 150 })).toBe('body');
        expect(classifyHitRegion(corners, { x: 200, y: 104 })).toBe('n');
        expect(classifyHitRegion(corners, { x: 200, y: 196 })).toBe('s');
        expect(classifyHitRegion(corners, { x: 104, y: 150 })).toBe('w');
        expect(classifyHitRegion(corners, { x: 296, y: 150 })).toBe('e');
        expect(classifyHitRegion(corners, { x: 103, y: 103 })).toBe('nw');
        expect(classifyHitRegion(corners, { x: 297, y: 103 })).toBe('ne');
        expect(classifyHitRegion(corners, { x: 297, y: 197 })).toBe('se');
        expect(classifyHitRegion(corners, { x: 103, y: 197 })).toBe('sw');
        // Corner zone wins over edge band at the same point.
        expect(classifyHitRegion(corners, { x: 110, y: 102 })).toBe('nw');
        // Custom band sizes.
        expect(classifyHitRegion(corners, { x: 200, y: 110 }, { edgeBand: 12 })).toBe('n');
        expect(classifyHitRegion(corners, { x: 200, y: 150 }, { enabled: false })).toBe('body');
    });
    test('tiny, degenerate and edge-on quads fall back to body', () => {
        const tiny = [
            { x: 0, y: 0 },
            { x: 10, y: 0 },
            { x: 10, y: 10 },
            { x: 0, y: 10 }
        ];
        expect(classifyHitRegion(tiny, { x: 1, y: 1 })).toBe('body');
        const edgeOn = [
            { x: 0, y: 0 },
            { x: 100, y: 0 },
            { x: 100, y: 0 },
            { x: 0, y: 0 }
        ];
        expect(classifyHitRegion(edgeOn, { x: 50, y: 0 })).toBe('body');
        expect(classifyHitRegion([
            { x: 0, y: 0 },
            { x: 0, y: 0 },
            { x: 0, y: 0 },
            { x: 0, y: 0 }
        ], { x: 0, y: 0 })).toBe('body');
    });
    test('hitRegionFromHit derives the point from u/v and can be disabled', () => {
        expect(hitRegionFromHit({ corners, u: 0.5, v: 0.05, width: 200, height: 100 })).toBe('n');
        expect(hitRegionFromHit({ corners, u: 0.5, v: 0.5 }, undefined, { enabled: false })).toBe('body');
        expect(hitRegionFromHit({ corners, u: 0.01, v: 0.01 }, { x: 102, y: 102 })).toBe('nw');
    });
    test('handles rotated and 3D-projected quads for regions and cursors', () => {
        const rotated = outlineBoxCorners(200, 150, 120, 60, 45);
        expect(classifyHitRegion(rotated, rotated[0])).toBe('nw');
        // Midpoint of the projected top edge classifies as n regardless of rotation.
        const topMid = {
            x: (rotated[0].x + rotated[1].x) / 2,
            y: (rotated[0].y + rotated[1].y) / 2
        };
        // Move slightly inward from the edge.
        const center = { x: 200, y: 150 };
        const inward = {
            x: topMid.x + (center.x - topMid.x) * 0.05,
            y: topMid.y + (center.y - topMid.y) * 0.05
        };
        expect(classifyHitRegion(rotated, inward)).toBe('n');
        // Edge normal for the rotated top edge (45deg) maps to the diagonal cursor.
        expect(hitRegionCursor('n', rotated)).toBe('nesw-resize');
        const j = { xx: 0.8, xy: 0.3, yx: 0.1, yy: 0.6 };
        const projected = corners.map(affineProject(j));
        expect(classifyHitRegion(projected, projected[0])).toBe('nw');
        const mid = {
            x: (projected[0].x + projected[1].x) / 2,
            y: (projected[0].y + projected[1].y) / 2
        };
        expect(classifyHitRegion(projected, {
            x: mid.x + (projected.reduce((s, p) => s + p.x, 0) / 4 - mid.x) * 0.05,
            y: mid.y + (projected.reduce((s, p) => s + p.y, 0) / 4 - mid.y) * 0.05
        })).toBe('n');
        expect(hitRegionCursor('w', projected)).toBe('nesw-resize');
    });
    test('maps regions to resize cursors with null for body', () => {
        expect(hitRegionCursor('body', corners)).toBeNull();
        expect(hitRegionCursor('n', corners)).toBe('ns-resize');
        expect(hitRegionCursor('s', corners)).toBe('ns-resize');
        expect(hitRegionCursor('e', corners)).toBe('ew-resize');
        expect(hitRegionCursor('w', corners)).toBe('ew-resize');
        expect(hitRegionCursor('nw', corners)).toBe('nwse-resize');
        expect(hitRegionCursor('se', corners)).toBe('nwse-resize');
        expect(hitRegionCursor('ne', corners)).toBe('nesw-resize');
        expect(hitRegionCursor('sw', corners)).toBe('nesw-resize');
        expect(hitRegionCursor('n', null)).toBe('ns-resize');
    });
});
describe('move proposals', () => {
    test('moves in scene pixels preserving px and % units', () => {
        const geometry = geometryFor(box200x100);
        const movedPx = proposeMove({
            box: { ...box200x100, x: 100, y: 50 },
            geometry,
            from: { x: 500, y: 250 },
            to: { x: 530, y: 270 },
            snap: false
        });
        expect(movedPx).toMatchObject({ x: 130, y: 70, width: 200, height: 100 });
        const movedPercent = proposeMove({
            box: { ...box200x100, x: '10%', y: '20%' },
            geometry,
            from: { x: 500, y: 250 },
            to: { x: 530, y: 270 },
            snap: false
        });
        expect(movedPercent).toMatchObject({ x: '13%', y: '24%' });
    });
    test('inward-positive signs adjust x/y for right/bottom anchors', () => {
        const rightBox = {
            anchor: 'topRight',
            x: 0,
            y: 0,
            width: 200,
            height: 100
        };
        const geometry = geometryFor(rightBox);
        const moved = proposeMove({
            box: rightBox,
            geometry,
            from: { x: 900, y: 50 },
            to: { x: 910, y: 70 },
            snap: false
        });
        expect(moved).toMatchObject({ x: -10, y: 20 });
        const bottomBox = {
            anchor: 'bottomRight',
            x: 0,
            y: 0,
            width: 200,
            height: 100
        };
        const bottomMoved = proposeMove({
            box: bottomBox,
            geometry: geometryFor(bottomBox),
            from: { x: 900, y: 450 },
            to: { x: 910, y: 470 },
            snap: false
        });
        expect(bottomMoved).toMatchObject({ x: -10, y: -20 });
    });
    test('rotated and 3D projected moves translate in the scene plane', () => {
        const rotated = geometryFor(box200x100, 90);
        const movedRotated = proposeMove({
            box: { ...box200x100, x: 10, y: 20 },
            geometry: rotated,
            from: { x: 500, y: 250 },
            to: { x: 530, y: 270 },
            snap: false
        });
        expect(movedRotated).toMatchObject({ x: 40, y: 40 });
        const j = { xx: 0.8, xy: 0.3, yx: 0.1, yy: 0.6 };
        const project = affineProject(j);
        const geometry = geometryFor(box200x100, 0, { project });
        // Screen delta for a scene delta (30, 20) under j.
        const screenDelta = {
            x: j.xx * 30 + j.xy * 20,
            y: j.yx * 30 + j.yy * 20
        };
        const moved3d = proposeMove({
            box: { ...box200x100, x: 10, y: 20 },
            geometry,
            from: { x: 160, y: 90 },
            to: { x: 160 + screenDelta.x, y: 90 + screenDelta.y },
            snap: false
        });
        expect(moved3d.x).toBeCloseTo(40, 6);
        expect(moved3d.y).toBeCloseTo(40, 6);
    });
    test('move snapping snaps near edges, allows leaving the zone and off-canvas', () => {
        const leftBox = {
            anchor: 'topLeft',
            x: 5,
            y: 50,
            width: 100,
            height: 100
        };
        const geometry = geometryFor(leftBox);
        const snapped = proposeMove({
            box: leftBox,
            geometry,
            from: { x: 50, y: 100 },
            to: { x: 50, y: 100 }
        });
        expect(snapped.x).toBe(0);
        expect(snapped.y).toBe(50);
        const off = proposeMove({
            box: leftBox,
            geometry,
            from: { x: 50, y: 100 },
            to: { x: -545, y: 100 }
        });
        expect(off.x).toBe(-590);
        const rightBox = {
            anchor: 'topLeft',
            x: 895,
            y: 50,
            width: 100,
            height: 100
        };
        const snappedRight = proposeMove({
            box: rightBox,
            geometry: geometryFor(rightBox),
            from: { x: 900, y: 100 },
            to: { x: 900, y: 100 }
        });
        expect(snappedRight.x).toBe(900);
    });
    test('3D snapping converts screen tolerance through the projected basis', () => {
        const j = { xx: 2, xy: 0, yx: 0, yy: 1 };
        const project = affineProject(j);
        const box = { anchor: 'topLeft', x: 3, y: 50, width: 100, height: 100 };
        const geometry = geometryFor(box, 0, { project });
        const snapped = proposeMove({
            box,
            geometry,
            from: { x: 50, y: 100 },
            to: { x: 50, y: 100 }
        });
        // Screen perpendicular distance for x=3 is 3 * 2 = 6px <= 8px -> snaps; x=5 -> 10px > 8px -> no snap.
        expect(snapped.x).toBe(0);
        const farBox = { ...box, x: 5 };
        const notSnapped = proposeMove({
            box: farBox,
            geometry: geometryFor(farBox, 0, { project }),
            from: { x: 50, y: 100 },
            to: { x: 50, y: 100 }
        });
        expect(notSnapped.x).toBe(5);
    });
    test('moves locked-dimension boxes using size only', () => {
        const locked = { anchor: 'center', x: 0, y: 0, size: 200 };
        const moved = proposeMove({
            box: locked,
            geometry: geometryFor(locked),
            from: { x: 500, y: 250 },
            to: { x: 520, y: 260 },
            snap: false
        });
        expect(moved).toEqual({ anchor: 'center', x: 20, y: 10, size: 200 });
        expect('width' in moved).toBe(false);
    });
});
describe('resize proposals', () => {
    test('free edge drags keep the opposite edge fixed and compensate x/y', () => {
        const box = {
            anchor: 'topLeft',
            x: 100,
            y: 100,
            width: 200,
            height: 100
        };
        const geometry = geometryFor(box);
        const left = proposeResize({
            box,
            geometry,
            region: 'w',
            from: { x: 100, y: 150 },
            to: { x: 70, y: 150 },
            snap: false
        });
        expect(left).toMatchObject({ x: 70, y: 100, width: 230, height: 100 });
        const top = proposeResize({
            box,
            geometry,
            region: 'n',
            from: { x: 200, y: 100 },
            to: { x: 200, y: 80 },
            snap: false
        });
        expect(top).toMatchObject({ x: 100, y: 80, width: 200, height: 120 });
        const right = proposeResize({
            box,
            geometry,
            region: 'e',
            from: { x: 300, y: 150 },
            to: { x: 340, y: 150 },
            snap: false
        });
        expect(right).toMatchObject({ x: 100, y: 100, width: 240, height: 100 });
        const se = proposeResize({
            box,
            geometry,
            region: 'se',
            from: { x: 300, y: 200 },
            to: { x: 320, y: 210 },
            snap: false
        });
        expect(se).toMatchObject({ x: 100, y: 100, width: 220, height: 110 });
    });
    test('anchors other than topLeft compensate x/y with inward signs', () => {
        const bottomRight = {
            anchor: 'bottomRight',
            x: 10,
            y: 20,
            width: 200,
            height: 100
        };
        const resized = proposeResize({
            box: bottomRight,
            geometry: geometryFor(bottomRight),
            region: 'e',
            from: { x: 990, y: 430 },
            to: { x: 1020, y: 430 },
            snap: false
        });
        expect(resized).toMatchObject({
            anchor: 'bottomRight',
            x: -20,
            y: 20,
            width: 230,
            height: 100
        });
        const center = {
            anchor: 'center',
            x: 0,
            y: 0,
            width: 200,
            height: 100
        };
        const centerResized = proposeResize({
            box: center,
            geometry: geometryFor(center),
            region: 'e',
            from: { x: 600, y: 250 },
            to: { x: 630, y: 250 },
            snap: false
        });
        expect(centerResized).toMatchObject({ x: 15, y: 0, width: 230, height: 100 });
        const resolved = resolveTransform(centerResized, scene);
        expect(resolved.x).toBe(400);
        expect(resolved.x + resolved.width).toBe(630);
    });
    test('rotated resize works in local axes and keeps the opposite edge fixed', () => {
        const box = {
            anchor: 'center',
            x: 0,
            y: 0,
            width: 200,
            height: 100
        };
        const geometry = geometryFor(box, 90);
        // Rotated 90deg: local top edge is the visual right edge; drag it right (+20 screen x).
        const resized = proposeResize({
            box,
            geometry,
            region: 'n',
            from: { x: 550, y: 250 },
            to: { x: 570, y: 250 },
            snap: false
        });
        expect(resized).toMatchObject({ x: 10, y: 0, width: 200, height: 120 });
        const resolved = resolveTransform({ ...resized, rotation: 90 }, scene);
        // Opposite (local bottom) edge stays on the same scene line: center - R90*(0, h/2).
        expect(resolved.centerX + resolved.height / 2).toBeCloseTo(510 + 60, 6);
        expect(resolved.centerY).toBe(250);
    });
    test('3D projected resize matches local placement for the same local drag', () => {
        const box = {
            anchor: 'center',
            x: 0,
            y: 0,
            width: 200,
            height: 100
        };
        const j = { xx: 0.8, xy: 0.3, yx: 0.1, yy: 0.6 };
        const project = affineProject(j);
        const geometry = geometryFor(box, 0, { project });
        // Screen delta for local (40, 0) under projected box basis = Jworld * (40,0).
        const screenDelta = { x: j.xx * 40, y: j.yx * 40 };
        const resized = proposeResize({
            box,
            geometry,
            region: 'e',
            from: { x: 200, y: 100 },
            to: { x: 200 + screenDelta.x, y: 100 + screenDelta.y },
            snap: false
        });
        expect(resized.width).toBeCloseTo(240, 6);
        expect(resized.x).toBeCloseTo(20, 6);
        expect(resized.y).toBeCloseTo(0, 6);
    });
    test('preserves percent units, minimum 1px and mirror through applyProposedBox', () => {
        const box = {
            anchor: 'topLeft',
            x: '10%',
            y: '10%',
            width: '20%',
            height: '10%'
        };
        const geometry = geometryFor(box);
        const right = proposeResize({
            box,
            geometry,
            region: 'e',
            from: { x: 300, y: 100 },
            to: { x: 340, y: 100 },
            snap: false
        });
        expect(right).toMatchObject({ x: '10%', y: '10%', width: '24%', height: '10%' });
        const left = proposeResize({
            box,
            geometry,
            region: 'w',
            from: { x: 100, y: 75 },
            to: { x: 70, y: 75 },
            snap: false
        });
        expect(left).toMatchObject({ x: '7%', y: '10%', width: '23%', height: '10%' });
        const tiny = proposeResize({
            box,
            geometry,
            region: 'e',
            from: { x: 300, y: 100 },
            to: { x: -300, y: 100 },
            snap: false
        });
        expect(resolveProposedBox(tiny, scene).width).toBe(1);
        const mirrored = applyProposedBox({
            anchor: 'topLeft',
            width: 200,
            height: 100,
            mirror: { x: true, y: false },
            opacity: 0.5
        }, { anchor: 'topLeft', x: 10, y: 20, width: 220, height: 100 });
        expect(mirrored).toMatchObject({
            anchor: 'topLeft',
            x: 10,
            y: 20,
            width: 220,
            height: 100,
            mirror: { x: true, y: false },
            opacity: 0.5
        });
    });
    test('locked squares resize with opposite dragged edges fixed and perpendicular growth', () => {
        const locked = { anchor: 'topLeft', x: 0, y: 0, size: 200 };
        const geometry = geometryFor(locked);
        const right = proposeResize({
            box: locked,
            geometry,
            region: 'e',
            from: { x: 200, y: 100 },
            to: { x: 250, y: 100 },
            snap: false
        });
        expect(right).toEqual({ anchor: 'topLeft', x: 0, y: 0, size: 250 });
        const left = proposeResize({
            box: locked,
            geometry,
            region: 'w',
            from: { x: 0, y: 100 },
            to: { x: -30, y: 100 },
            snap: false
        });
        expect(left).toEqual({ anchor: 'topLeft', x: -30, y: 0, size: 230 });
        const resolvedLeft = resolveTransform({ ...left }, scene, { lockedDimensions: true });
        expect(resolvedLeft.x + resolvedLeft.width).toBeCloseTo(200, 6);
        expect(resolvedLeft.y).toBeCloseTo(0, 6);
        const centerLocked = { anchor: 'center', x: 0, y: 0, size: 200 };
        const centerRight = proposeResize({
            box: centerLocked,
            geometry: geometryFor(centerLocked),
            region: 'e',
            from: { x: 600, y: 250 },
            to: { x: 650, y: 250 },
            snap: false
        });
        expect(centerRight).toEqual({ anchor: 'center', x: 25, y: 0, size: 250 });
        const resolvedCenter = resolveTransform(centerRight, scene, { lockedDimensions: true });
        expect(resolvedCenter.x).toBeCloseTo(400, 6);
        expect(resolvedCenter.y).toBeCloseTo(125, 6);
        expect(resolvedCenter.width).toBeCloseTo(250, 6);
        const nw = proposeResize({
            box: locked,
            geometry,
            region: 'nw',
            from: { x: 0, y: 0 },
            to: { x: -30, y: -20 },
            snap: false
        });
        expect(nw).toEqual({ anchor: 'topLeft', x: -30, y: -30, size: 230 });
        const resolvedNw = resolveTransform(nw, scene, { lockedDimensions: true });
        expect(resolvedNw.x + resolvedNw.width).toBeCloseTo(200, 6);
        expect(resolvedNw.y + resolvedNw.height).toBeCloseTo(200, 6);
        const percentLocked = { anchor: 'center', x: 0, y: 0, size: '50%' };
        const percentResized = proposeResize({
            box: percentLocked,
            geometry: geometryFor(percentLocked),
            region: 'e',
            from: { x: 625, y: 250 },
            to: { x: 650, y: 250 },
            snap: false
        });
        // 50% of min(1000, 500) = 250px; +25px -> 275px -> 55%.
        expect(percentResized.size).toBe('55%');
        const min = proposeResize({
            box: percentLocked,
            geometry: geometryFor(percentLocked),
            region: 'e',
            from: { x: 625, y: 250 },
            to: { x: -1000, y: 250 },
            snap: false
        });
        expect(resolveProposedBox(min, scene, true).width).toBe(1);
    });
    test('resize snapping moves dragged edges only and never clamps outside', () => {
        const box = {
            anchor: 'topLeft',
            x: 895,
            y: 50,
            width: 100,
            height: 100
        };
        const snappedRight = proposeResize({
            box,
            geometry: geometryFor(box),
            region: 'e',
            from: { x: 995, y: 100 },
            to: { x: 999, y: 100 }
        });
        expect(snappedRight).toMatchObject({ x: 895, width: 105, height: 100 });
        const leftBox = {
            anchor: 'topLeft',
            x: 5,
            y: 50,
            width: 100,
            height: 100
        };
        const snappedLeft = proposeResize({
            box: leftBox,
            geometry: geometryFor(leftBox),
            region: 'w',
            from: { x: 5, y: 100 },
            to: { x: 1, y: 100 }
        });
        expect(snappedLeft).toMatchObject({ x: 0, width: 105, height: 100 });
        const squareScene = { width: 500, height: 500 };
        const locked = { anchor: 'topLeft', x: 0, y: 0, size: 400 };
        const snappedLocked = proposeResize({
            box: locked,
            geometry: geometryFor(locked, 0, { scene: squareScene }),
            region: 'e',
            from: { x: 400, y: 200 },
            to: { x: 495, y: 200 }
        });
        expect(snappedLocked).toEqual({ anchor: 'topLeft', x: 0, y: 0, size: 500 });
        const freeBox = {
            anchor: 'topLeft',
            x: 900,
            y: 400,
            width: 100,
            height: 100
        };
        const off = proposeResize({
            box: freeBox,
            geometry: geometryFor(freeBox),
            region: 'e',
            from: { x: 1000, y: 450 },
            to: { x: 1200, y: 450 }
        });
        expect(off.width).toBe(300);
        expect(off.x).toBe(900);
    });
    test('body region leaves the box unchanged and explicit snap helper works', () => {
        const box = {
            anchor: 'topLeft',
            x: 5,
            y: 50,
            width: 100,
            height: 100
        };
        expect(proposeResize({
            box,
            geometry: geometryFor(box),
            region: 'body',
            from: { x: 50, y: 100 },
            to: { x: 200, y: 200 }
        })).toEqual(box);
        expect(snapProposedBox({
            box,
            geometry: geometryFor(box),
            tolerance: 4
        })).toMatchObject({ x: 5 });
        expect(snapProposedBox({
            box,
            geometry: geometryFor(box),
            tolerance: 8
        })).toMatchObject({ x: 0 });
    });
    test('boxFromTransform normalizes free and locked shapes', () => {
        const free = boxFromTransform({ anchor: 'topRight', x: '10%', y: '0px', width: '50%' });
        expect(free).toEqual({ anchor: 'topRight', x: '10%', y: 0, width: '50%', height: '100%' });
        const locked = boxFromTransform({ anchor: 'bottomLeft', x: 10, y: 20, width: 200, size: '40%' }, true);
        expect(locked).toEqual({ anchor: 'bottomLeft', x: 10, y: 20, size: '40%' });
    });
});
