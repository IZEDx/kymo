<script lang="ts">
	import { Analyzer, type AnalyzerTap, type SpectrumFrame } from '../../src/lib/core/analyzer.js';
	import type { OrderId } from '../../src/lib/core/layer.js';
	import { Layer, Scene, Shape, Video } from '../../src/lib/svelte/index.js';
	import type { Scene as KymoScene } from '../../src/lib/render/scene.js';
	import LayerOrderNested from './LayerOrderNested.svelte';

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

	type Item = { id: string; fill: string; orderId?: OrderId };
	let items = $state<Item[]>([
		{ id: 'item-a', fill: '#ff0000' },
		{ id: 'item-b', fill: '#00ff00' },
		{ id: 'item-c', fill: '#0000ff' }
	]);
	let showConditional = $state(true);
	let swapType = $state<'shape' | 'level'>('shape');
	let overrideOrder = $state<OrderId | undefined>(undefined);
	let secondItems = $state<Item[]>([
		{ id: 'second-a', fill: '#ff8800' },
		{ id: 'second-b', fill: '#8800ff' }
	]);
	let videoItems = $state<Array<{ id: string; kind: 'video' | 'shape'; fill: string }>>([
		{ id: 'video-one', kind: 'video', fill: '#ff0000' },
		{ id: 'video-shape', kind: 'shape', fill: '#0000ff' },
		{ id: 'video-two', kind: 'video', fill: '#00ff00' }
	]);

	const calls: string[] = [];
	let mainScene: KymoScene | null = null;
	let secondScene: KymoScene | null = null;
	let nestedScene: KymoScene | null = null;
	let videoScene: KymoScene | null = null;

	function track(scene: KymoScene, prefix: string): KymoScene {
		const originalAdd = scene.addLayer.bind(scene);
		const originalRemove = scene.removeLayer.bind(scene);
		scene.addLayer = (config) => {
			calls.push(`${prefix}:add:${config.id ?? 'auto'}:${String(config.orderId)}`);
			return originalAdd(config);
		};
		scene.removeLayer = (id) => {
			calls.push(`${prefix}:remove:${id}`);
			return originalRemove(id);
		};
		return scene;
	}

	function handleMainReady(instance: KymoScene): void {
		mainScene = track(instance, 'main');
		expose();
	}
	function handleSecondReady(instance: KymoScene): void {
		secondScene = track(instance, 'second');
		expose();
	}
	function handleNestedReady(instance: KymoScene): void {
		nestedScene = track(instance, 'nested');
		expose();
	}
	function handleVideoReady(instance: KymoScene): void {
		videoScene = track(instance, 'video');
		expose();
	}

	function pixel(
		scene: KymoScene | null,
		x: number,
		y: number
	): [number, number, number, number] {
		if (!scene) throw new Error('Scene is not ready.');
		scene.frame(1);
		const canvas = scene.canvas;
		const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
		if (!gl) throw new Error('Missing WebGL context.');
		const width = 320;
		const height = 240;
		const ratioX = canvas.width / width;
		const ratioY = canvas.height / height;
		const px = Math.max(0, Math.min(canvas.width - 1, Math.round(x * ratioX)));
		const py = Math.max(0, Math.min(canvas.height - 1, Math.round((height - 1 - y) * ratioY)));
		const out = new Uint8Array(4);
		gl.readPixels(px, py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, out);
		return [out[0] ?? 0, out[1] ?? 0, out[2] ?? 0, out[3] ?? 0];
	}

	const api = {
		calls: () => [...calls],
		clearCalls: () => {
			calls.length = 0;
		},
		ids: (key: 'main' | 'second' | 'nested' | 'video' = 'main') =>
			(key === 'main'
				? mainScene
				: key === 'second'
					? secondScene
					: key === 'nested'
						? nestedScene
						: videoScene
			)?.layerIds ?? [],
		pixel: (key: 'main' | 'second' | 'nested' | 'video', x: number, y: number) =>
			pixel(
				key === 'main'
					? mainScene
					: key === 'second'
						? secondScene
						: key === 'nested'
							? nestedScene
							: videoScene,
				x,
				y
			),
		reorder(ids: string[]): void {
			items = ids
				.map((id) => items.find((item) => item.id === id))
				.filter((item): item is Item => Boolean(item));
		},
		setItemOrder(id: string, orderId: OrderId | undefined): void {
			items = items.map((item) => (item.id === id ? { ...item, orderId } : item));
		},
		setItemFill(id: string, fill: string): void {
			items = items.map((item) => (item.id === id ? { ...item, fill } : item));
		},
		addItem(id: string, fill: string, orderId?: OrderId): void {
			items = [...items, { id, fill, ...(orderId !== undefined ? { orderId } : {}) }];
		},
		removeItem(id: string): void {
			items = items.filter((item) => item.id !== id);
		},
		setConditional(show: boolean): void {
			showConditional = show;
		},
		setSwapType(type: 'shape' | 'level'): void {
			swapType = type;
		},
		setOverride(orderId: OrderId | undefined): void {
			overrideOrder = orderId;
		},
		reorderSecond(ids: string[]): void {
			secondItems = ids
				.map((id) => secondItems.find((item) => item.id === id))
				.filter((item): item is Item => Boolean(item));
		},
		reorderVideo(ids: string[]): void {
			videoItems = ids
				.map((id) => videoItems.find((item) => item.id === id))
				.filter((item): item is (typeof videoItems)[number] => Boolean(item));
		}
	};

	function expose(): void {
		(globalThis as { __kymoLayerOrderHarness?: typeof api }).__kymoLayerOrderHarness = api;
	}
	expose();
