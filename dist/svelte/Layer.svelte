<script lang="ts">
	import { untrack } from 'svelte';
	import type { Snippet } from 'svelte';
	import type { LayerHandle } from '../core/layer.js';
	import type { PreAnalysis } from '../analysis/index.js';
	import type { EffectInput } from '../core/layer.js';
	import type { Transform } from '../core/transform.js';
	import { setKymoLayerContext, useKymoScene } from './context.js';
	import { buildLayerConfigPatch } from './layer-config.js';
	import type { Scene } from '../render/scene.js';

	let {
		type,
		id = undefined,
		view = undefined,
		params = undefined,
		paint = undefined,
		transform = undefined,
		effects = undefined,
		preAnalysis = undefined,
		visible = undefined,
		children
	}: {
		/**
		 * Layer type key resolved in the enclosing scene's `LayerRegistry` (built-ins: `'video'`,
		 * `'spectrum'`, `'radial-spectrum'`, `'oscilloscope'`, `'lookahead-waveform'`, `'psyscope'`,
<<<<<<< HEAD
		 * `'goniometer'`, `'spatial-meters'`, `'level'`, `'shape'`, or a custom registered type). Required;
		 * changing it removes and recreates the layer.
=======
		 * `'goniometer'`, `'spatial-meters'`, `'text'`, or a custom registered type). Required; changing it removes
		 * and recreates the layer.
>>>>>>> feat/text-layer
		 */
		type: string;
		/**
		 * Optional explicit layer id used to target reactions from `<Reaction layer="...">` or
		 * `scene.addReaction`. Omitted or colliding ids are auto-generated as `${type}-<n>`. Changing it
		 * removes and re-adds the layer.
		 */
		id?: string;
		/**
		 * Partial layer-owned view options merged over the layer's view defaults and validated; passed to layer
		 * code as `frame.view`. Generic `<Layer>` accepts any object while wrappers narrow it to
		 * `PartialConfig<...View>`. Omitted/`undefined` uses view defaults on creation and leaves the current
		 * view unchanged on updates; a provided object updates the live layer in place and re-syncs any spectral
		 * analyzer view, and `{}` resets to the view defaults.
		 */
		view?: Record<string, unknown>;
		/**
		 * Partial layer-owned params merged over the layer's default params and validated; exposed as
		 * `frame.params`. Numeric leaves can be targeted by reactions with `param:<dot.path>`. Omitted/`undefined`
		 * uses layer defaults on creation and leaves the current params unchanged on updates; a provided object
		 * updates the live layer in place, and `{}` resets to the layer defaults.
		 */
		params?: Record<string, unknown>;
		/**
		 * Partial layer-owned paint merged over the layer's paint defaults, validated and resolved (color and
		 * gradient inputs become resolved ramps); exposed as `frame.paint`. Numeric leaves can be targeted by
		 * reactions with `paint:<dot.path>`. Omitted/`undefined` uses paint defaults on creation and leaves the
		 * current paint unchanged on updates; a provided object updates the live layer in place, and `{}` resets
		 * to the layer defaults.
		 */
		paint?: Record<string, unknown>;
		/**
		 * Engine-owned placement resolved per frame: anchor preset (fractional canvas box from `ANCHORS`: `fill`,
		 * `center`, corners, full-row `top`/`bottom`, full-column `left`/`right`, and edge-centre
		 * `topCenter`/`bottomCenter`/`leftCenter`/`rightCenter`), offsets in canvas fractions (positive y is up),
		 * scale, rotation in degrees (clockwise), mirror, opacity 0..1, z ordering and blend mode.
		 * Omitted/`undefined` uses defaults on creation and leaves the current transform unchanged on updates; a
		 * provided object replaces the transform in place with missing fields using defaults (`anchor: 'fill'`,
		 * scale 1, opacity 1, z 0, blend `'normal'`), and `{}` resets to those defaults. Reactions can target
		 * `transform:<property>`.
		 */
		transform?: Transform;
		/**
		 * Optional per-layer post effects: `blur` in CSS pixels (clamped 0..100; the composite caps applied
		 * radius at 60) and `hue` rotation in degrees. A non-zero value routes the layer through a lazy
		 * offscreen render target and composite shader; zero renders directly. Omitted/`undefined` uses no
		 * effects on creation and leaves the current effects unchanged on updates; a provided object replaces
		 * effects in place (missing fields are zero), and `{}` resets to zero. Reactions can target
		 * `effects:blur` or `effects:hue`.
		 */
		effects?: EffectInput;
		/**
		 * Optional pre-analysis override for this layer. On creation, omitted/`undefined` inherits the
		 * analyzer's current pre-analysis; `null` disables onset/beat/lookahead pre-analysis data for the
		 * layer. Passed to layer code as `frame.preAnalysis` and used as the default pre-analysis for waveform
		 * window helpers. On updates, `undefined` leaves the current value unchanged, `null` sets the disabled
		 * override, and a value sets that override; setting it back to `undefined` after an override does not
		 * restore analyzer inheritance (rebuild the layer to restore it).
		 */
		preAnalysis?: PreAnalysis | null;
		/**
		 * Whether the layer is drawn. On creation, omitted/`undefined` defaults to visible; `false` hides it and
		 * skips its per-frame update/reactions without disposing it, and `true` shows it again. Changes apply in
		 * place; on updates `undefined` leaves the current visibility unchanged.
		 */
		visible?: boolean;
		/**
		 * Snippet rendered inside the layer's context (no wrapper element is added). Put nested `<Reaction>`
		 * components (and their optional `<Signal>` children) here so they target this layer by default, or
		 * render other content where `<Layer>` is placed.
		 */
		children?: Snippet;
	} = $props();

	const sceneContext = useKymoScene();
	let handle = $state<LayerHandle | null>(null);
	let currentScene: Scene | null = null;

	// Register the layer with the scene; type/id changes rebuild the layer, other props update it.
	$effect(() => {
		const scene = sceneContext.scene;
		const layerType = type;
		const requestedId = id;
		if (!scene || !layerType) {
			handle = null;
			currentScene = null;
			return;
		}
		const created = scene.addLayer({
			type: layerType,
			id: requestedId,
			view: untrack(() => view),
			params: untrack(() => params),
			paint: untrack(() => paint),
			transform: untrack(() => transform),
			effects: untrack(() => effects),
			preAnalysis: untrack(() => preAnalysis),
			visible: untrack(() => visible)
		});
		handle = created;
		currentScene = scene;
		return () => {
			if (handle === created) handle = null;
			if (currentScene === scene) currentScene = null;
			created.remove();
		};
	});

	// Push reactive prop updates to the live layer. Undefined props are omitted from the patch and leave the
	// live value unchanged; {} resets a layer-owned/engine config value to defaults.
	$effect(() => {
		if (!handle) return;
		handle.setConfig(
			buildLayerConfigPatch({
				view,
				params,
				paint,
				transform,
				effects,
				preAnalysis,
				visible
			})
		);
	});

	setKymoLayerContext({
		get handle() {
			return handle;
		}
	});

	// Ensure prop reads above are always tracked even before the layer exists.
	$effect(() => {
		void view;
		void params;
		void paint;
		void transform;
		void effects;
		void preAnalysis;
		void visible;
	});
</script>

{@render children?.()}
