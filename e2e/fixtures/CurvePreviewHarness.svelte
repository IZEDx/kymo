<script lang="ts">
	import { getSignalCurvePreset } from '../../src/lib/core/signal-curve-presets.js';
	import CurvePreview from '../../src/lib/svelte/CurvePreview.svelte';

	const expCurve = getSignalCurvePreset('exp')!.curve;
	const linearCurve = getSignalCurvePreset('linear')!.curve;
</script>

<div>
	<div data-testid="preview-default">
		<CurvePreview curve={expCurve} />
	</div>
	<div data-testid="preview-props">
		<CurvePreview
			curve={expCurve}
			size={48}
			color="#ff0000"
			strokeWidth={3}
			absoluteStrokeWidth
			class="custom-icon"
			style="opacity: 0.8"
			data-testid="preview-props-svg"
			aria-label="Exponential curve"
			role="img"
		/>
	</div>
	<div data-testid="preview-string-size">
		<CurvePreview
			curve={expCurve}
			size="36"
			color="currentColor"
			strokeWidth={3}
			absoluteStrokeWidth
			data-testid="preview-string-svg"
		/>
	</div>
	<div data-testid="preview-no-absolute">
		<CurvePreview
			curve={expCurve}
			size={48}
			strokeWidth={3}
			data-testid="preview-no-absolute-svg"
		/>
	</div>
	<div data-testid="preview-explicit-hidden">
		<CurvePreview
			curve={linearCurve}
			aria-hidden={false}
			role="img"
			aria-label="Linear curve"
			id="linear-icon"
			data-foo="bar"
			tabindex={-1}
		/>
	</div>
	<div data-testid="preview-malformed">
		<CurvePreview curve={'bogus' as unknown as typeof linearCurve} />
	</div>
</div>
