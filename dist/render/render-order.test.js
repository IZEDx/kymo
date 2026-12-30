import { describe, expect, test } from 'bun:test';
import * as THREE from 'three';
import { applyLayerRenderOrder, localRenderOrder } from './render-order.js';
function node(options = {}) {
    return {
        renderOrder: 0,
        userData: {},
        children: [],
        ...options
    };
}
describe('applyLayerRenderOrder', () => {
    test('clamps localOrder hints to integer 0..999', () => {
        expect(localRenderOrder(undefined)).toBe(0);
        expect(localRenderOrder('5')).toBe(0);
        expect(localRenderOrder(Number.NaN)).toBe(0);
        expect(localRenderOrder(Number.POSITIVE_INFINITY)).toBe(0);
        expect(localRenderOrder(-4)).toBe(0);
        expect(localRenderOrder(2.9)).toBe(2);
        expect(localRenderOrder(999)).toBe(999);
        expect(localRenderOrder(5000)).toBe(999);
    });
    test('resets every group renderOrder to 0 and assigns leaf ranges within the layer base', () => {
        const leafCover = node({ userData: { localOrder: 0 } });
        const leafMain = node({ userData: { localOrder: 2.8 } });
        const leafClamped = node({ userData: { localOrder: 5000 } });
        const nestedGroup = node({
            isGroup: true,
            renderOrder: 7777,
            userData: { localOrder: 4 },
            children: [leafMain, leafClamped]
        });
        const layerGroup = node({
            isGroup: true,
            renderOrder: 42,
            userData: { localOrder: 1 },
            children: [leafCover, nestedGroup]
        });
        const rig = node({
            isGroup: true,
            renderOrder: 9999,
            userData: {},
            children: [layerGroup]
        });
        applyLayerRenderOrder(rig, 3000);
        // Three derives render-item groupOrder from ancestor Group.renderOrder; all groups stay neutral.
        expect(rig.renderOrder).toBe(0);
        expect(layerGroup.renderOrder).toBe(0);
        expect(nestedGroup.renderOrder).toBe(0);
        expect(leafCover.renderOrder).toBe(3000);
        expect(leafMain.renderOrder).toBe(3002);
        expect(leafClamped.renderOrder).toBe(3999);
    });
    test('works on real three.js groups and keeps leaf renderables in the layer range', () => {
        const rig = new THREE.Group();
        const layerGroup = new THREE.Group();
        layerGroup.renderOrder = 123;
        const cover = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial());
        cover.userData.localOrder = 0;
        const main = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial());
        main.userData.localOrder = 1;
        layerGroup.add(cover, main);
        rig.add(layerGroup);
        applyLayerRenderOrder(rig, 4000);
        expect(rig.renderOrder).toBe(0);
        expect(layerGroup.renderOrder).toBe(0);
        expect(cover.renderOrder).toBe(4000);
        expect(main.renderOrder).toBe(4001);
    });
});
