# Extending Kymo: layers, reactions and signals

Kymo's built-in layers are ordinary registry entries; adding one does not edit the scene engine. The templates in
`docs/templates/layer.ts` and `docs/templates/reaction.ts` are minimal copyable starting points.

## Add a layer

A layer has two halves:

1. A pure definition: metadata, layer-owned `params`/`paint`/`view` schemas (defaults, optional validation and an
   optional paint resolver), optional `data.spectrum` request and parameter metadata.
2. A `create(context)` factory that returns `{ object, update(frame), dispose() }`. The scene wraps `object` (a
   three.js `Object3D`) in its own transform rig, owns opacity/effects/sorted orderId render order and calls `update` every frame
   with a `LayerFrame` containing resolved layer-owned config, optional spectrum readings, pre-analysis, playhead and
   helpers.

```ts
import * as THREE from 'three';
import {
	color,
	createDefaultRegistry,
	defineLayer,
	isColorValue,
	pickColorInput,
	resolveColor,
	spectralViewData,
	spectralViewSchema,
	type ColorInput,
	type Palette,
	type ResolvedColor,
	type SpectralView,
	DATA_GLSL,
	RAMP_GLSL,
	createFrameUniforms,
	createRampTexture,
	createShaderMaterial,
	createViewTexture,
	updateFrameUniforms
} from 'kymo';

type PulseParams = { gain: number };
type PulsePaint = {
	style: 'fill' | 'line';
	thickness: number;
	foreground: ColorInput;
	palette?: Palette;
};
type ResolvedPulsePaint = {
	style: 'fill' | 'line';
	thickness: number;
	foreground: ResolvedColor;
};
type PulseView = SpectralView;

const DEFAULT_PAINT: PulsePaint = {
	style: 'fill',
	thickness: 2,
	foreground: color('#7c8cf8', { opacity: 0.9 })
};

const FRAGMENT = /* glsl */ `
	${RAMP_GLSL}
	${DATA_GLSL}
	uniform sampler2D uForeground;
	uniform sampler2D uData;
	uniform float uDataWidth;
	uniform float uGain;
	uniform float uThickness;
	uniform float uOpacity;
	uniform vec2 uSize;
	varying vec2 vUv;

	void main() {
		float level = clamp(viewAt(uData, uDataWidth, vUv.x, 0.0).r * uGain, 0.0, 1.0);
		float aa = max(0.0025, fwidth(level) * 0.75);
		float fillMask = 1.0 - smoothstep(level - aa, level + aa, vUv.y);
		float lineHalf = max(uThickness * 0.5, 0.7) / max(uSize.y, 1.0);
		float lineMask = 1.0 - smoothstep(lineHalf - aa, lineHalf + aa, abs(vUv.y - level));
		float alpha = max(fillMask, lineMask) * step(0.002, level) * uOpacity;
		if (alpha <= 0.001) discard;
		gl_FragColor = vec4(rampAt(uForeground, vUv.y).rgb, alpha);
	}
`;

const pulseBars = defineLayer<PulseParams, PulsePaint, PulseView, ResolvedPulsePaint>({
	type: 'pulse-bars',
	name: 'Pulse bars',
	description: 'A minimal spectrum-driven layer with layer-owned params, paint and view.',
	defaults: { gain: 1 },
	validate(input) {
		const raw =
			typeof input === 'object' && input !== null ? (input as Record<string, unknown>) : {};
		return {
			gain:
				typeof raw.gain === 'number' && Number.isFinite(raw.gain)
					? Math.min(3, Math.max(0, raw.gain))
					: 1
		};
	},
	view: spectralViewSchema({ minHz: 40, maxHz: 8000, bands: 32 }),
	data: spectralViewData,
	paint: {
		defaults: DEFAULT_PAINT,
		validate(input) {
			const raw =
				typeof input === 'object' && input !== null
					? (input as Record<string, unknown>)
					: {};
			const palette =
				typeof raw.palette === 'object' && raw.palette !== null
					? (raw.palette as Palette)
					: undefined;
			return {
				style: raw.style === 'line' ? 'line' : 'fill',
				thickness:
					typeof raw.thickness === 'number' && Number.isFinite(raw.thickness)
						? Math.min(12, Math.max(0.5, raw.thickness))
						: DEFAULT_PAINT.thickness,
				foreground: pickColorInput(
					isColorValue(raw.foreground) ? raw.foreground : undefined,
					palette,
					['foreground', 'accent'],
					DEFAULT_PAINT.foreground
				)
			};
		},
		resolve(paint) {
			return {
				style: paint.style,
				thickness: paint.thickness,
				foreground: resolveColor(paint.foreground, DEFAULT_PAINT.foreground)
			};
		}
	},
	params: { gain: { label: 'Gain', min: 0, max: 3, step: 0.01, default: 1 } },
	anchors: ['center', 'bottomCenter'],
	cost: 'low',
	create(context) {
		void context;
		const foreground = createRampTexture(
			resolveColor(DEFAULT_PAINT.foreground),
			64,
			'pulse-foreground'
		);
		const data = createViewTexture(32);
		const material = createShaderMaterial(FRAGMENT, {
			...createFrameUniforms(),
			uForeground: { value: foreground.texture },
			uData: { value: data.texture },
			uDataWidth: { value: 32 },
			uGain: { value: 1 },
			uThickness: { value: DEFAULT_PAINT.thickness }
		});
		const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
		mesh.frustumCulled = false;

		return {
			object: mesh,
			update(frame) {
				if (!frame.spectrum) return;
				data.update(frame.spectrum);
				foreground.update(frame.paint.foreground);
				updateFrameUniforms(material, {
					time: frame.time,
					opacity: frame.transform.opacity,
					width: frame.width,
					height: frame.height
				});
				material.uniforms.uForeground.value = foreground.texture;
				material.uniforms.uData.value = data.texture;
				material.uniforms.uDataWidth.value = data.width;
				material.uniforms.uGain.value = Math.max(0, frame.params.gain);
				material.uniforms.uThickness.value = Math.max(0.5, frame.paint.thickness);
			},
			dispose() {
				foreground.dispose();
				data.dispose();
				material.dispose();
				mesh.geometry.dispose();
			}
		};
	}
});

const registry = createDefaultRegistry().register(pulseBars);
```

Use it declaratively in Svelte with the registry on the scene:

```svelte
<script lang="ts">
	import { EmberPalette, type Analyzer, type LayerRegistry } from 'kymo';
	import { Layer, Scene } from 'kymo/svelte';
	let { analyzer, registry }: { analyzer: Analyzer; registry: LayerRegistry } = $props();
</script>

<Scene {analyzer} {registry}>
	<Layer
		type="pulse-bars"
		params={{ gain: 1.2 }}
		paint={{ style: 'line', palette: EmberPalette }}
	/>
</Scene>
```

