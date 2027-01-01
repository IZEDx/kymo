// Layer and scene contracts shared by the core and render modules. Core stays free of three.js and DOM types;
// a layer implementation returns an opaque object that the renderer mounts in its transform rig.

import type { PreAnalysis } from '../analysis/index.js';
import type { Analyzer, AnalyzerView, ViewReadings } from './analyzer.js';
import { normalizeView, viewKey, type NormalizedView, type SpectralView } from './bands.js';
import type { OutlineInput } from './outline.js';
import type { Reaction, SignalRef } from './reactions.js';
import type { Anchor, ResolvedTransform, Transform } from './transform.js';
import type {
	WaveformRaw,
	WaveformRawOptions,
	WaveformSnapshot,
	WaveformSnapshotOptions,
	WaveformWindow,
	WaveformWindowOptions
} from './waveform.js';

/** Relative cost hint for a layer type (`low`, `medium` or `high`); metadata for hosts/UI, not enforced by the engine. */
export type LayerCost = 'low' | 'medium' | 'high';

/**
 * Finite numeric draw-order key for a layer. Lower values draw earlier (beneath), higher values draw later (above);
 * negative values and decimals are valid, and strings/non-finite numbers are rejected (ignored and reported) at
 * runtime. Equal values tie-break by ascending scene registration sequence.
 */
export type OrderId = number;

/**
 * UI and inspection metadata for one entry of `LayerDefinition.params`. This is descriptive only; actual
 * validation, clamping and defaults come from `defaults` and `validate` on the layer definition. Control shape is
 * inferred from the metadata and `default` value: finite `min`/`max`/`step` describe numeric ranges, boolean
 * defaults describe toggles, string defaults with `options` describe exclusive select/enum controls, and other
 * string defaults (including `default: ''` for optional URLs) describe editable text inputs.
 */
export type LayerParamMeta = {
	/** Human-readable control label for the parameter. */
	label?: string;
	/** Suggested minimum numeric value for UI controls (not a runtime clamp). */
	min?: number;
	/** Suggested maximum numeric value for UI controls (not a runtime clamp). */
	max?: number;
	/** Suggested numeric increment for UI controls. */
	step?: number;
	/**
	 * Allowed string values for an exclusive select/enum control (for example text `align` or image `fit`). Descriptive
	 * only; validation still comes from the layer's `validate` function. Omitted for free text, numbers and booleans.
	 */
	options?: readonly string[];
	/** Suggested initial/display value; should mirror the corresponding value in the layer's `defaults`. Empty string defaults mark optional editable text/URL parameters. */
	default?: number | boolean | string;
};

/**
 * Resolved per-layer pixel effects applied by the scene around the layer's own render. Values are normalized from
 * `EffectInput` (`blur` clamped `0..100`, `hue` finite, `brightness` clamped `-1..1`, `saturation` clamped `0..2`)
 * and can be overridden per frame by `effects:blur` / `effects:hue` / `effects:brightness` / `effects:saturation`
 * reactions.
 */
export type Effects = {
	/** Blur radius in CSS pixels, clamped `0..100`; default `0` (no blur). A value above `0.001` activates the per-layer render target and composite shader. */
	blur: number;
	/** Generic post-effect hue rotation in degrees; default `0`. A non-zero value above `0.001` degrees activates the per-layer composite shader. */
	hue: number;
	/** Additive RGB offset applied after saturation, clamped `-1..1`; default `0`. A magnitude above `0.001` activates the per-layer composite shader. */
	brightness: number;
	/** RGB saturation multiplier via Rec.709 luma mix, clamped `0..2` (`0` grayscale, `1` identity, `2` double); default `1`. A difference from `1` above `0.001` activates the per-layer composite shader. */
	saturation: number;
};

/** Partial input form of `Effects` accepted in `LayerConfig.effects` and `<Layer effects>`; missing fields default to `0` for `blur`/`hue`/`brightness` and `1` for `saturation` when normalized. */
export type EffectInput = Partial<Effects>;

