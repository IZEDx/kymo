<script lang="ts">
	import type { Snippet } from 'svelte';
	import Layer from '../Layer.svelte';
	import type { PartialConfig, WrapperLayerProps } from '../types.js';
	import type {
		OscilloscopeParams,
		OscilloscopePaint,
		OscilloscopeView
	} from '../../render/layers/oscilloscope.js';

	let {
		params = undefined,
		paint = undefined,
		view = undefined,
		children,
		...rest
	}: Omit<WrapperLayerProps, 'params' | 'paint' | 'view'> & {
		/**
		 * Partial `oscilloscope` layer params merged over defaults; see `OscilloscopeParams`. `gain` scales the
		 * trace (0..3, default 1), `windowSeconds` sets the raw time-domain display window in seconds when
		 * triggered (0.01..1, default 0.1), and `trigger` configures zero-crossing lock: `direction` (`'rising'`
		 * default, `'falling'` or `'off'` for a free-running latest snapshot), `position` 0..1 (default 0 = left
		 * edge), `level` -1..1 (default 0), `hysteresis` 0..0.5 (default 0.02) and `noiseGate` 0..1 (default
		 * 0.01). When triggered it searches available raw history (plus 0.5 s search margin) for the latest
		 * qualifying crossing aligned to `position`, falling back to a centred raw window when none qualifies.
		 * Omitted/`undefined` uses defaults on creation and leaves the current params unchanged on updates; `{}`
		 * resets to defaults. Provided objects update the live layer in place.
		 */
		params?: PartialConfig<OscilloscopeParams>;
		/**
		 * Partial oscilloscope paint merged over defaults; see `OscilloscopePaint`. Controls `style` (`'fill'`,
		 * `'line'`, `'ghost'`; legacy `'smooth'` validates as `'line'`), `thickness` (0.5..64, default 2), trace `color`, optional
		 * `zeroLine` (`show` default true, `color`) and `palette` role fallbacks. Color inputs accept
		 * `ColorInput`. Omitted/`undefined` uses defaults on creation and leaves the current paint unchanged on
		 * updates; `{}` resets to defaults. Reactive objects update in place and reactions can target numeric
		 * leaves via `paint:<path>`.
		 */
		paint?: PartialConfig<OscilloscopePaint>;
		/**
		 * Partial oscilloscope view merged over defaults; see `OscilloscopeView`. `channel` selects the source
		 * channel (`'mix'` default, `'left'`, `'right'`, `'mid'` or `'side'`) and `points` sets the resampled
		 * trace point count (32..4096, default 1024, rounded). Omitted/`undefined` uses defaults on creation and
		 * leaves the current view unchanged on updates; `{}` resets to defaults. Provided objects update the live
		 * layer in place.
		 */
		view?: PartialConfig<OscilloscopeView>;
		/**
		 * Snippet rendered inside this oscilloscope layer's context (no wrapper element): place `<Reaction>`
		 * children here so they target this layer by default.
		 */
		children?: Snippet;
	} = $props();
</script>

<Layer type="oscilloscope" {params} {paint} {view} {...rest}>{@render children?.()}</Layer>
