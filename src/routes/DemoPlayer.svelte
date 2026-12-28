<script lang="ts">
	import Pause from '@lucide/svelte/icons/pause';
	import Play from '@lucide/svelte/icons/play';
	import SkipBack from '@lucide/svelte/icons/skip-back';
	import SkipForward from '@lucide/svelte/icons/skip-forward';
	import Volume2 from '@lucide/svelte/icons/volume-2';
	import VolumeX from '@lucide/svelte/icons/volume-x';
	import { RainbowGradient } from '#lib/index.js';
	import { WaveformSeeker, type WaveformBufferedMode } from '#lib/svelte/index.js';
	import type { AnalysisProgress } from '#lib/analysis/index.js';
	import { DEMO_TRACKS, type DemoTrack } from './demo-audio.js';
	import type { DemoPreAnalysisStatus } from './demo-player-context.js';

	type ComponentProps = {
		/** Track currently loaded in the shared audio element. */
		track: DemoTrack;
		/** Waveform amplitudes for the current track, or `null` while pre-analysis loads. */
		peaks: readonly number[] | null;
		/** Current track duration in seconds. */
		duration: number;
		/** Current playback position in seconds. */
		position: number;
		/** Buffered duration in seconds. */
		buffered: number;
		/** Whether the shared audio element is currently playing. */
		playing: boolean;
		/** Current output volume in `0..1`; mute is tracked separately so unmuting restores this level. */
		volume: number;
		/** Whether the shared audio element is muted. */
		muted: boolean;
		/** Lifecycle state of the current track's cooperative pre-analysis. */
		preAnalysisStatus: DemoPreAnalysisStatus;
		/** Latest pre-analysis progress snapshot while loading, or `null` when idle. */
		preAnalysisProgress: AnalysisProgress | null;
		onselecttrack: (trackId: string) => void;
		onlocalfile: (file: File) => void;
		onseek: (seconds: number) => void;
		ontoggleplay: () => void;
		onprevious: () => void;
		onnext: () => void;
		onvolumeinput: (volume: number) => void;
		ontogglemute: () => void;
	};

	const LOCAL_FILE_VALUE = '__local__';
	const BUFFERED_MODES: readonly { value: WaveformBufferedMode; label: string }[] = [
		{ value: 'line', label: 'Line (default)' },
		{ value: 'region', label: 'Region' },
		{ value: 'waveform', label: 'Waveform' },
		{ value: 'none', label: 'None' }
	];

	let {
		track,
		peaks,
		duration,
		position,
		buffered,
		playing,
		volume,
		muted,
		preAnalysisStatus,
		preAnalysisProgress,
		onselecttrack,
		onlocalfile,
		onseek,
		ontoggleplay,
		onprevious,
		onnext,
		onvolumeinput,
		ontogglemute
	}: ComponentProps = $props();

	let fileInput = $state<HTMLInputElement | null>(null);
	let bufferedMode = $state<WaveformBufferedMode>('line');
	const analysisPercent = $derived(
		Math.round(Math.min(1, Math.max(0, preAnalysisProgress?.fraction ?? 0)) * 100)
	);

	function handleTrackChange(event: Event & { currentTarget: HTMLSelectElement }): void {
		const value = event.currentTarget.value;
		if (value === LOCAL_FILE_VALUE) {
			event.currentTarget.value = track.id;
			fileInput?.click();
			return;
		}
		onselecttrack(value);
	}

	function handleFileChange(event: Event & { currentTarget: HTMLInputElement }): void {
		const file = event.currentTarget.files?.[0] ?? null;
		event.currentTarget.value = '';
		if (file) onlocalfile(file);
	}
</script>

