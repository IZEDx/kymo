<script lang="ts">
	import {
		applyProposedBox,
		switchAnchor,
		type Anchor,
		type LayerInteractionEvent,
		type LayerPointerEvent,
		type SnapGuide,
		type Transform,
		type View3DRotateButton
	} from '#lib/index.js';
	import { RadialSpectrum, Scene, Shape, useMediaAnalyzer } from '#lib/svelte/index.js';
	import { getDemoAudio } from '../demo-audio-context.js';
	import { getDemoAudioContext } from '../demo-audio-source.js';

	const audio = getDemoAudio();
	const audioContext = getDemoAudioContext();
	const binding = useMediaAnalyzer(audio, { fftSize: 8192, context: audioContext });
	const analyzer = $derived(binding.analyzer);
	const error = $derived(binding.error);

	type SelectedId = 'manip-block' | 'manip-radial';
	type RotatePresetKey = 'left' | 'middle' | 'shift_left' | 'middle+shift_left';

	let selectedId = $state<SelectedId>('manip-block');
	let view3dOn = $state(false);
	let rotateKey = $state<RotatePresetKey>('middle+shift_left');
	let block = $state<Transform>({
		anchor: 'center',
		x: '-20%',
		y: 0,
		width: '28%',
		height: '24%'
	});
	let radial = $state<Transform>({ anchor: 'center', x: '12%', y: 0, size: '40%' });
	let lastEvent = $state<{
		kind: string;
		phase: string;
		layerId: string;
		region: string;
		locked: boolean;
		box: string;
		guides: string;
	} | null>(null);
	let activeGuides = $state<SnapGuide[]>([]);
	let panelWidth = $state(0);
	let panelHeight = $state(0);

	const snapshots: Record<string, Transform> = {};

	const rotateButtons = $derived<View3DRotateButton[]>(
		rotateKey === 'middle+shift_left'
			? ['middle', 'shift_left']
			: [rotateKey as View3DRotateButton]
	);
	const view3dOptions = $derived({
		enabled: view3dOn,
		rotate: true,
		zoomControl: true,
		rotateButton: rotateButtons
	});
	const selectedTransform = $derived(selectedId === 'manip-radial' ? radial : block);
	const selectedAnchor = $derived(selectedTransform.anchor ?? 'center');
	const anchors: Anchor[] = [
		'topLeft',
		'topCenter',
		'topRight',
		'leftCenter',
		'center',
		'rightCenter',
		'bottomLeft',
		'bottomCenter',
		'bottomRight'
	];

	function cloneTransform(transform: Transform): Transform {
		return JSON.parse(JSON.stringify(transform)) as Transform;
	}

	function applyLayerTransform(id: string, transform: Transform): void {
		if (id === 'manip-radial') radial = transform;
		else block = transform;
	}

	function handlePointerDown(event: LayerPointerEvent): void {
		const id = event.layer?.id;
		if (id === 'manip-block' || id === 'manip-radial') selectedId = id;
	}

	function handleInteraction(event: LayerInteractionEvent): void {
		lastEvent = {
			kind: event.kind,
			phase: event.phase,
			layerId: event.layerId,
			region: event.region,
			locked: event.locked,
			box: JSON.stringify(event.box),
			guides:
				event.guides.length > 0
					? event.guides
							.map(
								(guide) =>
									`${guide.axis}:${guide.target}/${guide.source}@${guide.position.toFixed(1)}`
							)
							.join(', ')
					: 'none'
		};
		activeGuides = event.phase === 'start' || event.phase === 'change' ? event.guides : [];
		if (event.layerId !== selectedId) return;
		if (event.phase === 'start') {
			snapshots[event.layerId] = cloneTransform(selectedTransform);
		}
		if (event.phase === 'cancel') {
			const snapshot = snapshots[event.layerId];
			if (snapshot) applyLayerTransform(event.layerId, snapshot);
			delete snapshots[event.layerId];
			return;
		}
		const current = event.layerId === 'manip-radial' ? radial : block;
		applyLayerTransform(event.layerId, applyProposedBox(current, event.box, event.locked));
		if (event.phase === 'end') delete snapshots[event.layerId];
	}

	function handleAnchor(event: Event): void {
		const anchor = (event.currentTarget as HTMLSelectElement).value as Anchor;
		if (selectedId === 'manip-radial') radial = switchAnchor(radial, anchor, true);
		else block = switchAnchor(block, anchor, false);
	}

	function resetTransforms(): void {
		block = { anchor: 'center', x: '-20%', y: 0, width: '28%', height: '24%' };
		radial = { anchor: 'center', x: '12%', y: 0, size: '40%' };
		selectedId = 'manip-block';
		lastEvent = null;
		activeGuides = [];
	}
