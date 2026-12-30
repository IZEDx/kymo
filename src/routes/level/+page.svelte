<script lang="ts">
	import {
		EmberGradient,
		RainbowGradient,
		type OutlineOptions,
		type OutlineStyle
	} from '#lib/index.js';
	import { Level, Reaction, Scene, Shape, Signal, useMediaAnalyzer } from '#lib/svelte/index.js';
	import { getDemoAudio } from '../demo-audio-context.js';
	import { getDemoAudioContext } from '../demo-audio-source.js';

	const audio = getDemoAudio();
	const audioContext = getDemoAudioContext();
	const binding = useMediaAnalyzer(audio, { fftSize: 8192, context: audioContext });
	const analyzer = $derived(binding.analyzer);
	const error = $derived(binding.error);

	let debugOn = $state(true);
	let debugOffset = $state(false);
	let hideRendererRow = $state(false);
	let levelOutlineOn = $state(true);
	let levelOutlineStyle = $state<OutlineStyle>('corners');
	let levelVisible = $state(true);
	let orderAFirst = $state(true);

	function swapLayerOrder(): void {
		orderAFirst = !orderAFirst;
	}

	const orderShapes = $derived(
		orderAFirst
			? [
					{
						id: 'order-a',
						fill: '#ff5d73',
						transform: {
							anchor: 'center' as const,
							offset: { x: -0.3, y: 0.24 },
							scale: 0.13
						}
					},
					{
						id: 'order-b',
						fill: '#4f8cff',
						transform: {
							anchor: 'center' as const,
							offset: { x: -0.25, y: 0.24 },
							scale: 0.13
						}
					}
				]
			: [
					{
						id: 'order-b',
						fill: '#4f8cff',
						transform: {
							anchor: 'center' as const,
							offset: { x: -0.25, y: 0.24 },
							scale: 0.13
						}
					},
					{
						id: 'order-a',
						fill: '#ff5d73',
						transform: {
							anchor: 'center' as const,
							offset: { x: -0.3, y: 0.24 },
							scale: 0.13
						}
					}
				]
	);

	const liveOutline = $derived<OutlineOptions | false>(
		levelOutlineOn ? { style: levelOutlineStyle, color: '#7ef0b2', thickness: 4 } : false
	);
	const debugOptions = $derived({
		corner: 'topRight' as const,
		class: 'level-debug-panel',
		style: debugOffset ? '--kymo-debug-offset-y: 36px' : '',
		rows: hideRendererRow ? { renderer: false } : undefined
	});

	function handleOutlineStyle(event: Event): void {
		levelOutlineStyle = (event.currentTarget as HTMLSelectElement).value as OutlineStyle;
	}
</script>

