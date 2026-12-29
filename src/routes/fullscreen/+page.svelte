<script lang="ts">
	import { asset } from '$app/paths';
	import { RainbowGradient, RainbowPalette } from '#lib/index.js';
	import {
		Video,
		Oscilloscope,
		RadialSpectrum,
		Reaction,
		Scene,
		Signal,
		useMediaAnalyzer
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
</script>

<div class="stage">
	{#if error}
		<p class="error" role="alert">Analyzer error: {error.message}</p>
	{/if}
	{#if analyzer}
		<Scene {analyzer}>
			<Video
				src={asset('backdrop.mp4')}
				params={{ ripple: 0, speed: 1, strength: 2 }}
				paint={{ tint: RainbowGradient }}
				effects={{ blur: 0, brightness: 0, saturation: 1 }}
				transform={{ anchor: 'fill', opacity: 0.3 }}
			>
				<Reaction
					target="effects:brightness"
					mode="replace"
					signals={[
						{
							signal: { name: 'lfo', params: { rate: '1/2', shape: 'sine' } },
							to: [-0.12, 0.12]
						}
					]}
				/>
				<Reaction
					target="effects:saturation"
					mode="replace"
					signals={[
						{
							signal: { name: 'lfo', params: { rate: '1', shape: 'triangle' } },
							to: [0.65, 1.35]
						}
					]}
				/>
				<Reaction
					target="effects:blur"
					mode="replace"
					signals={[
						{
							signal: { name: 'energy', params: { minHz: 20, maxHz: 200 } },
							range: [0, 0.8],
							curve: 'exp',
							to: [0, 50],
							attack: 0.1,
							release: 0.5,
							smoothing: 0.2
						}
					]}
				/>
				<Reaction
					target="effects:hue"
					mode="replace"
					signals={[
						{
							signal: { name: 'energy', params: { minHz: 20, maxHz: 200 } },
							range: [0, 0.5],
							curve: 'ease',
							to: [0, 360],
							smoothing: 0.5
						}
					]}
				/>
				<Reaction
					target="transform:opacity"
					mode="replace"
					signals={[
						{
							signal: { name: 'energy', params: { minHz: 20, maxHz: 200 } },
							range: [0, 0.3],
							curve: 'ease',
							to: [0.5, 0.1],
							smoothing: 0.5
						}
					]}
				/>
				<Reaction target="param:ripple" mode="add" compose="multiply">
					<Signal
						signal={{ name: 'energy', params: { minHz: 20, maxHz: 150 } }}
						range={[0, 0.3]}
						curve="smoothstep"
						to={[0, 2]}
						smoothing={0.5}
					/>
				</Reaction>
			</Video>
			<Oscilloscope
				view={{
					channel: 'left',
					points: 64
				}}
				params={{
					gain: 1,
					windowSeconds: 1 / 40
				}}
				paint={{
					style: 'line',
					color: RainbowGradient,
					thickness: 5,
					zeroLine: { show: false }
				}}
				transform={{
					mirror: { x: false },
					anchor: 'left',
					scale: { x: 1, y: 0.2 },
					offset: { x: 0, y: 0 }
				}}
			></Oscilloscope>
			<Oscilloscope
				view={{
					channel: 'right',
					points: 64
				}}
				params={{
					gain: 1,
					windowSeconds: 1 / 40
				}}
				paint={{
					style: 'line',
					color: RainbowGradient,
					thickness: 5,
					zeroLine: { show: false }
				}}
				transform={{
					mirror: { x: true },
					anchor: 'right',
					scale: { x: 1, y: 0.2 },
					offset: { x: 0, y: 0 }
				}}
			></Oscilloscope>

			<RadialSpectrum
				id="radial"
				view={{
					minHz: 20,
					maxHz: 900,
					bands: 180,
					weighting: 'c',
					smoothing: 0.5,
					ceilingDb: 0,
					floorDb: -60
				}}
				params={{ radius: 0.15, gain: 1, mirror: true }}
				paint={{
					style: 'ghost',
					palette: RainbowPalette,
					thickness: 6
				}}
				transform={{ anchor: 'center', scale: 1.7 }}
			>
				<Reaction target="transform:scale" mode="add" compose="multiply">
					<Signal signal="beat" to={[0, -0.1]} release={1} />
					<Signal
						signal={{ name: 'energy', params: { minHz: 20, maxHz: 150 } }}
						range={[0, 0.3]}
						curve="smoothstep"
						to={[0, 1]}
						smoothing={0.1}
					/>
				</Reaction>
				<Reaction target="paint:foreground.hue" mode="add" compose="add">
					<Signal
						signal={{ name: 'energy', params: { minHz: 20, maxHz: 200 } }}
						range={[0, 0.5]}
						curve="linear"
						to={[0, 270]}
						smoothing={0.5}
					/>
				</Reaction>
			</RadialSpectrum>

			<RadialSpectrum
				id="radial"
				view={{
					minHz: 20,
					maxHz: 900,
					bands: 180,
					weighting: 'c',
					smoothing: 0.5,
					ceilingDb: 0,
					floorDb: -60
				}}
				params={{ radius: 0.2, gain: 1, mirror: true, cover: asset('pentransgram.png') }}
				paint={{
					restingRing: {
						show: false
					},
					style: 'fill',
					arrangement: 'curve',
					palette: RainbowPalette,
					thickness: 4
				}}
				transform={{ anchor: 'center', scale: 1.5 }}
			>
				<Reaction target="transform:scale" mode="add" compose="multiply">
					<Signal signal="beat" to={[0, -0.3]} release={0.7} />
					<Signal
						signal={{ name: 'energy', params: { minHz: 20, maxHz: 150 } }}
						range={[0, 0.3]}
						curve="smoothstep"
						to={[0, 1]}
						smoothing={0.1}
					/>
				</Reaction>
				<Reaction target="paint:foreground.hue" mode="add" compose="add">
					<Signal
						signal={{ name: 'energy', params: { minHz: 20, maxHz: 200 } }}
						range={[0, 0.5]}
						curve="linear"
						to={[0, 360]}
						smoothing={0.5}
					/>
					<Signal
						signal={{ name: 'energy', params: { minHz: 200, maxHz: 10000 } }}
						range={[0, 1]}
						curve="linear"
						to={[0, -360]}
						smoothing={0.1}
					/>
				</Reaction>
			</RadialSpectrum>
		</Scene>
	{/if}
</div>

<style>
	.stage {
		position: relative;
		flex: 1 1 0;
		min-height: 0;
		width: 100%;
		overflow: hidden;
		background: #000;
	}
	.stage :global(.kymo-scene) {
		position: absolute;
		inset: 0;
	}
	.error {
		position: absolute;
		top: 16px;
		left: 16px;
		z-index: 10;
		max-width: min(520px, calc(100% - 32px));
		margin: 0;
		padding: 10px 14px;
		border: 1px solid rgba(248, 113, 113, 0.45);
		border-radius: 10px;
		background: rgba(127, 29, 29, 0.55);
		color: #fecaca;
		font-size: 0.85rem;
	}
</style>
