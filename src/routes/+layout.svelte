<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import favicon from '#lib/assets/favicon.svg';
	import { setDemoAudio } from './demo-audio-context.js';
	import { DEMO_AUDIO_URL } from './demo-audio.js';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	let audio = $state<HTMLAudioElement | null>(null);
	setDemoAudio(() => audio);

	const links = [
		{ href: '/', label: 'Overview' },
		{ href: '/spectrum', label: 'Spectrum' },
		{ href: '/fullscreen', label: 'Fullscreen' },
		{ href: '/waveform', label: 'Waveform' },
		{ href: '/psyscope', label: 'Psyscope' },
		{ href: '/spatial', label: 'Spatial' }
	] as const;

	const pathname = $derived(page.url.pathname);
	const trackName = DEMO_AUDIO_URL.split('/').pop() ?? DEMO_AUDIO_URL;
</script>

<svelte:head>
	<title>Kymo audio visualizer</title>
	<link rel="icon" href={favicon} />
</svelte:head>

<div class="shell">
	<aside class="sidebar">
		<p class="brand">Kymo</p>
		<nav aria-label="Demos">
			{#each links as link (link.href)}
				<a
					href={resolve(link.href)}
					aria-current={pathname === link.href ? 'page' : undefined}
				>
					{link.label}
				</a>
			{/each}
		</nav>
	</aside>

	<main class="content">
		{@render children()}
	</main>

	<div class="player" role="region" aria-label="Audio player">
		<span class="track">
			<span class="track-label">Now playing</span>
			{trackName}
		</span>
		<audio bind:this={audio} src={DEMO_AUDIO_URL} controls preload="auto"></audio>
	</div>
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
	:global(audio) {
		color-scheme: dark;
	}

	.shell {
		display: grid;
		grid-template-columns: 220px minmax(0, 1fr);
		grid-template-rows: minmax(0, 1fr) auto;
		height: 100dvh;
		min-height: 0;
		overflow: hidden;
	}

	.sidebar {
		grid-column: 1;
		grid-row: 1 / span 2;
		display: flex;
		flex-direction: column;
		gap: 18px;
		padding: 24px 16px;
		border-right: 1px solid rgba(255, 255, 255, 0.08);
		background: #0b0c16;
		overflow-y: auto;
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

	.content {
		grid-column: 2;
		grid-row: 1;
		display: flex;
		flex-direction: column;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
	}

	.player {
		grid-column: 2;
		grid-row: 2;
		display: flex;
		align-items: center;
		gap: 16px;
		padding: 10px 20px;
		border-top: 1px solid rgba(255, 255, 255, 0.08);
		background: #0b0c16;
	}

	.track {
		flex: 0 1 auto;
		min-width: 0;
		max-width: 220px;
		overflow: hidden;
		color: #d6dbf5;
		font-size: 0.82rem;
		font-weight: 550;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.track-label {
		margin-right: 6px;
		color: #8b93b5;
		font-size: 0.7rem;
		font-weight: 500;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	.player audio {
		flex: 1 1 0;
		min-width: 0;
		width: 100%;
		height: 38px;
	}

	@media (max-width: 720px) {
		.shell {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: auto minmax(0, 1fr) auto;
		}

		.sidebar {
			grid-column: 1;
			grid-row: 1;
			flex-direction: row;
			flex-wrap: wrap;
			align-items: center;
			gap: 8px 14px;
			padding: 12px 16px;
			border-right: 0;
			border-bottom: 1px solid rgba(255, 255, 255, 0.08);
			overflow: visible;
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

		.content {
			grid-column: 1;
			grid-row: 2;
		}

		.player {
			grid-column: 1;
			grid-row: 3;
			gap: 10px;
			padding: 8px 12px;
		}

		.track {
			max-width: 120px;
		}

		.track-label {
			display: none;
		}
	}
</style>
