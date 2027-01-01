<script lang="ts">
	import { EmberGradient, TransGradient } from '#lib/index.js';
	import { Goniometer, Scene, SpatialMeters, useMediaAnalyzer } from '#lib/svelte/index.js';
	import Oscilloscope from '#lib/svelte/layers/Oscilloscope.svelte';
	import { getDemoAudio } from '../demo-audio-context.js';
	import { getDemoAudioContext } from '../demo-audio-source.js';

	const audio = getDemoAudio();
	const audioContext = getDemoAudioContext();
	const binding = useMediaAnalyzer(audio, { fftSize: 8192, context: audioContext });
	const analyzer = $derived(binding.analyzer);
	const error = $derived(binding.error);
</script>

<section class="page">
	<header>
		<p class="eyebrow">Kymo sample</p>
		<h1>Goniometer and spatial meters</h1>
	</header>
	{#if error}
		<p class="error" role="alert">Analyzer error: {error.message}</p>
	{/if}
	{#if analyzer}
		<div class="panel">
			<Scene {analyzer}>
				<Goniometer
					view={{ windowSeconds: 0.035, points: 512 }}
					params={{ radius: 0.84 }}
					paint={{
						style: 'points',
						points: { color: TransGradient, size: 3.2, opacity: 0.85 },
						curve: { color: EmberGradient, opacity: 0.65 }
					}}
					transform={{ anchor: 'leftCenter', x: '-2.5%', width: '55%', height: '110%' }}
				/>
				<SpatialMeters
					paint={{
						thickness: 6,
						inset: 0.1,
						background: { show: true, color: 'rgba(7, 8, 18, 0.72)' },
						track: { color: 'rgba(230, 235, 255, 0.18)' },
						fill: { color: EmberGradient },
						labels: { color: 'rgba(230, 235, 255, 0.72)' }
					}}
					transform={{
						anchor: 'bottomRight',
						y: '10.5%',
						width: '50%',
						height: '35%'
					}}
				/>
				<Oscilloscope
					params={{
						windowSeconds: 0.01,
						trigger: { position: 0, direction: 'falling' },
						gain: 0.7
					}}
					view={{ channel: 'mid' }}
					transform={{
						anchor: 'topRight',
						x: '5%',
						y: '5%',
						width: '40%',
						height: '40%'
					}}
				></Oscilloscope>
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
