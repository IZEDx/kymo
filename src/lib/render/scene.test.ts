import { describe, expect, test } from 'bun:test';
import type { Analyzer } from '../core/analyzer.js';
import type { LayerConfigPatch, OrderId } from '../core/layer.js';
import { Scene, type SceneOptions } from './scene.js';

describe('Scene registry requirement', () => {
	test('registry is required by the SceneOptions type', () => {
		// @ts-expect-error -- SceneOptions.registry is required.
		const missing: SceneOptions = {
			canvas: {} as HTMLCanvasElement,
			analyzer: {} as Analyzer
		};
		expect(missing).toBeDefined();
	});

	test('constructor throws clearly when an untyped caller omits registry', () => {
		const options = {
			canvas: {} as HTMLCanvasElement,
			analyzer: {} as Analyzer
		} as unknown as SceneOptions;
		expect(() => new Scene(options)).toThrow(
			'Scene requires an explicit layer registry (use createDefaultRegistry())'
		);
	});
});

describe('Public ordering type surface', () => {
	test('orderId is numeric OrderId on LayerConfigPatch and Scene.setLayerOrder is absent', () => {
		const orderId: OrderId = -1.5;
		const patch: LayerConfigPatch = { orderId };
		expect(patch.orderId).toBe(-1.5);
		// @ts-expect-error -- OrderId is numeric only; strings are rejected by the type.
		const stringPatch: LayerConfigPatch = { orderId: '1' };
		expect(stringPatch).toBeDefined();
		const hasSetLayerOrder: 'setLayerOrder' extends keyof Scene ? true : false = false;
		expect(hasSetLayerOrder).toBe(false);
	});
});