<section class="page">
	<header>
		<p class="eyebrow">Kymo sample</p>
		<h1>Level and shape primitives</h1>
		<p class="hint">
			The scene uses <code>debug</code>, per-layer <code>outline</code> and component-position render
			order: two overlapping shapes swap by reordering their keyed components, and the debug panel's
			3D layers toggle tilts the stack in depth.
		</p>
	</header>
	<div class="controls" data-testid="outline-controls" aria-label="Outline demo controls">
		<button
			type="button"
			data-testid="outline-toggle"
			aria-pressed={levelOutlineOn}
			onclick={() => (levelOutlineOn = !levelOutlineOn)}
		>
			Live outline
		</button>
		<label class="control-field">
			<span>Style</span>
			<select
				data-testid="outline-style"
				aria-label="Live outline style"
				value={levelOutlineStyle}
				onchange={handleOutlineStyle}
			>
				<option value="solid">Solid</option>
				<option value="dotted">Dotted</option>
				<option value="corners">Corners</option>
			</select>
		</label>
		<button
			type="button"
			data-testid="level-visible-toggle"
			aria-pressed={!levelVisible}
			onclick={() => (levelVisible = !levelVisible)}
		>
			Hide outlined level
		</button>
		<button
			type="button"
			data-testid="debug-toggle"
			aria-pressed={debugOn}
			onclick={() => (debugOn = !debugOn)}
		>
			Debug panel
		</button>
		<button
			type="button"
			data-testid="debug-offset-toggle"
			aria-pressed={debugOffset}
			onclick={() => (debugOffset = !debugOffset)}
		>
			Debug offset
		</button>
		<button
			type="button"
			data-testid="debug-row-toggle"
			aria-pressed={hideRendererRow}
			onclick={() => (hideRendererRow = !hideRendererRow)}
		>
			Hide renderer row
		</button>
		<button type="button" data-testid="order-toggle" onclick={swapLayerOrder}>
			{orderAFirst ? 'Order: A below B' : 'Order: B below A'} — swap
		</button>
	</div>
	{#if error}
		<p class="error" role="alert">Analyzer error: {error.message}</p>
	{/if}
	{#if analyzer}
		<div class="panel">
			<Scene {analyzer} debug={debugOn ? debugOptions : false}>
				<Shape
					id="level-backdrop"
					params={{ cornerRadius: 28 }}
					paint={{ shape: 'rect', fill: 'rgba(10, 12, 26, 0.72)' }}
					transform={{ anchor: 'fill', scale: 0.94 }}
				/>
				<Shape
					id="outline-solid"
					paint={{ shape: 'ellipse', fill: RainbowGradient }}
					outline={{ style: 'solid', color: '#f4f6ff', thickness: 3 }}
					transform={{ anchor: 'center', scale: 0.2 }}
				>
					<Reaction target="transform:scale" mode="multiply" compose="add">
						<Signal
							signal="energy"
							range={[0, 0.8]}
							curve="ease"
							to={[1, 1.5]}
							attack={0.02}
							release={0.35}
							smoothing={0.08}
						/>
					</Reaction>
				</Shape>
				<Level
					id="level-horizontal"
					params={{ gain: 1.1, smoothing: 0.08 }}
					paint={{
						orientation: 'horizontal',
						fill: EmberGradient,
						track: { show: true, color: 'rgba(230, 235, 255, 0.14)' }
					}}
					outline={{ style: 'dotted', color: '#ffd166', thickness: 2 }}
					transform={{
						anchor: 'bottom',
						scale: { x: 0.82, y: 0.14 },
						offset: { x: 0, y: 0.07 }
					}}
				/>
				{#each orderShapes as shape (shape.id)}
					<Shape
						id={shape.id}
						paint={{ shape: 'rect', fill: shape.fill }}
						transform={shape.transform}
					/>
				{/each}
				<Level
					id="level-vertical"
					params={{ gain: 1.4, minHz: 20, maxHz: 200, smoothing: 0.08 }}
					paint={{
						orientation: 'vertical',
						fill: RainbowGradient,
						track: { show: true, color: 'rgba(230, 235, 255, 0.14)' }
					}}
					outline={liveOutline}
					visible={levelVisible}
					transform={{
						anchor: 'right',
						scale: { x: 0.12, y: 0.66 },
						offset: { x: -0.04, y: 0.02 }
					}}
				/>
			</Scene>
		</div>
	{/if}
</section>

<style>
	.page {
		width: 100%;
		max-width: 860px;
		margin: 0 auto;
		padding: 40px 24px 64px;
		display: grid;
		gap: 20px;
	}
	.eyebrow {
		margin: 0;
		text-transform: uppercase;
		letter-spacing: 0.16em;
		font-size: 0.72rem;
		color: #8b93b5;
	}
	h1 {
		margin: 2px 0 0;
		font-size: 2rem;
		letter-spacing: -0.03em;
	}
	.hint {
		margin: 6px 0 0;
		max-width: 680px;
		color: #9da3bf;
		font-size: 0.9rem;
		line-height: 1.5;
	}
	.hint code {
		color: #c7d2fe;
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
		font-size: 0.85em;
	}
	.controls {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 12px;
		padding: 10px 12px;
		border: 1px solid rgba(255, 255, 255, 0.08);
		border-radius: 12px;
		background: rgba(11, 12, 22, 0.72);
		font-size: 0.82rem;
	}
	.controls button,
	.controls select {
		padding: 6px 10px;
		border: 1px solid rgba(255, 255, 255, 0.14);
		border-radius: 8px;
		background: rgba(255, 255, 255, 0.06);
		color: #e9ebf7;
		font: inherit;
		cursor: pointer;
	}
	.controls button[aria-pressed='true'] {
		border-color: rgba(124, 140, 248, 0.7);
		background: rgba(124, 140, 248, 0.28);
		color: #ffffff;
	}
	.controls button:focus-visible,
	.controls select:focus-visible {
		outline: 2px solid #a9b4ff;
		outline-offset: 2px;
	}
	.control-field {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		color: #9da3bf;
	}
	.error {
		margin: 0;
		padding: 10px 14px;
		border: 1px solid rgba(248, 113, 113, 0.45);
		border-radius: 10px;
		background: rgba(127, 29, 29, 0.35);
		color: #fecaca;
		font-size: 0.85rem;
	}
	.panel {
		height: min(64vh, 520px);
		min-height: 340px;
		border-radius: 16px;
		border: 1px solid rgba(255, 255, 255, 0.08);
		background: linear-gradient(180deg, rgba(16, 18, 34, 0.95), rgba(6, 7, 14, 0.98));
		overflow: hidden;
	}
</style>
