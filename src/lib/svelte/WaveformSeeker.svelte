<script lang="ts">
	import type { ColorInput } from '../core/paint.js';
	import type { WaveformBufferedMode, WaveformSeekerPaint } from './types.js';
	import {
		brightenWaveformPaint,
		buildWaveformPath,
		fractionAtClientX,
		fractionAtTime,
		formatWaveformTime,
		isSeekDue,
		normalizeWaveformPeaks,
		resolveWaveformBufferedMode,
		resolveWaveformBufferedPresentation,
		resolveWaveformPaint,
		resolveWaveformPaintInput,
		seekTargetForKey,
		timeAtFraction,
		type ResolvedWaveformPaint
	} from './waveform.js';

	type ComponentProps = {
		/**
		 * Normalized waveform peak amplitudes (usually `0..1`; absolute values are used). Omitted, `null` or empty
		 * renders a plain seek bar instead of a waveform silhouette. Lists longer than the internal sample budget are
		 * bucketed by loudest value so drawing cost stays bounded.
		 */
		peaks?: readonly number[] | null;
		/** Total media duration in seconds. Values `<= 0` or non-finite make the seeker disabled and non-interactive. */
		duration?: number;
		/** Current playback position in seconds, clamped to `0..duration` and otherwise treated as `0` when non-finite. */
		position?: number;
		/**
		 * Buffered media position in seconds, clamped to `0..duration`; non-finite values are ignored. Rendered
		 * according to `bufferedMode` (default `'waveform'`: slightly brighter buffered-only waveform tier; `'line'`:
		 * thin marker at the buffered position; `'region'`: full-height shaded band; `'none'`: no indication).
		 */
		buffered?: number;
		/**
		 * How the buffered zone renders. Defaults to `'waveform'` (no band; splits the waveform into muted,
		 * slightly brighter buffered-only and played tiers, with a brightened fallback-bar segment when peaks are
		 * absent). `'line'` draws a thin ~2px vertical marker at the buffered position (hidden at `0`, right edge at
		 * fully buffered); `'region'` shows the full-height shaded band; `'none'` renders no buffered indication at
		 * all. Reactive; invalid runtime values fall back to `'waveform'`.
		 */
		bufferedMode?: WaveformBufferedMode;
		/** Force the seeker into its disabled, non-focusable state even when a duration is available. */
		disabled?: boolean;
		/** Accessible name for the `role="slider"` element. Defaults to `'Audio waveform position'`. */
		label?: string;
		/**
		 * Called with the target time in seconds when the user clicks or drags the seeker or uses its keyboard
		 * controls. Pointer drags are throttled while moving and always emit a final seek on release; keyboard seeks
		 * emit immediately. Required so the seeker stays controlled by the caller's playback state.
		 */
		onseek: (seconds: number) => void;
		/**
		 * Optional played-waveform and fallback-bar progress color or gradient (`ColorInput = string | Color |
		 * Gradient`). Gradients resolve through Kymo's OKLCh ramp honouring stop `at` positions, `hue` and `opacity`,
		 * rendering an SVG `<linearGradient>` for waveform paths (clipped to the active fraction) and a CSS
		 * `linear-gradient` for the fallback bar, mapped left-to-right across the full seeker width. Omitted (or
		 * invalid) falls back to `paint.played` when supplied, otherwise the existing `--kymo-waveform-played` CSS
		 * custom property default (solid colour) stays active. Takes precedence over `paint.played`.
		 */
		playedGradient?: ColorInput;
		/**
		 * Optional color and gradient paint for the waveform and fallback bar regions; see `WaveformSeekerPaint`.
		 * Fields accept `ColorInput` (`string | Color | Gradient`) and resolve through Kymo's OKLCh ramp. Gradients
		 * map left-to-right across the full seeker width and clip to the played/buffered fraction. Omitted fields and
		 * an omitted `paint` prop keep the existing `--kymo-waveform-*` CSS custom property defaults (`wave` ←
		 * `--kymo-waveform-wave`, `played` ← `--kymo-waveform-played`, `buffered` ← `--kymo-waveform-buffered`,
		 * `track` ← `--kymo-waveform-track`, and the bright `'waveform'` tier ← `--kymo-waveform-buffered-wave`) so
		 * solid-color theming stays backward compatible. Optional `palette` supplies role fallbacks (`played` ←
		 * `played`/`foreground`/`accent`, `track` ← `track`/`background`, `wave` ← `wave`, `buffered` ← `buffered`).
		 * An empty object `{}` uses the CSS-variable defaults.
		 */
		paint?: WaveformSeekerPaint;
		/** Additional CSS class appended to the root `.kymo-waveform-seeker` element. */
		class?: string;
		/**
		 * Inline CSS style applied to the root element, useful for overriding theme custom properties such as
		 * `--kymo-waveform-played`, `--kymo-waveform-wave`, `--kymo-waveform-buffered` or `--kymo-waveform-head`.
		 */
		style?: string;
	};

	let {
		peaks = null,
		duration = 0,
		position = 0,
		buffered = 0,
		bufferedMode = 'waveform',
		disabled = false,
		label = 'Audio waveform position',
		onseek,
		playedGradient = undefined,
		paint = undefined,
		class: className = '',
		style = ''
	}: ComponentProps = $props();

	const clipId = $props.id();
	const waveGradientId = `${clipId}-wave-gradient`;
	const playedGradientId = `${clipId}-played-gradient`;
	const bufferedClipId = `${clipId}-buffered-clip`;
	const bufferedWaveGradientId = `${clipId}-buffered-wave-gradient`;
	let root = $state<HTMLElement | null>(null);
	let dragging = $state(false);
	let dragFraction = $state(0);
	let hoverFraction = $state<number | null>(null);
	let lastSeekAt = 0;

	const samples = $derived(normalizeWaveformPeaks(peaks));
	const path = $derived(buildWaveformPath(samples));
	const safeDuration = $derived(Number.isFinite(duration) && duration > 0 ? duration : 0);
	const safePosition = $derived(
		Number.isFinite(position) ? Math.min(safeDuration, Math.max(0, position)) : 0
	);
	const safeBuffered = $derived(
		Number.isFinite(buffered) ? Math.min(safeDuration, Math.max(0, buffered)) : 0
	);
	const canSeek = $derived(!disabled && safeDuration > 0);
	const activeFraction = $derived(
		dragging ? dragFraction : fractionAtTime(safePosition, safeDuration)
	);
	const activeTime = $derived(
		dragging ? timeAtFraction(dragFraction, safeDuration) : safePosition
	);
	const bufferedFraction = $derived(fractionAtTime(safeBuffered, safeDuration));
	const bufferedModeValue = $derived(resolveWaveformBufferedMode(bufferedMode));
	const bufferedPresentation = $derived(
		resolveWaveformBufferedPresentation(bufferedModeValue, activeFraction, bufferedFraction)
	);
	const hoverTime = $derived(
		hoverFraction === null ? null : timeAtFraction(hoverFraction, safeDuration)
	);
	const activeTimeText = $derived(formatWaveformTime(activeTime));
	const durationText = $derived(formatWaveformTime(safeDuration));

	const waveInput = $derived(resolveWaveformPaintInput(paint, 'wave'));
	const playedInput = $derived(resolveWaveformPaintInput(paint, 'played', playedGradient));
	const bufferedInput = $derived(resolveWaveformPaintInput(paint, 'buffered'));
	const trackInput = $derived(resolveWaveformPaintInput(paint, 'track'));
	const wavePaint = $derived(waveInput === undefined ? null : resolveWaveformPaint(waveInput));
	const playedPaint = $derived(
		playedInput === undefined ? null : resolveWaveformPaint(playedInput)
	);
	const bufferedPaint = $derived(
		bufferedInput === undefined ? null : resolveWaveformPaint(bufferedInput)
	);
	const bufferedWavePaint = $derived(
		bufferedPaint !== null
			? brightenWaveformPaint(bufferedPaint)
			: wavePaint !== null
				? brightenWaveformPaint(wavePaint)
				: null
	);
	const trackPaint = $derived(trackInput === undefined ? null : resolveWaveformPaint(trackInput));
	const waveFillStyle = $derived(
		wavePaint === null
			? undefined
			: `fill: ${wavePaint.gradient ? `url(#${waveGradientId})` : wavePaint.css}`
	);
	const playedFillStyle = $derived(
		playedPaint === null
			? undefined
			: `fill: ${playedPaint.gradient ? `url(#${playedGradientId})` : playedPaint.css}`
	);
	const bufferedWaveFillStyle = $derived(
		bufferedWavePaint === null
			? undefined
			: `fill: ${bufferedWavePaint.gradient ? `url(#${bufferedWaveGradientId})` : bufferedWavePaint.css}`
	);
	const bufferedSegmentStart = $derived((bufferedPresentation.waveSegment?.start ?? 0) * 100);
	const bufferedSegmentWidth = $derived((bufferedPresentation.waveSegment?.width ?? 0) * 100);
	const trackStyle = $derived(
		trackPaint === null ? undefined : `background: ${trackPaint.background}`
	);

	function regionStyle(fraction: number, resolved: ResolvedWaveformPaint | null): string {
		const width = `${fraction * 100}%`;
		if (resolved === null) return `width: ${width}`;
		if (!resolved.gradient || fraction <= 0) {
			return `width: ${width}; background: ${resolved.background}`;
		}
		const span = 100 / fraction;
		return `width: ${width}; background: ${resolved.background}; background-size: ${span}% 100%; background-repeat: no-repeat`;
	}

	function lineStyle(fraction: number, resolved: ResolvedWaveformPaint | null): string {
		const left = `left: ${fraction * 100}%`;
		if (resolved === null) return left;
		return `${left}; background: ${resolved.background}`;
	}

	function fractionFromPointer(event: PointerEvent): number {
		const rect = root?.getBoundingClientRect();
		return rect ? fractionAtClientX(event.clientX, rect) : 0;
	}

	function seekToFraction(fraction: number): void {
		lastSeekAt = performance.now();
		onseek(timeAtFraction(fraction, safeDuration));
	}

	function handlePointerDown(event: PointerEvent): void {
		if (!canSeek || (event.pointerType === 'mouse' && event.button !== 0)) return;
		event.preventDefault();
		root?.focus({ preventScroll: true });
		try {
			root?.setPointerCapture(event.pointerId);
		} catch {
			// Pointer capture is unavailable for synthetic or already-released pointers; dragging still works.
		}
		const fraction = fractionFromPointer(event);
		dragging = true;
		dragFraction = fraction;
		hoverFraction = fraction;
		seekToFraction(fraction);
	}

	function handlePointerMove(event: PointerEvent): void {
		if (!canSeek) return;
		const fraction = fractionFromPointer(event);
		hoverFraction = fraction;
		if (!dragging) return;
		dragFraction = fraction;
		if (isSeekDue(lastSeekAt, performance.now())) seekToFraction(fraction);
	}

	function handlePointerUp(event: PointerEvent): void {
		if (!dragging) return;
		try {
			if (root?.hasPointerCapture(event.pointerId))
				root.releasePointerCapture(event.pointerId);
		} catch {
			// Ignore synthetic pointer events without a captured pointer.
		}
		const fraction = fractionFromPointer(event);
		dragFraction = fraction;
		dragging = false;
		seekToFraction(fraction);
	}

	function handlePointerCancel(event: PointerEvent): void {
		if (!dragging) return;
		try {
			if (root?.hasPointerCapture(event.pointerId))
				root.releasePointerCapture(event.pointerId);
		} catch {
			// Ignore synthetic pointer events without a captured pointer.
		}
		dragging = false;
	}

	function handlePointerLeave(): void {
		if (!dragging) hoverFraction = null;
	}

	function handleKeyDown(event: KeyboardEvent): void {
		if (!canSeek) return;
		const target = seekTargetForKey(event.key, safePosition, safeDuration, event.shiftKey);
		if (target === null) return;
		event.preventDefault();
		lastSeekAt = performance.now();
		onseek(target);
	}
</script>

<div class="kymo-waveform-seeker {className}" {style}>
	<div
		bind:this={root}
		class="kymo-waveform-track"
		role="slider"
		tabindex={canSeek ? 0 : -1}
		aria-label={label}
		aria-orientation="horizontal"
		aria-valuemin={0}
		aria-valuemax={Math.round(safeDuration)}
		aria-valuenow={Math.round(activeTime)}
		aria-valuetext={`${activeTimeText} of ${durationText}`}
		aria-disabled={!canSeek}
		onpointerdown={handlePointerDown}
		onpointermove={handlePointerMove}
		onpointerup={handlePointerUp}
		onpointercancel={handlePointerCancel}
		onpointerleave={handlePointerLeave}
		onkeydown={handleKeyDown}
	>
		{#if path}
			{#if bufferedPresentation.regionFraction !== null}
				<div
					class="kymo-waveform-buffered-region"
					style={regionStyle(bufferedPresentation.regionFraction, bufferedPaint)}
					aria-hidden="true"
				></div>
			{/if}
			<svg
				class="kymo-waveform-svg kymo-waveform-muted"
				viewBox="0 0 100 100"
				preserveAspectRatio="none"
				aria-hidden="true"
				focusable="false"
			>
				{#if wavePaint?.gradient}
					<defs>
						<linearGradient
							id={waveGradientId}
							gradientUnits="userSpaceOnUse"
							x1="0"
							y1="0"
							x2="100"
							y2="0"
						>
							{#each wavePaint.stops as stop (stop.offset)}
								<stop
									offset={stop.offset}
									stop-color={stop.color}
									stop-opacity={stop.opacity}
								></stop>
							{/each}
						</linearGradient>
					</defs>
				{/if}
				<path d={path} style={waveFillStyle}></path>
			</svg>
			{#if bufferedPresentation.waveSegment}
				<svg
					class="kymo-waveform-svg kymo-waveform-buffered-wave"
					viewBox="0 0 100 100"
					preserveAspectRatio="none"
					aria-hidden="true"
					focusable="false"
				>
					<defs>
						<clipPath id={bufferedClipId}>
							<rect
								x={bufferedSegmentStart}
								y="0"
								width={bufferedSegmentWidth}
								height="100"
							></rect>
						</clipPath>
						{#if bufferedWavePaint?.gradient}
							<linearGradient
								id={bufferedWaveGradientId}
								gradientUnits="userSpaceOnUse"
								x1="0"
								y1="0"
								x2="100"
								y2="0"
							>
								{#each bufferedWavePaint.stops as stop (stop.offset)}
									<stop
										offset={stop.offset}
										stop-color={stop.color}
										stop-opacity={stop.opacity}
									></stop>
								{/each}
							</linearGradient>
						{/if}
					</defs>
					<path
						d={path}
						clip-path={`url(#${bufferedClipId})`}
						style={bufferedWaveFillStyle}
					></path>
				</svg>
			{/if}
			<svg
				class="kymo-waveform-svg kymo-waveform-played"
				viewBox="0 0 100 100"
				preserveAspectRatio="none"
				aria-hidden="true"
				focusable="false"
			>
				<defs>
					<clipPath id={clipId}>
						<rect x="0" y="0" width={activeFraction * 100} height="100"></rect>
					</clipPath>
					{#if playedPaint?.gradient}
						<linearGradient
							id={playedGradientId}
							gradientUnits="userSpaceOnUse"
							x1="0"
							y1="0"
							x2="100"
							y2="0"
						>
							{#each playedPaint.stops as stop (stop.offset)}
								<stop
									offset={stop.offset}
									stop-color={stop.color}
									stop-opacity={stop.opacity}
								></stop>
							{/each}
						</linearGradient>
					{/if}
				</defs>
				<path d={path} clip-path={`url(#${clipId})`} style={playedFillStyle}></path>
			</svg>
		{:else}
			<div class="kymo-waveform-bar" style={trackStyle} aria-hidden="true">
				{#if bufferedPresentation.regionFraction !== null}
					<div
						class="kymo-waveform-bar-buffered"
						style={regionStyle(bufferedPresentation.regionFraction, bufferedPaint)}
					></div>
				{:else if bufferedPresentation.mode === 'waveform' && bufferedPresentation.fraction > 0}
					<div
						class="kymo-waveform-bar-buffered kymo-waveform-bar-buffered-wave"
						style={regionStyle(bufferedPresentation.fraction, bufferedWavePaint)}
					></div>
				{/if}
				<div
					class="kymo-waveform-bar-played"
					style={regionStyle(activeFraction, playedPaint)}
				></div>
			</div>
		{/if}

		{#if bufferedPresentation.lineFraction !== null}
			<div
				class="kymo-waveform-buffer-line"
				style={lineStyle(bufferedPresentation.lineFraction, bufferedPaint)}
				aria-hidden="true"
			></div>
		{/if}

		<div
			class="kymo-waveform-playhead"
			style={`left: ${activeFraction * 100}%`}
			aria-hidden="true"
		></div>

		{#if hoverTime !== null && canSeek}
			<div
				class="kymo-waveform-hover-time"
				style={`left: ${(hoverFraction ?? 0) * 100}%`}
				aria-hidden="true"
			>
				{formatWaveformTime(hoverTime)}
			</div>
		{/if}
	</div>

	<div class="kymo-waveform-times" aria-hidden="true">
		<span>{activeTimeText}</span>
		<span>{durationText}</span>
	</div>
</div>

<style>
	.kymo-waveform-seeker {
		display: grid;
		gap: 4px;
		min-width: 0;
		font: inherit;
	}

	.kymo-waveform-track {
		position: relative;
		height: 40px;
		min-width: 0;
		border-radius: 8px;
		outline: none;
		touch-action: none;
		user-select: none;
		cursor: pointer;
	}

	.kymo-waveform-track[aria-disabled='true'] {
		cursor: default;
		opacity: 0.5;
	}

	.kymo-waveform-track:focus-visible {
		outline: 2px solid var(--kymo-waveform-focus, #a9b4ff);
		outline-offset: 2px;
	}

	.kymo-waveform-svg {
		position: absolute;
		inset: 0;
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
		pointer-events: none;
	}

	.kymo-waveform-svg path {
		fill: currentColor;
	}

	.kymo-waveform-muted {
		color: var(--kymo-waveform-wave, rgba(139, 147, 181, 0.45));
	}

	.kymo-waveform-played {
		color: var(--kymo-waveform-played, #7c8cf8);
	}

	.kymo-waveform-buffered-wave {
		color: var(
			--kymo-waveform-buffered-wave,
			color-mix(in srgb, var(--kymo-waveform-wave, rgba(139, 147, 181, 0.45)) 80%, #ffffff)
		);
	}

	.kymo-waveform-buffer-line {
		position: absolute;
		top: 2px;
		bottom: 2px;
		width: 2px;
		border-radius: 2px;
		background: var(--kymo-waveform-buffered, rgba(255, 255, 255, 0.16));
		transform: translateX(-100%);
		pointer-events: none;
	}

	.kymo-waveform-buffered-region {
		position: absolute;
		top: 0;
		bottom: 0;
		left: 0;
		border-radius: 8px;
		background: var(--kymo-waveform-buffered, rgba(255, 255, 255, 0.16));
		pointer-events: none;
	}

	.kymo-waveform-bar {
		position: absolute;
		left: 0;
		right: 0;
		top: 50%;
		height: 4px;
		margin-top: -2px;
		overflow: hidden;
		border-radius: 999px;
		background: var(--kymo-waveform-track, rgba(255, 255, 255, 0.14));
		pointer-events: none;
	}

	.kymo-waveform-bar-buffered,
	.kymo-waveform-bar-played {
		position: absolute;
		top: 0;
		bottom: 0;
		left: 0;
	}

	.kymo-waveform-bar-buffered {
		background: var(--kymo-waveform-buffered, rgba(255, 255, 255, 0.16));
	}

	.kymo-waveform-bar-buffered-wave {
		background: var(
			--kymo-waveform-buffered-wave,
			color-mix(in srgb, var(--kymo-waveform-wave, rgba(139, 147, 181, 0.45)) 80%, #ffffff)
		);
	}

	.kymo-waveform-bar-played {
		background: var(--kymo-waveform-played, #7c8cf8);
	}

	.kymo-waveform-playhead {
		position: absolute;
		top: 2px;
		bottom: 2px;
		width: 1px;
		background: var(--kymo-waveform-head, #e9ebf7);
		transform: translateX(-0.5px);
		pointer-events: none;
	}

	.kymo-waveform-times {
		display: flex;
		justify-content: space-between;
		gap: 8px;
		color: var(--kymo-waveform-text, #8b93b5);
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace;
		font-size: 0.7rem;
		font-variant-numeric: tabular-nums;
		line-height: 1;
	}

	.kymo-waveform-hover-time {
		position: absolute;
		top: 0;
		z-index: 2;
		padding: 2px 5px;
		border: 1px solid var(--kymo-waveform-tooltip-border, rgba(255, 255, 255, 0.16));
		border-radius: 4px;
		background: var(--kymo-waveform-tooltip-bg, rgba(7, 7, 13, 0.95));
		color: var(--kymo-waveform-tooltip-text, #e9ebf7);
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace;
		font-size: 0.65rem;
		font-variant-numeric: tabular-nums;
		line-height: 1.2;
		white-space: nowrap;
		pointer-events: none;
		transform: translateX(-50%);
	}

	@media (prefers-reduced-motion: reduce) {
		.kymo-waveform-track,
		.kymo-waveform-hover-time {
			transition: none;
		}
	}
</style>
