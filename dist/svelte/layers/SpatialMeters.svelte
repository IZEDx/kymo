<script lang="ts">
	import type { Snippet } from 'svelte';
	import Layer from '../Layer.svelte';
	import type { PartialConfig, WrapperLayerProps } from '../types.js';
	import type {
		SpatialMetersParams,
		SpatialMetersPaint
	} from '../../render/layers/spatial-meters.js';

	let {
		params = undefined,
		paint = undefined,
		children,
		...rest
	}: Omit<WrapperLayerProps, 'params' | 'paint' | 'view'> & {
		/**
		 * Partial `spatial-meters` layer params merged over defaults; see `SpatialMetersParams`. Toggles the
		 * three independently stacked meters: `showCorrelation` (`stereoCorrelation` signal, -1..1),
		 * `showWidth` (`width` signal, 0..1) and `showBalance` (`balance` signal, -1..1), all default true.
		 * Visible meters share the layer box evenly top to bottom in that order; hiding all renders nothing.
		 * Omitted/`undefined` uses defaults on creation and leaves the current params unchanged on updates; `{}`
		 * resets to defaults. Provided objects update the live layer in place.
		 */
		params?: PartialConfig<SpatialMetersParams>;
		/**
		 * Partial spatial-meters paint merged over defaults; see `SpatialMetersPaint`. Controls `thickness`
		 * (1..64, default 6), `inset` (horizontal inset fraction per side, 0..0.45, default 0.12), optional
		 * `background` (`show` default false, `color`), `track` (`color`), `fill` (`color`, sampled as a ramp
		 * along the bar when given a gradient), and `labels` (`show`, `names`, `scale` all default true,
		 * `color`, `placement` `'inside'`/`'above'`/`'below'` default above, `format` `'decimal'` default or
		 * `'percent'`); `palette` supplies role fallbacks. Colors accept `ColorInput`. Omitted/`undefined` uses
		 * defaults on creation and leaves the current paint unchanged on updates; `{}` resets to defaults.
		 * Reactive objects update in place and reactions can target numeric `paint:<path>` leaves.
		 */
		paint?: PartialConfig<SpatialMetersPaint>;
		/**
		 * Snippet rendered inside this spatial-meters layer's context (no wrapper element): place `<Reaction>`
		 * children here so they target this layer by default.
		 */
		children?: Snippet;
	} = $props();
</script>

<Layer type="spatial-meters" {params} {paint} {...rest}>{@render children?.()}</Layer>
