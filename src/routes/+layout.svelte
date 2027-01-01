<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import type { AnalysisProgress, PreAnalysis } from '#lib/analysis/index.js';
	import favicon from '#lib/assets/favicon.svg';
	import { setDemoAudio } from './demo-audio-context.js';
	import {
		DEFAULT_TRACK_INDEX,
		DEMO_TRACKS,
		forgetDemoPreAnalysis,
		loadDemoPreAnalysisForTrack,
		type DemoTrack
	} from './demo-audio.js';
	import { setDemoPlayer, type DemoPreAnalysisStatus } from './demo-player-context.js';
	import DemoPlayer from './DemoPlayer.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	let audio = $state<HTMLAudioElement | null>(null);
	setDemoAudio(() => audio);

	let trackIndex = $state(DEFAULT_TRACK_INDEX);
	let localTrack = $state<DemoTrack | null>(null);
	let activeObjectUrl: string | null = null;
	const currentTrack = $derived(localTrack ?? DEMO_TRACKS[trackIndex] ?? DEMO_TRACKS[0]);
	let duration = $state(0);
	let position = $state(0);
	let buffered = $state(0);
	let playing = $state(false);
	let volume = $state(0.8);
	let muted = $state(false);

	let preAnalysis = $state<PreAnalysis | null>(null);
	let preAnalysisStatus = $state<DemoPreAnalysisStatus>('loading');
	let preAnalysisProgress = $state<AnalysisProgress | null>(null);
	let preAnalysisError = $state<Error | null>(null);
	let preAnalysisRequest = 0;

	const playerContext = {
		get track() {
			return currentTrack;
		},
		get preAnalysis() {
			return preAnalysis;
		},
		get preAnalysisStatus() {
			return preAnalysisStatus;
		},
		get preAnalysisProgress() {
			return preAnalysisProgress;
		},
		get preAnalysisError() {
			return preAnalysisError;
		}
	};
	setDemoPlayer(playerContext);

	const links = [
		{ href: '/', label: 'Overview' },
		{ href: 'spectrum/', label: 'Spectrum' },
		{ href: 'radial/', label: 'Radial' },
		{ href: 'oscilloscope/', label: 'Oscilloscope' },
		{ href: 'fullscreen/', label: 'Fullscreen' },
		{ href: 'text/', label: 'Text' },
		{ href: 'image/', label: 'Image' },
		{ href: 'waveform/', label: 'Waveform' },
		{ href: 'psyscope/', label: 'Psyscope' },
		{ href: 'spatial/', label: 'Spatial' },
		{ href: 'level/', label: 'Level' },
		{ href: 'manipulation/', label: 'Manipulation' },
		{ href: 'curve/', label: 'Curve' }
	] as const;

	const pathname = $derived(page.url.pathname);

	function isActiveRoute(href: (typeof links)[number]['href']): boolean {
		return pathname === resolve(href);
	}

	const effectiveDuration = $derived(duration > 0 ? duration : (preAnalysis?.duration ?? 0));

	let loadedTrackUrl = '';

	function clampVolume(value: number): number {
		return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0.8;
	}

	function startPlayback(): void {
		if (!audio) return;
		try {
			const result = audio.play();
			void result?.catch((cause: unknown) => {
				if (cause instanceof DOMException && cause.name === 'AbortError') return;
				playing = false;
			});
		} catch {
			playing = false;
		}
	}

	function syncBuffered(): void {
		if (!audio || audio.buffered.length === 0) {
			buffered = 0;
			return;
		}
		const end = audio.buffered.end(audio.buffered.length - 1);
		buffered = Number.isFinite(end) ? end : 0;
	}

	function handleLoadedMetadata(): void {
		if (!audio) return;
		duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
		position = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
		syncBuffered();
	}

	function handleDurationChange(): void {
		if (!audio) return;
		duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
	}

	function handleTimeUpdate(): void {
		if (!audio) return;
		position = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
	}

	function releaseObjectUrl(url: string | null): void {
		if (!url) return;
		if (activeObjectUrl === url) activeObjectUrl = null;
		forgetDemoPreAnalysis(url);
		setTimeout(() => URL.revokeObjectURL(url), 0);
	}

	function clearLocalTrack(): void {
		const url = activeObjectUrl;
		localTrack = null;
		releaseObjectUrl(url);
	}

	function selectTrack(trackId: string): void {
		const index = DEMO_TRACKS.findIndex((track) => track.id === trackId);
		if (index < 0) return;
		if (localTrack || index !== trackIndex) {
			clearLocalTrack();
			trackIndex = index;
		}
	}

	function selectLocalFile(file: File): void {
		const previous = activeObjectUrl;
		const url = URL.createObjectURL(file);
		activeObjectUrl = url;
		localTrack = {
			id: 'local-file',
			title: file.name,
			artist: 'Local file',
			filename: file.name,
			url,
			local: true,
			size: file.size
		};
		releaseObjectUrl(previous);
	}

	function stepTrack(delta: number): void {
		const count = DEMO_TRACKS.length;
		if (localTrack) clearLocalTrack();
		trackIndex = (trackIndex + delta + count) % count;
	}

	function togglePlayback(): void {
		if (!audio) return;
		if (audio.paused) {
			if (audio.ended) {
				audio.currentTime = 0;
				position = 0;
			}
			startPlayback();
		} else {
			audio.pause();
		}
	}

	function seek(seconds: number): void {
		if (!audio || !Number.isFinite(seconds)) return;
		const limit =
			duration > 0
				? duration
				: Number.isFinite(audio.duration) && audio.duration > 0
					? audio.duration
					: 0;
		if (!(limit > 0)) return;
		const target = Math.min(limit, Math.max(0, seconds));
		if (audio.readyState >= 1) {
			try {
				audio.currentTime = target;
			} catch {
				// The element is not seekable until metadata arrives; keep the visual position in sync.
			}
		}
		position = target;
	}

	function setVolume(value: number): void {
		volume = clampVolume(value);
	}

	function toggleMute(): void {
		muted = !muted;
	}

	$effect(() => {
		const track = currentTrack;
		const request = ++preAnalysisRequest;
		const controller = new AbortController();
		preAnalysis = null;
		preAnalysisProgress = null;
		preAnalysisStatus = 'loading';
		preAnalysisError = null;
		void loadDemoPreAnalysisForTrack(track, {
			signal: controller.signal,
			onProgress: (progress) => {
				if (request !== preAnalysisRequest) return;
				preAnalysisProgress = progress;
			}
		}).then(
			(analysis) => {
				if (request !== preAnalysisRequest) return;
				preAnalysis = analysis;
				preAnalysisStatus = 'ready';
			},
			(cause: unknown) => {
				if (request !== preAnalysisRequest || controller.signal.aborted) return;
				preAnalysisError = cause instanceof Error ? cause : new Error(String(cause));
				preAnalysisProgress = null;
				preAnalysisStatus = 'error';
			}
		);
		return () => controller.abort();
	});

	$effect(() => {
		const track: DemoTrack = currentTrack;
		const element = audio;
		if (!element || loadedTrackUrl === track.url) return;
		const shouldResume = untrack(() => playing);
		loadedTrackUrl = track.url;
		position = 0;
		duration = 0;
		buffered = 0;
		if (!shouldResume) playing = false;
		element.setAttribute('src', track.url);
		element.load();
		if (shouldResume) startPlayback();
	});

	$effect(() => {
		const element = audio;
		if (!element) return;
		element.volume = clampVolume(volume);
		element.muted = muted;
	});

	onDestroy(() => {
		if (activeObjectUrl) {
			forgetDemoPreAnalysis(activeObjectUrl);
			URL.revokeObjectURL(activeObjectUrl);
			activeObjectUrl = null;
		}
	});