Or imperatively: `const scene = new Scene({ canvas, analyzer, registry }); scene.addLayer({ type: 'pulse-bars' })`.
`SceneOptions.registry` is required by the type and enforced at runtime (the constructor throws if omitted); the
Svelte `<Scene>` component defaults its optional `registry` prop to `createDefaultRegistry()`.

The optional `anchors` definition field is host/template metadata listing suggested point anchors from the nine
canonical `ANCHORS` (`topLeft`, `topCenter`, `topRight`, `leftCenter`, `center`, `rightCenter`, `bottomLeft`,
`bottomCenter`, `bottomRight`); the engine accepts any point anchor on any layer. Set
`lockedDimensions: true` on a definition whose shape needs a square box (`radial-spectrum` and `goniometer` do):
its transforms normalize to a single `size` length resolved against `min(sceneWidth, sceneHeight)` instead of
`width`/`height`, defaulting to a centered `size: '100%'` square. Hosts can inspect the flag through
`LayerRegistry.get(type)`/`list()`. See `docs/architecture.md` for the anchor/offset growth rules, inward-positive
signs and mixed px/% `Length` semantics.

### Discover and drive the layer catalogue

`LayerRegistry` is the catalogue: `createDefaultRegistry()` pre-registers the twelve built-ins (`video`, `image`,
`level`, `shape`, `text`, `spectrum`, `radial-spectrum`, `oscilloscope`, `lookahead-waveform`, `psyscope`,
`goniometer` and `spatial-meters`), `types()` returns type keys in registration order, `get(type)` returns one
`LayerDefinition` (or `undefined`), `has(type)` checks registration and `list()` returns all definitions. Definitions
are also importable individually (for example `videoDefinition`, `imageDefinition`, `textDefinition`,
`levelDefinition` or `shapeDefinition` from `kymo`) and include metadata (`type`, `name`, `description`, optional `cost` and `anchors`), `defaults`/`validate` (`paint`/`view` schemas where present) and flat `params`
metadata. `params` metadata is descriptive UI metadata only: finite `min`/`max`/`step` describe numeric controls,
boolean `default` describes a toggle, string `default` with `options` describes a select/enum control (for example
`text` `align`/`verticalAlign` or image `fit`), and other string defaults (including `default: ''`) describe
editable text/URL inputs. The validated schema remains authoritative when applying config.

The built-in `video` definition (`type: 'video'`, name `Video`) exposes `src` in its metadata as
`{ label: 'Video URL', default: '' }` and validates `params` to `{ ripple, speed, strength, src }`. `src` is an
optional video URL (video media only, trimmed; omitted/blank/non-string becomes `''`); when empty or on a load error
the layer renders the procedural gradient from its `gradient`/`tint` paint. Add it with
`scene.addLayer({ type: 'video', params: { src, ripple, speed, strength } })` or `<Video src={...}>`. See
`README.md` for the consumer-facing video example and semantics.

The built-in `level` definition (`type: 'level'`) exposes flat params metadata for `gain` (0..4, default 1), `minHz`
(0..20000, default 20), `maxHz` (0..20000, default 20000) and `smoothing` (0..2 seconds, default 0.08), plus
`orientation` and `fill`/`track` paint roles; it reads the analyzer `energy` signal and owns no view. The built-in
`shape` definition (`type: 'shape'`) exposes `cornerRadius` metadata (0..512 px, default 0) with `shape`
(`'rect'`/`'ellipse'`) and `fill` paint; it reads no analyzer data and owns no view. Both are registered by
`createDefaultRegistry()` and have typed Svelte wrappers (`<Level>`, `<Shape>`); see `README.md` and
`docs/architecture.md` for parameters and behavior.

The built-in `image` definition (`type: 'image'`, name `Image`) covers album art and general images on a transformed
plane. Params are `src` (default `''`, trimmed; relative, absolute, `http(s):`, `data:` or `blob:` URLs), `fit`
(`'cover'` default, `'contain'`, `'fill'`, `'none'`), `radius` (`0..512` CSS px, default `0`), `opacity` (`0..1`,
default `1`), `borderWidth` (`0..100` px, default `0`), `shadowBlur` (`0..100` px, default `0`) and
`shadowOffsetX`/`shadowOffsetY` (`-100..100` px, default `0`; positive Y down like CSS). Paint owns `borderColor`
(default `#ffffff`) and `shadowColor` (default `#000000` at 60% opacity) plus optional `palette` role fallbacks
(`border`/`foreground` and `shadow`). Metadata exposes flat labels, numeric ranges and `fit` `options` for automatic
control discovery. Use `scene.addLayer({ type: 'image', params: { src, fit, radius, ... } })` or
`<Image src={...} params={...} paint={...}>` (wrapper `src` overrides `params.src` only when explicitly provided).
Empty `src` renders transparent (or just the configured rounded border/shadow) with no error; load failures report
once through the layer error path and leave the layer empty; source changes cancel stale loads and dispose old
textures/images. Applications own `blob:` URLs and revoke them themselves. Pure fit math lives in
`src/lib/render/layers/image-fit.ts`.

### Layer schemas and frame

- `defaults` + optional `validate(input)` own `params`. `paint` owns `{ defaults, validate?, resolve? }`; `resolve`
  turns merged paint input into the resolved per-frame paint (resolve every color-valued field to a
  `ResolvedColor` with `resolveColor` so gradients/LUTs, hue/opacity path reactions and ramp updates work).
  `view` owns `{ defaults, validate? }`. Layers without view options omit `view`. Validation is tolerant: validator
  output overlays the raw input (unknown raw keys survive), and a throwing validator falls back to merging raw input
  over defaults. `resolveColor` falls back to the fallback color as an opaque single-stop ramp; fallback alpha,
  `hue` and `opacity` are not inherited. `params` metadata (`LayerParamMeta`) is flat descriptive UI metadata
  (`gain`, `windowSeconds` etc., plus string `options` for enum choices); nested schema objects such as oscilloscope
  `trigger` stay schema-owned and are not represented until nested metadata is added.
- Declare `data: spectralViewData` (or a custom `data.spectrum(view)` mapping) only when the layer needs folded
  spectral bands. Then `frame.spectrum` carries `ViewReadings` (`bands`/`mix`, `left`, `right`, `side`, `peaks`,
  `history`, `lookahead`, `energy`, `bandCount`, `minHz`, `maxHz`); otherwise it is `null` and no `AnalyzerView` is
  allocated. `ViewReadings.bandCount` and `bandEdges(...).length - 1` are exact per-view counts; `bandSpecCount` is
  nominal only (numeric specs return the clamped rounded count, `'discrete'` returns 0, and octave specs count a
  fixed ratio across `1..22000` Hz independent of view bounds). Folded band arrays reallocate when a pull's exact
  count differs.
