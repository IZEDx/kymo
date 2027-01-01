<script lang="ts">
	import type { LayerHandle } from '../../src/lib/core/layer.js';
	import type { Reaction as CoreReaction, ReactionSignal } from '../../src/lib/core/reactions.js';
	import type { Scene as RenderScene } from '../../src/lib/render/scene.js';
	import { setKymoLayerContext, setKymoSceneContext } from '../../src/lib/svelte/context.js';
	import Reaction from '../../src/lib/svelte/Reaction.svelte';
	import Signal from '../../src/lib/svelte/Signal.svelte';

	type LogEntry =
		| { type: 'add'; id: string; layerId: string; reaction: CoreReaction }
		| { type: 'remove'; id: string };

	let nextId = 0;
	const log: LogEntry[] = [];

	function addReaction(layerId: string, reaction: CoreReaction): () => void {
		const id = reaction.id ?? `reaction-${++nextId}`;
		log.push({
			type: 'add',
			id,
			layerId,
			reaction: {
				...reaction,
				id,
				layer: layerId,
				signals: reaction.signals.map((entry) => ({ ...entry }))
			}
		});
		return () => {
			log.push({ type: 'remove', id });
		};
	}

	const scene = {
		addReaction
	} as unknown as RenderScene;
	const handle = {
		addReaction: (reaction: CoreReaction) => addReaction('layer-test', reaction)
	} as unknown as LayerHandle;

	setKymoSceneContext({
		get scene() {
			return scene;
		},
		get analyzer() {
			return {} as never;
		}
	});
	setKymoLayerContext({
		get handle() {
			return handle;
		}
	});

	let propSignals = $state<ReactionSignal[]>([{ signal: 'energy', output: [0, 2] }]);
	let release = $state(2);
	let showFirstChild = $state(true);
	let showSecondChild = $state(false);
	let showReactions = $state(true);
	const arraySignals: ReactionSignal[] = [{ signal: 'energy', output: [0.5, 1] }];

	const registry = globalThis as {
		__kymoReactionLog?: LogEntry[];
		__kymoHarness?: {
			setRelease(value: number): void;
			setPropTo(value: [number, number]): void;
			clearPropSignals(): void;
			toggleFirstChild(): void;
			toggleSecondChild(): void;
			toggleReactions(): void;
			clearLog(): void;
		};
	};
	registry.__kymoReactionLog = log;
	registry.__kymoHarness = {
		setRelease(value) {
			release = value;
		},
		setPropTo(value) {
			propSignals = [{ signal: 'energy', output: value }];
		},
		clearPropSignals() {
			propSignals = [];
		},
		toggleFirstChild() {
			showFirstChild = !showFirstChild;
		},
		toggleSecondChild() {
			showSecondChild = !showSecondChild;
		},
		toggleReactions() {
			showReactions = !showReactions;
		},
		clearLog() {
			log.length = 0;
		}
	};
</script>

<div id="reaction-host">
	{#if showReactions}
		<Reaction
			id="mixed"
			target="transform:scale"
			mode="multiply"
			compose="multiply"
			signals={propSignals}
		>
			{#if showFirstChild}
				<Signal signal="onset" {release} />
			{/if}
			{#if showSecondChild}
				<Signal signal="beat" output={[1, 1.2]} />
			{/if}
		</Reaction>
		<Reaction id="array-only" target="transform:opacity" signals={arraySignals} />
		<Reaction id="child-only" target="effects:blur">
			<Signal signal="energy" input={[0, 1]} />
			<Signal signal="beat" output={[1, 1.2]} />
		</Reaction>
		<Reaction id="empty" target="param:gain" />
	{/if}
</div>
