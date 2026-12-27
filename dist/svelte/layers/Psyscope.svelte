<script lang="ts">
	import type { Snippet } from 'svelte';
	import Layer from '../Layer.svelte';
	import type { PartialConfig, WrapperLayerProps } from '../types.js';
	import type {
		PsyscopeParams,
		PsyscopePaint,
		PsyscopeView
	} from '../../render/layers/psyscope.js';

	let {
		params = undefined,
		paint = undefined,
		view = undefined,
		children,
		...rest
	}: Omit<WrapperLayerProps, 'params' | 'paint' | 'view'> & {
		/**
		 * Partial `psyscope` layer params merged over defaults; see `PsyscopeParams`. `gain` scales all channel
		 * traces (0..3, default 1). Omitted/`undefined` uses defaults on creation and leaves the current params
		 * unchanged on updates; `{}` resets to defaults. Provided objects update the live layer in place and
		 * reactions can target `param:gain`.
		 */
		params?: PartialConfig<PsyscopeParams>;
		/**
		 * Partial psyscope paint merged over defaults; see `PsyscopePaint`. Controls `style` (`'fill'`,
		 * `'smooth'`, `'line'`, `'ghost'`), `thickness` (0.5..64, default 2), per-channel colors `left`,
		 * `right` and `mix`, beat `grid` (`show` default true, `color`, `width` 0.5..16), `subdivisions`
		 * (`color`, `width` 0.5..16), `centerLine` (`show` default true, `color`) and `palette` role fallbacks.
		 * Colors accept `ColorInput` and resolve to ramps. Omitted/`undefined` uses defaults on creation and
		 * leaves the current paint unchanged on updates; `{}` resets to defaults. Reactive objects update in
		 * place and reactions can target numeric `paint:<path>` leaves.
		 */
		paint?: PartialConfig<PsyscopePaint>;
		/**
		 * Partial psyscope view merged over defaults; see `PsyscopeView`. `beats` is the beat-locked cycle
		 * length in beats (0.25..8, default 1, so each sweep starts at a beat); `seconds` is the free-running
		 * window in seconds used when BPM is absent or a cycle exceeds waveform history (0.05..4, default 0.5);
		 * `channels` selects which `'left'`, `'right'` and `'mix'` traces to draw (default all three,
		 * deduplicated); `subdivision` adds a fixed grid (`'off'` default beat-only, `'16ths'` = 4 per beat,
		 * `'triplets'` = 3 per beat); `persist` (default true) keeps the previous cycle's trace in the
		 * not-yet-overwritten region instead of clearing ahead of the sweep. Mode/config switches reset the
		 * sweep. Omitted/`undefined` uses defaults on creation and leaves the current view unchanged on updates;
		 * `{}` resets to defaults. Provided objects update the live layer in place.
		 */
		view?: PartialConfig<PsyscopeView>;
		/**
		 * Snippet rendered inside this psyscope layer's context (no wrapper element): place `<Reaction>`
		 * children here so they target this layer by default.
		 */
		children?: Snippet;
	} = $props();
</script>

<Layer type="psyscope" {params} {paint} {view} {...rest}>{@render children?.()}</Layer>