- `LayerFrame` provides `spectrum`, `view`, `params`, `paint`, `transform`, `effects`, `width`, `height`, `aspect`,
  `time`, `dt`, `frame`, `layerId`, `preAnalysis`, `playhead`, `playing`, `bpm`, `signal(ref)`,
  `waveformSnapshot(options)`, `waveformRaw(options)` and `waveformWindow(options)`. `frame.effects` carries the
  normalized per-frame effects after `effects:*` reactions: `blur` `0..100`, `hue` degrees, `brightness` `-1..1`
  (default `0`) and `saturation` `0..2` (default `1`). Read `frame.signal(ref)` for named signals (for example
  `frame.signal('lfo')` instead of the removed `beatPhase` field), `frame.waveformSnapshot` for a resampled analyser
  snapshot, `frame.waveformRaw` for native-rate history and `frame.waveformWindow` for rolling/beat-aligned or
  explicit `startTime`/`endTime` windows. Reused waveform buffers must be copied if they need to outlive the update.
- `create(context)` receives `canvas`, `renderer`, `scene`, `width`, `height` and `onError(error)` (typed as
  `unknown` in core; cast in the browser layer). Keep heavy work out of `update`; the analyzer already computes the
  shared FFT and views.
- Shared render helpers are opt-in imports from `kymo`: `createViewTexture`, `createWaveTexture`,
  `createRampTexture`, `createShaderMaterial`, `createFrameUniforms`, `updateFrameUniforms`, `applyBlendMode`,
  `applyMaterialState`, `disposeObject`, and GLSL snippets `RAMP_GLSL`, `DATA_GLSL`, `LINE_GLSL`, `VERTEX_SHADER`.
  Color/gradient/palette helpers, presets and the preset registry come from `kymo` (`color`, `gradient`,
  `resolveColor`, `colorCss`, `sampleColor`, `GRADIENT_PRESETS`, `PALETTE_PRESETS`, `getGradientPreset`,
  `resolveGradientPreset`, `createDefaultPresetRegistry`, `TransGradient`, `RainbowGradient`, `EmberGradient`,
  `TransPalette`, `RainbowPalette`, `EmberPalette`, `DefaultPalette`; see `src/lib/core/presets.ts` for all preset
  exports). Pure geometry/state helpers live beside their concern
  (`src/lib/core/trigger.ts`, `src/lib/core/beat-lock.ts`, `src/lib/render/ticks.ts`, `src/lib/render/grid.ts`,
  `src/lib/render/layers/cover.ts`, `src/lib/render/layers/radial-helpers.ts`, `src/lib/render/layers/curve-smoothing.ts`,
  `src/lib/render/layers/image-fit.ts`, `src/lib/render/layers/lookahead-resample.ts`,
  `src/lib/render/layers/spatial-helpers.ts`,
  `src/lib/render/layers/level-helpers.ts`, `src/lib/render/layers/shape-helpers.ts`,
  `src/lib/render/layers/text-layout.ts`).

Dispose every geometry, texture, material and render target in `dispose()`. Do not run your own animation loop or
apply generic transform/opacity yourself; the scene rig does that. Layers render strictly in ascending effective
`orderId` order (ties by registration sequence) for every type, blend mode and effect composite (never sorted by type,
role, id or `z`); the engine forces layer materials transparent, keeps every `Group` in the rig at `renderOrder = 0`
(so three.js's derived `groupOrder` sort key stays neutral for direct layers and effect composites), and assigns leaf
`renderOrder` ranges `(index + 1) * 1000 + localOrder`, so optional per-mesh `userData.localOrder` must stay an
integer in `0..999` for in-layer submesh ordering (for example a background mesh at `0`, labels/curve at `1`, points
at `2`); values outside clamp. Definitions have no role field: a background-style layer is an ordinary layer, multiple Videos/backgrounds are
allowed, and legacy runtime `role` metadata is ignored/dropped. Imperative hosts set numeric `orderId` on
`Scene.addLayer`/`LayerHandle.setConfig` (`OrderId = number`, finite; omitted add gets the next scene-local
registration sequence from `0`, never reused after removal; invalid runtime values are ignored and reported once per
layer with its id); there is no list-permutation reorder method. `layerIds`, outlines, frame updates, effect composites,
debug 3D depth and stats all follow sorted order; hidden layers keep their place but skip rendering. Remove/re-add
appends by default or returns to an explicit numeric slot. Transform `z` and `transform:z` reactions are removed;
extra runtime `z` properties are ignored. Blend modes `normal`, `add`, `multiply` and `screen` all work on
straight-alpha materials (`multiply`/`screen` use custom blending with explicit alpha factors, never three's
premultiplied-only multiply path). In Svelte, `<Layer>`/wrappers register once per stable `(scene, type, id)` and
route descriptor/param/paint/transform recomputes through in-place `setConfig`; each also emits one inert hidden
`span.kymo-layer-anchor` whose document order among the Scene's layer components derives position `0..n-1` (first =
bottom-most) through the internal Scene-owned `LayerOrderRegistry`. Keyed component reorders update order via
`setConfig({ orderId })` without remounting; same-id type swaps keep position; wrappers inside components/snippets,
multiple/nested scenes, conditionals and out-of-order mount/unmount work by anchor order. Optional `orderId` prop on
`<Layer>` and wrappers overrides position (effective order = explicit prop else position index; mixed values sort by
`(effectiveOrderId, registrationSequence)` with overrides still occupying a position, so prefer one ownership model
per scene). Migrating from legacy ordering: remove `z` from serialized configs/presets, remove `transform:z` reactions,
keep keyed layer components in document order (top/first row = bottom-most, later rows draw above), delete any host
order sync/permutation bookkeeping and backdrop-role state; Video follows the same order rules anywhere.

## Use and customize color presets

Built-in gradients and palettes are frozen plain values plus discoverable metadata registered by stable kebab-case
id. Enumerate the registry or resolve a selection instead of hardcoding color values:

```ts
import {
	createDefaultPresetRegistry,
	getGradientPreset,
	listGradientPresets,
	resolveGradientPreset,
	resolvePalettePreset,
	resolveColor
} from 'kymo';

// Every entry has { id, kind, name, description, category, tags, provenance, gradient | palette }.
const gradients = listGradientPresets(); // readonly GradientPreset[] (also exported as GRADIENT_PRESETS)
const scientific = gradients.filter((preset) => preset.category === 'scientific');
const viridisInfo = getGradientPreset('viridis'); // GradientPreset | undefined
const viridis = resolveGradientPreset('Viridis'); // Gradient | undefined (id/name lookup)
const palette = resolvePalettePreset('brewer-set2'); // Palette | undefined

// Paint fields accept ColorInput values, not preset id strings:
const paint = { style: 'line', palette };
const ramp = viridis ? resolveColor(viridis) : undefined; // ResolvedColor with LUT
```

