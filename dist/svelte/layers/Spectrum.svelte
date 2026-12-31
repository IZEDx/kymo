<script lang="ts">
	import type { Snippet } from 'svelte';
	import Layer from '../Layer.svelte';
	import type { PartialConfig, WrapperLayerProps } from '../types.js';
	import type {
		SpectrumParams,
		SpectrumPaint,
		SpectrumView
	} from '../../render/layers/spectrum.js';

	let {
		params = undefined,
		paint = undefined,
		view = undefined,
		children,
		...rest
	}: Omit<WrapperLayerProps, 'params' | 'paint' | 'view'> & {
		/**
		 * Partial `spectrum` layer params merged over defaults; see `SpectrumParams`. `gain` scales band levels
		 * (0..3, default 1). Omitted/`undefined` uses defaults on creation and leaves the current params unchanged
		 * on updates; `{}` resets to defaults. Provided objects update the live layer in place and reactions can
		 * target `param:gain`.
		 */
		params?: PartialConfig<SpectrumParams>;
		/**
		 * Partial spectrum paint merged over defaults; see `SpectrumPaint`. Controls `style` (`'fill'`,
		 * `'line'`, `'ghost'`, `'bars'`; legacy `'smooth'` validates as `'fill'`), `thickness` (0.5..64, default 2), `foreground` ramp,
		 * optional `peaks` (`show` default false, `color`), and optional frequency/level `grid` (`show` default
		 * false, `labels`, `minor`, `color`, `labelColor`, `opacity`, `width` 0.5..4, `minorOpacity`, `dbStep`
		 * 1..60 default 6, `dbLabels` `'both'`/`'left'`/`'right'`/`'none'`) drawn in an inset plot rectangle
		 * shared with the spectrum trace; `palette` supplies role fallbacks. Color inputs accept `ColorInput`.
		 * Omitted/`undefined` uses defaults on creation and leaves the current paint unchanged on updates; `{}`
		 * resets to defaults. Reactive objects update in place and reactions can target numeric `paint:<path>`
		 * leaves.
		 */
		paint?: PartialConfig<SpectrumPaint>;
		/**
		 * Partial spectrum view merged over defaults; see `SpectrumView` (`SpectralView`). Defaults are
		 * 20-20000 Hz over 128 bands with `weighting: 'a'` and `smoothing: 0.5`; accepts `minHz`/`maxHz`,
		 * `bands` (count 1..512, `'discrete'`, or octave bands), `weighting` (`'a'`/`'b'`/`'c'`/`'d'`/`'468'`/
		 * `'none'`), `tiltDbPerOctave` (-24..24), `floorDb`/`ceilingDb`, `smoothing` (0..0.95 or
		 * `{ tauSeconds }`), `peakGravity` (0..50) and `scaling` (0..16). Omitted/`undefined` uses defaults on
		 * creation and leaves the current view unchanged on updates; `{}` resets to defaults. Provided objects
		 * re-sync the analyzer spectral view and update the live layer in place (a new analyzer view is allocated
		 * only when the normalized view key changes).
		 */
		view?: PartialConfig<SpectrumView>;
		/**
		 * Snippet rendered inside this spectrum layer's context (no wrapper element): place `<Reaction>` children
		 * here so they target this layer by default.
		 */
		children?: Snippet;
	} = $props();
</script>

<Layer type="spectrum" {params} {paint} {view} {...rest}>{@render children?.()}</Layer>