/**
 * Layer-owned paint schema: default paint input, optional validation of stored input and optional resolution into
 * the per-frame paint type (typically resolving `ColorInput` fields into `ResolvedColor` ramps).
 */
export type PaintSchema<Paint = Record<string, unknown>, ResolvedPaint = Paint> = {
	/** Default paint input; deep-merged beneath validated input and never mutated. */
	defaults: Paint;
	/**
	 * Optional validator/normalizer for stored paint input; returns input safe to merge over defaults. The returned
	 * object is merged over the raw input (unknown raw keys can survive); if it throws, resolution falls back to
	 * merging raw input over defaults.
	 */
	validate?: (input: unknown) => Partial<Paint>;
	/** Turn merged paint input into the resolved per-frame paint object (for example resolving color ramps). Omitted means the merged `Paint` value is used as `ResolvedPaint`. */
	resolve?: (paint: Paint) => ResolvedPaint;
};

/**
 * Layer-owned view schema: default view input and optional validation. The merged validated input becomes
 * `LayerFrame.view` and feeds `LayerDataRequest.spectrum` when the layer requests spectral data.
 */
export type ViewSchema<View = Record<string, unknown>> = {
	/** Default view input; deep-merged beneath validated input and never mutated. */
	defaults: View;
	/**
	 * Optional validator/normalizer for stored view input; returns input safe to merge over defaults. The returned
	 * object is merged over the raw input; if it throws, resolution falls back to merging raw input over defaults.
	 */
	validate?: (input: unknown) => Partial<View>;
};

/** Analyzer resources a layer requests from its resolved view. */
export type LayerDataRequest<View = Record<string, unknown>> = {
	/** Map this layer's own view to a shared analyzer spectral view; enables `frame.spectrum`. */
	spectrum?: (view: View) => SpectralView;
};

/**
 * Context passed once to a layer definition's `create(context)` factory. Browser types are kept as `unknown` in core
 * to keep it three.js/DOM-free; rendered layers cast `canvas`/`renderer`/`scene` to their three.js types.
 */
export type LayerCreateContext = {
	/** Canvas element hosting the scene (typed `unknown` in core to avoid DOM dependencies). */
	canvas: unknown;
	/** Scene renderer (a three.js `WebGLRenderer` in rendered layers, typed `unknown` in core). */
	renderer: unknown;
	/** Scene root object (a three.js `Scene` in rendered layers, typed `unknown` in core). */
	scene: unknown;
	/** Canvas/backing width in CSS pixels at layer creation time; read live per-frame sizes from `LayerFrame.width` instead. */
	width: number;
	/** Canvas/backing height in CSS pixels at layer creation time; read live per-frame sizes from `LayerFrame.height` instead. */
	height: number;
	/** Optional layer-scoped reporter wired into the scene's error callback/logging path. */
	onError?: (error: unknown) => void;
};

/**
 * Per-frame state passed to a layer instance's `update(frame)`. Config fields are resolved, validated layer-owned
 * values; `params` and `paint` are per-frame clones with reactions applied, so mutating them does not persist to the
 * base config.
 */
export type LayerFrame<
	P = Record<string, unknown>,
	Paint = Record<string, unknown>,
	View = Record<string, unknown>
