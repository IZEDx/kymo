import { describe, expect, test } from 'bun:test';
import type { Analyzer } from '../core/analyzer.js';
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