Lookup checks exact id, lowercase id, then case-insensitive display name; an empty or unknown query returns
`undefined`. `getGradientPreset`/`resolveGradientPreset` and `getPalettePreset`/`resolvePalettePreset` use the built-in
sets (`listGradientPresets()` returns `GRADIENT_PRESETS`, `listPalettePresets()` returns `PALETTE_PRESETS`).
`resolveColor` treats preset id strings as invalid colors and falls back as documented in
`docs/architecture.md`, while registry registration throws on empty metadata, invalid ids, duplicate ids or
display-name collisions.

The same color model reaches Svelte components: `<WaveformSeeker playedGradient={RainbowGradient}>` (or
`paint={{ palette: RainbowPalette }}`) resolves `ColorInput`/`Palette` values through the core OKLCH ramp in
`src/lib/svelte/waveform.ts` and renders solid colors or sampled gradient stops, while omitted `playedGradient`/paint
fields keep the component's `--kymo-waveform-*` CSS custom-property defaults. `bufferedMode` chooses buffered
rendering (`'waveform'` default, `'line'`, `'region'`, `'none'`); `'waveform'` derives a slightly brighter
buffered-only waveform tier from `paint.buffered`/`palette.buffered` or `paint.wave`/`palette.wave`.

For a custom registry, start from the built-ins and register additional presets or explicitly override an existing id:

```ts
import { createDefaultPresetRegistry, gradient } from 'kymo';

const presets = createDefaultPresetRegistry().registerGradient(
	{
		id: 'my-glow',
		kind: 'gradient',
		name: 'My Glow',
		description: 'Application accent gradient.',
		category: 'modern',
		tags: ['custom'],
		provenance: { origin: 'kymo', license: 'MIT' },
		gradient: gradient(['#22d3ee', '#a78bfa'])
	},
	{ override: false } // true replaces the same id in place; name collisions with another id still throw
);
```

Custom `GradientPreset`/`PalettePreset` entries need kebab-case ids, non-empty names/descriptions/categories, a string
tag array, provenance with `origin` `'kymo'` or `'third-party'`, and a non-empty gradient stop list or palette role
bundle. Preset metadata records third-party source, URL, license and modifications; exact notices are in
[CREDITS.md](../CREDITS.md).

## Add a reaction

Reactions are data; they do not require layer code. Targets are numeric engine properties (`transform:x`,
`transform:y`, `transform:width`, `transform:height`, `transform:size`, `transform:scale`, `transform:scale.x`,
`transform:scale.y`, `transform:rotation`, `transform:opacity`, `effects:blur`, `effects:hue`,
`effects:brightness`, `effects:saturation`) or dot-separated numeric leaves in a layer's resolved paint or params
(`paint:foreground.hue`, `paint:grid.opacity`, `param:gain`). Targets accept a `ReactionTarget`: either a string path
or an explicit `{ kind, property }` object (`kind`: `transform` | `effects` | `paint` | `param`). Transform length
targets preserve the field's stored unit and operate numerically in that unit (`'10%'` + add 5 -> `'15%'`; `100`
px + add 10 -> `110`; replace sets the numeric value in the current unit; derived `%` rounded to 3 decimals),
`scale`/`scale.x`/`scale.y` remain transient multipliers, free layers ignore `size`, locked-dimension layers accept
`x`/`y`/`size` and only total `scale` (ignoring `width`/`height`/`scale.x`/`scale.y` without throwing), and resolved
dimensions clamp to at least 1 CSS px. Transform blend modes are `normal`, `add`, `multiply` and `screen`; unknown
runtime values fall back to `normal`.
`effects:*` reactions combine with the layer's base effect via `mode` and are then clamped by the final effect
normalization (`blur` `0..100`, `brightness` `-1..1`, `saturation` `0..2`, `hue` finite/unbounded).

A `Reaction` binds one numeric target to an ordered `signals` array:

- `target` is required.
- `mode` (`replace` | `add` | `multiply`, default `replace`) combines the reaction's composed value with the layer's
  current base value once (reaction-level).
- `compose` (`add` | `multiply`, default `add`) folds the reaction's final per-signal mapped outputs before `mode`
  is applied (reaction-level).
- Each `signals` entry is `{ signal, input?, curve?, output?, attack?, release? }`: a typed `SignalRef` plus its
  own shaping mapping. `input` and `output` are `[number, number]` bounds pairs defaulting to `[0, 1]` (inverted
  pairs and zero input spans keep their semantics); `curve` is any `SignalCurve` defaulting to the linear preset;
  each entry keeps independent persistent follower `envelope` state, and duplicate entries are allowed and
  independent. Legacy `range`, `to`, scalar `to`, string/tuple curves, `smoothing` and `threshold` are retired
  from runtime types and evaluation. `migrateSignalMapping` converts persisted legacy curve shapes and
  `range`/`to` → `input`/`output`; `smoothing` and `threshold` are owned by hosts, never folded/converted/warned by
  Kymo. `serializeSignalMapping` writes version 2 with expanded curve points.
- `id?` and `layer?` are optional; the scene generates an id when omitted.

`SignalRef` checks built-in names and params: paramless built-ins and signals whose params are all optional
(including `energy` with optional `minHz`/`maxHz` bounds) accept shorthand strings (`'energy'`) or `{ name }`
objects with optional partial/full `params`; signals with any required param require `{ name, params }`; custom
registered signals use `customSignal('name')` from `kymo` or a declaration-merged literal name. `bandEnergy` is
removed; use `energy` with optional bounds.

In Svelte, `<Reaction>` accepts the same string or object target and supports both a `signals` array prop and child
`<Signal>` components, including mixing both in one reaction:

```svelte
<script lang="ts">
	import { getSignalCurvePreset } from 'kymo';
	const easeCurve = getSignalCurvePreset('ease')!.curve;
</script>

<RadialSpectrum paint={{ foreground: RainbowGradient }}>
	<!-- Array prop for static or data-driven entries -->
	<Reaction
		target="transform:scale"
		mode="multiply"
		signals={[
			{ signal: 'onset', output: [1, 1.12], attack: 0.005, release: 0.25, curve: easeCurve }
		]}
	/>
	<!-- Child <Signal> components -->
	<Reaction target="paint:foreground.hue" mode="add" compose="add">
		<Signal signal={{ name: 'energy', params: { minHz: 20, maxHz: 400 } }} output={[-30, 30]} />
	</Reaction>
	<!-- Mixed gate: beat pulse only while broadband energy is high; omitted output defaults to [0, 1] -->
	<Reaction
		target="transform:scale"
		mode="add"
		compose="multiply"
		signals={[{ signal: 'beat', output: [0, 0.12], attack: 0.004, release: 0.16 }]}
	>
		<Signal signal="energy" input={[0.15, 0.4]} />
	</Reaction>
	<Reaction
		target="param:gain"
		mode="multiply"
		signals={[{ signal: 'beat', output: [1, 1.18], attack: 0.004, release: 0.16 }]}
	/>
</RadialSpectrum>
```

