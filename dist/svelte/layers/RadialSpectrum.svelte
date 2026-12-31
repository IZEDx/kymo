<script lang="ts">
	import type { Snippet } from 'svelte';
	import Layer from '../Layer.svelte';
	import type { PartialConfig, WrapperLayerProps } from '../types.js';
	import type { RadialParams, RadialPaint, RadialView } from '../../render/layers/radial.js';

	let {
		params = undefined,
		paint = undefined,
		view = undefined,
		children,
		...rest
	}: Omit<WrapperLayerProps, 'params' | 'paint' | 'view'> & {
		/**
		 * Partial `radial-spectrum` layer params merged over defaults; see `RadialParams`. `radius` sets the
		 * base circle radius as a fraction of half the shorter layer dimension (0.08..0.46, default 0.32),
		 * `gain` scales radial band reach (0..3, default 1), `mirror` flips the angular band mapping around the
		 * circle (default true), and `cover` is an optional cover-image URL (relative, absolute, `data:` or
		 * `blob:`). A cover image loads asynchronously, is centre-cropped with aspect-preserving cover fit into
		 * the inner disc, disposes stale textures on URL change/disposal, reports load failures through the
		 * layer error path, and leaves the centre transparent when omitted/empty. Omitted/`undefined` params use
		 * defaults on creation and leave the current params unchanged on updates; `{}` resets to defaults.
		 * Provided objects update the live layer in place.
		 */
		params?: PartialConfig<RadialParams>;
		/**
		 * Partial radial-spectrum paint merged over defaults; see `RadialPaint`. Controls `style` (`'fill'`,
		 * `'line'`, `'ghost'`, `'bars'`; legacy `'smooth'` validates as `'fill'` and legacy `arrangement` is
		 * ignored), `thickness` (0.5..64, default 4; curve stroke width and radial bar stroke width capped to keep
		 * each bar slot's 18% gap), `foreground` for both channels, optional `left`/`right` channel colors (falling
		 * back to foreground when omitted), `restingRing` (`show` default true, `color` drawing a faint reference
		 * ring at the base radius in curve modes so silence still reads as a circle) and `palette` role fallbacks. Colors accept
		 * `ColorInput` and resolve to ramps. Omitted/`undefined` uses defaults on creation and leaves the current
		 * paint unchanged on updates; `{}` resets to defaults. Reactive objects update in place and reactions can
		 * target numeric `paint:<path>` leaves.
		 */
		paint?: PartialConfig<RadialPaint>;
		/**
		 * Partial radial-spectrum view merged over defaults; see `RadialView` (`SpectralView`). Defaults are
		 * 20-1500 Hz over 96 bands; accepts spectral fields such as `minHz`/`maxHz`, `bands` (count 1..512,
		 * `'discrete'`, or octave bands), `weighting`, `tiltDbPerOctave`, `floorDb`/`ceilingDb`, `smoothing`
		 * (0..0.95 or `{ tauSeconds }`), `peakGravity` and `scaling`. Omitted/`undefined` uses defaults on
		 * creation and leaves the current view unchanged on updates; `{}` resets to defaults. Provided objects
		 * re-sync the analyzer spectral view and update the live layer in place (a new analyzer view is allocated
		 * only when the normalized view key changes).
		 */
		view?: PartialConfig<RadialView>;
		/**
		 * Snippet rendered inside this radial-spectrum layer's context (no wrapper element): place `<Reaction>`
		 * children here so they target this layer by default.
		 */
		children?: Snippet;
	} = $props();
</script>

<Layer type="radial-spectrum" {params} {paint} {view} {...rest}>{@render children?.()}</Layer>
