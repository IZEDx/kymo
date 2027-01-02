<script lang="ts">
	import {
		buildSignalCurveIconPath,
		evaluateSignalCurve,
		getSignalCurvePreset,
		listSignalCurvePresets,
		normalizeSignalCurve,
		type SignalCurve,
		type SignalCurveBounds
	} from '#lib/index.js';
	import { CurveEditor, CurvePreview, formatCurveNumber } from '#lib/svelte/index.js';

	const presets = listSignalCurvePresets();

	let curve = $state<SignalCurve>(normalizeSignalCurve(getSignalCurvePreset('ease')!.curve));
	let bounds = $state<SignalCurveBounds>({ input: [0, 1], output: [0, 1] });
	let editableBounds = $state(true);
	let editableEndpoints = $state(true);
	let sample = $state(0.5);
	let disabled = $state(false);

	const readout = $derived.by(() => {
		const inputSpan = bounds.input[1] - bounds.input[0];
		const normalized =
			inputSpan === 0 ? 0 : Math.min(1, Math.max(0, (sample - bounds.input[0]) / inputSpan));
		const curved = evaluateSignalCurve(curve, normalized);
		const mapped = bounds.output[0] + curved * (bounds.output[1] - bounds.output[0]);
		return { normalized, curved, mapped };
	});

	function handleCurveChange(next: SignalCurve): void {
		curve = next;
	}

	function handleBoundsChange(next: SignalCurveBounds): void {
		bounds = next;
	}

	function insertPreset(id: string): void {
		const preset = getSignalCurvePreset(id);
		if (!preset) return;
		curve = normalizeSignalCurve(preset.curve);
	}

	function reset(): void {
		curve = normalizeSignalCurve(getSignalCurvePreset('ease')!.curve);
		bounds = { input: [0, 1], output: [0, 1] };
		editableBounds = true;
		editableEndpoints = true;
		sample = 0.5;
	}
</script>