Plain core equivalents: `scene.addReaction(layerId, { target, mode, compose, signals: [...] })` or
`handle.addReaction(...)`, both returning an unsubscribe function; `scene.removeReaction(id)` /
`handle.removeReaction(id)` remove by id:

```ts
const stop = layer.addReaction({
	target: 'transform:scale',
	mode: 'multiply',
	compose: 'add',
	signals: [
		{
			signal: 'onset',
			output: [1, 1.12],
			attack: 0.005,
			release: 0.25,
			curve: getSignalCurvePreset('ease')!.curve
		}
	]
});
const gate = layer.addReaction({
	target: 'transform:scale',
	mode: 'add',
	compose: 'multiply',
	signals: [
		{ signal: 'beat', output: [0, 0.12], attack: 0.004, release: 0.16 },
		{ signal: 'energy', input: [0.15, 0.4] }
	]
});
```

Shaping order per signal entry is finite raw signal → `input` remap/clamp → attack/release follower → `curve`
evaluation → `output` mapping. `output` is optional and defaults to `[0, 1]` (identity on the curved `0..1` value);
it is always a `[low, high]` pair (scalar `to` is retired) and maps the curved value as `low + curved * (high - low)`,
with non-finite fallbacks documented in `src/lib/core/reactions.ts`. The default is a neutral output mapping, not a
hard binary gate: for `compose: 'add'` use low outputs of `0` (the default), while for `compose: 'multiply'` use low
outputs of `1` for a pass-through gate or `0` for a gate/mute (or use the `step`/`gate` curve presets with input
bounds). `compose` folds the final mapped outputs after `output` (`add` identity `0`, `multiply` identity `1`); `mode`
then combines the composed value with the layer's base value once (`multiply` pumps relative to the configured base,
`add` offsets such as hue rotation, `replace` overwrites). Both compose operations are commutative, so signal order
only affects floating-point association.

Curves are arbitrary `SignalCurve` values (`points` with endpoint x fixed at `0`/`1` and endpoint/interior `y` free
in `0..1`, up to 64 sorted points; one geometric curvature per segment in `-1..1`; exact evaluation for
`u = (x-x0)/(x1-x0)`, `dy = y1-y0`: `p = 1/(1-|k|)` capped 10000, `q = k·sign(dy)`, `v = q >= 0 ? 1 - (1-u)^p : u^p`,
`y = y0 + dy·v`; flat segments stay `y0`, positive bends toward max endpoint height, negative toward min, `|k| -> 1`
hugs that level, clamped `0..1`; `x <= 0` returns first point y and `x >= 1` last point y).
`src/lib/core/signal-curve.ts` exports `DEFAULT_SIGNAL_CURVE`,
`SignalCurve`/point/segment/bounds types, `normalizeSignalCurve`, `evaluateSignalCurve`, `signalCurvesEqual`,
`normalizeSignalCurveBounds`, `buildSignalCurveIconPath`, `migrateSignalMapping`, `serializeSignalMapping` and
constants via `kymo`. Built-in presets live in `SIGNAL_CURVE_PRESETS`/`listSignalCurvePresets()`/
`getSignalCurvePreset(id)` from `kymo/presets` and root: migrated `linear` (exact identity), `exp` (exact `x²`),
`log` (exact `2x - x²`), `ease` (cubic ease-in-out approximation), `smoothstep` (quintic smoothstep approximation),
plus `step`, `gate` and `steep`. Presets are frozen data with deterministic `iconPath` strings; there is no active
preset matching state. For custom UI, render `<CurvePreview curve={preset.curve} />` from `kymo/svelte` in your own
insert-only preset buttons and `<CurveEditor {curve} {bounds} editableBounds editableEndpoints aspectRatio="3 / 2" onchange={...} onboundschange={...} />`
for compact plot + axis-ruler editing (editable endpoints default true, ascending bounds, vertical bounds scrub,
Shift 0.25 grid snap; see `README.md` for props, CSS hooks and accessibility). QDD owns
`smoothing`/`threshold` migration from old presets; Kymo runtime types omit those fields.

Edge and lifecycle semantics:

- An empty `signals` array (or omitted `signals`/no children in Svelte) is allowed and inert: `resolveReaction`
  returns the compose identity (`0` for `add`, `1` for `multiply`), while `Scene` registers the reaction for
  id/removal consistency but skips it during frame resolution, writing no target and mutating no state.
- Multiple reactions on one layer still apply sequentially in insertion order over the layer's base config; paint
  path overrides refresh resolved color LUTs once after all reactions for the layer.
- `Scene.addReaction`/`LayerHandle.addReaction` parse the target once and snapshot the reaction and its cloned
  signal entries at add time (copied `input`/`output` pairs and a normalised `curve` copy); later in-place mutation
  of the caller's array or entries is not observed. Each entry gets one persistent `ReactionSignalState`
  (`createReactionSignalState()`).
- In Svelte, prop `signals` entries come first in array order, followed by mounted child `<Signal>` entries in
  registration order; `<Reaction>` props are `id`, `layer`, `target`, `mode`, `compose`, optional `signals` and
  `children`. `<Signal>` accepts `signal` plus optional `input`, `curve`, `output`, `attack` and `release`, renders
  no DOM, and throws `<Signal> must be used inside <Reaction>` outside a reaction.
- Any change to reaction props, the `signals` array/entries or a child `<Signal>` entry tears down and re-adds the
  reaction, resetting all per-signal follower `envelope` state. Prop arrays and child entries are
  immutable registration snapshots: replace arrays or entries (or use `$state`) rather than mutating them. Child
  registration is deferred/coalesced until the initial set settles so no partial reaction writes targets;
  reordering mounted keyed children may preserve registration order, so use the `signals` prop or keyed remounts
  when deterministic order matters. Registration is client-side effect-driven and SSR-safe: components emit no DOM
  wrapper and SSR adds no reactions; child teardown unregisters without leaks.
- There is no `setReactable` hook: new reactive fields belong in the layer's `params`/`paint` schema or transformed
  state handled by the engine.

## Add a signal

