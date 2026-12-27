<script lang="ts">
	import Scene from '../../src/lib/svelte/Scene.svelte';
	import Reaction from '../../src/lib/svelte/Reaction.svelte';
	import Signal from '../../src/lib/svelte/Signal.svelte';

	let { invalid = false }: { invalid?: boolean } = $props();
	const analyzer = {} as never;
</script>

<Scene {analyzer}>
	<Reaction target="transform:scale" signals={[{ signal: 'energy', to: [0, 2] }]}>
		<Signal signal="onset" release={2} smoothing={0.8} />
	</Reaction>
	<Reaction target="transform:opacity">
		<Signal signal="energy" range={[0, 1]} />
	</Reaction>
	<Reaction target="effects:blur" />
	{#if invalid}
		<Signal signal="beat" />
	{/if}
</Scene>
