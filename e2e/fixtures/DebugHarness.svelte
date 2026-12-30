<script lang="ts">
	import { Analyzer, type AnalyzerTap, type SpectrumFrame } from '../../src/lib/core/analyzer.js';
	import { Scene, Shape } from '../../src/lib/svelte/index.js';
	import type { Scene as KymoScene } from '../../src/lib/render/scene.js';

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

	function handleReady(scene: KymoScene): void {
		(globalThis as { __kymoDebugHarness?: { scene: KymoScene } }).__kymoDebugHarness = {
			scene
		};
	}
</script>

<div class="harness-scene">
	<Scene {analyzer} debug={{ collapsed: true, corner: 'topRight' }} onready={handleReady}>
		<Shape
			id="debug-backdrop"
			paint={{ shape: 'rect', fill: '#16213c' }}
			transform={{ anchor: 'fill' }}
		/>
		<Shape
			id="debug-card"
			paint={{ shape: 'ellipse', fill: '#ff6b6b' }}
			outline={{ style: 'corners', color: '#ffe066', thickness: 4 }}
			transform={{ anchor: 'center', scale: 0.36 }}
		/>
	</Scene>
</div>

<style>
	.harness-scene {
		width: 320px;
		height: 240px;
	}
	:global(body) {
		margin: 0;
		background: #000;
	}
</style>
