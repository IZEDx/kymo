<script lang="ts">
	import { EmberGradient, TransGradient } from '#lib/index.js';
	import { Psyscope, Reaction, Scene, useMediaAnalyzer } from '#lib/svelte/index.js';
	import { getDemoAudio } from '../demo-audio-context.js';
	import { getDemoPlayer } from '../demo-player-context.js';
	import { getDemoAudioContext } from '../demo-audio-source.js';

	const audio = getDemoAudio();
	const player = getDemoPlayer();
	const audioContext = getDemoAudioContext();
	const binding = useMediaAnalyzer(audio, {
		fftSize: 16384,
		preAnalysis: () => player.preAnalysis,
		context: audioContext
	});
	const analyzer = $derived(binding.analyzer);
	const error = $derived(binding.error);
	const preAnalysis = $derived(player.preAnalysis);
	const progressPercent = $derived(
		Math.round(Math.min(1, Math.max(0, player.preAnalysisProgress?.fraction ?? 0)) * 100)
	);
	const status = $derived(
		preAnalysis
			? `BPM ${Math.round(preAnalysis.beat.bpm)} - beat-synced rolling window`
			: player.preAnalysisStatus === 'loading'
				? `Analyzing ${player.track.title}... ${progressPercent}%`
				: 'Pre-analysis unavailable'
	);
</script>

<section class="page">
	<header>
		<p class="eyebrow">Kymo sample</p>
		<h1>Psyscope</h1>
		<p class="status">{status}</p>
	</header>
	{#if error}
		<p class="error" role="alert">Analyzer error: {error.message}</p>
	{/if}
	{#if analyzer && (preAnalysis || player.preAnalysisStatus !== 'loading')}
		<div class="panel">
			<Scene {analyzer}>
				<Psyscope
					view={{
						beats: 1,
						seconds: 0.5,
						channels: ['left', 'right', 'mix']
					}}
					params={{ gain: 1 }}
					paint={{
						style: 'line',
						left: TransGradient,
						right: EmberGradient,
						mix: '#7c8cf8'
					}}
					transform={{ anchor: 'fill' }}
				>
					<Reaction
						target="paint:mix.hue"
						mode="add"
						signals={[{ signal: 'energy', to: [-18, 18], smoothing: 0.1 }]}
					/>
				</Psyscope>
			</Scene>
		</div>
	{:else if player.preAnalysisStatus === 'loading'}
		<div class="panel panel-loading" role="status" aria-live="polite">
			Analyzing {player.track.title}... {progressPercent}%
		</div>
	{/if}
</section>

<style>
	.page {
		width: 100%;
		max-width: 1000px;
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
		margin: 2px 0 6px;
		font-size: 2rem;
		letter-spacing: -0.03em;
	}
	.status {
		margin: 0;
		color: #9da3bf;
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
		font-size: 0.8rem;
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
	.panel-loading {
		display: grid;
		place-items: center;
		color: #9da3bf;
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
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
