<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import type { Analyzer } from '../core/analyzer.js';
	import { createDefaultRegistry } from '../render/registry.js';
	import { Scene as KymoScene } from '../render/scene.js';
	import {
		normalizeView3DOptions,
		rotateButtonListsEqual,
		type View3DOptions
	} from '../render/view3d.js';
	import type { LayerInteractionEvent, LayerPointerEvent } from '../render/view3d.js';
	import { setKymoSceneContext, type KymoSceneContextValue } from './context.js';
	import type { PreAnalysis } from '../analysis/index.js';
	import type { LayerRegistry } from '../core/layer.js';
	import { buildOutlinePrimitives, type OutlinePrimitive } from '../core/outline.js';
	import type { Snippet } from 'svelte';
	import DebugPanel from './DebugPanel.svelte';
	import {
		normalizeDebugOptions,
		readDebugLayers3D,
		writeDebugLayers3D,
		type DebugOptions
	} from './debug.js';
	import { LayerOrderRegistry, provideLayerOrderRegistry } from './layer-order.svelte.js';

	type View3DProp = boolean | View3DOptions;

	let {
		analyzer,
		registry,
		preAnalysis = undefined,
		onready,
		debug = undefined,
		view3d = undefined,
		onlayerpointerdown = undefined,
		onlayerpointermove = undefined,
		onlayerpointerup = undefined,
		onlayerpointerenter = undefined,
		onlayerpointerleave = undefined,
		onlayermove = undefined,
		onlayerresize = undefined,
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
		 * `corner` (`'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight'`), initial `collapsed`, `layers3D`
		 * (whether the expanded header renders the `.kymo-debug-layers` 3D toggle button; default `true`), a
		 * per-row boolean `rows` map (`fps`/`frameMs`/`renderer`/`layerCount`/`drawCalls`/`triangles`/`textures`/
		 * `geometries`/`resolution`/`dpr`/`frames`, explicit `false` hides a row) and reactive `style`/`class`
		 * passthroughs for custom CSS/custom properties such as `--kymo-debug-offset-x`/`--kymo-debug-offset-y`,
		 * `--kymo-debug-bg` (default `rgba(8, 10, 20, 0.32)`) or `--kymo-debug-backdrop-filter` (default
		 * `blur(12px) saturate(140%)`). The header's `.kymo-debug-toggle` button wraps the `Debug` title and caret
		 * and toggles collapse (click/keyboard; `aria-expanded`); corner buttons render only expanded and the
		 * selected corner survives collapse/expand, while collapsed is a compact transparent ghost strip without
		 * border, shadow or backdrop-filter. The panel polls the render `Scene.getStats()` snapshot at ~4 Hz;
		 * `corner`/`collapsed` seed initial panel state and runtime corner/collapse clicks stay local (surviving
		 * reactive `rows`/`style`/`class` updates while mounted, with offsets preserved across corner switches).
		 * When `layers3D` is true (mode A), the expanded `.kymo-debug-layers` button (`aria-label`/`title`
		 * `3D layers view`, `aria-pressed`) toggles 3D and persists under `DEBUG_LAYERS_3D_STORAGE_KEY`
		 * (`'kymo.debug.layers3d'`); effective 3D is button-on and panel-open (collapsing, `debug={false}` or
		 * unmounting disables 3D without clearing the preference; expanding/re-enabling restores it); the
		 * `view3d` prop seeds the button state only when it explicitly provides `enabled`. When `layers3D` is
		 * false or `debug` is disabled (mode B), the button is hidden and `view3d`'s own `enabled` state drives 3D
		 * under manual control independent of the panel. Toggling `debug` false unmounts the panel; re-enabling
		 * remounts it from current props.
		 */
		debug?: boolean | DebugOptions;
		/**
		 * 3D view configuration (`false`/omitted = flat by default; `true` or `{ enabled: true }` enables the
		 * angled 3D view; `View3DOptions` overrides `angle { yaw?, pitch? }` default yaw `-20` (camera left) /
		 * pitch `28`, `zoom` `0.25..4` default `1`, `rotate` and `zoomControl` default `true`, and `rotateButton`
		 * as a single `View3DRotateButton` or array of combos (for example `['middle', 'shift_left']`; normalized
		 * array default `['left']`); combos match DOM button plus exact shift/ctrl/alt set, meta ignored). In debug-button mode A (default with
		 * `debug`) an explicit boolean `enabled` seeds the button state and the button/menu-open govern runtime
		 * 3D; otherwise (`debug` absent or `debug.layers3D === false`) this prop's `enabled` drives 3D directly.
		 * Reactive changes apply config while preserving runtime orbit/zoom unless the prop's angle/zoom values
		 * change. Outlines stay visible and are projected through the 3D camera.
		 */
		view3d?: View3DProp;
		/** Called for engine layer `pointerdown` events (flat or 3D, including misses with `layer: null`, `hits: []`). */
		onlayerpointerdown?: (event: LayerPointerEvent) => void;
		/** Called for engine layer `pointermove` events (including misses). */
		onlayerpointermove?: (event: LayerPointerEvent) => void;
		/** Called for engine layer `pointerup` events (`pointercancel` is emitted as `pointerup`). */
		onlayerpointerup?: (event: LayerPointerEvent) => void;
		/** Called when the topmost hovered layer changes to a layer (payload reflects current pointer state). */
		onlayerpointerenter?: (event: LayerPointerEvent) => void;
		/** Called when the topmost hovered layer changes away or the pointer leaves the canvas. */
		onlayerpointerleave?: (event: LayerPointerEvent) => void;
		/** Called for high-level layer move gestures (subscribes the engine move stream only when provided; proposed boxes, no mutation). */
		onlayermove?: (event: LayerInteractionEvent) => void;
		/** Called for high-level layer resize gestures (subscribes the engine resize stream only when provided; proposed boxes, no mutation). */
		onlayerresize?: (event: LayerInteractionEvent) => void;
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

	const defaultRegistry = createDefaultRegistry();
	const activeRegistry = $derived(registry ?? defaultRegistry);
	const normalizedDebug = $derived(normalizeDebugOptions(debug));
	const propView3D = $derived(normalizeView3DOptions(view3d ?? null));
	const debugButtonMode = $derived(normalizedDebug !== null && normalizedDebug.layers3D);

	function explicitView3DEnabled(input: View3DProp | undefined): boolean | undefined {
		if (input === true) return true;
		if (input === false) return false;
		if (input && typeof input === 'object' && typeof input.enabled === 'boolean') {
			return input.enabled;
		}
		return undefined;
	}

	let lastExplicitView3DEnabled: boolean | undefined = untrack(() =>
		explicitView3DEnabled(view3d)
	);
	let button3DOn = $state(
		untrack(() => {
			const explicit = explicitView3DEnabled(view3d);
			return explicit !== undefined ? explicit : readDebugLayers3D();
		})
	);
	let panelOpen = $state(untrack(() => (normalizedDebug ? !normalizedDebug.collapsed : false)));
	const effectiveView3DEnabled = $derived(
		debugButtonMode ? button3DOn && panelOpen : propView3D.enabled
	);

	let canvas = $state<HTMLCanvasElement | null>(null);
	let sceneRoot = $state<HTMLDivElement | null>(null);
	let scene = $state<KymoScene | null>(null);
	let outlinePrimitives = $state<OutlinePrimitive[]>([]);
	const layerOrder = new LayerOrderRegistry();
	provideLayerOrderRegistry(layerOrder);

	function snapshotView3DConfig(cfg: ReturnType<typeof normalizeView3DOptions>): {
		yaw: number;
		pitch: number;
		zoom: number;
		rotate: boolean;
		zoomControl: boolean;
		rotateButton: ReturnType<typeof normalizeView3DOptions>['rotateButton'];
	} {
		return {
			yaw: cfg.angle.yaw,
			pitch: cfg.angle.pitch,
			zoom: cfg.zoom,
			rotate: cfg.rotate,
			zoomControl: cfg.zoomControl,
			rotateButton: [...cfg.rotateButton]
		};
	}
	let appliedView3DProp = untrack(() => snapshotView3DConfig(propView3D));

	function handleLayers3DToggle(): void {
		button3DOn = !button3DOn;
		writeDebugLayers3D(button3DOn);
	}

	function handlePanelOpenChange(open: boolean): void {
		panelOpen = open;
	}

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
		const initialView3D = untrack<View3DOptions>(() => {
			const cfg = propView3D;
			appliedView3DProp = snapshotView3DConfig(cfg);
			return {
				enabled: effectiveView3DEnabled,
				angle: { yaw: cfg.angle.yaw, pitch: cfg.angle.pitch },
				zoom: cfg.zoom,
				rotate: cfg.rotate,
				zoomControl: cfg.zoomControl,
				rotateButton: [...cfg.rotateButton]
			};
		});
		const instance = new KymoScene({
			canvas: element,
			analyzer: currentAnalyzer,
			registry: currentRegistry,
			view3D: initialView3D
		});
		scene = instance;
		onready?.(instance);
		return () => {
			if (scene === instance) scene = null;
			instance.dispose();
		};
	});

	// Apply reactive view3d prop config changes (angle/zoom only when their prop values changed so runtime orbit and
	// zoom survive unrelated prop updates; enabled is driven separately by effectiveView3DEnabled).
	$effect(() => {
		const current = scene;
		const cfg = propView3D;
		if (!current) return;
		const previous = appliedView3DProp;
		const nextSnapshot = snapshotView3DConfig(cfg);
		const changed =
			nextSnapshot.yaw !== previous.yaw ||
			nextSnapshot.pitch !== previous.pitch ||
			nextSnapshot.zoom !== previous.zoom ||
			nextSnapshot.rotate !== previous.rotate ||
			nextSnapshot.zoomControl !== previous.zoomControl ||
			!rotateButtonListsEqual(nextSnapshot.rotateButton, previous.rotateButton);
		if (!changed) return;
		const live = current.view3D;
		const next: View3DOptions = {
			enabled: live.enabled,
			angle: {
				yaw: nextSnapshot.yaw !== previous.yaw ? nextSnapshot.yaw : live.angle.yaw,
				pitch: nextSnapshot.pitch !== previous.pitch ? nextSnapshot.pitch : live.angle.pitch
			},
			zoom: nextSnapshot.zoom !== previous.zoom ? nextSnapshot.zoom : live.zoom,
			rotate: nextSnapshot.rotate,
			zoomControl: nextSnapshot.zoomControl,
			rotateButton: [...nextSnapshot.rotateButton]
		};
		appliedView3DProp = nextSnapshot;
		current.setView3D(next);
	});

	// Apply the effective 3D enabled state (debug-button mode ties 3D to button && panel open; manual mode follows
	// the view3d prop enabled state).
	$effect(() => {
		const current = scene;
		const enabled = effectiveView3DEnabled;
		if (!current) return;
		const live = current.view3D;
		if (live.enabled === enabled) return;
		current.setView3D({
			enabled,
			angle: { yaw: live.angle.yaw, pitch: live.angle.pitch },
			zoom: live.zoom,
			rotate: live.rotate,
			zoomControl: live.zoomControl,
			rotateButton: [...live.rotateButton]
		});
	});

	// In debug-button mode an explicit view3d enabled prop seeds/updates the button state; otherwise storage seeds it.
	$effect(() => {
		const explicit = explicitView3DEnabled(view3d);
		if (explicit === lastExplicitView3DEnabled) return;
		lastExplicitView3DEnabled = explicit;
		button3DOn = explicit !== undefined ? explicit : readDebugLayers3D();
	});

	$effect(() => {
		if (!normalizedDebug) panelOpen = false;
	});

	$effect(() => {
		const current = scene;
		if (!current) return;
		const unsubscribe = current.subscribeLayerPointer((event) => {
			switch (event.type) {
				case 'pointerdown':
					onlayerpointerdown?.(event);
					break;
				case 'pointermove':
					onlayerpointermove?.(event);
					break;
				case 'pointerup':
					onlayerpointerup?.(event);
					break;
				case 'pointerenter':
					onlayerpointerenter?.(event);
					break;
				case 'pointerleave':
					onlayerpointerleave?.(event);
					break;
			}
		});
		return unsubscribe;
	});

	$effect(() => {
		const current = scene;
		const handler = onlayermove;
		if (!current || !handler) return;
		return current.subscribeLayerMove(handler);
	});

	$effect(() => {
		const current = scene;
		const handler = onlayerresize;
		if (!current || !handler) return;
		return current.subscribeLayerResize(handler);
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
	data-debug-3d={effectiveView3DEnabled ? 'true' : 'false'}
	{style}
	bind:this={sceneRoot}
>
	<canvas bind:this={canvas} class="kymo-canvas" aria-label="Kymo visualizer"></canvas>
	{#if outlinePrimitives.length > 0}
		<svg class="kymo-outline-overlay" aria-hidden="true" focusable="false">
			{#each outlinePrimitives as primitive (`${primitive.scope}:${primitive.layerId}`)}
				<path
					data-layer-id={primitive.layerId}
					data-outline-scope={primitive.scope}
					data-outline-style={primitive.style}
					d={primitive.d}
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
		<DebugPanel
			{scene}
			options={normalizedDebug}
			layers3D={button3DOn}
			onlayers3dtoggle={handleLayers3DToggle}
			onopenchange={handlePanelOpenChange}
		/>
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
