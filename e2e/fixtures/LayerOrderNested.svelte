<script lang="ts">
	import { Shape } from '../../src/lib/svelte/index.js';

	let { prefix }: { prefix: string } = $props();
</script>

<Shape
	id={`${prefix}-nested-one`}
	paint={{ shape: 'rect', fill: '#00f5d4' }}
	transform={{ x: '20%', y: '-20%', width: '9%', height: '9%' }}
/>
<Shape
	id={`${prefix}-nested-two`}
	paint={{ shape: 'rect', fill: '#f15bb5' }}
	transform={{ x: '25%', y: '-20%', width: '9%', height: '9%' }}
/>
