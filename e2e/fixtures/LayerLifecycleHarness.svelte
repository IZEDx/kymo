<script lang="ts">
	import { Analyzer, type AnalyzerTap, type SpectrumFrame } from '../../src/lib/core/analyzer.js';
	import { Layer, Scene } from '../../src/lib/svelte/index.js';
	import type { Scene as KymoScene } from '../../src/lib/render/scene.js';
	import type { Transform } from '../../src/lib/core/transform.js';

	type LayerDesc = {
		params: { cornerRadius: number };
		paint: { shape: 'rect'; fill: string };
		outline?: { style: 'solid'; thickness: number; color: string };
		transform: Transform;
	};
	const fftSize = 128;
	const bins = fftSize / 2;
	const db = new Float32Array(bins).fill(-9);
	const wave = new Float32Array(fftSize);
	const frame: SpectrumFrame = {
		sampleRate: 48000,
		fftSize,
		mixDb: db,
		leftDb: db,
		rightDb: db,
		mixWave: wave,
		leftWave: wave,
		rightWave: wave
	};
	const tap: AnalyzerTap = { sampleRate: 48000, fftSize, read: () => frame };
	const analyzer = new Analyzer(tap, { fftSize });

	let descA: LayerDesc = $state({
		params: { cornerRadius: 0 },
		paint: { shape: 'rect' as const, fill: '#ff5d73' },
		outline: { style: 'solid' as const, thickness: 2, color: '#ffffff' },
		transform: { anchor: 'center', x: '-20%', y: 0, width: '15%', height: '15%' }
	});
	let descB: LayerDesc = $state({
		params: { cornerRadius: 0 },
		paint: { shape: 'rect' as const, fill: '#4f8cff' },
		transform: { anchor: 'center', x: 0, y: 0, width: '15%', height: '15%' }
	});
	let descC: LayerDesc = $state({
		params: { cornerRadius: 0 },
		paint: { shape: 'rect' as const, fill: '#59d98e' },
		transform: { anchor: 'center', x: '20%', y: 0, width: '15%', height: '15%' }
	});

	function handleReady(instance: KymoScene): void {
		const calls: string[] = [];
		const original = instance.addLayer.bind(instance);
		instance.addLayer = (config) => {
			calls.push(config.id ?? 'auto');
			return original(config);
		};
		(
			globalThis as { __kymoLayerHarness?: { scene: KymoScene; calls: string[] } }
		).__kymoLayerHarness = { scene: instance, calls };
	}

	function updateA(): void {
		descA = {
			...descA,
			params: { cornerRadius: 6 },
			paint: { ...descA.paint, fill: '#ffe066' },
			outline: {
				...(descA.outline ?? { style: 'solid' as const, thickness: 2, color: '#ffffff' }),
				thickness: 6,
				color: '#ff0000'
			}
		};
	}

	function updateB(): void {
		descB = {
			...descB,
			params: { cornerRadius: 8 },
			paint: { ...descB.paint, fill: '#a78bfa' }
		};
	}

	function updateC(): void {
		descC = {
			...descC,
			params: { cornerRadius: 10 },
			paint: { ...descC.paint, fill: '#22d3ee' }
		};
	}
</script>

<div class="controls">
	<button type="button" data-testid="update-layer-a" onclick={updateA}>Update A</button>
	<button type="button" data-testid="update-layer-b" onclick={updateB}>Update B</button>
	<button type="button" data-testid="update-layer-c" onclick={updateC}>Update C</button>
</div>
<div class="harness-scene">
	<Scene {analyzer} onready={handleReady}>
		<Layer id="layer-a" type="shape" {...descA} />
		<Layer id="layer-b" type="shape" {...descB} />
		<Layer id="layer-c" type="shape" {...descC} />
	</Scene>
</div>

<style>
	.controls {
		display: flex;
		gap: 6px;
		padding: 6px;
	}
	.harness-scene {
		width: 320px;
		height: 200px;
	}
	:global(body) {
		margin: 0;
		background: #111;
		color: #fff;
	}
</style>
