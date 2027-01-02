<script lang="ts">
	import {
		DEFAULT_SIGNAL_CURVE,
		type SignalCurve,
		type SignalCurveBounds
	} from '../../src/lib/core/signal-curve.js';
	import CurveEditor from '../../src/lib/svelte/CurveEditor.svelte';
	import CurvePreview from '../../src/lib/svelte/CurvePreview.svelte';

	let {
		editable = true,
		editableEndpoints = true,
		aspectRatio = undefined
	}: {
		editable?: boolean;
		editableEndpoints?: boolean;
		aspectRatio?: number | string;
	} = $props();
	const curve: SignalCurve = {
		points: [
			{ x: 0, y: 0 },
			{ x: 0.5, y: 0.4 },
			{ x: 1, y: 1 }
		],
		segments: [{ curvature: 0.3 }, { curvature: -0.2 }]
	};
	const bounds: SignalCurveBounds = { input: [0, 10], output: [1, 2] };
</script>

<div>
	<CurveEditor
		{curve}
		{bounds}
		editableBounds={editable}
		{editableEndpoints}
		{aspectRatio}
		label="SSR curve"
		description="SSR description"
		onchange={() => undefined}
		onboundschange={() => undefined}
	/>
	<div data-testid="ssr-preview-default">
		<CurvePreview curve={DEFAULT_SIGNAL_CURVE} />
	</div>
	<div data-testid="ssr-preview-accessible">
		<CurvePreview {curve} role="img" aria-label="Custom curve" size={32} color="red" />
	</div>
</div>
