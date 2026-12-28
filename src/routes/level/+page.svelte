<script lang="ts">
	import { EmberGradient, RainbowGradient } from '#lib/index.js';
	import { Level, Reaction, Scene, Shape, Signal, useMediaAnalyzer } from '#lib/svelte/index.js';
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
		<h1>Level and shape primitives</h1>
	</header>
	{#if error}
		<p class="error" role="alert">Analyzer error: {error.message}</p>
	{/if}
	{#if analyzer}
		<div class="panel">
			<Scene {analyzer}>
				<Shape
					params={{ cornerRadius: 28 }}
					paint={{ shape: 'rect', fill: 'rgba(10, 12, 26, 0.72)' }}
					transform={{ anchor: 'fill', scale: 0.94 }}
				/>
				<Shape
					paint={{ shape: 'ellipse', fill: RainbowGradient }}
					transform={{ anchor: 'center', scale: 0.2 }}
				>
					<Reaction target="transform:scale" mode="multiply" compose="add">
						<Signal
							signal="energy"
							range={[0, 0.8]}
							curve="ease"
							to={[1, 1.5]}
							attack={0.02}
							release={0.35}
							smoothing={0.08}
						/>
					</Reaction>
				</Shape>
				<Level
					params={{ gain: 1.1, smoothing: 0.08 }}
					paint={{
						orientation: 'horizontal',
						fill: EmberGradient,
						track: { show: true, color: 'rgba(230, 235, 255, 0.14)' }
					}}
					transform={{
						anchor: 'bottom',
						scale: { x: 0.82, y: 0.14 },
						offset: { x: 0, y: 0.07 }
					}}
				/>
				<Level
					params={{ gain: 1.4, minHz: 20, maxHz: 200, smoothing: 0.08 }}
					paint={{
						orientation: 'vertical',
						fill: RainbowGradient,
						track: { show: true, color: 'rgba(230, 235, 255, 0.14)' }
					}}
					transform={{
						anchor: 'right',
						scale: { x: 0.12, y: 0.66 },
						offset: { x: -0.04, y: 0.02 }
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