> = {
	/** Folded spectrum readings when the layer declares a spectrum data request; otherwise null. The readings object is updated in place by the analyzer. */
	spectrum: ViewReadings | null;
	/** Resolved, validated layer-owned view options. */
	view: View;
	/** Resolved, validated params (defaults deep-merged with validated input) after per-frame `param:<path>` reactions are applied. */
	params: P;
	/** Resolved, validated paint after per-frame `paint:<path>` reactions; color LUTs are refreshed when paint paths change. */
	paint: Paint;
	/** Resolved transform rig box/rotation/mirror/opacity/blend after transform reactions. When pixel effects are active, `opacity` here is `1` because the composite shader applies layer opacity. */
	transform: ResolvedTransform;
	/** Resolved per-layer pixel effects for this frame after `effects:*` reactions: `blur` `0..100`, `hue` degrees, `brightness` `-1..1`, `saturation` `0..2`. The composite shader applies hue rotation, saturation, additive brightness and blur; non-identity effects route the layer through the offscreen composite. */
	effects: Effects;
	/** Layer box width in CSS pixels after resolved placement and transient reaction scale; equal to `transform.width` and at least `1`. */
	width: number;
	/** Layer box height in CSS pixels after resolved placement and transient reaction scale; equal to `transform.height` and at least `1`. Mirroring is represented by `transform.mirrorX`/`mirrorY`, not this positive size. */
	height: number;
	/** Width divided by height, with height floored at `1`; useful for aspect-correct shader and geometry math. */
	aspect: number;
	/** Scene elapsed time in seconds since the scene started (wall-clock display time, not playhead position). */
	time: number;
	/** Seconds since the previous frame, clamped to `0..0.25`. */
	dt: number;
	/** Scene frame counter; `0` on the first rendered frame and incremented after each frame. */
	frame: number;
	/** Layer id assigned by the scene (the configured `id` or a generated `<type>-<n>`). */
	layerId: string;
	/** Effective pre-analysis for this layer: its own `LayerConfig.preAnalysis` override if defined (including explicit `null`), otherwise the analyzer's current pre-analysis. */
	preAnalysis: PreAnalysis | null;
	/** Current playback position in seconds from the analyzer. */
	playhead: number;
	/** Whether the analyzer transport is currently playing. */
	playing: boolean;
	/** Effective pre-analysis BPM, or `0` when unavailable. */
	bpm: number;
	/** Read a named signal value through the analyzer; values are cached per pull. See `SignalRef` for built-in (including `energy` with optional frequency bounds and `lfo` with optional rate/shape), declaration-merged and branded custom references. */
	signal(ref: SignalRef): number;
	/** Re-sampled latest time-domain snapshot (reused buffer; copy if it must outlive `update`). */
	waveformSnapshot(options?: WaveformSnapshotOptions): WaveformSnapshot;
	/** Native-rate newest time-domain samples from ring history or snapshot fallback (reused buffer; copy if it must outlive `update`). */
	waveformRaw(options?: WaveformRawOptions): WaveformRaw;
	/** Rolling/beat-aligned or explicit absolute time-domain window; receives this layer's effective `preAnalysis` as the default override. */
	waveformWindow(options?: WaveformWindowOptions): WaveformWindow;
};

/**
 * Runtime instance returned by a layer definition's `create(context)`. The scene mounts `object` in its transform
 * rig, calls `update(frame)` each visible frame and calls `dispose()` once on removal or scene disposal.
 */
export type LayerInstance<
	P = Record<string, unknown>,
	Paint = Record<string, unknown>,
	View = Record<string, unknown>
> = {
	/** A three.js Object3D in built-in/rendered layers; opaque to core. The renderer requires an object with `traverse` (a three.js Object3D). */
	object: unknown;
	/** Update layer state and upload GPU data for one frame using resolved config, readings and helpers; called only while visible. */
	update(frame: LayerFrame<P, Paint, View>): void;
	/** Release all geometries, materials, textures and other GPU resources owned by the layer. Called once when the layer is removed or the scene is disposed. */
	dispose(): void;
};

/**
 * Pure definition of a layer type: registry metadata, layer-owned `params`/`paint`/`view` schemas, optional spectral
 * data request and a `create` factory returning a `LayerInstance`. Register it with `LayerRegistry.register`; the
 * scene engine owns transform, effects, visibility, sorted orderId draw ordering, lifecycle and reaction runtime.
 */
export type LayerDefinition<
	P = Record<string, unknown>,
	Paint = Record<string, unknown>,
	View = Record<string, unknown>,
	ResolvedPaint = Paint
