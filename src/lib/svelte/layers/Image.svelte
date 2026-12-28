<script lang="ts">
	import type { Snippet } from 'svelte';
	import Layer from '../Layer.svelte';
	import type { PartialConfig, WrapperLayerProps } from '../types.js';
	import type { ImageParams, ImagePaint } from '../../render/layers/image.js';
	import { mergeImageParams } from './image-params.js';

	let {
		src = undefined,
		params = undefined,
		paint = undefined,
		children,
		...rest
	}: Omit<WrapperLayerProps, 'params' | 'paint' | 'view'> & {
		/**
		 * URL of the image rendered by this layer (relative, absolute, `http(s):`, `data:` or `blob:`). Empty string
		 * renders nothing (transparent, or just configured border/shadow) and load failures fall back to empty while
		 * reporting through the scene error path. Omitted/`undefined` leaves `params.src` (or the layer default `''`)
		 * untouched; an explicit string overrides `params.src`, and an explicit `''` clears it. Changing it cancels
		 * stale loads, disposes the old texture and detaches the old image. The layer never revokes `blob:` URLs;
		 * applications own and revoke their object URLs.
		 */
		src?: string;
		/**
		 * Partial `image` layer params merged over defaults and validated in place; see `ImageParams`. Controls
		 * `fit` (`'cover'` default, `'contain'`, `'fill'`, `'none'`), corner `radius` in CSS pixels (0..512, default
		 * 0), content `opacity` (0..1, default 1), `borderWidth` (0..100 px, default 0), `shadowBlur` (0..100 px,
		 * default 0), `shadowOffsetX`/`shadowOffsetY` (-100..100 px, default 0; positive Y is down like CSS) and the
		 * `src` URL. Omitted/`undefined` uses defaults on creation and leaves the current params unchanged on
		 * updates; `{}` resets to defaults. Provided objects update the live layer in place; the wrapper `src` prop
		 * overrides `params.src` only when explicitly provided (including explicit `''`). Numeric leaves can be
		 * targeted by reactions with `param:<path>`.
		 */
		params?: PartialConfig<ImageParams>;
		/**
		 * Partial image paint merged over defaults; see `ImagePaint`. `borderColor` styles the optional border
		 * (default white) and `shadowColor` the optional drop shadow (default black at 60% opacity); `palette`
		 * supplies role fallbacks (`borderColor` ← `border`/`foreground`, `shadowColor` ← `shadow`). Color fields
		 * accept `ColorInput` and resolve to flat OKLCh ramps. Omitted/`undefined` uses defaults on creation and
		 * leaves the current paint unchanged on updates; a provided object updates the live layer in place, and `{}`
		 * resets to defaults. Reactions can target numeric resolved leaves with `paint:<path>`.
		 */
		paint?: PartialConfig<ImagePaint>;
		/**
		 * Snippet rendered inside this image layer's context (no wrapper element): place `<Reaction>` children here
		 * so they target the image layer by default.
		 */
		children?: Snippet;
	} = $props();
</script>

<Layer type="image" params={mergeImageParams(params, src)} {paint} {...rest}>
	{@render children?.()}
</Layer>
