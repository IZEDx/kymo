<script lang="ts">
	import { asset } from '$app/paths';
	import {
		LFO_RATE_OPTIONS,
		RainbowGradient,
		RainbowPalette,
		getSignalCurvePreset,
		type LfoRate
	} from '#lib/index.js';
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

	const expCurve = getSignalCurvePreset('exp')!.curve;
	const easeCurve = getSignalCurvePreset('ease')!.curve;
	const smoothstepCurve = getSignalCurvePreset('smoothstep')!.curve;
	let lfoRate = $state<LfoRate>('1/2');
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
				transform={{ opacity: 0.3 }}
			>
				<Reaction
					target="effects:brightness"
					mode="replace"
					signals={[
						{
							signal: { name: 'lfo', params: { rate: lfoRate, shape: 'sine' } },
							output: [-0.12, 0.12]
						}
					]}
				/>
				<Reaction
					target="effects:saturation"
					mode="replace"
					signals={[
						{
							signal: { name: 'lfo', params: { rate: '1', shape: 'triangle' } },
							output: [0.65, 1.35]
						}
					]}
				/>
				<Reaction
					target="effects:blur"
					mode="replace"
					signals={[
						{
							signal: { name: 'energy', params: { minHz: 20, maxHz: 200 } },
							input: [0, 0.8],
							curve: expCurve,
							output: [0, 50],
							attack: 0.1,
							release: 0.5
						}
					]}
				/>
				<Reaction
					target="effects:hue"
					mode="replace"
					signals={[
						{
							signal: { name: 'energy', params: { minHz: 20, maxHz: 200 } },
							input: [0, 0.5],
							curve: easeCurve,
							output: [0, 360]
						}
					]}
				/>
				<Reaction
					target="transform:opacity"
					mode="replace"
					signals={[
						{
							signal: { name: 'energy', params: { minHz: 20, maxHz: 200 } },
							input: [0, 0.3],
							curve: easeCurve,
							output: [0.5, 0.1]
						}
					]}
				/>
				<Reaction target="param:ripple" mode="add" compose="multiply">
					<Signal
						signal={{ name: 'energy', params: { minHz: 20, maxHz: 150 } }}
						input={[0, 0.3]}
						curve={smoothstepCurve}
						output={[0, 2]}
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
					anchor: 'leftCenter',
					width: '50%',
					height: '20%'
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
					anchor: 'rightCenter',
					width: '50%',
					height: '20%'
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
				transform={{ width: '85%', height: '85%' }}
			>
				<Reaction target="transform:scale" mode="add" compose="multiply">
					<Signal signal="beat" output={[0, -0.1]} release={1} />
					<Signal
						signal={{ name: 'energy', params: { minHz: 20, maxHz: 150 } }}
						input={[0, 0.3]}
						curve={smoothstepCurve}
						output={[0, 1]}
					/>
				</Reaction>
				<Reaction target="paint:foreground.hue" mode="add" compose="add">
					<Signal
						signal={{ name: 'energy', params: { minHz: 20, maxHz: 200 } }}
						input={[0, 0.5]}
						output={[0, 270]}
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
					palette: RainbowPalette,
					thickness: 4
				}}
				transform={{ width: '75%', height: '75%' }}
			>
				<Reaction target="transform:scale" mode="add" compose="multiply">
					<Signal signal="beat" output={[0, -0.3]} release={0.7} />
					<Signal
						signal={{ name: 'energy', params: { minHz: 20, maxHz: 150 } }}
						input={[0, 0.3]}
						curve={smoothstepCurve}
						output={[0, 1]}
					/>
				</Reaction>
				<Reaction target="paint:foreground.hue" mode="add" compose="add">
					<Signal
						signal={{ name: 'energy', params: { minHz: 20, maxHz: 200 } }}
						input={[0, 0.5]}
						output={[0, 360]}
					/>
					<Signal
						signal={{ name: 'energy', params: { minHz: 200, maxHz: 10000 } }}
						input={[0, 1]}
						output={[0, -360]}
					/>
				</Reaction>
			</RadialSpectrum>
		</Scene>
	{/if}
	<label class="lfo-control">
		<span>LFO note length</span>
		<select
			aria-label="LFO note length"
			value={lfoRate}
			onchange={(event) => (lfoRate = event.currentTarget.value as LfoRate)}
		>
			{#each LFO_RATE_OPTIONS as option (option.rate)}
				<option value={option.rate}>{option.label}</option>
			{/each}
		</select>
	</label>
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
	.lfo-control {
		position: absolute;
		top: 16px;
		right: 16px;
		z-index: 10;
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 6px 10px;
		border: 1px solid rgba(255, 255, 255, 0.16);
		border-radius: 9px;
		background: rgba(8, 10, 20, 0.55);
		color: #e9ebf7;
		font-size: 0.78rem;
	}
	.lfo-control select {
		padding: 3px 6px;
		border: 1px solid rgba(255, 255, 255, 0.2);
		border-radius: 6px;
		background: #0a0b18;
		color: inherit;
		font: inherit;
	}
	.lfo-control select:focus-visible {
		outline: 2px solid #7cc4ff;
		outline-offset: 2px;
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