> = {
	/** Unique layer type key used in `LayerConfig.type`, registry lookup and `<Layer type>`. Must be non-empty and not already registered. */
	type: string;
	/** Human-readable layer name for menus, docs and diagnostics. */
	name: string;
	/** Optional short description of what the layer draws or does. */
	description?: string;
	/** Default param values; deep-merged beneath validated input and never mutated. */
	defaults: P;
	/**
	 * Optional validator/normalizer for stored params; returns params safe to spread over defaults. The returned
	 * object is merged over the raw input (unknown raw keys can survive); if it throws, resolution falls back to
	 * merging raw input over defaults.
	 */
	validate?: (value: unknown) => Partial<P>;
	/** Optional layer-owned paint schema (`defaults`, `validate?`, `resolve?`); omitted means the layer has no paint config and resolves to `{}`. */
	paint?: PaintSchema<Paint, ResolvedPaint>;
	/** Optional layer-owned view schema (`defaults`, `validate?`); omitted means the layer has no view config and resolves to `{}`. */
	view?: ViewSchema<View>;
	/** Optional analyzer data request; only layers declaring `data.spectrum` receive `frame.spectrum` and allocate an `AnalyzerView`. */
	data?: LayerDataRequest<View>;
	/**
	 * Optional per-param UI metadata keyed by param name; descriptive only, not validation. String defaults (such as
	 * video `src`) mark optional editable text/URL controls, numeric metadata carries range hints and boolean
	 * defaults mark toggles.
	 */
	params?: Record<string, LayerParamMeta>;
	/** Transform anchors the layer is designed to support (metadata for hosts/templates); the engine allows any point `Anchor` transform. */
	anchors?: readonly Anchor[];
	/**
	 * Whether the layer's shape requires a square box (`lockedDimensions: true`): transform placement then uses a
	 * single `size` length instead of `width`/`height`, resolved against `min(sceneWidth, sceneHeight)`, and free
	 * transforms drop `size`. Default `false` (free `width`/`height`). Inspect a registered definition through
	 * `LayerRegistry.get(type)` or `LayerRegistry.list()`; built-ins with this flag true are `radial-spectrum` and
	 * `goniometer`.
	 */
	lockedDimensions?: boolean;
	/** Relative cost hint (`low`/`medium`/`high`) for hosts/UI; not enforced by the engine. */
	cost?: LayerCost;
	/** Create the layer's runtime instance; called once when the layer is added to a scene. */
	create(context: LayerCreateContext): LayerInstance<P, ResolvedPaint, View>;
};

/**
 * Declarative layer configuration accepted by `Scene.addLayer` / `LayerHandle.setConfig`. `params`, `view` and
 * `paint` are untrusted input resolved by the layer's schemas; `transform` and `effects` are normalized by the
 * engine; `reactions` are installed on the layer.
 */
export type LayerConfig = {
	/** Optional explicit layer id. If omitted or colliding, the scene generates a unique `<type>-<n>` id (returned as `LayerHandle.id`). */
	id?: string;
	/** Registered layer type key; unknown types cause `Scene.addLayer` to throw. */
	type: string;
	/** Param input resolved through the definition's `defaults` + `validate` and deep-merged over defaults. */
	params?: Record<string, unknown>;
	/** View input resolved through the definition's `defaults` + `validate`; changing it re-syncs the layer's shared analyzer view when `data.spectrum` is declared. */
	view?: Record<string, unknown>;
	/** Paint input resolved through the definition's paint schema (`defaults` + `validate` + optional `resolve`). */
	paint?: Record<string, unknown>;
	/** Transform input; omitted fields use `DEFAULT_TRANSFORM` (`center` anchor, x/y `0`, full-scene width/height, rotation 0, no mirror, opacity 1, blend `'normal'`) or the locked square default (`size: '100%'`) for locked-dimension layers. Inputs are normalized with the definition's lock flag. */
	transform?: Transform;
	/** Per-layer pixel effects input; normalized to `blur` `0..100` px (default `0`), `hue` degrees (default `0`), `brightness` `-1..1` (default `0`) and `saturation` `0..2` (default `1`). */
	effects?: EffectInput;
	/**
	 * Per-layer outline overlay input. `false`/omitted draws no outline, `true` draws the defaults (`solid`, `2` CSS px,
	 * `#f4f6ff`), and an object overrides `color` (`ColorInput` resolved through the core color model; gradients sample
	 * their midpoint), `thickness` (clamped `1..16` CSS px) and `style` (`solid`/`dotted`/`corners`). Outlines are
	 * rendered by the Svelte overlay from engine geometry and never affect canvas rendering.
	 */
	outline?: OutlineInput;
	/** Multi-signal reactions to add to this layer; installed on creation (or replacing existing reactions on a config patch) with the layer id attached. Each reaction snapshots its signals, parses its target once and resets per-signal state when added. */
	reactions?: Reaction[];
	/** Per-layer pre-analysis override. If undefined, the layer uses `analyzer.preAnalysis`; explicit `null` disables pre-analysis for this layer's frames and default waveform windows. */
	preAnalysis?: PreAnalysis | null;
	/** Whether the layer is updated and rendered. Default `true`. Hidden layers skip `update` and do not render. */
	visible?: boolean;
	/**
	 * Finite numeric draw-order key: lower values draw earlier (beneath), higher values draw later (above). Omitted or
	 * `undefined` on creation assigns the scene-local registration sequence (monotonically increasing from `0`,
	 * never reused after removal). Equal keys tie-break by ascending registration sequence. Non-finite/non-number
	 * runtime values are ignored and reported once through the scene error path with the layer id.
	 */
	orderId?: OrderId;
};

