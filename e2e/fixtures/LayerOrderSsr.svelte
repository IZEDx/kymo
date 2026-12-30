<script lang="ts">
	import { Scene, Shape } from '../../src/lib/svelte/index.js';

	const analyzer = {} as never;
</script>

<Scene {analyzer}>
	<Shape id="ssr-a" orderId={2} paint={{ fill: '#ff0000' }} />
	<Shape id="ssr-b" paint={{ fill: '#00ff00' }} />
</Scene>
