<script lang="ts">
	import { EmberPalette } from '#lib/index.js';
	import { Scene, Spectrum, useMediaAnalyzer } from '#lib/svelte/index.js';
	import { getDemoAudio } from '../demo-audio-context.js';
	import { getDemoAudioContext } from '../demo-audio-source.js';

	const audio = getDemoAudio();
	const audioContext = getDemoAudioContext();
	const binding = useMediaAnalyzer(audio, { fftSize: 16384, context: audioContext });
	const analyzer = $derived(binding.analyzer);
	const error = $derived(binding.error);
</script>

<section class="page">
	<header>
		<p class="eyebrow">Kymo sample</p>
		<h1>Embedded spectrum</h1>
	</header>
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
					paint={{
						style: 'smooth',
						palette: EmberPalette,
						peaks: { show: true },
						grid: { show: true }
					}}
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