/** Partial layer reconfiguration accepted by `LayerHandle.setConfig`; `id` and `type` are immutable after creation. */
export type LayerConfigPatch = Partial<Omit<LayerConfig, 'id' | 'type'>>;

/**
 * Mutable control handle returned by `Scene.addLayer` / `Scene.getLayer`. References one live layer instance by its
 * stable `id` and `type` and exposes config updates, reaction registration and removal.
 */
export type LayerHandle = {
	/** Stable layer id assigned by the scene (configured id or generated `<type>-<n>`). */
	readonly id: string;
	/** Registered layer type key of this layer. */
	readonly type: string;
	/**
	 * Update the layer's config in place. Provided `params`/`paint`/`view` inputs are re-resolved over the layer's
	 * defaults (replacing the previous raw input); `transform`/`effects` are re-normalized; `outline` re-normalizes
	 * (`undefined` leaves it unchanged, `false` removes it, an object replaces it with omitted fields using defaults);
	 * `reactions` replaces all existing reactions on this layer; `preAnalysis`, `visible` and `orderId` update their
	 * live values in place (an omitted/`undefined` `orderId` leaves the current order unchanged; a same-value update
	 * is a no-op; invalid runtime values are ignored and reported once). Omitted fields are left unchanged.
	 */
	setConfig(patch: LayerConfigPatch): void;
	/** Add a multi-signal reaction targeting this layer and return an idempotent unsubscribe function that removes it. The signals array/entries, parsed target and per-signal states are snapshotted at add (empty signals are inert); an omitted `reaction.id` is generated by the scene. */
	addReaction(reaction: Reaction): () => void;
	/** Remove a reaction by its id; no-op when no reaction with that id exists. */
	removeReaction(id: string): void;
	/** Remove this layer from its scene: disposes the layer instance, releases its shared spectrum view, removes its reactions and GPU resources. No-op if already removed. */
	remove(): void;
};

/** Identity helper that preserves inference of a layer definition's param, paint, view and resolved-paint types. */
export function defineLayer<
	P extends Record<string, unknown>,
	Paint extends Record<string, unknown> = Record<string, unknown>,
	View extends Record<string, unknown> = Record<string, unknown>,
	ResolvedPaint extends Record<string, unknown> = Paint
>(
	definition: LayerDefinition<P, Paint, View, ResolvedPaint>
): LayerDefinition<P, Paint, View, ResolvedPaint> {
	return definition;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
	if (ArrayBuffer.isView(value)) return false;
	const proto = Reflect.getPrototypeOf(value) as unknown;
	return proto === Object.prototype || proto === null;
}

function cloneValue<T>(value: T): T {
	if (Array.isArray(value)) {
		const items = value as unknown[];
		return items.map((item) => cloneValue(item)) as unknown as T;
	}
	if (ArrayBuffer.isView(value)) return value;
	if (!isPlainRecord(value)) return value;
	const out: Record<string, unknown> = {};
	for (const [key, item] of Object.entries(value)) out[key] = cloneValue(item);
	return out as T;
}