<div class="demo-player">
	<div class="track-info">
		<span class="track-title" title={track.title}>{track.title}</span>
		<span class="track-artist">{track.artist}</span>
	</div>

	<select class="track-select" aria-label="Track" value={track.id} onchange={handleTrackChange}>
		{#if track.local}
			<option value={track.id}>{track.title} — Local file</option>
		{/if}
		{#each DEMO_TRACKS as item (item.id)}
			<option value={item.id}>{item.title} — {item.artist}</option>
		{/each}
		<option value={LOCAL_FILE_VALUE}>Open local file…</option>
	</select>
	{#if preAnalysisStatus === 'loading'}
		<div class="analysis-progress" role="status" aria-live="polite">
			<span>Analyzing {track.title}… {analysisPercent}%</span>
			<progress
				max="1"
				value={preAnalysisProgress?.fraction ?? 0}
				aria-label="Pre-analysis progress"
			></progress>
		</div>
	{/if}
	<input
		bind:this={fileInput}
		class="local-file-input"
		type="file"
		accept="audio/*,.mp3,.m4a,.wav,.ogg,.flac,.aac,.opus"
		aria-label="Open local audio file"
		onchange={handleFileChange}
	/>

	<label class="buffered-mode-control">
		<span>Buffered display</span>
		<select class="buffered-mode-select" bind:value={bufferedMode}>
			{#each BUFFERED_MODES as item (item.value)}
				<option value={item.value}>{item.label}</option>
			{/each}
		</select>
	</label>

	<WaveformSeeker
		{peaks}
		{duration}
		{position}
		{buffered}
		{bufferedMode}
		{onseek}
		label="Playback position"
		playedGradient={RainbowGradient}
	/>

	<div class="controls">
		<button
			type="button"
			class="icon-button"
			aria-label="Previous track"
			title="Previous track"
			onclick={onprevious}
		>
			<SkipBack class="player-icon" />
		</button>

		<button
			type="button"
			class="icon-button play-button"
			aria-label={playing ? 'Pause' : 'Play'}
			title={playing ? 'Pause' : 'Play'}
			onclick={ontoggleplay}
		>
			{#if playing}
				<Pause class="player-icon" />
			{:else}
				<Play class="player-icon" />
			{/if}
		</button>

		<button
			type="button"
			class="icon-button"
			aria-label="Next track"
			title="Next track"
			onclick={onnext}
		>
			<SkipForward class="player-icon" />
		</button>

		<div class="volume" role="group" aria-label="Volume controls">
			<input
				class="volume-slider"
				type="range"
				min="0"
				max="1"
				step="0.01"
				value={volume}
				aria-label="Volume"
				aria-valuetext={`${Math.round(volume * 100)}%`}
				oninput={(event) => onvolumeinput(event.currentTarget.valueAsNumber)}
			/>
			<button
				type="button"
				class="icon-button"
				aria-label={muted ? 'Unmute' : 'Mute'}
				title={muted ? 'Unmute' : 'Mute'}
				onclick={ontogglemute}
			>
				{#if muted}
					<VolumeX class="player-icon" />
				{:else}
					<Volume2 class="player-icon" />
				{/if}
			</button>
		</div>
	</div>
</div>

<style>
	.demo-player {
		display: flex;
		flex-direction: column;
		gap: 10px;
		min-width: 0;
		color: #e9ebf7;
		font-size: 0.82rem;
	}

	.track-info {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
	}

	.track-title {
		overflow: hidden;
		font-size: 0.88rem;
		font-weight: 650;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.track-artist {
		overflow: hidden;
		color: #8b93b5;
		font-size: 0.72rem;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.track-select {
		width: 100%;
		min-width: 0;
		padding: 6px 8px;
		border: 1px solid rgba(255, 255, 255, 0.12);
		border-radius: 8px;
		background: #07070d;
		color: #e9ebf7;
		font: inherit;
		font-size: 0.78rem;
	}

	.track-select:focus-visible,
	.buffered-mode-select:focus-visible {
		outline: 2px solid #a9b4ff;
		outline-offset: 2px;
	}

	.buffered-mode-control {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		color: #8b93b5;
		font-size: 0.72rem;
	}

	.buffered-mode-select {
		min-width: 0;
		max-width: 62%;
		padding: 4px 6px;
		border: 1px solid rgba(255, 255, 255, 0.12);
		border-radius: 6px;
		background: #07070d;
		color: #e9ebf7;
		font: inherit;
		font-size: 0.72rem;
	}

	.local-file-input {
		display: none;
	}

	.analysis-progress {
		display: flex;
		flex-direction: column;
		gap: 4px;
		color: #9da3bf;
		font-size: 0.72rem;
	}

	.analysis-progress progress {
		width: 100%;
		height: 4px;
		overflow: hidden;
		border: 0;
		border-radius: 999px;
		accent-color: #7c8cf8;
		background: rgba(255, 255, 255, 0.08);
	}

	.analysis-progress progress::-webkit-progress-bar {
		background: rgba(255, 255, 255, 0.08);
	}

	.controls {
		display: flex;
		align-items: center;
		gap: 4px;
		min-width: 0;
	}

	.icon-button {
		display: grid;
		flex: 0 0 auto;
		place-items: center;
		width: 32px;
		height: 32px;
		padding: 0;
		border: 1px solid transparent;
		border-radius: 8px;
		background: transparent;
		color: #cfd5f2;
		cursor: pointer;
		transition:
			background-color 120ms ease,
			color 120ms ease;
	}

	.icon-button:hover {
		background: rgba(255, 255, 255, 0.08);
		color: #ffffff;
	}

	.icon-button:focus-visible {
		outline: 2px solid #a9b4ff;
		outline-offset: 2px;
	}

	.play-button {
		background: rgba(124, 140, 248, 0.2);
		color: #ffffff;
	}

	.play-button:hover {
		background: rgba(124, 140, 248, 0.32);
	}

	:global(.player-icon) {
		flex-shrink: 0;
		width: 1rem;
		height: 1rem;
	}

	.volume {
		display: flex;
		align-items: center;
		gap: 2px;
		min-width: 0;
		margin-left: auto;
	}

	.volume-slider {
		width: 0;
		min-width: 0;
		height: 4px;
		margin: 0;
		opacity: 0;
		accent-color: #7c8cf8;
		cursor: pointer;
		transition:
			width 160ms ease,
			opacity 160ms ease;
	}

	.volume:hover .volume-slider,
	.volume:focus-within .volume-slider {
		width: 68px;
		opacity: 1;
	}

	.volume-slider:focus-visible {
		outline: 2px solid #a9b4ff;
		outline-offset: 2px;
	}

	@media (hover: none), (pointer: coarse) {
		.volume-slider {
			width: 68px;
			opacity: 1;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.icon-button,
		.volume-slider {
			transition: none;
		}
	}
</style>
