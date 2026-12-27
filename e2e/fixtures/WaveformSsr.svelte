<script lang="ts">
	import WaveformSeeker from '../../src/lib/svelte/WaveformSeeker.svelte';

	let { empty = false }: { empty?: boolean } = $props();
</script>

<WaveformSeeker
	peaks={empty ? null : [0.2, 0.8, 0.4]}
	duration={empty ? 0 : 120}
	position={30}
	buffered={60}
	label="SSR waveform"
	onseek={() => undefined}
/>