<section class="page">
	<header>
		<p class="eyebrow">Kymo sample</p>
		<h1>Signal curve editor</h1>
		<p class="hint">
			Compact controlled editor with only the plot, bottom X input ruler and right Y output
			ruler, shown at a non-square 3 / 2 aspect ratio. Double-click empty space to add a
			point, double-click a point to delete it, drag points or bend handles (hold Shift to
			snap to the 0.25 grid), drag endpoint heights when enabled, and drag or type ruler
			bounds vertically. Presets insert a curve on click with no active selection state.
		</p>
	</header>

	<div class="layout">
		<div class="editor-card">
			<div class="card-head">
				<label class="toggle">
					<input
						type="checkbox"
						bind:checked={editableBounds}
						data-testid="editable-bounds"
					/>
					Editable bounds
				</label>
				<label class="toggle">
					<input
						type="checkbox"
						bind:checked={editableEndpoints}
						data-testid="editable-endpoints"
					/>
					Editable endpoints
				</label>
				<label class="toggle">
					<input type="checkbox" bind:checked={disabled} data-testid="disabled-toggle" />
					Disabled
				</label>
				<button type="button" class="reset" onclick={reset} data-testid="reset"
					>Reset</button
				>
			</div>
			<div class="editor-wrap">
				<CurveEditor
					{curve}
					{bounds}
					{editableBounds}
					{editableEndpoints}
					aspectRatio="3 / 2"
					{disabled}
					label="Demo signal curve"
					description="Edit the signal mapping curve, endpoint heights and optionally its ascending input and output bounds."
					onchange={handleCurveChange}
					onboundschange={handleBoundsChange}
				/>
			</div>
			<div class="presets" aria-label="Curve presets">
				{#each presets as preset (preset.id)}
					<button
						type="button"
						class="preset"
						data-testid={`preset-${preset.id}`}
						title={preset.description}
						aria-label={`Insert ${preset.name} curve`}
						onclick={() => insertPreset(preset.id)}
					>
						<CurvePreview curve={preset.curve} size={20} />
						<span>{preset.name}</span>
					</button>
				{/each}
			</div>
		</div>

		<div class="readout-card">
			<h2>Live mapping</h2>
			<label class="sample">
				<span>Example input</span>
				<input
					type="range"
					min="-0.2"
					max="1.2"
					step="0.01"
					bind:value={sample}
					data-testid="sample-input"
				/>
				<output>{formatCurveNumber(sample)}</output>
			</label>
			<dl>
				<dt>Normalised input</dt>
				<dd data-testid="normalized-output">{formatCurveNumber(readout.normalized)}</dd>
				<dt>Curve output</dt>
				<dd data-testid="curve-output">{formatCurveNumber(readout.curved)}</dd>
				<dt>Mapped output</dt>
				<dd data-testid="mapped-output">{formatCurveNumber(readout.mapped)}</dd>
				<dt>Points</dt>
				<dd data-testid="point-count">{curve.points.length}</dd>
				<dt>Endpoints</dt>
				<dd data-testid="endpoints-readout">
					{formatCurveNumber(curve.points[0].y)} → {formatCurveNumber(
						curve.points[curve.points.length - 1].y
					)}
				</dd>
				<dt>Bounds</dt>
				<dd data-testid="bounds-readout">
					in [{formatCurveNumber(bounds.input[0])}, {formatCurveNumber(bounds.input[1])}]
					· out [{formatCurveNumber(bounds.output[0])}, {formatCurveNumber(
						bounds.output[1]
					)}]
				</dd>
			</dl>
			<p class="path" data-testid="icon-path">
				Icon path: <code>{buildSignalCurveIconPath(curve)}</code>
			</p>
		</div>
	</div>
</section>

<style>
	.page {
		width: 100%;
		max-width: 980px;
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
		margin: 2px 0 6px;
		font-size: 2rem;
		letter-spacing: -0.03em;
	}
	.hint {
		margin: 0;
		max-width: 70ch;
		color: #9da3bf;
		font-size: 0.88rem;
		line-height: 1.5;
	}
	.layout {
		display: grid;
		grid-template-columns: minmax(220px, 280px) minmax(0, 1fr);
		gap: 18px;
		align-items: start;
	}
	.editor-card,
	.readout-card {
		display: grid;
		gap: 12px;
		padding: 14px;
		border: 1px solid rgba(255, 255, 255, 0.1);
		border-radius: 14px;
		background: rgba(16, 18, 34, 0.8);
	}
	.card-head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px;
		font-size: 0.75rem;
		color: #b7bfe6;
	}
	.toggle {
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}
	.reset {
		margin-left: auto;
		padding: 4px 9px;
		border: 1px solid rgba(255, 255, 255, 0.16);
		border-radius: 7px;
		background: rgba(255, 255, 255, 0.06);
		color: #e9ebf7;
		font: inherit;
		cursor: pointer;
	}
	.editor-wrap {
		padding: 8px;
		border-radius: 12px;
		background: #0a0b18;
		color: #e9ebf7;
	}
	.presets {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 6px;
	}
	.preset {
		display: inline-flex;
		flex-direction: column;
		align-items: center;
		gap: 3px;
		padding: 6px 4px;
		border: 1px solid rgba(255, 255, 255, 0.12);
		border-radius: 8px;
		background: rgba(255, 255, 255, 0.04);
		color: #dfe3fb;
		font: inherit;
		font-size: 0.65rem;
		cursor: pointer;
	}
	.preset:hover {
		background: rgba(124, 140, 248, 0.16);
	}
	.preset :global(.kymo-curve-preview) {
		color: #a9b4ff;
	}
	h2 {
		margin: 0;
		font-size: 0.95rem;
	}
	.sample {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) 44px;
		align-items: center;
		gap: 8px;
		font-size: 0.78rem;
		color: #b7bfe6;
	}
	.sample output {
		text-align: right;
		font-variant-numeric: tabular-nums;
		color: #e9ebf7;
	}
	dl {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 6px 14px;
		margin: 0;
		font-size: 0.78rem;
	}
	dt {
		color: #8b93b5;
	}
	dd {
		margin: 0;
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
		color: #e9ebf7;
	}
	.path {
		margin: 0;
		overflow-wrap: anywhere;
		font-size: 0.68rem;
		line-height: 1.5;
		color: #8b93b5;
	}
	@media (max-width: 720px) {
		.layout {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
