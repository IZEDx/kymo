<script lang="ts">
	import type { LayerConfig, LayerConfigPatch } from '../../src/lib/core/layer.js';
	import type { Transform } from '../../src/lib/core/transform.js';
	import type { VideoParams, VideoPaint } from '../../src/lib/render/layers/video.js';
	import type { Scene as RenderScene } from '../../src/lib/render/scene.js';
	import type { PartialConfig } from '../../src/lib/svelte/types.js';
	import { setKymoSceneContext } from '../../src/lib/svelte/context.js';
	import Video from '../../src/lib/svelte/layers/Video.svelte';

	type VideoCall =
		| { method: 'addLayer'; config: LayerConfig }
		| { method: 'setConfig'; id: string; patch: LayerConfigPatch }
		| { method: 'remove'; id: string };

	const calls: VideoCall[] = [];
	const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

	const scene = {
		addLayer(config: LayerConfig) {
			const id = config.id ?? 'video-1';
			calls.push({ method: 'addLayer', config: clone(config) });
			return {
				id,
				setConfig(patch: LayerConfigPatch) {
					calls.push({ method: 'setConfig', id, patch: clone(patch) });
				},
				remove() {
					calls.push({ method: 'remove', id });
				}
			};
		}
	} as unknown as RenderScene;

	setKymoSceneContext({
		get scene() {
			return scene;
		},
		get analyzer() {
			return {} as never;
		}
	});

	let src = $state<string | undefined>('/prop.mp4');
	let params = $state<PartialConfig<VideoParams> | undefined>({
		src: '/params.mp4',
		ripple: 0.5
	});
	let paint = $state<PartialConfig<VideoPaint> | undefined>({ tint: '#0d121f' });
	let transform = $state<Transform | undefined>({ opacity: 0.4 });

	const registry = globalThis as {
		__kymoVideoHarness?: {
			calls(): VideoCall[];
			clear(): void;
			setSrc(value: string | undefined): void;
			setParams(value: PartialConfig<VideoParams> | undefined): void;
			setPaint(value: PartialConfig<VideoPaint> | undefined): void;
			setTransform(value: Transform | undefined): void;
		};
	};
	registry.__kymoVideoHarness = {
		calls: () => clone(calls),
		clear() {
			calls.length = 0;
		},
		setSrc(value) {
			src = value;
		},
		setParams(value) {
			params = value;
		},
		setPaint(value) {
			paint = value;
		},
		setTransform(value) {
			transform = value;
		}
	};
</script>

<div id="video-host">
	<Video id="video-test" {src} {params} {paint} {transform} />
</div>
