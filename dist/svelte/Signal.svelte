<script lang="ts">
	import { onDestroy } from 'svelte';
	import type { ReactionSignal } from '../core/reactions.js';
	import type { SignalProps } from './types.js';
	import { useKymoReactionContext } from './context.js';

	type ComponentProps = {
		/**
		 * Typed signal reference whose per-frame raw value feeds this entry's shaping pipeline. Paramless built-ins
		 * accept shorthand strings (`'energy'`, `'onset'`, `'beat'`) or `{ name }` objects; `energy` and `lfo` also
		 * accept optional params (`energy`: `{ minHz?, maxHz? }` frequency bounds in Hz, defaults `20`/`20000` when
		 * one bound is finite, analyzer default view when neither is finite, bounds clamped to nearest edge band;
		 * `lfo`: `{ rate?, shape? }`, stored cycles-per-beat `rate` from `LFO_RATES` with note-length labels via
		 * `LFO_RATE_OPTIONS`/`lfoRateLabel`, defaults `'1'` (`1/4` note)/`'saw-up'`); custom registered signals use
		 * `customSignal(name)`
		 * or a declaration-merged `SignalParamsMap` name. Trigger signals (`onset`, `beat`) emit `1` for one pull
		 * when the playhead crosses an event and emit nothing while paused. Changing `signal` tears down and re-adds
		 * the parent reaction, resetting all per-signal state.
		 */
		signal: SignalProps['signal'];
		/**
		 * Output bounds applied after curve shaping; optional pair defaulting to `[0, 1]` (identity on the curved
		 * normalised value when omitted). Maps the `0..1` curved value as `low + curved * (high - low)`. Non-finite
		 * `low` falls back to `0`, non-finite `high` to `low`, reversed bounds are preserved, and a non-finite result
		 * falls back to `0`. Pair only; legacy scalar `to` is retired. Runs after input, attack/release and curve;
		 * reaction `compose` combines final mapped outputs after `output`.
		 */
		output?: SignalProps['output'];
		/**
		 * Input bounds remapped linearly to `0..1` before attack/release, curve and output; optional pair defaulting
		 * to `[0, 1]`. Values outside the bounds clamp to `0` or `1`, a zero-width pair maps to `0`, non-finite
		 * low/high fall back to `0`/`1`, and reversed bounds are preserved. Renamed from legacy `range`.
		 */
		input?: SignalProps['input'];
		/**
		 * Curve applied after the envelope and before output: any `SignalCurve` control-point/curvature value
		 * (default `DEFAULT_SIGNAL_CURVE`, linear identity); malformed runtime values normalise to linear. Legacy
		 * strings and cubic-bezier tuples are retired; migrate old data with `migrateSignalMapping`.
		 */
		curve?: SignalProps['curve'];
		/**
		 * Rising exponential follower time constant in seconds (`1 - exp(-dt/attack)` per frame while input rises
		 * above the current envelope). `0` or omitted when the follower is active means instant rise; the follower
		 * stage activates when either `attack` or `release` is set. Per-entry state persists across frames until the
		 * reaction re-registers.
		 */
		attack?: SignalProps['attack'];
		/**
		 * Falling exponential follower time constant in seconds (`1 - exp(-dt/release)` per frame while input falls
		 * below the current envelope). `0` or omitted when the follower is active means instant fall; the follower
		 * stage activates when either `attack` or `release` is set. Per-entry state persists across frames until the
		 * reaction re-registers.
		 */
		release?: SignalProps['release'];
	};

	let {
		signal,
		output = undefined,
		input = undefined,
		curve = undefined,
		attack = undefined,
		release = undefined
	}: ComponentProps = $props();

	const reactionContext = useKymoReactionContext();
	const token = Symbol('kymo-signal');

	const entry = $derived<ReactionSignal>({
		signal,
		...(output !== undefined ? { output } : {}),
		...(input !== undefined ? { input } : {}),
		...(curve !== undefined ? { curve } : {}),
		...(attack !== undefined ? { attack } : {}),
		...(release !== undefined ? { release } : {})
	});

	// Runs on mount and whenever any prop changes; registering an existing token updates the entry in
	// place and keeps its child registration position. Reactivity/reset of the parent reaction follows
	// from the registry update.
	$effect(() => {
		reactionContext.registerSignal(token, entry);
	});

	onDestroy(() => {
		reactionContext.unregisterSignal(token);
	});
</script>
