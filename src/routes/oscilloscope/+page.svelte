<script lang="ts">
	import { EmberGradient, type OscilloscopeStyle, type WaveformChannel } from '#lib/index.js';
	import { Oscilloscope, Scene, useMediaAnalyzer } from '#lib/svelte/index.js';
	import { getDemoAudio } from '../demo-audio-context.js';
	import { getDemoAudioContext } from '../demo-audio-source.js';

	const audio = getDemoAudio();
	const audioContext = getDemoAudioContext();
	const binding = useMediaAnalyzer(audio, { fftSize: 16384, context: audioContext });
	const analyzer = $derived(binding.analyzer);
	const error = $derived(binding.error);

	let style = $state<OscilloscopeStyle>('fill');
	let thickness = $state(2);
	let channel = $state<WaveformChannel>('mix');
	let points = $state(64);
	const paint = $derived({
		style,
		thickness,
		color: EmberGradient,
		zeroLine: { show: true }
	});
	const params = $derived({ gain: 1, windowSeconds: 0.05 });
	const view = $derived({ channel, points });
</script>

<section class="page">
	<header>
		<p class="eyebrow">Kymo sample</p>
		<h1>Oscilloscope</h1>
		<p class="hint">
			Time-domain trace with monotone cubic smoothing, a genuine solid fill and a translucent
			ghost mode. The removed <code>smooth</code> style is gone; low point counts make the rounded
			corners easy to see.
		</p>
	</header>
	<div
		class="controls"
		data-testid="oscilloscope-controls"
		aria-label="Oscilloscope demo controls"
	>
		<label class="control-field">
			<span>Style</span>
			<select
				data-testid="oscilloscope-style"
				aria-label="Oscilloscope style"
				bind:value={style}
			>
				<option value="fill">Fill</option>
				<option value="ghost">Ghost</option>
				<option value="line">Line</option>
			</select>
		</label>
		<label class="control-field">
			<span>Thickness</span>
			<input
				data-testid="oscilloscope-thickness"
				aria-label="Oscilloscope thickness"
				type="range"
				min="1"
				max="24"
				step="0.5"
				bind:value={thickness}
			/>
			<output>{thickness}px</output>
		</label>
		<label class="control-field">
			<span>Channel</span>
			<select
				data-testid="oscilloscope-channel"
				aria-label="Oscilloscope channel"
				bind:value={channel}
			>
				<option value="mix">Mix</option>
				<option value="left">Left</option>
				<option value="right">Right</option>
			</select>
		</label>
		<label class="control-field">
			<span>Points</span>
			<select
				data-testid="oscilloscope-points"
				aria-label="Oscilloscope points"
				bind:value={points}
			>
				<option value={32}>32</option>
				<option value={64}>64</option>
				<option value={128}>128</option>
				<option value={1024}>1024</option>
			</select>
		</label>
	</div>
	{#if error}
		<p class="error" role="alert">Analyzer error: {error.message}</p>
	{/if}
	{#if analyzer}
		<div class="panel">
			<Scene {analyzer}>
				<Oscilloscope {view} {params} {paint} transform={{ anchor: 'fill' }} />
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
