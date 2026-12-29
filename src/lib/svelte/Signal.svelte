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
		 * `bandEnergy` is removed; `lfo`: `{ rate?, shape? }`, defaults `'1'`/`'saw-up'`); custom registered signals
		 * use `customSignal(name)` or a declaration-merged `SignalParamsMap` name. Trigger signals (`onset`, `beat`)
		 * emit `1` for one pull when the playhead crosses an event and emit nothing while paused. `beatPhase` is
		 * removed; use the default `lfo` (`rate: '1'`, `shape: 'saw-up'`) for the same ramp. Changing `signal` tears
		 * down and re-adds the parent reaction, resetting all per-signal state.
		 */
		signal: SignalProps['signal'];
		/**
		 * Output mapping applied after curve shaping; optional and defaults to `[0, 1]` (identity on the curved
		 * normalized value when omitted, equivalent to `to: [0, 1]`). A `[low, high]` tuple maps the `0..1` curved
		 * value to `low + t * (high - low)`; a single number maps it to `t * number`. Non-finite scalar falls back to
		 * `0`, non-finite `low` to `0`, non-finite `high` to `low`, and a non-finite result to `0`. Runs after
		 * threshold, range, attack/release, smoothing and curve; reaction `compose` combines final mapped outputs after
		 * `to`. The default is a neutral identity output mapping, not a hard binary gate.
		 */
		to?: SignalProps['to'];
		/**
		 * Input signal range remapped linearly to `0..1` before attack/release, smoothing, curve and `to`. Defaults to
		 * `[0, 1]`; values outside the range clamp to `0` or `1`, a zero-width range maps to `0`, and non-finite bounds
		 * fall back to `0`/`1`.
		 */
		range?: SignalProps['range'];
		/**
		 * Output shaping curve applied after smoothing and before `to`: `'linear'` (default, identity), `'exp'` (x²),
		 * `'log'` (1 - (1 - x)²), `'ease'` (smoothstep x²(3 - 2x)), `'smoothstep'` (x³(6x² - 15x + 10)), or a
		 * cubic-bezier 4-tuple `[x1, y1, x2, y2]`; unknown runtime string values fall back to linear.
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
		/**
		 * Additional exponential smoothing time constant in seconds (tau) applied after the follower:
		 * `1 - exp(-dt/smoothing)` per frame. `0`/omitted disables smoothing and passes the envelope through.
		 * Per-entry state persists across frames until the reaction re-registers.
		 */
		smoothing?: SignalProps['smoothing'];
		/**
		 * Optional gate with hysteresis applied before range remapping: a number sets both thresholds, an object uses
		 * `{ on, off }` (`off` defaults to `on` when omitted/non-finite, `on` falls back to `0` when non-finite). Turns
		 * on when the raw signal is `>= on` and off when `<= off`; inactive frames feed `0` into range/follower/
		 * smoothing/curve/`to`. Initialized from the first frame; omitted disables gating. Per-entry latch state
		 * persists across frames until the reaction re-registers.
		 */
		threshold?: SignalProps['threshold'];
	};

	let {
		signal,
		to = undefined,
		range = undefined,
		curve = undefined,
		attack = undefined,
		release = undefined,
		smoothing = undefined,
		threshold = undefined
	}: ComponentProps = $props();

	const reactionContext = useKymoReactionContext();
	const token = Symbol('kymo-signal');

	const entry = $derived<ReactionSignal>({
		signal,
		...(to !== undefined ? { to } : {}),
		...(range !== undefined ? { range } : {}),
		...(curve !== undefined ? { curve } : {}),
		...(attack !== undefined ? { attack } : {}),
		...(release !== undefined ? { release } : {}),
		...(smoothing !== undefined ? { smoothing } : {}),
		...(threshold !== undefined ? { threshold } : {})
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
