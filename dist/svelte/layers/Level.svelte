<script lang="ts">
	import type { Snippet } from 'svelte';
	import Layer from '../Layer.svelte';
	import type { PartialConfig, WrapperLayerProps } from '../types.js';
	import type { LevelParams, LevelPaint } from '../../render/layers/level.js';

	let {
		params = undefined,
		paint = undefined,
		children,
		...rest
	}: Omit<WrapperLayerProps, 'params' | 'paint' | 'view'> & {
		/**
		 * Partial `level` layer params merged over defaults; see `LevelParams`. `gain` scales the `energy` signal
		 * (0..4, default 1), `minHz`/`maxHz` bound the signal's frequency range in Hz (0..20000, defaults 20/20000;
		 * reversed bounds act as a range between them), and `smoothing` is the exponential visual follower time
		 * constant in seconds (0..2, default 0.08; 0 disables smoothing after the first frame). Omitted/`undefined`
		 * uses defaults on creation and leaves the current params unchanged on updates; `{}` resets to defaults.
		 * Provided objects update the live layer in place and reactions can target numeric `param:<path>` leaves.
		 */
		params?: PartialConfig<LevelParams>;
		/**
		 * Partial `level` paint merged over defaults; see `LevelPaint`. `orientation` selects `'horizontal'`
		 * (left-to-right, default) or `'vertical'` (bottom-to-top) fill; `fill` colors the meter (gradient sampled
		 * along the fill axis by position across the box); `track` controls the optional full-box unfilled lane
		 * (`show` default true, `color`); `palette` supplies role fallbacks. Colors accept `ColorInput`. Omitted/
		 * `undefined` uses defaults on creation and leaves the current paint unchanged on updates; `{}` resets to
		 * defaults. Reactive objects update in place and reactions can target numeric `paint:<path>` leaves.
		 */
		paint?: PartialConfig<LevelPaint>;
		/**
		 * Snippet rendered inside this level layer's context (no wrapper element): place `<Reaction>` children
		 * here so they target this layer by default.
		 */
		children?: Snippet;
	} = $props();
</script>

<Layer type="level" {params} {paint} {...rest}>{@render children?.()}</Layer>
