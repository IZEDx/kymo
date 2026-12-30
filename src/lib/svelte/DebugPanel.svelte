<script lang="ts">
	import { untrack } from 'svelte';
	import type { Scene, SceneStats } from '../render/scene.js';
	import {
		DEBUG_CORNERS,
		DEBUG_CORNER_LABELS,
		DEBUG_REFRESH_MS,
		DEBUG_ROW_KEYS,
		DEBUG_ROW_LABELS,
		formatDebugValue,
		readDebugLayers3D,
		writeDebugLayers3D,
		type DebugCorner,
		type NormalizedDebugOptions
	} from './debug.js';

	let {
		scene,
		options,
		ondebug3dchange = undefined
	}: {
		/** Live render scene supplying stats snapshots, or `null` before the scene exists/after disposal. */
		scene: Scene | null;
		/** Normalized debug options (defaults applied); `style`/`class` pass through to the panel root. */
		options: NormalizedDebugOptions;
		/** Called with the effective 3D layers state whenever the scene toggle changes (for hiding the outline overlay). */
		ondebug3dchange?: (active: boolean) => void;
	} = $props();

	let corner = $state<DebugCorner>(untrack(() => options.corner));
	let collapsed = $state(untrack(() => options.collapsed));
	let layers3D = $state(untrack(() => readDebugLayers3D()));
	let stats = $state<SceneStats | null>(null);

	function toggleLayers3D(): void {
		layers3D = !layers3D;
		writeDebugLayers3D(layers3D);
	}

	// Effective 3D layers state = panel mounted && expanded && stored preference on && live scene. Collapse, debug off
	// or unmount turns rendering flat without clearing the stored preference; expanding/reopening restores it.
	$effect(() => {
		const current = scene;
		const active = Boolean(current && !collapsed && layers3D);
		if (current) current.setDebug3D(active);
		ondebug3dchange?.(active);
		return () => {
			if (current) current.setDebug3D(false);
			ondebug3dchange?.(false);
		};
	});

	// Prop corner/collapsed seed initial panel state on mount; runtime clicks live here and survive option changes
	// (rows/style/class) while the panel stays mounted. Toggling debug off unmounts and re-seeds from props.

	// Throttled engine polling: ~4 Hz, no per-frame writes, and no timer at all when debug is disabled/unmounted.
	$effect(() => {
		const current = scene;
		stats = null;
		if (!current) return;
		const update = () => {
			stats = current.getStats();
		};
		update();
		const timer = setInterval(update, DEBUG_REFRESH_MS);
		return () => clearInterval(timer);
	});

	const visibleRows = $derived(DEBUG_ROW_KEYS.filter((key) => options.rows[key]));
</script>

<aside
	class="kymo-debug-panel {options.class}"
	data-testid="kymo-debug-panel"
	data-corner={corner}
	data-collapsed={collapsed ? 'true' : 'false'}
	style={options.style}
	aria-label="Debug panel"
