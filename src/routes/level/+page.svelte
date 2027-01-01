<script lang="ts">
	import {
		EmberGradient,
		getSignalCurvePreset,
		RainbowGradient,
		VIEW3D_DEFAULT_PITCH,
		VIEW3D_DEFAULT_YAW,
		VIEW3D_DEFAULT_ZOOM,
		type LayerPointerEvent,
		type OutlineOptions,
		type OutlineStyle,
		type ResolvedView3D,
		type Scene as KymoScene,
		type Transform,
		type View3DRotateButton
	} from '#lib/index.js';
	import { Level, Reaction, Scene, Shape, Signal, useMediaAnalyzer } from '#lib/svelte/index.js';
	import { getDemoAudio } from '../demo-audio-context.js';
	import { getDemoAudioContext } from '../demo-audio-source.js';

	const easeCurve = getSignalCurvePreset('ease')!.curve;
	const audio = getDemoAudio();
	const audioContext = getDemoAudioContext();
	const binding = useMediaAnalyzer(audio, { fftSize: 8192, context: audioContext });
	const analyzer = $derived(binding.analyzer);
	const error = $derived(binding.error);

	let debugOn = $state(true);
	let debugOffset = $state(false);
	let hideRendererRow = $state(false);
	let levelOutlineOn = $state(true);
	let levelOutlineStyle = $state<OutlineStyle>('corners');
	let levelVisible = $state(true);
	let orderAFirst = $state(true);
	let rotateEnabled = $state(true);
	let zoomControlEnabled = $state(true);
	type RotatePresetKey = 'left' | 'middle' | 'right' | 'shift_left' | 'middle+shift_left';
	let rotateButtonKey = $state<RotatePresetKey>('left');
	const rotateButtons = $derived<View3DRotateButton[]>(
		rotateButtonKey === 'middle+shift_left'
			? ['middle', 'shift_left']
			: [rotateButtonKey as View3DRotateButton]
	);
	let levelScene = $state<KymoScene | null>(null);
	let view3DState = $state<ResolvedView3D | null>(null);
	let pointerState = $state<{
		type: string;
		layerId: string;
		hits: string[];
		x: number;
		y: number;
		u: number | null;
		v: number | null;
	} | null>(null);
	let pointerLog = $state<string[]>([]);

	const view3dOptions = $derived({
		rotate: rotateEnabled,
		zoomControl: zoomControlEnabled,
		rotateButton: rotateButtons
	});

	function swapLayerOrder(): void {
		orderAFirst = !orderAFirst;
	}

	function handleSceneReady(instance: KymoScene): void {
		levelScene = instance;
		view3DState = instance.view3D;
	}

	function handleRotateButton(event: Event): void {
		rotateButtonKey = (event.currentTarget as HTMLSelectElement).value as RotatePresetKey;
	}

	function resetView(): void {
		if (!levelScene) return;
		const view = levelScene.view3D;
		levelScene.setView3D({
			enabled: view.enabled,
			angle: { yaw: VIEW3D_DEFAULT_YAW, pitch: VIEW3D_DEFAULT_PITCH },
			zoom: VIEW3D_DEFAULT_ZOOM,
			rotate: view.rotate,
			zoomControl: view.zoomControl,
			rotateButton: view.rotateButton
		});
		view3DState = levelScene.view3D;
	}

	function handlePointer(type: string, event: LayerPointerEvent): void {
		const layerId = event.layer?.id ?? 'none';
		pointerState = {
			type,
			layerId,
			hits: event.hits.map((hit) => hit.id),
			x: Math.round(event.x * 10) / 10,
			y: Math.round(event.y * 10) / 10,
			u: event.layer ? Math.round(event.layer.u * 1000) / 1000 : null,
			v: event.layer ? Math.round(event.layer.v * 1000) / 1000 : null
		};
		pointerLog = [...pointerLog.slice(-11), `${type}:${layerId}`];
	}

	$effect(() => {
		if (!levelScene) return;
		const current = levelScene;
		const update = () => {
			view3DState = current.view3D;
		};
		update();
		const timer = setInterval(update, 100);
		return () => clearInterval(timer);
	});

	const orderShapes: Array<{ id: string; fill: string; transform: Transform }> = $derived(
		orderAFirst
			? [
					{
						id: 'order-a',
						fill: '#ff5d73',
						transform: {
							anchor: 'center' as const,
							x: '-30%',
							y: '-24%',
							width: '6.5%',
							height: '6.5%'
						}
					},
					{
						id: 'order-b',
						fill: '#4f8cff',
						transform: {
							anchor: 'center' as const,
							x: '-25%',
							y: '-24%',
							width: '6.5%',
							height: '6.5%'
						}
					}
				]
			: [
					{
						id: 'order-b',
						fill: '#4f8cff',
						transform: {
							anchor: 'center' as const,
							x: '-25%',
							y: '-24%',
							width: '6.5%',
							height: '6.5%'
						}
					},
					{
						id: 'order-a',
						fill: '#ff5d73',
						transform: {
							anchor: 'center' as const,
							x: '-30%',
							y: '-24%',
							width: '6.5%',
							height: '6.5%'
						}
					}
				]
	);

	const liveOutline = $derived<OutlineOptions | false>(
		levelOutlineOn ? { style: levelOutlineStyle, color: '#7ef0b2', thickness: 4 } : false
	);
	const debugOptions = $derived({
		corner: 'topRight' as const,
		class: 'level-debug-panel',
		style: debugOffset ? '--kymo-debug-offset-y: 36px' : '',
		rows: hideRendererRow ? { renderer: false } : undefined
	});

	function handleOutlineStyle(event: Event): void {
		levelOutlineStyle = (event.currentTarget as HTMLSelectElement).value as OutlineStyle;
	}