Signals are computed once per analyzer and shared by every scene and layer. Built-ins include `energy` (optional
`{ minHz?, maxHz? }` frequency bounds in Hz), `lfo` (optional `{ rate?, shape? }` with stored cycles-per-beat `rate` and note-length labels from
`LFO_RATE_OPTIONS`), `onset`, `beat`, `bpm`,
`waveformPeak`, `stereoCorrelation`, `sideEnergy`, `width` and `balance`. `energy` without finite bounds is the
default-view overall mix RMS (`0` in silence); with finite bounds it is the band RMS in the analyzer's default signal
view (20 Hz..20 kHz clipped to Nyquist, independent of any layer `view`). A missing or non-finite bound defaults to
`20`/`20000`, reversed bounds are treated as a range between them, bounds outside the view clamp to the nearest edge
band rather than returning `0`, and full-range bounds are bit-identical to unbounded `energy`. `bandEnergy` is removed
with no alias; a custom signal named `bandEnergy` can still be registered because it no longer collides with a
built-in. `beatPhase` is also removed with no alias; `'lfo'` with default params (`rate: '1'`, `shape: 'saw-up'`)
matches its old saw ramp and layers read it through `frame.signal('lfo')` instead of a dedicated frame field.

`lfo` is tempo-synced from pre-analysis `beat.offset`/`beat.bpm` and the analyzer playhead: `cycles = ((playhead -
offset) / (60 / bpm)) * cyclesPerBeat` where `rate` is stored in cycles per beat from the ordered core table
`LFO_RATE_OPTIONS` (note lengths `1/128`..`8`, stored values `'32'`, `'16'`, `'8'`, `'4'`, `'2'`, `'1'`, `'1/2'`,
`'1/4'`, `'1/8'`, `'1/16'`, `'1/32'`, default `'1'` = a `1/4` note), phase is `cycles - floor(cycles)` in `[0, 1)`,
and every shape is unipolar `0..1`:
`saw-up` = phase (default), `saw-down` = `1 - phase`, `triangle` = `2 * phase` below `0.5` else `2 - 2 * phase`,
`square` = `1` below `0.5` else `0`, `sine` = `0.5 - 0.5 * cos(2π * phase)`, and `random` linearly interpolates a
fixed deterministic per-cycle integer hash from `value(floor(cycles))` to `value(floor(cycles) + 1)` by phase (smooth
ramp between random targets, continuous at cycle boundaries, no `Math.random` or mutable state, deterministic for
negative cycle indices across seeks/pauses/repeats). The single source of truth is `LFO_RATE_OPTIONS` (`rate` stored
cycles per beat, `label` note-length string, computed `noteLength`/`cyclesPerBeat` with
`noteLength = 1 / (4 * cyclesPerBeat)` and `cyclesPerBeat = 1 / (4 * noteLength)`); `LFO_RATES` and
`LFO_NOTE_LENGTHS` derive from it in note-length order, and validation, `lfoRateFactor`, `lfoRateLabel`,
`getLfoRateOption`, `lfoCyclesPerBeatToNoteLength` and `lfoNoteLengthToCyclesPerBeat` derive from the same table.
Old stored values (`'1/8'`..`'8'`) retain their cycles-per-beat meaning and map to labels `2`..`1/32`; new stored
values add the shorter and longer note lengths. Missing/invalid params fall back to `'1'`/`'saw-up`; when BPM is
missing or `<= 0` every shape returns `0`. Export `LFO_RATE_OPTIONS`, `LFO_RATES`, `LFO_NOTE_LENGTHS`, `LFO_SHAPES`,
`DEFAULT_LFO_RATE`, `DEFAULT_LFO_SHAPE`, the rate/label/conversion helpers and types `LfoRate`, `LfoNoteLength`,
`LfoRateOption`, `LfoShape`, `LfoSignalParams` from `kymo` for UI option lists. `lfo` accepts shorthand `'lfo'`
and `{ name: 'lfo', params: { rate?, shape? } }`; different param refs cache independently.

```ts
const unregister = analyzer.registerSignal({
	name: 'kickDrive',
	kind: 'continuous',
	compute(context) {
		return context.signal({ name: 'energy', params: { minHz: 40, maxHz: 140 } });
	}
});
```

`compute` runs once per analyzer pull with a context containing `readings`, `preAnalysis`, `playhead`, `playing`,
`dt`, `time` and `signal(ref)`. `kind` and `dependsOn` are informational metadata only and do not order evaluation;
custom signals evaluate in registration order. `context.signal(ref)` resolves an earlier custom signal's
current-frame value or a later custom signal's previous-frame value (`0` before its first evaluation). Return a
finite number. Unregister with the returned function. Future extensions such as a loudness meter plug in here rather
than analysing audio inside a layer.

`SignalRef` checks built-in names and params: paramless built-ins and signals whose params are all optional
(including `energy`, which accepts `'energy'`, `{ name: 'energy' }`, `{ name: 'energy', params: {} }`,
`{ name: 'energy', params: { minHz } }` and both bounds, and `lfo`, which accepts `'lfo'` or
`{ name: 'lfo', params: { rate?, shape? } }`) accept shorthand strings or `{ name }` objects with optional `params`;
signals with any required param require `{ name, params }`. Unknown keys inside `params` and params on paramless
signals are rejected. In reactions and layer code, reference a registered custom signal with
`customSignal('kickDrive')` from `kymo`, which returns the same runtime string. To give a custom signal a typed
literal name too, declaration-merge it into `SignalParamsMap`: all-optional or `undefined` params gain the
shorthand/optional-object forms automatically, while any required field requires `params`:

```ts
declare module 'kymo' {
	interface SignalParamsMap {
		kickDrive: undefined;
	}
}
```

Equivalent references share canonical cache keys: `signalRefKey` collapses omitted, empty and undefined-only params
to the bare name (so `'energy'`, `{ name: 'energy' }`, `{ name: 'energy', params: {} }` and
`{ name: 'energy', params: { minHz: undefined } }` share one cached value, one `SignalHandle`, trigger
previous-crossing state and a `SignalHandle.ref` that stays the first reference); non-empty params keep
`<name>:<JSON.stringify(params)>` with key order preserved (keys are not sorted).

Browser media sources follow the one-source-per-element constraint: `createMediaAnalyzer` calls
`createMediaElementSource(media)` on every invocation, closes an `AudioContext` it created itself if setup throws or
on disposal, and never closes a caller-supplied context. Reuse the analyzer or pass an existing source node to
`createAnalyzer(source)` rather than rebuilding a media analyzer for the same element.

## Cooperative pre-analysis (sync vs async)

`kymo/analysis` exposes two equivalent entry points over one shared incremental pipeline:

- `analyzeAudio(input, options?)` runs synchronously and returns `PreAnalysis`; use it in CLI tools, build scripts,
  workers or callers already off a browser/server main thread.
- `analyzeAudioAsync(input, options?)` returns a `Promise<PreAnalysis>` with the exact same value and validation
  errors. It advances the pipeline in time-sliced chunks and yields to the host event loop (default `8` ms budget,
  configurable with `yieldEveryMs`; `0` yields after every incremental unit).