</script>

{#snippet snippetLayer()}
	<Shape
		id="snippet"
		paint={{ shape: 'rect', fill: '#ffffff' }}
		transform={{ anchor: 'center', offset: { x: -0.3, y: 0.25 }, scale: 0.12 }}
	/>
{/snippet}

<div class="harness-scene">
	<Scene {analyzer} onready={handleMainReady}>
		{#each items as item (item.id)}
			<Shape
				id={item.id}
				orderId={item.orderId}
				paint={{ shape: 'rect', fill: item.fill }}
				transform={{ anchor: 'center', scale: 0.5 }}
				outline={{ style: 'corners', color: '#ffffff', thickness: 3 }}
			/>
		{/each}
		{#if showConditional}
			<Shape
				id="conditional"
				paint={{ shape: 'rect', fill: '#ffff00' }}
				transform={{ anchor: 'center', offset: { x: -0.25, y: -0.2 }, scale: 0.16 }}
			/>
		{/if}
		<Layer
			id="swap"
			type={swapType}
			paint={{ fill: '#00ffff', shape: 'rect', orientation: 'horizontal' }}
			params={{ cornerRadius: 4, gain: 1 }}
			transform={{ anchor: 'center', offset: { x: 0.25, y: -0.2 }, scale: 0.2 }}
		/>
		<Shape
			id="override"
			orderId={overrideOrder}
			paint={{ shape: 'ellipse', fill: '#ff00ff' }}
			transform={{ anchor: 'center', offset: { x: 0, y: 0.25 }, scale: 0.16 }}
		/>
		<LayerOrderNested prefix="main" />
		{@render snippetLayer()}
		<div class="nested-scene">
			<Scene {analyzer} onready={handleNestedReady}>
				<Shape
					id="nested-a"
					paint={{ shape: 'rect', fill: '#aa0000' }}
					transform={{ anchor: 'center', scale: 0.4 }}
				/>
				<Shape
					id="nested-b"
					paint={{ shape: 'rect', fill: '#0000aa' }}
					transform={{ anchor: 'center', scale: 0.4 }}
				/>
			</Scene>
		</div>
	</Scene>
</div>
<div class="second-scene">
	<Scene {analyzer} onready={handleSecondReady}>
		{#each secondItems as item (item.id)}
			<Shape
				id={item.id}
				paint={{ shape: 'rect', fill: item.fill }}
				transform={{ anchor: 'center', scale: 0.6 }}
			/>
		{/each}
	</Scene>
</div>
<div class="video-scene">
	<Scene {analyzer} onready={handleVideoReady}>
		{#each videoItems as item (item.id)}
			{#if item.kind === 'video'}
				<Video
					id={item.id}
					params={{ ripple: 0, speed: 1, strength: 0, src: '' }}
					paint={{ gradient: item.fill, tint: '#000000' }}
					transform={{ anchor: 'center', scale: 0.5 }}
				/>
			{:else}
				<Shape
					id={item.id}
					paint={{ shape: 'rect', fill: item.fill }}
					transform={{ anchor: 'center', scale: 0.5 }}
				/>
			{/if}
		{/each}
	</Scene>
</div>

<style>
	.harness-scene,
	.second-scene,
	.video-scene {
		width: 320px;
		height: 240px;
		float: left;
	}
	.nested-scene {
		display: none;
	}
	:global(body) {
		margin: 0;
		background: #000;
	}
</style>
