import { describe, expect, test } from 'bun:test';
import * as THREE from 'three';
import { applyBlendMode } from './gfx.js';
describe('applyBlendMode', () => {
    test('maps supported modes onto material blending state', () => {
        const normal = new THREE.MeshBasicMaterial();
        applyBlendMode(normal, 'normal');
        expect(normal.blending).toBe(THREE.NormalBlending);
        const add = new THREE.MeshBasicMaterial();
        applyBlendMode(add, 'add');
        expect(add.blending).toBe(THREE.AdditiveBlending);
        const multiply = new THREE.MeshBasicMaterial();
        applyBlendMode(multiply, 'multiply');
        expect(multiply.blending).toBe(THREE.CustomBlending);
        expect(multiply.blendSrc).toBe(THREE.DstColorFactor);
        expect(multiply.blendDst).toBe(THREE.OneMinusSrcAlphaFactor);
        expect(multiply.blendSrcAlpha).toBe(THREE.ZeroFactor);
        expect(multiply.blendDstAlpha).toBe(THREE.OneFactor);
        expect(multiply.blendEquation).toBe(THREE.AddEquation);
        const screen = new THREE.MeshBasicMaterial();
        applyBlendMode(screen, 'screen');
        expect(screen.blending).toBe(THREE.CustomBlending);
        expect(screen.blendSrc).toBe(THREE.OneMinusDstColorFactor);
        expect(screen.blendDst).toBe(THREE.OneFactor);
        expect(screen.blendSrcAlpha).toBe(THREE.OneFactor);
        expect(screen.blendDstAlpha).toBe(THREE.OneMinusSrcAlphaFactor);
        expect(screen.blendEquation).toBe(THREE.AddEquation);
    });
    test('falls back to normal blending for unsupported runtime values', () => {
        for (const unsupported of ['overlay', 'bogus', '']) {
            const material = new THREE.MeshBasicMaterial();
            material.blending = THREE.AdditiveBlending;
            applyBlendMode(material, unsupported);
            expect(material.blending).toBe(THREE.NormalBlending);
        }
    });
});