function mergePlain(base: unknown, override: unknown): unknown {
	if (isPlainRecord(base) && isPlainRecord(override)) {
		const out: Record<string, unknown> = {};
		const keys = new Set([...Object.keys(base), ...Object.keys(override)]);
		for (const key of keys) {
			const hasOverride = Object.prototype.hasOwnProperty.call(override, key);
			const hasBase = Object.prototype.hasOwnProperty.call(base, key);
			if (hasOverride)
				out[key] = hasBase
					? mergePlain(base[key], override[key])
					: cloneValue(override[key]);
			else if (hasBase) out[key] = cloneValue(base[key]);
		}
		return out;
	}
	return cloneValue(override);
}

function validatedInput(
	input: unknown,
	validate: ((value: unknown) => unknown) | undefined
): Record<string, unknown> {
	const raw = isPlainRecord(input) ? input : {};
	let validated: Record<string, unknown> = { ...raw };
	if (validate) {
		try {
			const result = validate(raw);
			if (isPlainRecord(result)) validated = { ...validated, ...result };
		} catch {
			validated = { ...raw };
		}
	}
	return validated;
}

/**
 * Resolve layer params: run the optional validator on plain-object input, then deep-merge the validated values over
 * layer defaults without mutating defaults. Arrays and plain objects are cloned; typed arrays and other non-plain
 * values keep their identity. Validator output is overlaid on the raw input, so unknown raw keys survive into the
 * resolved params; a throwing validator falls back to merging the raw input over defaults.
 */
export function resolveLayerParams<P>(
	definition: Pick<LayerDefinition<P>, 'defaults' | 'validate'>,
	input: unknown
): P {
	const validated = validatedInput(input, definition.validate);
	return mergePlain(definition.defaults, validated) as P;
}

/**
 * Resolve layer-owned paint: return `{}` when no schema exists; otherwise validate plain-object input, deep-merge it
 * over paint defaults without mutating defaults, and run the optional `resolve` into `ResolvedPaint` (for example
 * `resolveColor` ramps). Unknown raw input keys survive the validated merge, and a throwing validator falls back to
 * merging the raw input over defaults. Defaults are shared by reference until cloned per frame by the scene.
 */
export function resolveLayerPaint<Paint, ResolvedPaint = Paint>(
	schema: PaintSchema<Paint, ResolvedPaint> | undefined,
	input: unknown
): ResolvedPaint {
	if (!schema) return {} as ResolvedPaint;
	const validated = validatedInput(input, schema.validate);
	const merged = mergePlain(schema.defaults, validated) as Paint;
	return schema.resolve ? schema.resolve(merged) : (merged as unknown as ResolvedPaint);
}

/**
 * Resolve layer-owned view: return `{}` without a schema; otherwise validate plain-object input and deep-merge it over
 * view defaults without mutating defaults. Unknown raw input keys survive the validated merge, and a throwing
 * validator falls back to merging the raw input over defaults.
 */
export function resolveLayerView<View>(schema: ViewSchema<View> | undefined, input: unknown): View {
	if (!schema) return {} as View;
	const validated = validatedInput(input, schema.validate);
	return mergePlain(schema.defaults, validated) as View;
}

/**
 * Deep-copy a resolved config object for per-frame reaction overrides: plain objects and arrays are cloned
 * recursively, while typed arrays (such as color LUTs) and other non-plain values stay shared by reference until
 * rebuilt (for example by `refreshResolvedColors`). Prevents path reactions mutating the layer's base config.
 */
export function cloneLayerConfig<T>(value: T): T {
	return cloneValue(value);
}

/** Per-layer bookkeeping linking a layer's resolved view to its shared, ref-counted `AnalyzerView`. */
export type SpectrumViewBinding = {
	/** Current analyzer spectral view allocated for this layer, or `null` when the layer has no spectrum request. */
	view: AnalyzerView | null;
	/** Normalized cache key (`viewKey`) of the last synced spectral request; empty when no view is bound. */
	key: string;
};