Both APIs are Node-safe, browser-safe and dependency-free; `kymo/analysis` must stay free of browser globals. The
incremental generators live in `src/lib/analysis/steps.ts` (`reportStage`, `mapProgress`, `runStepsSync`) and in each
stage module (`mixToMonoSteps`, `computePeakTiersSteps`, `computeDisplayWaveformSteps`, `resampleForAnalysisSteps`,
`computeOnsetFeaturesSteps`, `detectOnsetsSteps`, `estimateBeatSteps`, `computeChromaFeaturesSteps`). Sync wrappers
drive those generators to completion, which keeps the sync and async results numerically identical; add new heavy work
as a progress-yielding generator and wrap it in `reportStage` rather than duplicating algorithms. `PreAnalysis`
carries the fixed 256-bucket display waveform envelope (`waveform`, per-bucket mono-mix RMS normalised through
`0.9 * (rms / maxRms)^0.6` with `0.9` headroom and zeros for silence) alongside the signed min/max `peaks.tiers`;
use `waveform` directly as `<WaveformSeeker peaks={preAnalysis.waveform}>` while layers needing signed extrema keep
reading `peaks.tiers`.

```ts
import { analyzeAudioAsync } from 'kymo/analysis';

const pre = await analyzeAudioAsync(
	{ sampleRate, channels },
	{
		peaksPerSecond: [16, 128],
		yieldEveryMs: 8, // default; lower for tighter interactivity, 0 for one yield per work unit
		onProgress: ({ stage, stageProgress, fraction }) => updateProgress(stage, fraction),
		signal: abortController.signal
	}
);
```

`onProgress` reports `{ stage, stageProgress, fraction }` at stage changes and before each yield, with stage order
`mix` → `peaks` → `resample` → `onsets` → `tempo` → `chroma` → `key` and a final
`{ stage: 'complete', stageProgress: 1, fraction: 1 }`. Silent input skips tonal stages (`mix` → `peaks` → `key` →
`complete`). `signal` is a standard `AbortSignal`: cancellation stops at the next checkpoint and rejects with
`signal.reason` (or an `AbortError`). A throwing `onProgress` callback rejects the analysis.

The default yield uses `globalThis.scheduler.yield()` when present (Chromium) and `setTimeout(0)` otherwise, so the
same code works in browsers, Bun and Node. Pass `yieldTo` to choose another host yield, for example
`() => new Promise<void>((resolve) => setImmediate(resolve))` on Node or an animation-frame callback in a browser.
On servers, analysis slices still execute on the calling thread: bound concurrency with a queue/semaphore, abort
superseded requests, and use `worker_threads` when you need parallel CPU. The browser demo (`src/routes/demo-audio.ts`
and the root layout) runs `analyzeAudioAsync` with `AbortController` + `onProgress`, caches per track URL, publishes
progress through `demo-player-context.ts`, and keeps the shared audio element/context wiring intact; pages render
immediately instead of awaiting pre-analysis at top level.

## Layer outlines and scene debug telemetry

Every layer type gets per-layer outline support without touching its `create()` implementation. Set
`outline?: boolean | OutlineOptions` on `Scene.addLayer`/`LayerHandle.setConfig` (`LayerConfig`/`LayerConfigPatch`),
`<Layer>` or any typed wrapper (`WrapperLayerProps`): `false`/omitted draws nothing, `true` uses defaults, and
`OutlineOptions` overrides `color?: ColorInput`, `thickness?: number`, `style?: 'solid' | 'dotted' | 'corners'`
and `resizeCursor?: boolean` (default `false`). Defaults are `style: 'solid'`, `thickness: 2` (CSS px, clamped
`1..16`), `color: '#f4f6ff'` and `resizeCursor: false`; colors resolve through core `resolveColor` and gradients
sample their midpoint as one stroke color. `resizeCursor: true` is opt-in hover feedback only (no handles or DOM):
the topmost hovered layer with that flag exposes 8 CSS px edge bands and 12 CSS px corner zones and sets the
corresponding resize cursor via `hitRegionCursor`; layers without it classify every hit as body. On updates, `undefined` leaves
the outline unchanged, `false` clears it, and an object replaces it with omitted fields using defaults (`{}` resets
to defaults). `normalizeOutline` and pure SVG geometry helpers (`outlineBoxCorners`, `outlineQuadPath`, `outlineQuadCornersPath`,
`outlineDashArray`, `buildOutlinePrimitive`, `buildOutlinePrimitives`) live in `src/lib/core/outline.ts` and are
exported from `kymo`; they build absolute-coordinate paths from projected corners with no transform attribute.

The render `Scene` exposes `getOutlines(): LayerOutlineGeometry[]` and
`subscribeOutlines(listener): () => void`; geometry comes from each visible layer's resolved transform box and
rotation (including anchors, locked size, transient scale, reactions and resize) and ignores hidden layers and layers
without an outline. `corners` are the box's projected TL/TR/BR/BL points in scene CSS pixels (flat rotated corners
when 3D is off, projected through the 3D camera at the layer's depth when on; snapshot updates on orbit/zoom/resize)
and the geometry carries the normalized `resizeCursor` flag and optional `scope` (`'layer'` default; `'scene'` for
the 3D scene bounds described below). `<Scene>`
renders the non-interactive `aria-hidden` SVG overlay (`pointer-events: none`) above the canvas and below the debug
panel in both flat and 3D, so all twelve layer types behave identically and layers never draw their own outline.
In 3D only (`Scene.view3D.enabled`; debug toggle on with panel expanded, or manual `view3d.enabled`), `getOutlines()`
appends one muted `scope: 'scene'` entry per visible layer with an active outline after all layer entries: same
source `layerId`/type/order, same `style`/`thickness`/dash treatment, axis-aligned scene-frame corners
`(0,0),(W,0),(W,H),(0,H)` in scene CSS px (`outlineSceneCorners`), scene center/size/rotation `0`, color muted by
`muteOutlineColor` (half-luminance desaturation, `SCENE_OUTLINE_ALPHA_FACTOR = 0.4` alpha) and `resizeCursor: false`.
Flat mode, hidden layers and layers without an outline emit no scene entries; layer entries stay first and unchanged.
`OutlinePrimitive`/SVG paths expose `scope` as `data-outline-scope` (`layer`/`scene`) keyed by scope + `layerId`
(shared `data-layer-id`), and `buildOutlinePrimitive(s)` accept both scopes; `outlineSceneCorners`, `muteOutlineColor`
and the mute constants export from `kymo`. The overlay stays visible in both flat and 3D (debug 3D collapse/off
removes only the scene entries). If a custom layer needs nothing extra, do not add outline handling to it.

