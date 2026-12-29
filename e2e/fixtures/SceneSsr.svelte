<script lang="ts">
	import { Scene, Shape } from '../../src/lib/svelte/index.js';
	import type { DebugOptions } from '../../src/lib/svelte/types.js';

	let { debug = undefined }: { debug?: boolean | DebugOptions } = $props();
	const analyzer = {} as never;
</script>

<Scene {analyzer} {debug}>
	<Shape outline={{ style: 'dotted', color: '#ff0000' }} />
</Scene>
