<script lang="ts">
	import { gradient } from '../../src/lib/core/paint.js';
	import type { WaveformBufferedMode } from '../../src/lib/svelte/types.js';
	import WaveformSeeker from '../../src/lib/svelte/WaveformSeeker.svelte';

	let {
		empty = false,
		gradientPaint = false,
		bufferedMode = undefined
	}: {
		empty?: boolean;
		gradientPaint?: boolean;
		bufferedMode?: WaveformBufferedMode;
	} = $props();
	const played = gradient(['#ff0000', '#0000ff']);
	const paint = $derived(gradientPaint ? { wave: '#8b93b5' } : undefined);
</script>

<WaveformSeeker
	peaks={empty ? null : [0.2, 0.8, 0.4]}
	duration={empty ? 0 : 120}
	position={30}
	buffered={60}
	{bufferedMode}
	label="SSR waveform"
	onseek={() => undefined}
	playedGradient={gradientPaint ? played : undefined}
	{paint}
/>
