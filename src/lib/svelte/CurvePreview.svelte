<script lang="ts">
	import { SIGNAL_CURVE_ICON_VIEWBOX, buildSignalCurveIconPath } from '../core/signal-curve.js';
	import type { CurvePreviewProps } from './types.js';

	let {
		curve,
		size = 24,
		color = 'currentColor',
		strokeWidth = 2,
		absoluteStrokeWidth = false,
		class: className = undefined,
		style = undefined,
		...rest
	}: CurvePreviewProps = $props();

	const path = $derived(buildSignalCurveIconPath(curve));

	function resolveSizePx(value: number | string): number | null {
		if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? value : null;
		if (typeof value === 'string' && value.trim().length > 0) {
			const parsed = Number(value);
			return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
		}
		return null;
	}

	const effectiveStrokeWidth = $derived.by(() => {
		if (!absoluteStrokeWidth) return strokeWidth;
		const sizePx = resolveSizePx(size);
		if (sizePx === null) return strokeWidth;
		const base =
			typeof strokeWidth === 'number'
				? strokeWidth
				: typeof strokeWidth === 'string' && strokeWidth.trim().length > 0
					? Number(strokeWidth)
					: Number.NaN;
		if (!Number.isFinite(base)) return strokeWidth;
		return (base * 24) / sizePx;
	});

	const hasAccessibilityProp = $derived(
		rest['aria-label'] !== undefined ||
			rest['aria-labelledby'] !== undefined ||
			rest.role !== undefined
	);
	const ariaHidden = $derived.by((): boolean | 'true' | 'false' | undefined => {
		const explicit = rest['aria-hidden'] as boolean | 'true' | 'false' | undefined;
		if (explicit !== undefined) return explicit;
		return hasAccessibilityProp ? undefined : 'true';
	});
	const rootClass = $derived(['kymo-curve-preview', className]);
</script>

<svg
	{...rest}
	xmlns="http://www.w3.org/2000/svg"
	width={size}
	height={size}
	viewBox={SIGNAL_CURVE_ICON_VIEWBOX}
	fill="none"
	stroke={color}
	stroke-width={effectiveStrokeWidth}
	stroke-linecap="round"
	stroke-linejoin="round"
	class={rootClass}
	{style}
	aria-hidden={ariaHidden}
>
	<path d={path} />
</svg>
