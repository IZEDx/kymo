<script lang="ts">
	import { EmberPalette, type SpectrumStyle } from '#lib/index.js';
	import { Scene, Spectrum, useMediaAnalyzer } from '#lib/svelte/index.js';
	import { getDemoAudio } from '../demo-audio-context.js';
	import { getDemoAudioContext } from '../demo-audio-source.js';

	const audio = getDemoAudio();
	const audioContext = getDemoAudioContext();
	const binding = useMediaAnalyzer(audio, { fftSize: 16384, context: audioContext });
	const analyzer = $derived(binding.analyzer);
	const error = $derived(binding.error);

	let style = $state<SpectrumStyle>('fill');
	let thickness = $state(2);
	const paint = $derived({
		style,
		thickness,
		palette: EmberPalette,
		peaks: { show: true },
		grid: { show: true }
	});
</script>

<section class="page">
	<header>
		<p class="eyebrow">Kymo sample</p>
		<h1>Embedded spectrum</h1>
		<p class="hint">
			Monotone cubic smoothing (fill, ghost and line), a genuine solid fill, and per-band
			bars. The removed <code>smooth</code> mode is no longer offered.
		</p>
	</header>
	<div class="controls" data-testid="spectrum-controls" aria-label="Spectrum demo controls">
		<label class="control-field">
			<span>Style</span>
			<select data-testid="spectrum-style" aria-label="Spectrum style" bind:value={style}>
				<option value="fill">Fill</option>
				<option value="ghost">Ghost</option>
				<option value="line">Line</option>
				<option value="bars">Bars</option>
			</select>
		</label>
		<label class="control-field">
			<span>Thickness</span>
			<input
				data-testid="spectrum-thickness"
				aria-label="Spectrum thickness"
				type="range"
				min="1"
				max="24"
				step="0.5"
				bind:value={thickness}
			/>
			<output>{thickness}px</output>
		</label>
	</div>
	{#if error}
		<p class="error" role="alert">Analyzer error: {error.message}</p>
	{/if}
	{#if analyzer}
		<div class="panel">
			<Scene {analyzer}>
				<Spectrum
					view={{
						minHz: 20,
						maxHz: 20000,
						bands: 128,
						weighting: 'c',
						smoothing: 0.5
					}}
					params={{ gain: 1 }}
					{paint}
					transform={{ anchor: 'fill' }}
				/>
			</Scene>
		</div>
	{/if}
</section>

<style>
	.page {
		width: 100%;
		max-width: 980px;
		margin: 0 auto;
		padding: 40px 24px 64px;
		display: grid;
		gap: 20px;
	}
	header {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.eyebrow {
		margin: 0;
		text-transform: uppercase;
		letter-spacing: 0.16em;
		font-size: 0.72rem;
		color: #8b93b5;
	}
	h1 {
		margin: 0;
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
		gap: 8px 16px;
		padding: 10px 12px;
		border: 1px solid rgba(255, 255, 255, 0.08);
		border-radius: 12px;
		background: rgba(11, 12, 22, 0.72);
		font-size: 0.82rem;
	}
	.controls select,
	.controls input[type='range'] {
		accent-color: #7c8cf8;
	}
	.controls select {
		padding: 6px 10px;
		border: 1px solid rgba(255, 255, 255, 0.14);
		border-radius: 8px;
		background: rgba(255, 255, 255, 0.06);
		color: #e9ebf7;
		font: inherit;
	}
	.control-field {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		color: #9da3bf;
	}
	.control-field output {
		min-width: 3.2em;
		color: #e9ebf7;
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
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
		height: min(56vh, 440px);
		min-height: 280px;
		border-radius: 16px;
		border: 1px solid rgba(255, 255, 255, 0.08);
		background: linear-gradient(180deg, rgba(22, 25, 46, 0.9), rgba(8, 9, 18, 0.95));
		overflow: hidden;
	}
</style>
