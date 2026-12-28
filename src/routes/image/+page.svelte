<script lang="ts">
	import { asset } from '$app/paths';
	import { Image, Reaction, Scene, useMediaAnalyzer } from '#lib/svelte/index.js';
	import { getDemoAudio } from '../demo-audio-context.js';
	import { loadDemoPreAnalysisForTrack } from '../demo-audio.js';
	import { getDemoPlayer } from '../demo-player-context.js';
	import { getDemoAudioContext } from '../demo-audio-source.js';

	const audio = getDemoAudio();
	const player = getDemoPlayer();
	const audioContext = getDemoAudioContext();
	await loadDemoPreAnalysisForTrack(player.track).catch(() => null);
	const binding = useMediaAnalyzer(audio, {
		fftSize: 8192,
		preAnalysis: () => player.preAnalysis,
		context: audioContext
	});
	const analyzer = $derived(binding.analyzer);
	const error = $derived(binding.error);
</script>

<section class="page">
	<header>
		<p class="eyebrow">Kymo sample</p>
		<h1>Album art with the image layer</h1>
		<p class="hint">
			The centre cover uses <code>cover</code> fit with rounded corners, a border, a drop
			shadow and a beat-driven scale reaction. The wide corner tile shows <code>contain</code> fit
			on the same artwork.
		</p>
	</header>
	{#if error}
		<p class="error" role="alert">Analyzer error: {error.message}</p>
	{/if}
	{#if analyzer}
		<div class="stage">
			<Scene {analyzer}>
				<Image
					id="album-cover"
					src={asset('pentransgram.png')}
					params={{
						fit: 'cover',
						radius: 28,
						borderWidth: 2,
						shadowBlur: 32,
						shadowOffsetX: 0,
						shadowOffsetY: 18
					}}
					paint={{
						borderColor: 'rgba(255, 255, 255, 0.72)',
						shadowColor: 'rgba(0, 0, 0, 0.65)'
					}}
					transform={{ anchor: 'center', scale: 1.35 }}
				>
					<Reaction
						target="transform:scale"
						mode="multiply"
						signals={[
							{
								signal: 'beat',
								to: [1, 1.06],
								attack: 0.004,
								release: 0.24,
								curve: 'ease'
							}
						]}
					/>
				</Image>
				<Image
					id="fit-sample"
					src={asset('pentransgram.png')}
					params={{
						fit: 'contain',
						radius: 16,
						opacity: 0.92,
						borderWidth: 1,
						shadowBlur: 18,
						shadowOffsetY: 8
					}}
					paint={{
						borderColor: 'rgba(255, 255, 255, 0.5)',
						shadowColor: 'rgba(0, 0, 0, 0.5)'
					}}
					transform={{
						anchor: 'bottomLeft',
						scale: { x: 0.72, y: 0.38 },
						offset: { x: 0.01, y: 0.01 }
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
	header {
		display: flex;
		flex-direction: column;
		gap: 6px;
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
		margin: 0;
		max-width: 640px;
		color: #9da3bf;
		font-size: 0.92rem;
		line-height: 1.55;
	}
	.hint code {
		color: #c7d2fe;
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
		font-size: 0.85em;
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
	.stage {
		aspect-ratio: 1 / 1;
		width: 100%;
		max-width: 620px;
		margin: 0 auto;
		border-radius: 20px;
		border: 1px solid rgba(255, 255, 255, 0.08);
		background:
			radial-gradient(circle at 50% 38%, rgba(124, 140, 248, 0.24), transparent 58%),
			linear-gradient(180deg, rgba(18, 21, 42, 0.95), rgba(6, 7, 14, 0.98));
		overflow: hidden;
	}
</style>
