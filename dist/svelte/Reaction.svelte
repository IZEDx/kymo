<script lang="ts">
	import { onDestroy } from 'svelte';
	import type { Reaction as CoreReaction } from '../core/reactions.js';
	import type { ReactionSignal } from '../core/reactions.js';
	import type { ReactionProps } from './types.js';
	import {
		setKymoReactionContext,
		useKymoLayerOrNull,
		useKymoScene,
		type KymoReactionContextValue
	} from './context.js';
	import { combineReactionSignals, createReactionSignalRegistry } from './reaction-signals.js';

	type ComponentProps = {
		/**
		 * Optional reaction id; omitted generates `reaction-<n>` in the scene. Used for explicit `removeReaction` calls
		 * and re-registration identity. Changing it tears down and re-adds the reaction (like any other prop change),
		 * resetting all per-signal state.
		 */
		id?: ReactionProps['id'];
		/**
		 * Explicit target layer id; omitted targets the nearest enclosing `<Layer>` component via layer context (or
		 * registers nothing when neither exists yet). Changing it tears down and re-adds the reaction against the new
		 * layer, resetting all per-signal state.
		 */
		layer?: ReactionProps['layer'];
		/**
		 * Numeric target as a `ReactionTarget`: either a string path or an explicit `{ kind, property }` object
		 * (`kind`: `'transform' | 'effects' | 'paint' | 'param'`). String paths are `transform:<property>` (`scale`,
		 * `scale.x`, `scale.y`, `x`, `y`, `rotation`, `opacity`, `z`), `effects:blur`/`effects:hue`/
		 * `effects:brightness`/`effects:saturation`, `paint:<dot.path>` (numeric leaf in resolved paint, for example
		 * `paint:foreground.hue`), or
		 * `param:<dot.path>` (numeric leaf in layer params, for example `param:gain`). A string without a recognized
		 * prefix is treated as a `param:` path. Object targets are used as-is without parsing. Unknown transform or
		 * effects properties are ignored; paint path writes refresh resolved color LUTs. Changing `target` tears down
		 * and re-adds the reaction, resetting all per-signal follower/smoothing/hysteresis state.
		 */
		target: ReactionProps['target'];
		/**
		 * How the reaction's composed signal value combines with the target's base value: `'replace'` (default)
		 * overrides the base, `'add'` computes `base + composed`, and `'multiply'` computes `base * composed`. Non-finite
		 * operands are treated as `0`; the scene still clamps transform opacity to `0..1` and blur to `0..100` after
		 * reactions. Multiple reactions on one layer apply sequentially in insertion order over the layer's base config.
		 * Reaction-level only (distinct from `compose`); changing it tears down and re-adds the reaction, resetting
		 * per-signal state. Unknown runtime values fall back to `replace`.
		 */
		mode?: ReactionProps['mode'];
		/**
		 * How the reaction's per-signal mapped outputs combine before `mode` is applied: `'add'` (default) sums them
		 * with identity `0`, and `'multiply'` multiplies them with identity `1` (useful for gates). Composition happens
		 * after each entry's optional `to` mapping; unknown runtime values fall back to `'add'`. Both operations are
		 * commutative, so signal order only affects floating-point association. Empty signals have the compose identity
		 * but are inert in `Scene` and write no target. Reaction-level only; changing it tears down and re-adds the
		 * reaction, resetting per-signal state.
		 */
		compose?: ReactionProps['compose'];
		/**
		 * Optional ordered array of signal entries. Each entry has a typed `signal` (`SignalRef`: paramless built-ins
		 * accept shorthand strings such as `'energy'`/`'onset'` or `{ name }` objects; `energy` accepts optional
		 * `params: { minHz?, maxHz? }` frequency bounds in Hz; custom registered signals use `customSignal(name)` or a
		 * declaration-merged `SignalParamsMap` name) plus its own shaping mapping (`range`, `curve`, optional `to`
		 * defaulting to `[0, 1]`, `attack`, `release`, `smoothing`, `threshold`). Duplicate entries are allowed and
		 * independent with separate persistent state. Prop entries come first in array order, followed by mounted child
		 * `<Signal>` entries in registration order; omitted/undefined or empty with no children is allowed and leaves an
		 * inert reaction that writes no target. Treated as an immutable snapshot at registration and in-place array or
		 * entry mutation is not tracked: replace the array/entry or use `$state`. Any change to the array or an entry
		 * tears down and re-adds the reaction, resetting all per-signal follower/smoothing/hysteresis state. Use this
		 * array prop when deterministic reorderable ordering matters.
		 */
		signals?: ReactionProps['signals'];
		/**
		 * Snippet rendered inside `<Reaction>` (which emits no DOM wrapper of its own); put `<Signal>` child components
		 * here to compose signal entries in markup. Child entries register with the nearest `<Reaction>` in
		 * mount/registration order and are appended after any `signals` prop entries; reordering mounted keyed children
		 * may preserve registration order, so use the `signals` prop or keyed remounts when deterministic order matters.
		 * Any child `<Signal>` prop change, mount or unmount updates the combined list and tears down/re-adds the
		 * reaction with fresh per-signal state; unmounting the last signal leaves an inert empty-signal reaction (no
		 * target writes). No DOM markers or DOM-order introspection are used. Child registration is client-side
		 * effect/context driven; SSR emits nothing and adds no reactions, and teardown unregisters children safely even
		 * after the parent is disposed.
		 */
		children?: ReactionProps['children'];
	};

	let {
		id = undefined,
		layer = undefined,
		target,
		mode = undefined,
		compose = undefined,
		signals = undefined,
		children
	}: ComponentProps = $props();

	const sceneContext = useKymoScene();
	const layerContext = useKymoLayerOrNull();

	const registry = createReactionSignalRegistry();
	let childSignals = $state.raw<ReactionSignal[]>([]);
	let settleTick = $state(0);
	let disposed = false;
	let firstPass = true;
	let settledInitial = false;
	let fallbackScheduled = false;

	function publishChildSignals() {
		childSignals = registry.entries();
	}

	const reactionContext: KymoReactionContextValue = {
		get signals() {
			return childSignals;
		},
		registerSignal(token, entry) {
			if (disposed) return;
			registry.register(token, entry);
			publishChildSignals();
		},
		unregisterSignal(token) {
			if (disposed) return;
			if (registry.unregister(token)) publishChildSignals();
		}
	};
	setKymoReactionContext(reactionContext);

	// Child <Signal> effects can run after this component's first effect pass. Defer the initial
	// registration when a children snippet is present so no prop-only/empty partial reaction is ever
	// added before descendant signals register. If no child registers (for example prop-only entries
	// with unrelated markup children), this microtask triggers a second pass to settle the reaction.
	function scheduleSettlingFallback() {
		if (fallbackScheduled) return;
		fallbackScheduled = true;
		queueMicrotask(() => {
			if (disposed || settledInitial) return;
			settleTick += 1;
		});
	}

	$effect(() => {
		const currentId = id;
		const currentLayer = layer;
		const currentTarget = target;
		const currentMode = mode;
		const currentCompose = compose;
		const currentSignals = signals;
		const currentChildSignals = reactionContext.signals;
		void settleTick;
		const hasChildren = children !== undefined;
		const scene = sceneContext.scene;
		const handle = layerContext?.handle ?? null;

		if (firstPass) {
			firstPass = false;
			if (hasChildren) {
				scheduleSettlingFallback();
				return;
			}
		}

		settledInitial = true;
		const reaction: CoreReaction = {
			id: currentId,
			layer: currentLayer,
			target: currentTarget,
			mode: currentMode,
			compose: currentCompose,
			signals: combineReactionSignals(currentSignals, currentChildSignals)
		};
		if (currentLayer) {
			if (!scene) return;
			return scene.addReaction(currentLayer, reaction);
		}
		if (!handle) return;
		return handle.addReaction(reaction);
	});

	onDestroy(() => {
		disposed = true;
		registry.clear();
	});
</script>

{@render children?.()}
