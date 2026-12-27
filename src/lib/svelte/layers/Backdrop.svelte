<script lang="ts">
	import type { Snippet } from 'svelte';
	import Layer from '../Layer.svelte';
	import type { PartialConfig, WrapperLayerProps } from '../types.js';
	import type { BackdropParams, BackdropPaint } from '../../render/layers/backdrop.js';
	import { mergeBackdropParams } from './backdrop-params.js';

	let {
		src = undefined,
		params = undefined,
		paint = undefined,
		children,
		...rest
	}: Omit<WrapperLayerProps, 'params' | 'paint' | 'view'> & {
		/**
		 * URL of the muted, looping video rendered behind the layer as a `VideoTexture`. Empty string or a failed
		 * load shows the animated procedural fallback. Omitted/`undefined` leaves `params.src` (or the layer
		 * default `''`) untouched; an explicit string overrides `params.src`, and an explicit `''` clears it to
		 * request the procedural fallback. Changing it switches the video, disposing the previous
		 * element/texture.
		 */
		src?: string;
		/**
		 * Partial `backdrop` layer params merged over defaults and validated in place; see `BackdropParams`.
		 * Controls `ripple` displacement/tint shimmer (0..2, default 0.5), animation `speed` (0..4, default 1)
		 * and `strength` scaling of ripple displacement/tint (0..2, default 1), plus the video `src` URL (empty
		 * string or failed load uses the procedural fallback). Omitted/`undefined` uses defaults on creation and
		 * leaves the current params unchanged on updates; `{}` resets to defaults. The wrapper `src` prop
		 * overrides `params.src` only when explicitly provided (including explicit `''`). Numeric leaves can be
		 * targeted by reactions with `param:<path>` and changes update the live layer without recreating it.
		 * The backdrop layer always sorts below data layers and a scene keeps only one backdrop, so adding
		 * another removes the existing one.
		 */
		params?: PartialConfig<BackdropParams>;
		/**
		 * Partial backdrop paint merged over defaults; see `BackdropPaint`. `gradient` colors the animated
		 * procedural fallback, `tint` adds ripple-locked shading over either source, and `palette` supplies
		 * role fallbacks. Color fields accept `ColorInput` and resolve to OKLCh ramps. Omitted/`undefined` uses
		 * defaults on creation and leaves the current paint unchanged on updates; a provided object updates the
		 * live layer in place, and `{}` resets to defaults. Reactions can target numeric resolved leaves with
		 * `paint:<path>`.
		 */
		paint?: PartialConfig<BackdropPaint>;
		/**
		 * Snippet rendered inside this backdrop layer's context (no wrapper element): place `<Reaction>`
		 * children here so they target the backdrop by default.
		 */
		children?: Snippet;
	} = $props();
</script>

<Layer type="backdrop" params={mergeBackdropParams(params, src)} {paint} {...rest}>
	{@render children?.()}
</Layer>
