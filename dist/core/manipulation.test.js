import { describe, expect, test } from 'bun:test';
import { outlineBoxCorners } from './outline.js';
import { applyProposedBox, boxFromTransform, classifyHitRegion, hitRegionCursor, hitRegionFromHit, proposeMove, proposeMoveWithGuides, proposeResize, proposeResizeWithGuides, resolveProposedBox, snapProposedBox, snapProposedBoxWithGuides } from './manipulation.js';
import { anchorPoint, resolveTransform } from './transform.js';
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
        // Centre column: width delta doubles the pointer delta and the centre pivot stays fixed.
        expect(centerResized).toMatchObject({ x: 0, y: 0, width: 260, height: 100 });
        const resolved = resolveTransform(centerResized, scene);
        expect(resolved.x).toBe(370);
        expect(resolved.centerX).toBe(500);
        expect(resolved.x + resolved.width).toBe(630);
    });
    test('rotated resize works in local axes and keeps the centre pivot fixed', () => {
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
        // Centre row: height doubles the local delta; centre anchor keeps the centre fixed.
        expect(resized).toMatchObject({ x: 0, y: 0, width: 200, height: 140 });
        const resolved = resolveTransform({ ...resized, rotation: 90 }, scene);
        expect(resolved.centerX).toBe(500);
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
        expect(resized.width).toBeCloseTo(280, 6);
        expect(resized.x).toBeCloseTo(0, 6);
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
        // Centre column doubles the pointer delta (200 + 2 * 50 = 300) around the fixed centre.
        expect(centerRight).toEqual({ anchor: 'center', x: 0, y: 0, size: 300 });
        const resolvedCenter = resolveTransform(centerRight, scene, { lockedDimensions: true });
        expect(resolvedCenter.x).toBeCloseTo(350, 6);
        expect(resolvedCenter.y).toBeCloseTo(100, 6);
        expect(resolvedCenter.width).toBeCloseTo(300, 6);
        expect(resolvedCenter.centerX).toBeCloseTo(500, 6);
        expect(resolvedCenter.centerY).toBeCloseTo(250, 6);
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
        // 50% of min(1000, 500) = 250px; centre anchor doubles +25px -> 300px -> 60%.
        expect(percentResized.size).toBe('60%');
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
describe('anchor-pivot resize rule', () => {
    const sceneSize = { width: 1000, height: 500 };
    const anchors = [
        'topLeft',
        'topCenter',
        'topRight',
        'leftCenter',
        'center',
        'rightCenter',
        'bottomLeft',
        'bottomCenter',
        'bottomRight'
    ];
    const regions = ['e', 'w', 'n', 's'];
    const deltas = {
        e: { x: 30, y: 0 },
        w: { x: -30, y: 0 },
        n: { x: 0, y: -20 },
        s: { x: 0, y: 20 }
    };
    const freeExpected = {
        topLeft: {
            e: { x: 0, y: 0, width: 230, height: 100 },
            w: { x: -30, y: 0, width: 230, height: 100 },
            n: { x: 0, y: -20, width: 200, height: 120 },
            s: { x: 0, y: 0, width: 200, height: 120 }
        },
        topCenter: {
            e: { x: 0, y: 0, width: 260, height: 100 },
            w: { x: 0, y: 0, width: 260, height: 100 },
            n: { x: 0, y: -20, width: 200, height: 120 },
            s: { x: 0, y: 0, width: 200, height: 120 }
        },
        topRight: {
            e: { x: -30, y: 0, width: 230, height: 100 },
            w: { x: 0, y: 0, width: 230, height: 100 },
            n: { x: 0, y: -20, width: 200, height: 120 },
            s: { x: 0, y: 0, width: 200, height: 120 }
        },
        leftCenter: {
            e: { x: 0, y: 0, width: 230, height: 100 },
            w: { x: -30, y: 0, width: 230, height: 100 },
            n: { x: 0, y: 0, width: 200, height: 140 },
            s: { x: 0, y: 0, width: 200, height: 140 }
        },
        center: {
            e: { x: 0, y: 0, width: 260, height: 100 },
            w: { x: 0, y: 0, width: 260, height: 100 },
            n: { x: 0, y: 0, width: 200, height: 140 },
            s: { x: 0, y: 0, width: 200, height: 140 }
        },
        rightCenter: {
            e: { x: -30, y: 0, width: 230, height: 100 },
            w: { x: 0, y: 0, width: 230, height: 100 },
            n: { x: 0, y: 0, width: 200, height: 140 },
            s: { x: 0, y: 0, width: 200, height: 140 }
        },
        bottomLeft: {
            e: { x: 0, y: 0, width: 230, height: 100 },
            w: { x: -30, y: 0, width: 230, height: 100 },
            n: { x: 0, y: 0, width: 200, height: 120 },
            s: { x: 0, y: -20, width: 200, height: 120 }
        },
        bottomCenter: {
            e: { x: 0, y: 0, width: 260, height: 100 },
            w: { x: 0, y: 0, width: 260, height: 100 },
            n: { x: 0, y: 0, width: 200, height: 120 },
            s: { x: 0, y: -20, width: 200, height: 120 }
        },
        bottomRight: {
            e: { x: -30, y: 0, width: 230, height: 100 },
            w: { x: 0, y: 0, width: 230, height: 100 },
            n: { x: 0, y: 0, width: 200, height: 120 },
            s: { x: 0, y: -20, width: 200, height: 120 }
        }
    };
    const lockedExpected = {
        topLeft: {
            e: { x: 0, y: 0, size: 230 },
            w: { x: -30, y: 0, size: 230 },
            n: { x: 0, y: -20, size: 220 },
            s: { x: 0, y: 0, size: 220 }
        },
        topCenter: {
            e: { x: 0, y: 0, size: 260 },
            w: { x: 0, y: 0, size: 260 },
            n: { x: 0, y: -20, size: 220 },
            s: { x: 0, y: 0, size: 220 }
        },
        topRight: {
            e: { x: -30, y: 0, size: 230 },
            w: { x: 0, y: 0, size: 230 },
            n: { x: 0, y: -20, size: 220 },
            s: { x: 0, y: 0, size: 220 }
        },
        leftCenter: {
            e: { x: 0, y: 0, size: 230 },
            w: { x: -30, y: 0, size: 230 },
            n: { x: 0, y: 0, size: 240 },
            s: { x: 0, y: 0, size: 240 }
        },
        center: {
            e: { x: 0, y: 0, size: 260 },
            w: { x: 0, y: 0, size: 260 },
            n: { x: 0, y: 0, size: 240 },
            s: { x: 0, y: 0, size: 240 }
        },
        rightCenter: {
            e: { x: -30, y: 0, size: 230 },
            w: { x: 0, y: 0, size: 230 },
            n: { x: 0, y: 0, size: 240 },
            s: { x: 0, y: 0, size: 240 }
        },
        bottomLeft: {
            e: { x: 0, y: 0, size: 230 },
            w: { x: -30, y: 0, size: 230 },
            n: { x: 0, y: 0, size: 220 },
            s: { x: 0, y: -20, size: 220 }
        },
        bottomCenter: {
            e: { x: 0, y: 0, size: 260 },
            w: { x: 0, y: 0, size: 260 },
            n: { x: 0, y: 0, size: 220 },
            s: { x: 0, y: -20, size: 220 }
        },
        bottomRight: {
            e: { x: -30, y: 0, size: 230 },
            w: { x: 0, y: 0, size: 230 },
            n: { x: 0, y: 0, size: 220 },
            s: { x: 0, y: -20, size: 220 }
        }
    };
    function anchorWorldPoint(box, rotation) {
        const locked = 'size' in box;
        const resolved = resolveTransform({ ...box, rotation }, sceneSize, {
            lockedDimensions: locked
        });
        const point = anchorPoint(box.anchor);
        const localX = (point.x - 0.5) * resolved.width;
        const localY = (point.y - 0.5) * resolved.height;
        const radians = (rotation * Math.PI) / 180;
        const cos = Math.cos(radians);
        const sin = Math.sin(radians);
        return {
            x: resolved.centerX + localX * cos - localY * sin,
            y: resolved.centerY + localX * sin + localY * cos
        };
    }
    test('all nine anchors follow the pivot rule for free boxes in flat mode', () => {
        for (const anchor of anchors) {
            const box = { anchor, x: 0, y: 0, width: 200, height: 100 };
            const geometry = geometryFor(box, 0, { scene: sceneSize });
            for (const region of regions) {
                const delta = deltas[region];
                const resized = proposeResize({
                    box,
                    geometry,
                    region,
                    from: { x: 100, y: 100 },
                    to: { x: 100 + delta.x, y: 100 + delta.y },
                    snap: false
                });
                expect(resized, `${anchor} ${region}`).toMatchObject(freeExpected[anchor][region]);
            }
        }
    });
    test('all nine anchors follow the pivot rule for locked squares in flat mode', () => {
        for (const anchor of anchors) {
            const box = { anchor, x: 0, y: 0, size: 200 };
            const geometry = geometryFor(box, 0, { scene: sceneSize });
            for (const region of regions) {
                const delta = deltas[region];
                const resized = proposeResize({
                    box,
                    geometry,
                    region,
                    from: { x: 100, y: 100 },
                    to: { x: 100 + delta.x, y: 100 + delta.y },
                    snap: false
                });
                expect(resized, `${anchor} ${region}`).toMatchObject(lockedExpected[anchor][region]);
            }
        }
    });
    test('centre anchor corners stay x=0/y=0 and grow symmetrically in flat mode', () => {
        const center = { anchor: 'center', x: 0, y: 0, width: 200, height: 100 };
        const se = proposeResize({
            box: center,
            geometry: geometryFor(center),
            region: 'se',
            from: { x: 600, y: 250 },
            to: { x: 630, y: 270 },
            snap: false
        });
        expect(se).toEqual({ anchor: 'center', x: 0, y: 0, width: 260, height: 140 });
        const centerLocked = { anchor: 'center', x: 0, y: 0, size: 200 };
        const lockedSe = proposeResize({
            box: centerLocked,
            geometry: geometryFor(centerLocked),
            region: 'ne',
            from: { x: 600, y: 100 },
            to: { x: 630, y: 80 },
            snap: false
        });
        // Horizontal centre candidate 260 wins over vertical centre candidate 240; both stay centred.
        expect(lockedSe).toEqual({ anchor: 'center', x: 0, y: 0, size: 260 });
    });
    test('all nine anchors keep their pivot rule in rotated and 3D-projected resizes', () => {
        const j = { xx: 0.8, xy: 0.3, yx: 0.1, yy: 0.6 };
        const variants = [
            { name: 'rotated 90', rotation: 90 },
            { name: 'rotated 30 + 3D', rotation: 30, project: affineProject(j) }
        ];
        for (const variant of variants) {
            for (const anchor of anchors) {
                const point = anchorPoint(anchor);
                for (const locked of [false, true]) {
                    const box = locked
                        ? { anchor, x: 20, y: 10, size: 200 }
                        : { anchor, x: 20, y: 10, width: 200, height: 100 };
                    const geometry = geometryFor(box, variant.rotation, {
                        scene: sceneSize,
                        locked,
                        project: variant.project
                    });
                    const resolved = resolveTransform(box, sceneSize, { lockedDimensions: locked });
                    const axisX = {
                        x: (geometry.corners[1].x - geometry.corners[0].x) / resolved.width,
                        y: (geometry.corners[1].y - geometry.corners[0].y) / resolved.width
                    };
                    const axisY = {
                        x: (geometry.corners[3].x - geometry.corners[0].x) / resolved.height,
                        y: (geometry.corners[3].y - geometry.corners[0].y) / resolved.height
                    };
                    for (const region of regions) {
                        const delta = deltas[region];
                        const screenDelta = {
                            x: axisX.x * delta.x + axisY.x * delta.y,
                            y: axisX.y * delta.x + axisY.y * delta.y
                        };
                        const resized = proposeResize({
                            box,
                            geometry,
                            region,
                            from: { x: 160, y: 90 },
                            to: { x: 160 + screenDelta.x, y: 90 + screenDelta.y },
                            snap: false
                        });
                        if (locked) {
                            const expected = lockedExpected[anchor][region];
                            const result = resized;
                            expect(result.size, `${variant.name} ${anchor} ${region}`).toBeCloseTo(expected.size, 6);
                        }
                        else {
                            const expected = freeExpected[anchor][region];
                            const result = resized;
                            expect(result.width, `${variant.name} ${anchor} ${region}`).toBeCloseTo(expected.width, 6);
                            expect(result.height, `${variant.name} ${anchor} ${region}`).toBeCloseTo(expected.height, 6);
                        }
                        // Visual anchor point moves only along a dragged edge that is itself the anchor edge.
                        const anchorLocal = {
                            x: (region === 'e' && point.x === 1) ||
                                (region === 'w' && point.x === 0)
                                ? delta.x
                                : 0,
                            y: (region === 's' && point.y === 1) ||
                                (region === 'n' && point.y === 0)
                                ? delta.y
                                : 0
                        };
                        const radians = (variant.rotation * Math.PI) / 180;
                        const cos = Math.cos(radians);
                        const sin = Math.sin(radians);
                        const expectedAnchorDelta = {
                            x: anchorLocal.x * cos - anchorLocal.y * sin,
                            y: anchorLocal.x * sin + anchorLocal.y * cos
                        };
                        const beforeAnchor = anchorWorldPoint(box, variant.rotation);
                        const afterAnchor = anchorWorldPoint(resized, variant.rotation);
                        expect(afterAnchor.x - beforeAnchor.x).toBeCloseTo(expectedAnchorDelta.x, 2);
                        expect(afterAnchor.y - beforeAnchor.y).toBeCloseTo(expectedAnchorDelta.y, 2);
                    }
                }
            }
        }
    });
});
describe('scene centre snapping and guides', () => {
    const sceneSize = { width: 1000, height: 500 };
    test('move snapping aligns edges to edges and edges/centre to scene centre, with guides', () => {
        const centered = {
            anchor: 'topLeft',
            x: 452,
            y: 50,
            width: 100,
            height: 100
        };
        const centerSnap = proposeMoveWithGuides({
            box: centered,
            geometry: geometryFor(centered, 0, { scene: sceneSize }),
            from: { x: 500, y: 100 },
            to: { x: 500, y: 100 }
        });
        // Box centre 502 -> 500 (x 450); guide is the vertical scene centre line sourced from the box centre.
        expect(centerSnap.box).toMatchObject({ x: 450, y: 50 });
        expect(centerSnap.guides).toEqual([
            { axis: 'x', position: 500, target: 'center', source: 'center' }
        ]);
        const startSnapBox = {
            anchor: 'topLeft',
            x: 497,
            y: 50,
            width: 100,
            height: 100
        };
        const startSnap = proposeMoveWithGuides({
            box: startSnapBox,
            geometry: geometryFor(startSnapBox, 0, { scene: sceneSize }),
            from: { x: 500, y: 100 },
            to: { x: 500, y: 100 }
        });
        expect(startSnap.box).toMatchObject({ x: 500, y: 50 });
        expect(startSnap.guides).toEqual([
            { axis: 'x', position: 500, target: 'center', source: 'start' }
        ]);
        const endSnapBox = {
            anchor: 'topLeft',
            x: 403,
            y: 50,
            width: 100,
            height: 100
        };
        const endSnap = proposeMoveWithGuides({
            box: endSnapBox,
            geometry: geometryFor(endSnapBox, 0, { scene: sceneSize }),
            from: { x: 400, y: 100 },
            to: { x: 400, y: 100 }
        });
        expect(endSnap.box).toMatchObject({ x: 400, y: 50 });
        expect(endSnap.guides).toEqual([
            { axis: 'x', position: 500, target: 'center', source: 'end' }
        ]);
        const edgeSnapBox = {
            anchor: 'topLeft',
            x: 4,
            y: 50,
            width: 100,
            height: 100
        };
        const edgeSnap = proposeMoveWithGuides({
            box: edgeSnapBox,
            geometry: geometryFor(edgeSnapBox, 0, { scene: sceneSize }),
            from: { x: 50, y: 100 },
            to: { x: 50, y: 100 }
        });
        expect(edgeSnap.box).toMatchObject({ x: 0, y: 50 });
        expect(edgeSnap.guides).toEqual([
            { axis: 'x', position: 0, target: 'edgeStart', source: 'start' }
        ]);
        // Non-strict: outside tolerance nothing snaps, guides are empty and off-canvas moves are allowed.
        const farBox = {
            anchor: 'topLeft',
            x: 220,
            y: 120,
            width: 100,
            height: 100
        };
        const far = proposeMoveWithGuides({
            box: farBox,
            geometry: geometryFor(farBox, 0, { scene: sceneSize }),
            from: { x: 250, y: 150 },
            to: { x: 250, y: 150 }
        });
        expect(far.box).toEqual(farBox);
        expect(far.guides).toEqual([]);
        // snap: false keeps offers without guides.
        const noSnap = proposeMoveWithGuides({
            box: edgeSnapBox,
            geometry: geometryFor(edgeSnapBox, 0, { scene: sceneSize }),
            from: { x: 50, y: 100 },
            to: { x: 50, y: 100 },
            snap: false
        });
        expect(noSnap.box).toEqual(edgeSnapBox);
        expect(noSnap.guides).toEqual([]);
    });
    test('centre snapping converts tolerance through the 3D projected basis', () => {
        const j = { xx: 2, xy: 0, yx: 0, yy: 1 };
        const project = affineProject(j);
        const near = { anchor: 'topLeft', x: 498, y: 50, width: 100, height: 100 };
        // Left edge at 498 is 2 scene px (4 screen px) from the scene centre line.
        const snapped = proposeMoveWithGuides({
            box: near,
            geometry: geometryFor(near, 0, { scene: sceneSize, project }),
            from: { x: 500, y: 100 },
            to: { x: 500, y: 100 }
        });
        expect(snapped.box).toMatchObject({ x: 500, y: 50 });
        expect(snapped.guides).toEqual([
            { axis: 'x', position: 500, target: 'center', source: 'start' }
        ]);
        const far = { anchor: 'topLeft', x: 495, y: 50, width: 100, height: 100 };
        // 5 scene px = 10 screen px > 8 -> does not snap.
        const notSnapped = proposeMoveWithGuides({
            box: far,
            geometry: geometryFor(far, 0, { scene: sceneSize, project }),
            from: { x: 500, y: 100 },
            to: { x: 500, y: 100 }
        });
        expect(notSnapped.box).toEqual(far);
        expect(notSnapped.guides).toEqual([]);
    });
    test('free resize snapping keeps centre pivots fixed, keeps outer opposite edges fixed and reports guides', () => {
        // Centre anchor at x = -100 (pivot 400); right edge near scene centre 500.
        const centerBox = {
            anchor: 'center',
            x: -100,
            y: 0,
            width: 200,
            height: 100
        };
        // Start box spans 300..500; drag right edge left to 497 (du -3 -> proposed width 194, right 497).
        const rightResized = proposeResizeWithGuides({
            box: centerBox,
            geometry: geometryFor(centerBox, 0, { scene: sceneSize }),
            region: 'e',
            from: { x: 500, y: 250 },
            to: { x: 497, y: 250 }
        });
        expect(rightResized.box).toEqual({
            anchor: 'center',
            x: -100,
            y: 0,
            width: 200,
            height: 100
        });
        expect(rightResized.guides).toEqual([
            { axis: 'x', position: 500, target: 'center', source: 'end' }
        ]);
        const rightResolved = resolveTransform(rightResized.box, sceneSize);
        expect(rightResolved.centerX).toBe(400);
        expect(rightResolved.x + rightResolved.width).toBe(500);
        // Centre anchor at x = +100 (pivot 600); left edge near scene centre 500.
        const leftPivot = {
            anchor: 'center',
            x: 100,
            y: 0,
            width: 200,
            height: 100
        };
        const leftResized = proposeResizeWithGuides({
            box: leftPivot,
            geometry: geometryFor(leftPivot, 0, { scene: sceneSize }),
            region: 'w',
            from: { x: 500, y: 250 },
            to: { x: 503, y: 250 }
        });
        expect(leftResized.box).toEqual({
            anchor: 'center',
            x: 100,
            y: 0,
            width: 200,
            height: 100
        });
        expect(leftResized.guides).toEqual([
            { axis: 'x', position: 500, target: 'center', source: 'start' }
        ]);
        expect(resolveTransform(leftResized.box, sceneSize).centerX).toBe(600);
        // Centre anchor snapping to the scene end edge: pivot 800, proposed right 997 -> 1000.
        const centerEnd = {
            anchor: 'center',
            x: 300,
            y: 0,
            width: 200,
            height: 100
        };
        const endResized = proposeResizeWithGuides({
            box: centerEnd,
            geometry: geometryFor(centerEnd, 0, { scene: sceneSize }),
            region: 'e',
            from: { x: 900, y: 250 },
            to: { x: 997, y: 250 }
        });
        expect(endResized.box).toEqual({
            anchor: 'center',
            x: 300,
            y: 0,
            width: 400,
            height: 100
        });
        expect(endResized.guides).toEqual([
            { axis: 'x', position: 1000, target: 'edgeEnd', source: 'end' }
        ]);
        const endResolved = resolveTransform(endResized.box, sceneSize);
        expect(endResolved.centerX).toBe(800);
        expect(endResolved.x + endResolved.width).toBe(1000);
        // Corner anchor (topLeft) resizing right edge near scene centre line and bottom edge near scene end edge.
        const cornerBox = {
            anchor: 'topLeft',
            x: 400,
            y: 390,
            width: 100,
            height: 100
        };
        const cornerResized = proposeResizeWithGuides({
            box: cornerBox,
            geometry: geometryFor(cornerBox, 0, { scene: sceneSize }),
            region: 'se',
            from: { x: 500, y: 490 },
            to: { x: 497, y: 497 }
        });
        expect(cornerResized.box).toEqual({
            anchor: 'topLeft',
            x: 400,
            y: 390,
            width: 100,
            height: 110
        });
        expect(cornerResized.guides).toEqual([
            { axis: 'x', position: 500, target: 'center', source: 'end' },
            { axis: 'y', position: 500, target: 'edgeEnd', source: 'end' }
        ]);
    });
    test('locked square snapping derives size from dragged-edge targets and preserves the pivot', () => {
        // Centre anchor at x = 300 (pivot 800); drag right edge to 997 -> snaps to scene end 1000, size 400.
        const lockedCenter = {
            anchor: 'center',
            x: 300,
            y: 0,
            size: 200
        };
        const snappedCenter = proposeResizeWithGuides({
            box: lockedCenter,
            geometry: geometryFor(lockedCenter, 0, { scene: sceneSize }),
            region: 'e',
            from: { x: 900, y: 250 },
            to: { x: 997, y: 250 }
        });
        expect(snappedCenter.box).toEqual({
            anchor: 'center',
            x: 300,
            y: 0,
            size: 400
        });
        expect(snappedCenter.guides).toEqual([
            { axis: 'x', position: 1000, target: 'edgeEnd', source: 'end' }
        ]);
        const resolvedCenter = resolveTransform(snappedCenter.box, sceneSize, {
            lockedDimensions: true
        });
        expect(resolvedCenter.centerX).toBe(800);
        expect(resolvedCenter.centerY).toBe(250);
        // Outer anchor (topLeft): right edge snaps to scene centre 500 -> size 500 (single delta).
        const lockedCorner = {
            anchor: 'topLeft',
            x: 0,
            y: 0,
            size: 200
        };
        const snappedCorner = proposeResizeWithGuides({
            box: lockedCorner,
            geometry: geometryFor(lockedCorner, 0, { scene: sceneSize }),
            region: 'e',
            from: { x: 200, y: 250 },
            to: { x: 497, y: 250 }
        });
        expect(snappedCorner.box).toEqual({
            anchor: 'topLeft',
            x: 0,
            y: 0,
            size: 500
        });
        expect(snappedCorner.guides).toEqual([
            { axis: 'x', position: 500, target: 'center', source: 'end' }
        ]);
        // Locked corner snapping both axes picks the larger candidate; only the edge that aligns reports a guide.
        const cornerScene = { width: 1000, height: 980 };
        const cornerLocked = {
            anchor: 'topLeft',
            x: 0,
            y: 0,
            size: 100
        };
        const cornerSnapped = proposeResizeWithGuides({
            box: cornerLocked,
            geometry: geometryFor(cornerLocked, 0, { scene: cornerScene }),
            region: 'se',
            from: { x: 100, y: 100 },
            to: { x: 497, y: 247 }
        });
        // Proposed square size 497: x right 497 snaps to centre 500 (candidate 500), y bottom 497 snaps to centre
        // 490 (candidate 490) -> max size 500; only the x edge lands on its target line.
        expect(cornerSnapped.box).toEqual({
            anchor: 'topLeft',
            x: 0,
            y: 0,
            size: 500
        });
        expect(cornerSnapped.guides).toEqual([
            { axis: 'x', position: 500, target: 'center', source: 'end' }
        ]);
    });
    test('snapProposedBoxWithGuides returns box-equivalent snapProposedBox and supports direct tolerance', () => {
        const box = {
            anchor: 'topLeft',
            x: 5,
            y: 50,
            width: 100,
            height: 100
        };
        const geometry = geometryFor(box, 0, { scene: sceneSize });
        expect(snapProposedBoxWithGuides({ box, geometry, tolerance: 4 })).toEqual({
            box,
            guides: []
        });
        const snapped = snapProposedBoxWithGuides({ box, geometry, tolerance: 8 });
        expect(snapped.box).toEqual(snapProposedBox({ box, geometry, tolerance: 8 }));
        expect(snapped.guides).toEqual([
            { axis: 'x', position: 0, target: 'edgeStart', source: 'start' }
        ]);
    });
    test('guide shapes are plain JSON-friendly objects with axis/position/target/source', () => {
        const box = {
            anchor: 'topLeft',
            x: 498,
            y: 2,
            width: 100,
            height: 100
        };
        const result = proposeMoveWithGuides({
            box,
            geometry: geometryFor(box, 0, { scene: sceneSize }),
            from: { x: 500, y: 50 },
            to: { x: 500, y: 50 },
            snapTolerance: 8
        });
        const guides = result.guides;
        expect(guides).toEqual([
            { axis: 'x', position: 500, target: 'center', source: 'start' },
            { axis: 'y', position: 0, target: 'edgeStart', source: 'start' }
        ]);
        expect(JSON.parse(JSON.stringify(guides))).toEqual(guides);
    });
});
