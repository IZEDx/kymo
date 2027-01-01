<script lang="ts">
	import { EmberPalette, RainbowGradient } from '#lib/index.js';
	import { Reaction, Scene, Text, useMediaAnalyzer } from '#lib/svelte/index.js';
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
		<h1>Text layer</h1>
	</header>
	{#if error}
		<p class="error" role="alert">Analyzer error: {error.message}</p>
	{/if}
	{#if analyzer}
		<div class="panel">
			<Scene {analyzer}>
				<Text
					text="Kymo"
					params={{ fontSize: 96, fontWeight: 700, letterSpacing: -2 }}
					paint={{ foreground: RainbowGradient }}
					transform={{ y: '-10%', width: '50%', height: '50%' }}
				>
					<Reaction
						target="transform:scale"
						mode="multiply"
						signals={[{ signal: 'energy', to: [1, 1.08], smoothing: 0.15 }]}
					/>
				</Text>
				<Text
					params={{
						text: 'Canvas-backed typography for titles, credits and live overlays.\nWraps automatically inside maxWidth and stays crisp at any DPR.',
						fontSize: 18,
						fontWeight: 500,
						lineHeight: 1.45,
						maxWidth: 0.7,
						align: 'center'
					}}
					paint={{ palette: EmberPalette, opacity: 0.95 }}
					transform={{ anchor: 'bottomCenter', y: '8%', width: '50%', height: '50%' }}
				/>
			</Scene>
		</div>
	{/if}
</section>

<style>
	.page {
		width: 100%;
		max-width: 900px;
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
		height: min(58vh, 460px);
		min-height: 300px;
		border-radius: 16px;
		border: 1px solid rgba(255, 255, 255, 0.08);
		background: linear-gradient(180deg, rgba(16, 18, 34, 0.95), rgba(6, 7, 14, 0.98));
		overflow: hidden;
	}
</style>
