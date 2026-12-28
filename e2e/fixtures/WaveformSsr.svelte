<script lang="ts">
	import { gradient } from '../../src/lib/core/paint.js';
	import WaveformSeeker from '../../src/lib/svelte/WaveformSeeker.svelte';

	let { empty = false, gradientPaint = false }: { empty?: boolean; gradientPaint?: boolean } =
		$props();
	const playedGradient = gradient(['#ff0000', '#0000ff']);
	const paint = $derived(
		gradientPaint
			? {
					wave: '#8b93b5',
					played: playedGradient
				}
			: undefined
	);
</script>

<WaveformSeeker
	peaks={empty ? null : [0.2, 0.8, 0.4]}
	duration={empty ? 0 : 120}
	position={30}
	buffered={60}
	label="SSR waveform"
	onseek={() => undefined}
	{paint}
/>