Pointer picking and the 3D view are engine/Svelte-owned too: custom layers need no pointer or debug code. The render
`Scene` exposes `hitTest(x,y)`/`hitTestAll(x,y)` against projected visible layer boxes (topmost-first `hits`) and
`subscribeLayerPointer(listener)`; `<Scene>` forwards `onlayerpointerdown`/`move`/`up`/`enter`/`leave` callbacks in
both flat and 3D. Configure 3D with `SceneOptions.view3D`/`setView3D` or `<Scene view3d>` (`enabled` defaults off;
`angle`, `zoom`, `rotate`, `zoomControl`, `rotateButton`). `rotateButton` accepts one combo or an array of combos from
`left`/`middle`/`right` plus `shift_`/`ctrl_`/`alt_` variants (normalized array default `['left']`; matching uses the
DOM button plus exact shift/ctrl/alt set, meta ignored; e.g. `['middle', 'shift_left']`); a matching mouse press is
claimed by the camera before layer interaction.

### Layer manipulation seams

Custom layers need no manipulation code either. Pure Node-safe helpers in `src/lib/core/manipulation.ts` are exported
from `kymo` (and helpers also from `kymo/svelte`): `boxFromTransform`, `normalizeProposedBox`, `resolveProposedBox`,
`applyProposedBox`, `isLockedProposedBox`, `classifyHitRegion`/`hitRegionFromHit`, `hitRegionCursor`, `proposeMove`,
`proposeResize`, `snapProposedBox`, plus the guide-returning `proposeMoveWithGuides`, `proposeResizeWithGuides` and
`snapProposedBoxWithGuides` (plain helpers keep `ProposedBox` returns) and types `SnapGuide`, `SnapProposalResult`,
`SnapGuideAxis`, `SnapGuideTarget`, `SnapGuideSource`, constants `LAYER_INTERACTION_SLOP`, `SCENE_SNAP_TOLERANCE`,
`RESIZE_EDGE_BAND`, `RESIZE_CORNER_SIZE` and `MIN_BOX_SIZE`. `SnapGuide = { axis: 'x' | 'y'; position: number;
target: 'edgeStart' | 'center' | 'edgeEnd'; source: 'start' | 'center' | 'end' }` (`position` is the scene CSS px
target line; `source: 'center'` only for move centre-to-centre snaps) and `SnapProposalResult = { box, guides }`.
`Scene.subscribeLayerMove`/`subscribeLayerResize` and `<Scene onlayermove onlayerresize>` emit
`LayerInteractionEvent` proposals for host-managed manipulation; engines only track/capture while a matching handler is
subscribed, never mutate transforms, apply 5 CSS px slop and single-pointer capture, emit
`start`/`change`/`end`/`cancel` (pointercancel, lostpointercapture, Escape, layer removal, disposal), suppress layer
events for camera-claimed presses, and always apply soft scene start/centre/end-line snapping (~8 CSS px screen
tolerance through 3D projection, non-strict never clamps and no suspend modifier in the built-in path; call pure
`proposeMove`/`proposeResize` with `snap: false` or feed `snapProposedBox` with a custom tolerance for host-specific
control). Events carry `guides: SnapGuide[]`: `start`/`change`/`end` include the guides for that proposal (move aligns
box start/end to scene start/end plus box start/centre/end to scene centre; resize snaps dragged edges to all three
targets using the pivot rule and reports only aligned lines), `cancel` keeps the last known guides, and none is `[]`.
Resize is anchor-pivot relative: outer-column/row anchors fix the opposite edge and move `x`/`y` only when the dragged
edge is the anchor edge itself; centre-column/row anchors keep the centre fixed and mirror both edges (width/height
delta = 2 * local pointer delta, `x`/`y` unchanged); locked squares derive per-axis size candidates (double on centre
axes, single on outer), corners pick the larger candidate, perpendicular positioning follows the anchor pivot, clamp
to 1 CSS px and stay square. Free layers get `anchor`/`x`/`y`/`width`/`height` boxes; locked layers get
`anchor`/`x`/`y`/`size` with `locked: true`. Write boxes back with `applyProposedBox(transform, event.box,
event.locked)` and restore the prior transform on `cancel`; hosts own selection filtering, guide drawing, document
writes and undo.

Custom layers also need no debug code: `Scene.getStats()` returns a `SceneStats` snapshot (`FrameStats` plus
`layerCount`, CSS `width`/`height`, `pixelRatio`, drawing-buffer size, `drawCalls`, `triangles`, `geometries`,
`textures`, `renderer`). `fps`/`drawMs` are the existing wall-clock, draw-time-smoothed measurements (`fps =
1000 / drawMs`, not rAF-measured). The built-in `<Scene debug?: boolean | DebugOptions>` panel polls that snapshot at
`DEBUG_REFRESH_MS = 250` ms and renders its rows, titlebar collapse/expand toggle (`.kymo-debug-toggle` wrapping
`Debug` + caret), corner selector (rendered only while expanded, selection preserved across collapse) and collapsed
ghost strip with inline SVG only; see `README.md` for the exact row keys, state semantics, classes/data attributes
and `style`/`class`/CSS-variable styling hooks and defaults (including the more transparent glass background).

## Summary of built-in extension points

- `LayerDefinition.lockedDimensions` for square-box layers, `Anchor`/`Length` placement and pure manipulation helpers
  (`proposeMove`/`proposeResize`/`proposeMoveWithGuides`/`proposeResizeWithGuides`/`snapProposedBox`/
  `snapProposedBoxWithGuides`/hit regions/cursors, `SnapGuide` event guides) with `subscribeLayerMove`/`subscribeLayerResize`.
- `defineLayer(...)` + `LayerRegistry` (`createDefaultRegistry().register(definition)` or a custom registry) for
  layers with layer-owned params/paint/view schemas and optional spectral data requests.
- `Reaction` objects or the `<Reaction>` component (with `signals` arrays and/or child `<Signal>` components) for
  binding one or more signals to engine, paint or param numeric path targets with reaction-level `mode`/`compose`;
  arbitrary `SignalCurve` values and the `SIGNAL_CURVE_PRESETS` catalogue plus `<CurveEditor>`/`<CurvePreview>` for
  custom curve editing and icon previews.
- `Color`/`Gradient`/`Palette` data values, helper factories, frozen built-in presets and the `PresetRegistry`
  discovery/override API from `kymo` for styling.
- `analyzer.registerSignal(...)` for named signals; typed reaction refs use built-in names including `energy` with
  optional `{ minHz?, maxHz? }` bounds and `lfo` with optional `{ rate?, shape? }`, `customSignal('name')`, or
  `SignalParamsMap` declaration merging; equivalent refs share a canonical cache key, handle and trigger state.
- `Analyzer.source`/tap in `kymo` for alternate audio inputs or a future AudioWorklet/single-FFT backend.
