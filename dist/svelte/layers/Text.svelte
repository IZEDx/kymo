<script lang="ts">
	import type { Snippet } from 'svelte';
	import Layer from '../Layer.svelte';
	import type { PartialConfig, WrapperLayerProps } from '../types.js';
	import type { TextPaint, TextParams } from '../../render/layers/text.js';
	import { mergeTextParams } from './text-params.js';

	let {
		text = undefined,
		params = undefined,
		paint = undefined,
		children,
		...rest
	}: Omit<WrapperLayerProps, 'params' | 'paint' | 'view'> & {
		/**
		 * Convenience content prop overriding `params.text` only when explicitly provided (including `''` to clear
		 * the text to its placeholder or hide the layer). Omitted/`undefined` leaves `params.text` (or the default
		 * `''`) untouched. Updates the live text without recreating the layer.
		 */
		text?: string;
		/**
		 * Partial `text` layer params merged over defaults and validated in place; see `TextParams`. Controls
		 * `text` (default `''`), `placeholder` fallback (default `'Text'`), `fontFamily` (default system sans stack),
		 * `fontSize` (4..512 px, default 48), `fontWeight` (100..900, default 600), `lineHeight` multiplier
		 * (0.5..4, default 1.2), `letterSpacing` (-20..100 px, default 0), `maxWidth` wrapping fraction (0.05..1,
		 * default 0.9), horizontal `align` (`'left'`/`'center'`/`'right'`, default `'center'`) and `verticalAlign`
		 * (`'top'`/`'middle'`/`'bottom'`, default `'middle'`). Omitted/`undefined` uses defaults on creation and
		 * leaves the current params unchanged on updates; `{}` resets to defaults. The wrapper `text` prop overrides
		 * `params.text` only when explicitly provided. Numeric leaves can be targeted by reactions with
		 * `param:<path>` and changes update the live layer without recreating it.
		 */
		params?: PartialConfig<TextParams>;
		/**
		 * Partial text paint merged over defaults; see `TextPaint`. `foreground` accepts `ColorInput` (solid or
		 * gradient sampled left-to-right; default near-white `#f4f6ff`), `opacity` (0..1 glyph multiplier, default
		 * 1) multiplies the foreground alpha and transform opacity, and `palette` supplies role fallbacks
		 * (`foreground`, `text`, `accent`). Omitted/`undefined` uses defaults on creation and leaves the current
		 * paint unchanged on updates; `{}` resets to defaults. Reactions can target numeric leaves with `paint:<path>`.
		 */
		paint?: PartialConfig<TextPaint>;
		/**
		 * Snippet rendered inside this text layer's context (no wrapper element): place `<Reaction>` children here
		 * so they target this layer by default.
		 */
		children?: Snippet;
	} = $props();
</script>

<Layer type="text" params={mergeTextParams(params, text)} {paint} {...rest}>
	{@render children?.()}
</Layer>
