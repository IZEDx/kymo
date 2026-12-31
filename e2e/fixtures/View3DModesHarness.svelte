<script lang="ts">
	import { untrack } from 'svelte';
	import { Analyzer, type AnalyzerTap, type SpectrumFrame } from '../../src/lib/core/analyzer.js';
	import { Scene, Shape } from '../../src/lib/svelte/index.js';
	import type { Scene as KymoScene } from '../../src/lib/render/scene.js';

	let { mode = 'manual' }: { mode?: string } = $props();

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

	let debugOn = $state(
		untrack(() => mode === 'manual-debug' || mode === 'seed' || mode === 'default')
	);
	let propEnabled = $state(untrack(() => mode === 'manual' || mode === 'manual-debug'));
	let rotateOn = $state(true);
	let rerenders = $state(0);

	const debugOptions = $derived(
		mode === 'manual-debug'
			? { layers3D: false, collapsed: false, class: 'modes-debug' }
			: { layers3D: true, collapsed: false, class: 'modes-debug' }
	);

	const view3dConfig = $derived(
		mode === 'default'
			? undefined
			: mode === 'manual'
				? { enabled: propEnabled, rotate: rotateOn }
				: { enabled: propEnabled, rotate: rotateOn, marker: rerenders }
	);

	function handleReady(scene: KymoScene): void {
		(globalThis as { __kymoModesHarness?: { scene: KymoScene } }).__kymoModesHarness = {
			scene
		};
	}
</script>

<div class="modes">
	<div class="modes-controls">
		<button
			type="button"
			data-testid="prop-enabled-toggle"
			aria-pressed={propEnabled}
			onclick={() => (propEnabled = !propEnabled)}>view3d.enabled</button
		>
		<button type="button" data-testid="modes-debug-toggle" onclick={() => (debugOn = !debugOn)}>
			debug
		</button>
		<button
			type="button"
			data-testid="rotate-prop-toggle"
			onclick={() => (rotateOn = !rotateOn)}
		>
			rotate prop
		</button>
		<button type="button" data-testid="rerender" onclick={() => (rerenders += 1)}>
			rerender ({rerenders})
		</button>
	</div>
	<div class="modes-scene">
		<Scene
			{analyzer}
			debug={debugOn ? debugOptions : false}
			view3d={view3dConfig}
			onready={handleReady}
		>
			<Shape
				id="modes-backdrop"
				paint={{ shape: 'rect', fill: '#16213c' }}
				transform={{ anchor: 'fill' }}
			/>
			<Shape
				id="modes-card"
				paint={{ shape: 'ellipse', fill: '#ff6b6b' }}
				outline={{ style: 'corners', color: '#ffe066', thickness: 4 }}
				transform={{ anchor: 'center', scale: 0.36 }}
			/>
		</Scene>
	</div>
</div>

<style>
	.modes {
		display: grid;
		gap: 8px;
	}
	.modes-controls {
		display: flex;
		gap: 6px;
		flex-wrap: wrap;
	}
	.modes-scene {
		width: 480px;
		height: 320px;
	}
	:global(body) {
		margin: 0;
		background: #000;
		color: #eee;
		font-family: sans-serif;
	}
</style>
