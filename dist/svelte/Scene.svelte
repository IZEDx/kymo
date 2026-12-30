<script lang="ts">
	import { onDestroy } from 'svelte';
	import type { Analyzer } from '../core/analyzer.js';
	import { createDefaultRegistry } from '../render/registry.js';
	import { Scene as KymoScene } from '../render/scene.js';
	import { setKymoSceneContext, type KymoSceneContextValue } from './context.js';
	import type { PreAnalysis } from '../analysis/index.js';
	import type { LayerRegistry } from '../core/layer.js';
	import { buildOutlinePrimitives, type OutlinePrimitive } from '../core/outline.js';
	import type { Snippet } from 'svelte';
	import DebugPanel from './DebugPanel.svelte';
	import { normalizeDebugOptions, type DebugOptions } from './debug.js';
	import { LayerOrderRegistry, provideLayerOrderRegistry } from './layer-order.svelte.js';

	let {
		analyzer,
		registry,
		preAnalysis = undefined,
		onready,
		debug = undefined,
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
		 * Layer registry used to resolve layer types. Defaults to `createDefaultRegistry()` (the twelve built-in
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
		 * Floating debug panel overlaid on the canvas: `false`/omitted renders no panel and starts no timer, `true`
		 * shows default options (`corner: 'topRight'`, expanded, all metric rows), and `DebugOptions` overrides
		 * `corner` (`'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight'`), initial `collapsed`, a per-row boolean
		 * `rows` map (`fps`/`frameMs`/`renderer`/`layerCount`/`drawCalls`/`triangles`/`textures`/`geometries`/
		 * `resolution`/`dpr`/`frames`, explicit `false` hides a row) and reactive `style`/`class` passthroughs for
		 * custom CSS/custom properties such as `--kymo-debug-offset-x`/`--kymo-debug-offset-y`,
		 * `--kymo-debug-bg` (default `rgba(8, 10, 20, 0.32)`) or `--kymo-debug-backdrop-filter` (default
		 * `blur(12px) saturate(140%)`). The header's `.kymo-debug-toggle` button wraps the `Debug` title and caret
		 * and toggles collapse (click/keyboard; `aria-expanded`); corner buttons render only expanded and the
		 * selected corner survives collapse/expand, while collapsed is a compact transparent ghost strip without
		 * border, shadow or backdrop-filter. The panel polls the render `Scene.getStats()` snapshot at ~4 Hz;
		 * `corner`/`collapsed` seed initial panel state and runtime corner/collapse clicks stay local (surviving
		 * reactive `rows`/`style`/`class` updates while mounted, with offsets preserved across corner switches).
		 * Expanded controls also hold `.kymo-debug-layers` (`aria-label`/`title` `3D layers view`, `aria-pressed`),
		 * persisted under `DEBUG_LAYERS_3D_STORAGE_KEY` (`'kymo.debug.layers3d'`) with defensive in-memory fallback.
		 * Effective 3D (panel mounted && expanded && stored on) calls `Scene.setDebug3D(active)` and hides the SVG
		 * outline overlay; collapse/debug-off/unmount restores flat rendering without clearing the preference.
		 * Toggling `debug` false unmounts the panel; re-enabling remounts it from current props.
		 */
		debug?: boolean | DebugOptions;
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
		 * `<Layer>`/wrapper components here (they emit only one inert hidden anchor and register through context) or
		 * overlay markup; snippets receive the scene context set by `<Scene>`. Layer draw order follows component
		 * position (ascending document order of anchors), with an optional per-layer `orderId` prop override.
		 */
		children?: Snippet;
	} = $props();

	let canvas = $state<HTMLCanvasElement | null>(null);
	let sceneRoot = $state<HTMLDivElement | null>(null);
	let scene = $state<KymoScene | null>(null);
	let outlinePrimitives = $state<OutlinePrimitive[]>([]);
	let debug3DActive = $state(false);
	const layerOrder = new LayerOrderRegistry();
	provideLayerOrderRegistry(layerOrder);

	function handleDebug3DChange(active: boolean): void {
		debug3DActive = active;
	}
	const defaultRegistry = createDefaultRegistry();
	const activeRegistry = $derived(registry ?? defaultRegistry);
	const normalizedDebug = $derived(normalizeDebugOptions(debug));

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
		const element = sceneRoot;
		if (!element) return;
		return layerOrder.attachRoot(element);
	});

	$effect(() => {
		if (preAnalysis !== undefined) analyzer.setPreAnalysis(preAnalysis ?? null);
	});

	$effect(() => {
		const current = scene;
		if (!current) {
			outlinePrimitives = [];
			return;
		}
		const unsubscribe = current.subscribeOutlines((outlines) => {
			outlinePrimitives = buildOutlinePrimitives(outlines);
		});
		return () => {
			unsubscribe();
			outlinePrimitives = [];
		};
	});

	onDestroy(() => {
		scene = null;
		layerOrder.dispose();
	});
</script>

<div
	class="kymo-scene {className}"
	data-debug-3d={debug3DActive ? 'true' : 'false'}
	{style}
	bind:this={sceneRoot}
>
	<canvas bind:this={canvas} class="kymo-canvas" aria-label="Kymo visualizer"></canvas>
	{#if !debug3DActive && outlinePrimitives.length > 0}
		<svg class="kymo-outline-overlay" aria-hidden="true" focusable="false">
			{#each outlinePrimitives as primitive (primitive.layerId)}
				<path
					data-layer-id={primitive.layerId}
					data-outline-style={primitive.style}
					d={primitive.d}
					transform={primitive.transform}
					fill="none"
					stroke={primitive.color}
					stroke-width={primitive.thickness}
					stroke-dasharray={primitive.dashArray ?? undefined}
					stroke-linecap={primitive.lineCap}
					stroke-linejoin="miter"
				/>
			{/each}
		</svg>
	{/if}
	{@render children?.()}
	{#if normalizedDebug}
		<DebugPanel {scene} options={normalizedDebug} ondebug3dchange={handleDebug3DChange} />
	{/if}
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
	.kymo-outline-overlay {
		position: absolute;
		inset: 0;
		z-index: 3;
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
		pointer-events: none;
	}
</style>
