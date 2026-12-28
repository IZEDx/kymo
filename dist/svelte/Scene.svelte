<script lang="ts">
	import { onDestroy } from 'svelte';
	import type { Analyzer } from '../core/analyzer.js';
	import { createDefaultRegistry } from '../render/registry.js';
	import { Scene as KymoScene } from '../render/scene.js';
	import { setKymoSceneContext, type KymoSceneContextValue } from './context.js';
	import type { PreAnalysis } from '../analysis/index.js';
	import type { LayerRegistry } from '../core/layer.js';
	import type { Snippet } from 'svelte';

	let {
		analyzer,
		registry,
		preAnalysis = undefined,
		onready,
		class: className = '',
		style = '',
		children
	}: {
		/**
		 * Shared `Analyzer` driving the scene's frame loop and layer data. Changing it disposes the current
		 * render scene and creates a new one on the same canvas; child layers re-register against the new scene.
		 */
		analyzer: Analyzer;
		/**
<<<<<<< HEAD
		 * Layer registry used to resolve layer types. Defaults to `createDefaultRegistry()` (the ten built-in
=======
		 * Layer registry used to resolve layer types. Defaults to `createDefaultRegistry()` (the nine built-in
>>>>>>> feat/text-layer
		 * layer definitions); pass a custom registry to add custom layers. Changing it disposes and recreates
		 * the render scene and re-registers its layers.
		 */
		registry?: LayerRegistry;
		/**
		 * Optional pre-analysis applied reactively to the analyzer via
		 * `analyzer.setPreAnalysis(preAnalysis ?? null)`. The effect reads both this prop and `analyzer`, so while
		 * `preAnalysis` is defined, changing either `preAnalysis` or `analyzer` applies it to the current analyzer
		 * (including after an analyzer swap); `null` clears it and resets trigger crossing state. When
		 * `preAnalysis` is `undefined` no call is made and the analyzer's existing value is left untouched. Does
		 * not rebuild the scene.
		 */
		preAnalysis?: PreAnalysis | null;
		/**
		 * Called synchronously with the new render `Scene` instance whenever it is created or rebuilt (on mount
		 * and after an `analyzer`/`registry` change); not called for layer prop updates or on disposal.
		 */
		onready?: (scene: KymoScene) => void;
		/**
		 * Additional CSS class string appended to the wrapper `div`'s base `kymo-scene` class. Defaults to
		 * empty.
		 */
		class?: string;
		/**
		 * Inline CSS style string applied to the wrapper `div`. Defaults to empty; the wrapper is
		 * `position: relative; width: 100%; height: 100%; overflow: hidden`, so the scene fills its parent.
		 */
		style?: string;
		/**
		 * Snippet rendered inside the scene wrapper after the `<canvas>` (labelled `Kymo visualizer`). Put
		 * `<Layer>`/wrapper components here (they render no DOM and register through context) or overlay
		 * markup; snippets receive the scene context set by `<Scene>`.
		 */
		children?: Snippet;
	} = $props();

	let canvas = $state<HTMLCanvasElement | null>(null);
	let scene = $state<KymoScene | null>(null);
	const defaultRegistry = createDefaultRegistry();
	const activeRegistry = $derived(registry ?? defaultRegistry);

	const context: KymoSceneContextValue = {
		get scene() {
			return scene;
		},
		get analyzer() {
			return analyzer;
		}
	};
	setKymoSceneContext(context);

	$effect(() => {
		const element = canvas;
		const currentAnalyzer = analyzer;
		const currentRegistry = activeRegistry;
		if (!element || !currentAnalyzer) {
			scene = null;
			return;
		}
		const instance = new KymoScene({
			canvas: element,
			analyzer: currentAnalyzer,
			registry: currentRegistry
		});
		scene = instance;
		onready?.(instance);
		return () => {
			if (scene === instance) scene = null;
			instance.dispose();
		};
	});

	$effect(() => {
		if (preAnalysis !== undefined) analyzer.setPreAnalysis(preAnalysis ?? null);
	});

	onDestroy(() => {
		scene = null;
	});
</script>

<div class="kymo-scene {className}" {style}>
	<canvas bind:this={canvas} class="kymo-canvas" aria-label="Kymo visualizer"></canvas>
	{@render children?.()}
</div>

<style>
	.kymo-scene {
		position: relative;
		width: 100%;
		height: 100%;
		overflow: hidden;
	}
	.kymo-canvas {
		display: block;
		width: 100%;
		height: 100%;
	}
</style>
