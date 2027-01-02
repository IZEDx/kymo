<script lang="ts">
	import {
		DEFAULT_SIGNAL_CURVE,
		normalizeSignalCurve,
		normalizeSignalCurveBounds,
		type SignalCurve,
		type SignalCurveBounds
	} from '../../src/lib/core/signal-curve.js';
	import CurveEditor from '../../src/lib/svelte/CurveEditor.svelte';

	let curve = $state<SignalCurve>(normalizeSignalCurve(DEFAULT_SIGNAL_CURVE));
	let bounds = $state<SignalCurveBounds>({ input: [0, 1], output: [0, 1] });
	let editableBounds = $state(false);
	let editableEndpoints = $state(true);
	let aspectRatio = $state<number | string | undefined>(undefined);
	let style = $state('');
	let disabled = $state(false);
	let showGrid = $state(true);
	let changeCount = 0;
	let boundsChangeCount = 0;

	function handleChange(next: SignalCurve) {
		changeCount += 1;
		curve = normalizeSignalCurve(next);
	}

	function handleBoundsChange(next: SignalCurveBounds) {
		boundsChangeCount += 1;
		const normalized = normalizeSignalCurveBounds(next);
		bounds = {
			input: [normalized.input[0], normalized.input[1]],
			output: [normalized.output[0], normalized.output[1]]
		};
	}

	const registry = globalThis as {
		__kymoCurveHarness?: {
			setCurve(next: SignalCurve): void;
			setBounds(next: SignalCurveBounds): void;
			setEditableBounds(value: boolean): void;
			setEditableEndpoints(value: boolean): void;
			setAspectRatio(value: number | string | undefined): void;
			setStyle(value: string): void;
			setDisabled(value: boolean): void;
			setShowGrid(value: boolean): void;
			curve(): SignalCurve;
			bounds(): SignalCurveBounds;
			changes(): number;
			boundsChanges(): number;
		};
	};
	registry.__kymoCurveHarness = {
		setCurve(next) {
			curve = normalizeSignalCurve(next);
		},
		setBounds(next) {
			const normalized = normalizeSignalCurveBounds(next);
			bounds = {
				input: [normalized.input[0], normalized.input[1]],
				output: [normalized.output[0], normalized.output[1]]
			};
		},
		setEditableBounds(value) {
			editableBounds = value;
		},
		setEditableEndpoints(value) {
			editableEndpoints = value;
		},
		setAspectRatio(value) {
			aspectRatio = value;
		},
		setStyle(value) {
			style = value;
		},
		setDisabled(value) {
			disabled = value;
		},
		setShowGrid(value) {
			showGrid = value;
		},
		curve() {
			return normalizeSignalCurve(curve);
		},
		bounds() {
			return {
				input: [bounds.input[0], bounds.input[1]],
				output: [bounds.output[0], bounds.output[1]]
			};
		},
		changes() {
			return changeCount;
		},
		boundsChanges() {
			return boundsChangeCount;
		}
	};
</script>

<div style="width: 280px; padding: 12px; background: #0a0b18; color: #e9ebf7;">
	<CurveEditor
		{curve}
		{bounds}
		{editableBounds}
		{editableEndpoints}
		{aspectRatio}
		{style}
		{disabled}
		{showGrid}
		label="Test curve"
		description="Test curve description"
		onchange={handleChange}
		onboundschange={handleBoundsChange}
	/>
</div>
