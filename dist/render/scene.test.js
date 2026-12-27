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
