<script lang="ts">
	import { Scene, Shape } from '../../src/lib/svelte/index.js';
	import type { DebugOptions, View3DOptions } from '../../src/lib/svelte/types.js';

	let {
		debug = undefined,
		view3d = undefined
	}: { debug?: boolean | DebugOptions; view3d?: boolean | View3DOptions } = $props();
	const analyzer = {} as never;
</script>

<Scene {analyzer} {debug} {view3d}>
	<Shape outline={{ style: 'dotted', color: '#ff0000' }} />
</Scene>