>
	<div class="kymo-debug-header">
		<button
			type="button"
			class="kymo-debug-toggle"
			aria-expanded={!collapsed}
			aria-label={collapsed ? 'Expand debug panel' : 'Collapse debug panel'}
			title={collapsed ? 'Expand debug panel' : 'Collapse debug panel'}
			onclick={() => (collapsed = !collapsed)}
		>
			<span class="kymo-debug-title">Debug</span>
			<svg class="kymo-debug-caret" viewBox="0 0 12 12" aria-hidden="true">
				<path d="M2.5 4.5 6 8l3.5-3.5" />
			</svg>
		</button>
		{#if !collapsed}
			<div class="kymo-debug-controls">
				<button
					type="button"
					class="kymo-debug-layers"
					aria-label="3D layers view"
					title="3D layers view"
					aria-pressed={layers3D}
					onclick={toggleLayers3D}
				>
					<svg viewBox="0 0 12 12" aria-hidden="true">
						<path d="M6 1.5 10.5 3.7 6 5.9 1.5 3.7Z" />
						<path d="M2 6 6 8l4-2" />
						<path d="M2 8.3 6 10.3l4-2" />
					</svg>
				</button>
				<div class="kymo-debug-corners" role="group" aria-label="Debug panel corner">
					{#each DEBUG_CORNERS as option (option)}
						<button
							type="button"
							class="kymo-debug-corner"
							aria-label={`${DEBUG_CORNER_LABELS[option]} corner`}
							title={`${DEBUG_CORNER_LABELS[option]} corner`}
							aria-pressed={corner === option}
							onclick={() => (corner = option)}
						>
							{#if option === 'topLeft'}
								<svg viewBox="0 0 12 12" aria-hidden="true">
									<path d="M2.5 10V2.5H10" />
								</svg>
							{:else if option === 'topRight'}
								<svg viewBox="0 0 12 12" aria-hidden="true">
									<path d="M9.5 10V2.5H2" />
								</svg>
							{:else if option === 'bottomLeft'}
								<svg viewBox="0 0 12 12" aria-hidden="true">
									<path d="M2.5 2V9.5H10" />
								</svg>
							{:else}
								<svg viewBox="0 0 12 12" aria-hidden="true">
									<path d="M9.5 2V9.5H2" />
								</svg>
							{/if}
						</button>
					{/each}
				</div>
			</div>
		{/if}
	</div>
	{#if !collapsed}
		<div class="kymo-debug-body">
			<div class="kymo-debug-rows">
				{#each visibleRows as key (key)}
					<div
						class="kymo-debug-row {key === 'renderer' ? 'kymo-debug-row-wide' : ''}"
						data-row={key}
					>
						<span class="kymo-debug-label">{DEBUG_ROW_LABELS[key]}</span>
						<span class="kymo-debug-value" data-row-value={key}
							>{formatDebugValue(key, stats)}</span
						>
					</div>
				{/each}
			</div>
		</div>
	{/if}
</aside>

<style>
	.kymo-debug-panel {
		--kymo-debug-inset: 8px;
		--kymo-debug-offset-x: 0px;
		--kymo-debug-offset-y: 0px;
		--kymo-debug-bg: rgba(8, 10, 20, 0.32);
		--kymo-debug-fg: #f4f6ff;
		--kymo-debug-border: rgba(255, 255, 255, 0.14);
		--kymo-debug-radius: 12px;
		--kymo-debug-font-size: 11px;
		--kymo-debug-backdrop-filter: blur(12px) saturate(140%);
		position: absolute;
		z-index: 5;
		box-sizing: border-box;
		min-width: 220px;
		max-width: calc(100% - 16px);
		padding: 6px 8px;
		border: 1px solid var(--kymo-debug-border);
		border-radius: var(--kymo-debug-radius);
		background: var(--kymo-debug-bg);
		backdrop-filter: var(--kymo-debug-backdrop-filter);
		box-shadow: 0 8px 24px rgba(0, 0, 0, 0.24);
		color: var(--kymo-debug-fg);
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
		font-size: var(--kymo-debug-font-size);
		line-height: 1.35;
		pointer-events: auto;
		user-select: none;
	}

	.kymo-debug-panel[data-corner='topLeft'] {
		top: calc(var(--kymo-debug-inset) + var(--kymo-debug-offset-y));
		left: calc(var(--kymo-debug-inset) + var(--kymo-debug-offset-x));
	}
	.kymo-debug-panel[data-corner='topRight'] {
		top: calc(var(--kymo-debug-inset) + var(--kymo-debug-offset-y));
		right: calc(var(--kymo-debug-inset) + var(--kymo-debug-offset-x));
	}
	.kymo-debug-panel[data-corner='bottomLeft'] {
		bottom: calc(var(--kymo-debug-inset) + var(--kymo-debug-offset-y));
		left: calc(var(--kymo-debug-inset) + var(--kymo-debug-offset-x));
	}
	.kymo-debug-panel[data-corner='bottomRight'] {
		bottom: calc(var(--kymo-debug-inset) + var(--kymo-debug-offset-y));
		right: calc(var(--kymo-debug-inset) + var(--kymo-debug-offset-x));
	}

	/* Collapsed: a borderless, shadowless ghost strip that hugs the title + caret. */
	.kymo-debug-panel[data-collapsed='true'] {
		min-width: 0;
		padding: 2px 4px;
		border: 0;
		border-radius: 8px;
		background: transparent;
		box-shadow: none;
		backdrop-filter: none;
	}

	.kymo-debug-header {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.kymo-debug-toggle {
		display: flex;
		flex: 1 1 auto;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		min-width: 0;
		margin: 0;
		padding: 2px 4px;
		border: 0;
		border-radius: 6px;
		background: transparent;
		color: inherit;
		font: inherit;
		line-height: inherit;
		text-align: left;
		cursor: pointer;
		transition:
			background 120ms ease,
			color 120ms ease;
	}
	.kymo-debug-toggle:hover {
		background: rgba(255, 255, 255, 0.08);
		color: #ffffff;
	}
	.kymo-debug-toggle:focus-visible {
		outline: 2px solid #a9b4ff;
		outline-offset: 2px;
	}
	.kymo-debug-title {
		color: var(--kymo-debug-fg);
		font-weight: 650;
		letter-spacing: 0.02em;
		white-space: nowrap;
	}
	.kymo-debug-controls {
		display: inline-flex;
		align-items: center;
		gap: 4px;
	}
	.kymo-debug-layers {
		display: inline-grid;
		place-items: center;
		width: 22px;
		height: 20px;
		padding: 0;
		border: 1px solid rgba(255, 255, 255, 0.1);
		border-radius: 6px;
		background: rgba(255, 255, 255, 0.04);
		color: rgba(244, 246, 255, 0.62);
		cursor: pointer;
		transition:
			background 120ms ease,
			color 120ms ease;
	}
	.kymo-debug-layers:hover {
		background: rgba(255, 255, 255, 0.1);
		color: #ffffff;
	}
	.kymo-debug-layers[aria-pressed='true'] {
		border-color: rgba(124, 140, 248, 0.55);
		background: rgba(124, 140, 248, 0.42);
		color: #ffffff;
	}
	.kymo-debug-layers:focus-visible {
		outline: 2px solid #a9b4ff;
		outline-offset: 1px;
	}
	.kymo-debug-corners {
		display: inline-flex;
		align-items: center;
		gap: 1px;
		padding: 1px;
		border: 1px solid rgba(255, 255, 255, 0.1);
		border-radius: 6px;
		background: rgba(255, 255, 255, 0.04);
	}
	.kymo-debug-corner {
		display: inline-grid;
		place-items: center;
		width: 18px;
		height: 18px;
		padding: 0;
		border: 0;
		border-radius: 4px;
		background: transparent;
		color: rgba(244, 246, 255, 0.62);
		cursor: pointer;
		transition:
			background 120ms ease,
			color 120ms ease;
	}
	.kymo-debug-corner:hover {
		background: rgba(255, 255, 255, 0.1);
		color: #ffffff;
	}
	.kymo-debug-corner[aria-pressed='true'] {
		background: rgba(124, 140, 248, 0.42);
		color: #ffffff;
	}
	.kymo-debug-corner:focus-visible {
		outline: 2px solid #a9b4ff;
		outline-offset: 1px;
	}
	.kymo-debug-corner svg,
	.kymo-debug-layers svg,
	.kymo-debug-caret {
		display: block;
		width: 12px;
		height: 12px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.5;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.kymo-debug-caret {
		flex: 0 0 auto;
		transition: transform 120ms ease;
	}
	.kymo-debug-toggle[aria-expanded='false'] .kymo-debug-caret {
		transform: rotate(-90deg);
	}
	.kymo-debug-panel[data-collapsed='true'] .kymo-debug-toggle {
		gap: 4px;
		padding: 1px 3px;
		text-shadow:
			0 1px 2px rgba(0, 0, 0, 0.85),
			0 0 6px rgba(0, 0, 0, 0.55);
	}
	.kymo-debug-panel[data-collapsed='true'] .kymo-debug-caret {
		color: #ffffff;
		filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.85));
	}
	.kymo-debug-body {
		margin-top: 6px;
		padding-top: 6px;
		border-top: 1px solid rgba(255, 255, 255, 0.1);
	}
	.kymo-debug-rows {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 3px 10px;
	}
	.kymo-debug-row {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 6px;
		min-width: 0;
	}
	.kymo-debug-row-wide {
		grid-column: 1 / -1;
	}
	.kymo-debug-label {
		flex: 0 0 auto;
		color: rgba(244, 246, 255, 0.58);
	}
	.kymo-debug-value {
		min-width: 0;
		overflow: hidden;
		color: var(--kymo-debug-fg);
		text-align: right;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}
	.kymo-debug-row-wide .kymo-debug-value {
		text-align: right;
	}

	/* Keep the -webkit fallback out of the base rule so minifiers cannot drop the unprefixed declaration. */
	@supports not (backdrop-filter: blur(1px)) {
		.kymo-debug-panel {
			backdrop-filter: var(--kymo-debug-backdrop-filter);
			-webkit-backdrop-filter: var(--kymo-debug-backdrop-filter);
		}
		.kymo-debug-panel[data-collapsed='true'] {
			backdrop-filter: none;
			-webkit-backdrop-filter: none;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.kymo-debug-corner,
		.kymo-debug-layers,
		.kymo-debug-toggle,
		.kymo-debug-caret {
			transition: none;
		}
	}
</style>
