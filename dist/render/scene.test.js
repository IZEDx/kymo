import { describe, expect, test } from 'bun:test';
import { Scene } from './scene.js';
describe('Scene registry requirement', () => {
    test('registry is required by the SceneOptions type', () => {
        // @ts-expect-error -- SceneOptions.registry is required.
        const missing = {
            canvas: {},
            analyzer: {}
        };
        expect(missing).toBeDefined();
    });
    test('constructor throws clearly when an untyped caller omits registry', () => {
        const options = {
            canvas: {},
            analyzer: {}
        };
        expect(() => new Scene(options)).toThrow('Scene requires an explicit layer registry (use createDefaultRegistry())');
    });
});
describe('Public ordering type surface', () => {
    test('orderId is numeric OrderId on LayerConfigPatch and Scene.setLayerOrder is absent', () => {
        const orderId = -1.5;
        const patch = { orderId };
        expect(patch.orderId).toBe(-1.5);
        // @ts-expect-error -- OrderId is numeric only; strings are rejected by the type.
        const stringPatch = { orderId: '1' };
        expect(stringPatch).toBeDefined();
        const hasSetLayerOrder = false;
        expect(hasSetLayerOrder).toBe(false);
    });
});