</script>

<section class="page">
	<header>
		<p class="eyebrow">Kymo sample</p>
		<h1>Level and shape primitives</h1>
		<p class="hint">
			The scene uses <code>debug</code>, per-layer <code>outline</code> and component-position
			render order: two overlapping shapes swap by reordering their keyed components. The
			debug panel's 3D layers toggle turns on the angled 3D view (outlines stay visible and
			project with the layers); drag with the selected mouse button to orbit, wheel to zoom,
			and move the pointer over layers to try the hit-test readout. 3D defaults off; turning
			the debug panel off also turns 3D off in button mode, or pass the <code>view3d</code> prop
			for manual control.
		</p>
	</header>
	<div class="controls" data-testid="outline-controls" aria-label="Outline demo controls">
		<button
			type="button"
			data-testid="outline-toggle"
			aria-pressed={levelOutlineOn}
			onclick={() => (levelOutlineOn = !levelOutlineOn)}
		>
			Live outline
		</button>
		<label class="control-field">
			<span>Style</span>
			<select
				data-testid="outline-style"
				aria-label="Live outline style"
				value={levelOutlineStyle}
				onchange={handleOutlineStyle}
			>
				<option value="solid">Solid</option>
				<option value="dotted">Dotted</option>
				<option value="corners">Corners</option>
			</select>
		</label>
		<button
			type="button"
			data-testid="level-visible-toggle"
			aria-pressed={!levelVisible}
			onclick={() => (levelVisible = !levelVisible)}
		>
			Hide outlined level
		</button>
		<button
			type="button"
			data-testid="debug-toggle"
			aria-pressed={debugOn}
			onclick={() => (debugOn = !debugOn)}
		>
			Debug panel
		</button>
		<button
			type="button"
			data-testid="debug-offset-toggle"
			aria-pressed={debugOffset}
			onclick={() => (debugOffset = !debugOffset)}
		>
			Debug offset
		</button>
		<button
			type="button"
			data-testid="debug-row-toggle"
			aria-pressed={hideRendererRow}
			onclick={() => (hideRendererRow = !hideRendererRow)}
		>
			Hide renderer row
		</button>
		<button type="button" data-testid="order-toggle" onclick={swapLayerOrder}>
			{orderAFirst ? 'Order: A below B' : 'Order: B below A'} — swap
		</button>
		<button
			type="button"
			data-testid="rotate-toggle"
			aria-pressed={rotateEnabled}
			onclick={() => (rotateEnabled = !rotateEnabled)}
		>
			Drag rotate
		</button>
		<button
			type="button"
			data-testid="zoom-toggle"
			aria-pressed={zoomControlEnabled}
			onclick={() => (zoomControlEnabled = !zoomControlEnabled)}
		>
			Wheel zoom
		</button>
		<label class="control-field">
			<span>Rotate button</span>
			<select
				data-testid="rotate-button"
				aria-label="Rotate mouse button"
				value={rotateButtonKey}
				onchange={handleRotateButton}
			>
				<option value="left">Left</option>
				<option value="middle">Middle</option>
				<option value="right">Right</option>
				<option value="shift_left">Shift + Left</option>
				<option value="middle+shift_left">Middle or Shift + Left</option>
			</select>
		</label>
		<button type="button" data-testid="reset-view" onclick={resetView}>Reset view</button>
	</div>
	<div class="readouts" aria-label="View and pointer readouts">
		<div class="readout" data-testid="view3d-readout">
			<span class="readout-label">3D</span>
			<span data-testid="view3d-enabled">{view3DState?.enabled ? 'on' : 'off'}</span>
			<span data-testid="view3d-yaw">yaw {view3DState?.angle.yaw.toFixed(1) ?? '—'}</span>
			<span data-testid="view3d-pitch"
				>pitch {view3DState?.angle.pitch.toFixed(1) ?? '—'}</span
			>
			<span data-testid="view3d-zoom">zoom {view3DState?.zoom.toFixed(2) ?? '—'}</span>
			<span data-testid="view3d-rotate">rotate {view3DState?.rotate ? 'on' : 'off'}</span>
			<span data-testid="view3d-zoom-control"
				>zoomControl {view3DState?.zoomControl ? 'on' : 'off'}</span
			>
			<span data-testid="view3d-button">{view3DState?.rotateButton.join('+') ?? 'left'}</span>
		</div>
		<div class="readout" data-testid="pointer-readout">
			<span class="readout-label">Pointer</span>
			<span data-testid="pointer-type">{pointerState?.type ?? 'none'}</span>
			<span data-testid="pointer-layer">{pointerState?.layerId ?? 'none'}</span>
			<span data-testid="pointer-hits">{pointerState?.hits.join(',') || 'none'}</span>
			<span data-testid="pointer-xy"
				>{pointerState ? `${pointerState.x}, ${pointerState.y}` : '—'}</span
			>
			<span data-testid="pointer-uv"
				>{pointerState?.u != null ? `${pointerState.u}, ${pointerState.v}` : '—'}</span
			>
			<span data-testid="pointer-log">{pointerLog.join(' ') || '—'}</span>
		</div>
	</div>
	{#if error}
		<p class="error" role="alert">Analyzer error: {error.message}</p>
	{/if}
	{#if analyzer}
		<div class="panel">
			<Scene
				{analyzer}
				debug={debugOn ? debugOptions : false}
				view3d={view3dOptions}
				onready={handleSceneReady}
				onlayerpointerdown={(event: LayerPointerEvent) =>
					handlePointer('pointerdown', event)}
				onlayerpointermove={(event: LayerPointerEvent) =>
					handlePointer('pointermove', event)}
				onlayerpointerup={(event: LayerPointerEvent) => handlePointer('pointerup', event)}
				onlayerpointerenter={(event: LayerPointerEvent) =>
					handlePointer('pointerenter', event)}
				onlayerpointerleave={(event: LayerPointerEvent) =>
					handlePointer('pointerleave', event)}
			>
				<Shape
					id="level-backdrop"
					params={{ cornerRadius: 28 }}
					paint={{ shape: 'rect', fill: 'rgba(10, 12, 26, 0.72)' }}
					transform={{ width: '94%', height: '94%' }}
				/>
				<Shape
					id="outline-solid"
					paint={{ shape: 'ellipse', fill: RainbowGradient }}
					outline={{ style: 'solid', color: '#f4f6ff', thickness: 3 }}
					transform={{ width: '10%', height: '10%' }}
				>
					<Reaction target="transform:scale" mode="multiply" compose="add">
						<Signal
							signal="energy"
							input={[0, 0.8]}
							curve={easeCurve}
							output={[1, 1.5]}
							attack={0.02}
							release={0.35}
						/>
					</Reaction>
				</Shape>
				<Level
					id="level-horizontal"
					params={{ gain: 1.1, smoothing: 0.08 }}
					paint={{
						orientation: 'horizontal',
						fill: EmberGradient,
						track: { show: true, color: 'rgba(230, 235, 255, 0.14)' }
					}}
					outline={{ style: 'dotted', color: '#ffd166', thickness: 2 }}
					transform={{
						anchor: 'bottomCenter',
						y: '28.5%',
						width: '82%',
						height: '7%'
					}}
				/>
				{#each orderShapes as shape (shape.id)}
					<Shape
						id={shape.id}
						paint={{ shape: 'rect', fill: shape.fill }}
						transform={shape.transform}
					/>
				{/each}
				<Level
					id="level-vertical"
					params={{ gain: 1.4, minHz: 20, maxHz: 200, smoothing: 0.08 }}
					paint={{
						orientation: 'vertical',
						fill: RainbowGradient,
						track: { show: true, color: 'rgba(230, 235, 255, 0.14)' }
					}}
					outline={liveOutline}
					visible={levelVisible}
					transform={{
						anchor: 'rightCenter',
						x: '26%',
						y: '-2%',
						width: '6%',
						height: '66%'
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
	.hint {
		margin: 6px 0 0;
		max-width: 680px;
		color: #9da3bf;
		font-size: 0.9rem;
		line-height: 1.5;
	}
	.hint code {
		color: #c7d2fe;
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
		font-size: 0.85em;
	}
	.controls {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 12px;
		padding: 10px 12px;
		border: 1px solid rgba(255, 255, 255, 0.08);
		border-radius: 12px;
		background: rgba(11, 12, 22, 0.72);
		font-size: 0.82rem;
	}
	.controls button,
	.controls select {
		padding: 6px 10px;
		border: 1px solid rgba(255, 255, 255, 0.14);
		border-radius: 8px;
		background: rgba(255, 255, 255, 0.06);
		color: #e9ebf7;
		font: inherit;
		cursor: pointer;
	}
	.controls button[aria-pressed='true'] {
		border-color: rgba(124, 140, 248, 0.7);
		background: rgba(124, 140, 248, 0.28);
		color: #ffffff;
	}
	.controls button:focus-visible,
	.controls select:focus-visible {
		outline: 2px solid #a9b4ff;
		outline-offset: 2px;
	}
	.control-field {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		color: #9da3bf;
	}
	.readouts {
		display: grid;
		gap: 6px;
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
		font-size: 0.78rem;
		color: #c7d2fe;
	}
	.readout {
		display: flex;
		flex-wrap: nowrap;
		align-items: center;
		gap: 6px 12px;
		box-sizing: border-box;
		height: 30px;
		padding: 6px 10px;
		border: 1px solid rgba(255, 255, 255, 0.08);
		border-radius: 8px;
		background: rgba(11, 12, 22, 0.72);
		font-variant-numeric: tabular-nums;
		overflow: hidden;
		white-space: nowrap;
	}
	.readout > span {
		flex: 0 0 auto;
	}
	.readout-label {
		color: #8b93b5;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		font-size: 0.68rem;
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