</script>

<svelte:head>
	<title>Kymo audio visualizer</title>
	<link rel="icon" href={favicon} />
</svelte:head>

<div class="shell">
	<aside class="sidebar">
		<div class="sidebar-nav">
			<p class="brand">Kymo</p>
			<nav aria-label="Demos">
				{#each links as link (link.href)}
					<a
						href={resolve(link.href)}
						aria-current={isActiveRoute(link.href) ? 'page' : undefined}
					>
						{link.label}
					</a>
				{/each}
			</nav>
		</div>

		<div class="sidebar-player" role="region" aria-label="Audio player">
			<audio
				bind:this={audio}
				class="audio-engine"
				preload="auto"
				aria-hidden="true"
				onloadedmetadata={handleLoadedMetadata}
				ondurationchange={handleDurationChange}
				ontimeupdate={handleTimeUpdate}
				onprogress={syncBuffered}
				onseeked={handleTimeUpdate}
				onplay={() => (playing = true)}
				onpause={() => (playing = false)}
				onended={() => {
					playing = false;
					if (duration > 0) position = duration;
				}}
			></audio>
			<DemoPlayer
				track={currentTrack}
				peaks={preAnalysis?.waveform ?? null}
				duration={effectiveDuration}
				{position}
				{buffered}
				{playing}
				{volume}
				{muted}
				{preAnalysisStatus}
				{preAnalysisProgress}
				onselecttrack={selectTrack}
				onlocalfile={selectLocalFile}
				onseek={seek}
				ontoggleplay={togglePlayback}
				onprevious={() => stepTrack(-1)}
				onnext={() => stepTrack(1)}
				onvolumeinput={setVolume}
				ontogglemute={toggleMute}
			/>
		</div>
	</aside>

	<main class="content">
		{@render children()}
	</main>
</div>

<style>
	:global(html),
	:global(body) {
		margin: 0;
		min-height: 100%;
		background: #07070d;
		color: #e9ebf7;
		font-family:
			ui-sans-serif,
			system-ui,
			-apple-system,
			BlinkMacSystemFont,
			'Segoe UI',
			sans-serif;
	}
	:global(*) {
		box-sizing: border-box;
	}
	:global(a) {
		color: #a9b4ff;
	}

	.shell {
		display: grid;
		grid-template-columns: 280px minmax(0, 1fr);
		grid-template-rows: minmax(0, 1fr);
		height: 100dvh;
		min-height: 0;
		overflow: hidden;
	}

	.sidebar {
		grid-column: 1;
		grid-row: 1;
		display: flex;
		flex-direction: column;
		min-height: 0;
		border-right: 1px solid rgba(255, 255, 255, 0.08);
		background: #0b0c16;
		overflow-y: auto;
		overscroll-behavior: contain;
	}

	.sidebar-nav {
		display: flex;
		flex-direction: column;
		gap: 18px;
		padding: 24px 16px 16px;
	}

	.brand {
		margin: 0;
		padding: 0 10px;
		font-size: 1.15rem;
		font-weight: 700;
		letter-spacing: -0.02em;
	}

	nav {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	nav a {
		display: block;
		padding: 9px 10px;
		border-radius: 8px;
		color: #b7bfe6;
		font-size: 0.9rem;
		font-weight: 550;
		text-decoration: none;
		transition:
			background 120ms ease,
			color 120ms ease;
	}

	nav a:hover {
		background: rgba(255, 255, 255, 0.06);
		color: #ffffff;
	}

	nav a[aria-current='page'] {
		background: rgba(124, 140, 248, 0.2);
		color: #ffffff;
	}

	nav a:focus-visible {
		outline: 2px solid #a9b4ff;
		outline-offset: 2px;
	}

	.sidebar-player {
		position: sticky;
		bottom: 0;
		z-index: 2;
		margin-top: auto;
		padding: 12px 16px 16px;
		border-top: 1px solid rgba(255, 255, 255, 0.08);
		background: #0b0c16;
	}

	.audio-engine {
		display: none;
	}

	.content {
		grid-column: 2;
		grid-row: 1;
		display: flex;
		flex-direction: column;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
	}

	@media (max-width: 720px) {
		.shell {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: auto minmax(0, 1fr);
		}

		.sidebar {
			grid-column: 1;
			grid-row: 1;
			overflow: visible;
			border-right: 0;
			border-bottom: 1px solid rgba(255, 255, 255, 0.08);
		}

		.sidebar-nav {
			flex-direction: row;
			flex-wrap: wrap;
			align-items: center;
			gap: 8px 14px;
			padding: 12px 16px 0;
		}

		.brand {
			padding: 0;
		}

		nav {
			flex-direction: row;
			flex-wrap: wrap;
			gap: 2px;
		}

		nav a {
			padding: 7px 9px;
		}

		.sidebar-player {
			position: static;
			margin-top: 0;
			padding: 10px 16px 14px;
		}

		.content {
			grid-column: 1;
			grid-row: 2;
		}
	}
</style>
