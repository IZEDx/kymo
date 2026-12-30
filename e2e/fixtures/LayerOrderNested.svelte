<script lang="ts">
	import { Shape } from '../../src/lib/svelte/index.js';

	let { prefix }: { prefix: string } = $props();
</script>

<Shape
	id={`${prefix}-nested-one`}
	paint={{ shape: 'rect', fill: '#00f5d4' }}
	transform={{ anchor: 'center', offset: { x: 0.2, y: 0.2 }, scale: 0.18 }}
/>
<Shape
	id={`${prefix}-nested-two`}
	paint={{ shape: 'rect', fill: '#f15bb5' }}
	transform={{ anchor: 'center', offset: { x: 0.25, y: 0.2 }, scale: 0.18 }}
/>