</script>

<section class="page">
	<header>
		<p class="eyebrow">Kymo sample</p>
		<h1>Layer manipulation and positioning</h1>
		<p class="hint">
			Drag a layer body to move it or its outline edge/corner to resize it. Resize keeps the
			layer's anchor pivot fixed: outer anchors hold the opposite edge, centre anchors grow or
			shrink symmetrically, and right/bottom anchors move their anchor edge. The selected
			layer's outline enables <code>resizeCursor</code>; <code>onlayermove</code>/<code>
				onlayerresize
			</code>
			propose boxes (with soft scene start/centre/end-line snapping, active guides drawn over the
			panel, preserved px/% units and an <code>event.guides</code> readout) and this page
			writes them back. The radial layer is locked-dimension: it resizes with a single square
			<code>size</code>. Enable 3D and orbit with middle-drag or Shift+left-drag; the rotate
			button combo wins over layer drags, and in 3D each outlined layer also draws a muted
			scene-bounds outline matching its style and thickness.
		</p>
	</header>
	<div class="controls" data-testid="manip-controls" aria-label="Manipulation controls">
		<button
			type="button"
			data-testid="manip-3d-toggle"
			aria-pressed={view3dOn}
			onclick={() => (view3dOn = !view3dOn)}
		>
			3D view
		</button>
		<label class="control-field">
			<span>Rotate combo</span>
			<select
				data-testid="manip-rotate"
				aria-label="3D rotate button combo"
				value={rotateKey}
				onchange={(event) => (rotateKey = event.currentTarget.value as RotatePresetKey)}
			>
				<option value="left">Left</option>
				<option value="middle">Middle</option>
				<option value="shift_left">Shift + Left</option>
				<option value="middle+shift_left">Middle or Shift + Left</option>
			</select>
		</label>
		<label class="control-field">
			<span>Anchor ({selectedId === 'manip-radial' ? 'locked' : 'free'})</span>
			<select
				data-testid="manip-anchor"
				aria-label="Selected layer anchor"
				value={selectedAnchor}
				onchange={handleAnchor}
			>
				{#each anchors as anchor (anchor)}
					<option value={anchor}>{anchor}</option>
				{/each}
			</select>
		</label>
		<button type="button" data-testid="manip-reset" onclick={resetTransforms}>Reset</button>
	</div>
	<div class="readouts" aria-label="Manipulation readouts">
		<div class="readout" data-testid="manip-selection">
			<span class="readout-label">Selected</span>
			<span data-testid="selected-layer">{selectedId}</span>
		</div>
		<div class="readout" data-testid="manip-block-readout">
			<span class="readout-label">Free</span>
			<span data-testid="block-anchor">{block.anchor ?? 'center'}</span>
			<span data-testid="block-x">x {block.x ?? 0}</span>
			<span data-testid="block-y">y {block.y ?? 0}</span>
			<span data-testid="block-width">w {block.width ?? '100%'}</span>
			<span data-testid="block-height">h {block.height ?? '100%'}</span>
		</div>
		<div class="readout" data-testid="manip-radial-readout">
			<span class="readout-label">Locked</span>
			<span data-testid="radial-anchor">{radial.anchor ?? 'center'}</span>
			<span data-testid="radial-x">x {radial.x ?? 0}</span>
			<span data-testid="radial-y">y {radial.y ?? 0}</span>
			<span data-testid="radial-size">size {radial.size ?? '100%'}</span>
		</div>
		<div class="readout" data-testid="manip-event-readout">
			<span class="readout-label">Event</span>
			<span data-testid="event-kind">{lastEvent?.kind ?? 'none'}</span>
			<span data-testid="event-phase">{lastEvent?.phase ?? 'none'}</span>
			<span data-testid="event-layer">{lastEvent?.layerId ?? 'none'}</span>
			<span data-testid="event-region">{lastEvent?.region ?? 'none'}</span>
			<span data-testid="event-locked">{lastEvent ? String(lastEvent.locked) : 'none'}</span>
			<span data-testid="event-box">{lastEvent?.box ?? '—'}</span>
			<span data-testid="event-guides">guides {lastEvent?.guides ?? 'none'}</span>
		</div>
		<div class="readout" data-testid="manip-rotate-readout">
			<span class="readout-label">Rotate</span>
			<span data-testid="rotate-buttons">{rotateButtons.join('+')}</span>
		</div>
	</div>
	{#if error}
		<p class="error" role="alert">Analyzer error: {error.message}</p>
	{/if}
	{#if analyzer}
		<div class="panel" bind:clientWidth={panelWidth} bind:clientHeight={panelHeight}>
			<Scene
				{analyzer}
				view3d={view3dOptions}
				onlayerpointerdown={handlePointerDown}
				onlayermove={handleInteraction}
				onlayerresize={handleInteraction}
			>
				<Shape
					id="manip-block"
					params={{ cornerRadius: 20 }}
					paint={{ shape: 'rect', fill: 'rgba(79, 140, 255, 0.92)' }}
					transform={block}
					outline={selectedId === 'manip-block'
						? { style: 'dotted', color: '#ffffff', thickness: 4, resizeCursor: true }
						: { style: 'corners', color: '#9aa8ff', thickness: 2 }}
				/>
				<RadialSpectrum
					id="manip-radial"
					params={{ radius: 0.4, gain: 1, mirror: true }}
					paint={{ style: 'line', foreground: '#ffd166', thickness: 3 }}
					transform={radial}
					outline={selectedId === 'manip-radial'
						? { style: 'dotted', color: '#ffffff', thickness: 4, resizeCursor: true }
						: { style: 'corners', color: '#ffd166', thickness: 2 }}
				/>
			</Scene>
			{#if activeGuides.length > 0}
				<div class="snap-guides" aria-hidden="true">
					{#each activeGuides as guide, index (`${guide.axis}:${guide.target}:${guide.source}:${index}`)}
						{#if guide.axis === 'x'}
							<span
								class="snap-guide snap-guide-x"
								data-testid="snap-guide-x"
								data-snap-target={guide.target}
								data-snap-source={guide.source}
								style={`left: ${panelWidth > 0 ? (guide.position / panelWidth) * 100 : 0}%`}
							></span>
						{:else}
							<span
								class="snap-guide snap-guide-y"
								data-testid="snap-guide-y"
								data-snap-target={guide.target}
								data-snap-source={guide.source}
								style={`top: ${panelHeight > 0 ? (guide.position / panelHeight) * 100 : 0}%`}
							></span>
						{/if}
					{/each}
				</div>
			{/if}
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
		max-width: 700px;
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
		font-size: 0.76rem;
		color: #c7d2fe;
	}
	.readout {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 12px;
		min-height: 30px;
		padding: 6px 10px;
		border: 1px solid rgba(255, 255, 255, 0.08);
		border-radius: 8px;
		background: rgba(11, 12, 22, 0.72);
		font-variant-numeric: tabular-nums;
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
		position: relative;
		height: min(64vh, 520px);
		min-height: 340px;
		border-radius: 16px;
		border: 1px solid rgba(255, 255, 255, 0.08);
		background: linear-gradient(180deg, rgba(16, 18, 34, 0.95), rgba(6, 7, 14, 0.98));
		overflow: hidden;
	}
	.snap-guides {
		position: absolute;
		inset: 0;
		z-index: 4;
		pointer-events: none;
	}
	.snap-guide {
		position: absolute;
		display: block;
		background: rgba(196, 204, 232, 0.42);
		box-shadow: 0 0 0 1px rgba(124, 140, 248, 0.16);
	}
	.snap-guide-x {
		top: 0;
		bottom: 0;
		width: 1px;
		transform: translateX(-0.5px);
	}
	.snap-guide-y {
		left: 0;
		right: 0;
		height: 1px;
		transform: translateY(-0.5px);
	}
</style>
