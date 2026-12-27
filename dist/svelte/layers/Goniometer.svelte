<script lang="ts">
	import type { Snippet } from 'svelte';
	import Layer from '../Layer.svelte';
	import type { PartialConfig, WrapperLayerProps } from '../types.js';
	import type {
		GoniometerParams,
		GoniometerPaint,
		GoniometerView
	} from '../../render/layers/goniometer.js';

	let {
		params = undefined,
		paint = undefined,
		view = undefined,
		children,
		...rest
	}: Omit<WrapperLayerProps, 'params' | 'paint' | 'view'> & {
		/**
		 * Partial `goniometer` layer params merged over defaults; see `GoniometerParams`. `radius` sets the
		 * stereo plot radius as a fraction of half the shorter layer-box dimension (0.05..1.5, default 0.82;
		 * shader clamps to at least 0.05). Omitted/`undefined` uses defaults on creation and leaves the current
		 * params unchanged on updates; `{}` resets to defaults. Provided objects update the live layer in place
		 * and reactions can target `param:radius`.
		 */
		params?: PartialConfig<GoniometerParams>;
		/**
		 * Partial goniometer paint merged over defaults; see `GoniometerPaint`. Selects `style` (`'points'`,
		 * `'curve'` or `'both'`), point-cloud appearance (`points.color/size/gain/opacity`, with size 1..16,
		 * gain 0..4, opacity 0..1), curve color/opacity, and optional reference `ring`, `axes` and `diagonals`
		 * (`show`, `color`, `thickness` 0.5..16); `palette` supplies role fallbacks. Color inputs accept
		 * `ColorInput` and resolve to ramps. Omitted/`undefined` uses defaults on creation and leaves the
		 * current paint unchanged on updates; `{}` resets to defaults. Reactive objects update in place and
		 * reactions can target numeric resolved leaves with `paint:<path>`.
		 */
		paint?: PartialConfig<GoniometerPaint>;
		/**
		 * Partial goniometer view merged over defaults; see `GoniometerView`. `windowSeconds` is the
		 * left/right waveform window in seconds (0.005..2, default 0.035) and `points` is the plotted sample
		 * count (32..2048, default 512, rounded). Omitted/`undefined` uses defaults on creation and leaves the
		 * current view unchanged on updates; `{}` resets to defaults. Provided objects update the live layer in
		 * place.
		 */
		view?: PartialConfig<GoniometerView>;
		/**
		 * Snippet rendered inside this goniometer layer's context (no wrapper element): place `<Reaction>`
		 * children here so they target this layer by default.
		 */
		children?: Snippet;
	} = $props();
</script>

<Layer type="goniometer" {params} {paint} {view} {...rest}>{@render children?.()}</Layer>
