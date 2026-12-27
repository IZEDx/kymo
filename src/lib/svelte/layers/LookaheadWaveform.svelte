<script lang="ts">
	import type { Snippet } from 'svelte';
	import Layer from '../Layer.svelte';
	import type { PartialConfig, WrapperLayerProps } from '../types.js';
	import type {
		LookaheadParams,
		LookaheadPaint,
		LookaheadView
	} from '../../render/layers/lookahead-waveform.js';

	let {
		params = undefined,
		paint = undefined,
		view = undefined,
		children,
		...rest
	}: Omit<WrapperLayerProps, 'params' | 'paint' | 'view'> & {
		/**
		 * Partial `lookahead-waveform` layer params merged over defaults; see `LookaheadParams`. `gain` scales
		 * the peak envelope (0..3, default 1) and `playheadFraction` positions the playhead within the
		 * scrolling window from the left edge (0..1, default 0.25, clamped to 0..0.95 in the layer).
		 * Omitted/`undefined` uses defaults on creation and leaves the current params unchanged on updates; `{}`
		 * resets to defaults. Provided objects update the live layer in place and reactions can target
		 * `param:gain` or `param:playheadFraction`.
		 */
		params?: PartialConfig<LookaheadParams>;
		/**
		 * Partial lookahead-waveform paint merged over defaults; see `LookaheadPaint`. Controls waveform
		 * `style` (`'fill'`, `'line'`, `'ghost'` or `'bars'`), `thickness` (0.5..64, default 1.5), trace
		 * `color`, pre-analysis `grid`/`onsets`/`playhead` overlays (`show`, `color`, `width` 0.5..16) and
		 * `baseline` (`show`, `color`), with `palette` role fallbacks. Color inputs accept `ColorInput`.
		 * Omitted/`undefined` uses defaults on creation and leaves the current paint unchanged on updates; `{}`
		 * resets to defaults. Reactive objects update in place and reactions can target numeric leaves via
		 * `paint:<path>`.
		 */
		paint?: PartialConfig<LookaheadPaint>;
		/**
		 * Partial lookahead-waveform view merged over defaults; see `LookaheadView`. `peaks` selects the
		 * pre-analysis peak tier (`'low'` = coarsest, `'high'` or `'auto'` = finest, or a positive number for
		 * the tier whose peaks-per-second rate is nearest) and `windowBeats` sets the scrolling window length
		 * in beats (1..64, default 16; BPM comes from pre-analysis or falls back to 120). Missing peak tiers
		 * produce an empty envelope. Omitted/`undefined` uses defaults on creation and leaves the current view
		 * unchanged on updates; `{}` resets to defaults. Provided objects update the live layer in place.
		 */
		view?: PartialConfig<LookaheadView>;
		/**
		 * Snippet rendered inside this lookahead-waveform layer's context (no wrapper element): place
		 * `<Reaction>` children here so they target this layer by default.
		 */
		children?: Snippet;
	} = $props();
</script>

<Layer type="lookahead-waveform" {params} {paint} {view} {...rest}>
	{@render children?.()}
</Layer>
