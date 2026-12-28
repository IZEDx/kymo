<script lang="ts">
	import { Scene, Video } from '../../src/lib/svelte/index.js';
	import type { PartialConfig } from '../../src/lib/svelte/types.js';
	import type { VideoParams } from '../../src/lib/render/layers/video.js';

	let {
		src = '/ssr.mp4',
		params = undefined
	}: { src?: string; params?: PartialConfig<VideoParams> } = $props();
	const analyzer = {} as never;
</script>

<Scene {analyzer}>
	<Video {src} {params} paint={{ tint: '#0d121f' }} />
</Scene>
