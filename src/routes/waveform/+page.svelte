<script lang="ts">
	import { RainbowGradient } from '#lib/index.js';
	import {
		LookaheadWaveform,
		Scene,
		WaveformSeeker,
		useMediaAnalyzer,
		type WaveformBufferedMode
	} from '#lib/svelte/index.js';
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
			? `BPM ${Math.round(preAnalysis.beat.bpm)} - ${preAnalysis.key.tonic} ${preAnalysis.key.mode} - ${preAnalysis.onsets.length} onsets`
			: player.preAnalysisStatus === 'loading'
				? `Analyzing ${player.track.title}... ${progressPercent}%`
				: 'Pre-analysis unavailable'
	);
	const showcasePeaks = Array.from(
		{ length: 64 },
		(_, index) => 0.18 + 0.75 * Math.abs(Math.sin(index * 0.42) * Math.cos(index * 0.17))
	);
	const showcaseDuration = 120;
	let showcasePosition = $state(42);
	const showcaseBuffered = 84;
	function handleShowcaseSeek(seconds: number): void {
		showcasePosition = seconds;
	}

	const bufferedModes: readonly { mode: WaveformBufferedMode; label: string }[] = [
		{ mode: 'line', label: 'Line (default)' },
		{ mode: 'region', label: 'Region' },
		{ mode: 'waveform', label: 'Waveform' },
		{ mode: 'none', label: 'None' }
	];
</script>

<section class="page">
	<header>
		<p class="eyebrow">Kymo sample</p>
		<h1>Lookahead waveform</h1>
		<p class="status">{status}</p>
	</header>
	{#if error}
		<p class="error" role="alert">Analyzer error: {error.message}</p>
	{/if}
	{#if analyzer && (preAnalysis || player.preAnalysisStatus !== 'loading')}
		<div class="panel">
			<Scene {analyzer}>
				<LookaheadWaveform
					view={{ peaks: 'high', windowBeats: 16 }}
					params={{ gain: 1, playheadFraction: 0.25 }}
					paint={{ style: 'bars', color: RainbowGradient, thickness: 2 }}
					transform={{ anchor: 'fill' }}
				/>
			</Scene>
		</div>
	{:else if player.preAnalysisStatus === 'loading'}
		<div class="panel panel-loading" role="status" aria-live="polite">
			Analyzing {player.track.title}... {progressPercent}%
		</div>
	{/if}
	<section class="showcase" aria-label="Buffered display modes">
		<header>
			<h2>Buffered display modes</h2>
			<p>All four `bufferedMode` options at a 35% played and 70% buffered position.</p>
		</header>
		<div class="showcase-grid">
			{#each bufferedModes as item (item.mode)}
				<div class="showcase-item">
					<span class="showcase-label">{item.label}</span>
					<WaveformSeeker
						peaks={showcasePeaks}
						duration={showcaseDuration}
						position={showcasePosition}
						buffered={showcaseBuffered}
						bufferedMode={item.mode}
						onseek={handleShowcaseSeek}
						label={`Buffered mode ${item.label} preview`}
						playedGradient={RainbowGradient}
					/>
				</div>
			{/each}
		</div>
	</section>
</section>

<style>
	.page {
		width: 100%;
		max-width: 1100px;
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
	.showcase {
		display: grid;
		gap: 14px;
		padding: 18px;
		border: 1px solid rgba(255, 255, 255, 0.08);
		border-radius: 16px;
		background: rgba(11, 12, 22, 0.72);
	}
	.showcase h2 {
		margin: 0 0 4px;
		font-size: 1.05rem;
		letter-spacing: -0.01em;
	}
	.showcase p {
		margin: 0;
		color: #9da3bf;
		font-size: 0.8rem;
	}
	.showcase-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
		gap: 16px;
	}
	.showcase-item {
		display: grid;
		gap: 6px;
		min-width: 0;
		color: #e9ebf7;
	}
	.showcase-label {
		color: #8b93b5;
		font-size: 0.75rem;
	}
</style>