/** Create an empty spectrum-view binding (`view: null`, `key: ''`) for a new layer. */
export function createSpectrumViewBinding(): SpectrumViewBinding {
	return { view: null, key: '' };
}

/**
 * Resolve a layer's `data.spectrum` request from its resolved `view` into a normalized spectral view, or return
 * `null` when the layer declares no spectrum request or the mapper throws. Does not allocate an analyzer view.
 */
export function resolveSpectrumSpec<View>(
	data: LayerDataRequest<View> | undefined,
	view: View
): NormalizedView | null {
	if (!data?.spectrum) return null;
	try {
		return normalizeView(data.spectrum(view));
	} catch {
		return null;
	}
}

/**
 * Keep a layer's analyzer spectrum view in sync with its layer-owned view. Layers without a spectrum data request
 * release any bound view and allocate nothing; spectral layers reuse the cached view while the normalized
 * `viewKey` is unchanged, release the old view and acquire a new one on change, and treat a throwing mapper as no
 * request.
 */
export function syncSpectrumView<View>(
	binding: SpectrumViewBinding,
	analyzer: Pick<Analyzer, 'view' | 'releaseView'>,
	data: LayerDataRequest<View> | undefined,
	view: View
): void {
	const spec = resolveSpectrumSpec(data, view);
	if (!spec) {
		if (binding.view) analyzer.releaseView(binding.view);
		binding.view = null;
		binding.key = '';
		return;
	}
	const key = viewKey(spec);
	if (binding.view && binding.key === key) return;
	if (binding.view) analyzer.releaseView(binding.view);
	binding.view = analyzer.view(spec);
	binding.key = key;
}

/**
 * Explicit registry mapping layer type keys to `LayerDefinition`s. Injected into a `Scene` (`createDefaultRegistry()`
 * registers the built-in types); no layer definitions are registered implicitly.
 */
export class LayerRegistry {
	readonly #definitions = new Map<
		string,
		LayerDefinition<
			Record<string, unknown>,
			Record<string, unknown>,
			Record<string, unknown>,
			Record<string, unknown>
		>
	>();

	/**
	 * Register a layer definition under its `type`. Throws when `type` is empty, `create` is not a function, or the
	 * type is already registered. Returns `this` for chaining.
	 */
	register<
		P extends Record<string, unknown>,
		Paint extends Record<string, unknown>,
		View extends Record<string, unknown>,
		ResolvedPaint extends Record<string, unknown>
	>(definition: LayerDefinition<P, Paint, View, ResolvedPaint>): this {
		if (!definition || typeof definition.type !== 'string' || definition.type.length === 0) {
			throw new Error('Layer definition needs a non-empty type');
		}
		if (typeof definition.create !== 'function') {
			throw new Error(`Layer ${definition.type} needs a create function`);
		}
		if (this.#definitions.has(definition.type)) {
			throw new Error(`Layer type "${definition.type}" is already registered`);
		}
		this.#definitions.set(
			definition.type,
			definition as unknown as LayerDefinition<
				Record<string, unknown>,
				Record<string, unknown>,
				Record<string, unknown>,
				Record<string, unknown>
			>
		);
		return this;
	}

	/** Look up a registered layer definition by type, or `undefined` when unknown (generics are erased to `Record<string, unknown>`). */
	get(
		type: string
	):
		| LayerDefinition<
				Record<string, unknown>,
				Record<string, unknown>,
				Record<string, unknown>,
				Record<string, unknown>
		  >
		| undefined {
		return this.#definitions.get(type);
	}

	/** Return true when a definition is registered for `type`. */
	has(type: string): boolean {
		return this.#definitions.has(type);
	}

	/** Return all registered type keys in registration order. */
	types(): string[] {
		return [...this.#definitions.keys()];
	}

	/** Return all registered layer definitions in registration order (generics erased to `Record<string, unknown>`). */
	list(): LayerDefinition<
		Record<string, unknown>,
		Record<string, unknown>,
		Record<string, unknown>,
		Record<string, unknown>
	>[] {
		return [...this.#definitions.values()];
	}
}
