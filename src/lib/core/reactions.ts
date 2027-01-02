// Reaction runtime: shape one or more named signals through input bounds, attack/release, curve and output bounds,
// compose them with add or multiply, then combine the result with a layer property. Reactions are data, reusable
// across layers; the engine composes them over each layer's base values.

import type { LfoSignalParams } from './lfo.js';
import { DEFAULT_SIGNAL_CURVE, evaluateSignalCurve, type SignalCurve } from './signal-curve.js';

export * from './signal-curve.js';

/**
 * Parameters for the built-in `energy` signal: optional frequency bounds in Hz selecting the band range whose folded
 * band energy is averaged. When neither bound is a finite number the signal measures the analyzer's default-view
 * overall RMS energy; when one bound is finite the missing or non-finite bound defaults to `20` or `20000` Hz. Bounds
 * are interpreted in the analyzer's default signal view (20 Hz..20 kHz clipped to Nyquist, independent of any layer
 * `view`), reversed bounds are treated as a range between them, and bounds outside the view clamp to the nearest edge
 * band rather than returning zero.
 */
export type EnergySignalParams = {
	/** Lower band edge in Hz; defaults to `20` when omitted or non-finite at runtime. */
	minHz?: number;
	/** Upper band edge in Hz; defaults to `20000` when omitted or non-finite at runtime. */
	maxHz?: number;
};

/**
 * Parameter types for named signals, keyed by signal name, with `undefined` marking paramless signals. Built-in
 * signals are declared here; extend this interface with declaration merging to add literal names (and typed params)
 * for custom signals registered with `analyzer.registerSignal(...)`:
 *
 * ```ts
 * declare module 'kymo' {
 * 	interface SignalParamsMap {
 * 		kickDrive: undefined;
 * 	}
 * }
 * ```
 *
 * Declaration merging determines the accepted `SignalRef` forms: all-optional (or `undefined`) custom params gain the
 * shorthand string and optional-`params` object forms, while custom params with any required field require an object
 * with `params` (see `SignalRef`).
 */
export interface SignalParamsMap {
	/**
	 * RMS of folded default-view mix bands, clamped to `0..1`. With no finite `minHz`/`maxHz` bounds this is the
	 * overall default-view mix RMS energy (`0` in silence), identical to `clamp01(readings.energy)`. With frequency
	 * bounds it is the RMS of the default-view bands covering `minHz..maxHz` Hz (default view 20 Hz..20 kHz clipped
	 * to Nyquist; independent of any layer `view`), defaulting a missing or non-finite bound to `20`/`20000` Hz.
	 * Reversed bounds are treated as a range between them, and bounds outside the view clamp to the nearest edge
	 * band.
	 */
	energy: EnergySignalParams;
	/** Pre-analysis tempo in BPM; `0` when there is no pre-analysis or no tempo was detected. */
	bpm: undefined;
	/**
	 * Tempo-synced unipolar `0..1` LFO from pre-analysis `offset`/BPM and the analyzer playhead. Optional `rate`
	 * is stored in cycles per beat (`LFO_RATE_OPTIONS`/`LFO_RATES`, note lengths `1/128`..`8`; default `'1'` = a
	 * `1/4` note) and scales the tempo phase; optional `shape`
	 * (`'saw-up'|'saw-down'|'triangle'|'square'|'sine'|'random'`, default `'saw-up'`) selects the waveform. Returns
	 * `0` for every shape when BPM is unavailable/non-positive. `saw-up` at rate `'1'` matches the retired
	 * `beatPhase`; `random` linearly interpolates deterministic per-cycle hash targets and is continuous across
	 * cycle boundaries.
	 */
	lfo: LfoSignalParams;
	/** Trigger pulse: `1` for one pull when the playhead crosses a pre-analysis onset time, otherwise `0`. Paused playheads emit nothing. */
	onset: undefined;
	/** Trigger pulse: `1` for one pull when the playhead crosses a beat time (pre-analysis `beats` or a synthesized BPM/offset grid), otherwise `0`. */
	beat: undefined;
	/** Peak absolute sample of the latest mix time-domain snapshot, clamped `0..1`; `0` before the first frame. */
	waveformPeak: undefined;
	/** Pearson correlation of the latest left/right waveform snapshots over up to the newest 4096 samples, in `-1..1`; `0` when both channels are silent or no frame exists, `1` when only one channel carries energy. */
	stereoCorrelation: undefined;
	/** RMS energy of the default-view side bands (`|left - right| / 2`), clamped `0..1`. */
	sideEnergy: undefined;
	/** Stereo width ratio `sideEnergy / (sideEnergy + mixEnergy)`, clamped `0..1`; `0` when the combined energy is zero. */
	width: undefined;
	/** Stereo balance `(rightEnergy - leftEnergy) / (rightEnergy + leftEnergy)`, clamped `-1..1`; negative is left-heavy, positive right-heavy, `0` when balanced or silent. */
	balance: undefined;
}

/**
 * Runtime tuple of built-in signal names in declaration order. Used for registration conflict checks and typing
 * `BuiltinSignalName`; custom signal names must not collide with these.
 */
export const BUILTIN_SIGNAL_NAMES = [
	'energy',
	'bpm',
	'lfo',
	'onset',
	'beat',
	'waveformPeak',
	'stereoCorrelation',
	'sideEnergy',
	'width',
	'balance'
] as const satisfies readonly (keyof SignalParamsMap)[];

/** Union of the built-in signal names in `BUILTIN_SIGNAL_NAMES`. */
export type BuiltinSignalName = (typeof BUILTIN_SIGNAL_NAMES)[number];
/** Any signal name in `SignalParamsMap`; widens through declaration merging to include typed custom signal literals. */
export type SignalName = keyof SignalParamsMap;

declare const customSignalBrand: unique symbol;

/** A custom signal reference: the runtime name string branded for type checking. */
export type CustomSignalRef = string & { readonly [customSignalBrand]: true };

/**
 * Create a typed reference to a custom signal registered with `analyzer.registerSignal`. At runtime this is just the
 * plain name string; the brand only narrows the TypeScript type so arbitrary strings are not accepted as `SignalRef`.
 */
export function customSignal(name: string): CustomSignalRef {
	return name as CustomSignalRef;
}

type OptionalParamsSignalName = {
	[K in SignalName]: [SignalParamsMap[K]] extends [undefined]
		? K
		: Record<never, never> extends SignalParamsMap[K]
			? K
			: never;
}[SignalName];

type RequiredParamsSignalName = Exclude<SignalName, OptionalParamsSignalName>;

/**
 * Typed reference to a signal consumed by reactions, layer code and custom-signal computes.
 *
 * Signals whose params are optional (all built-ins, including `energy` with its optional `minHz`/`maxHz` bounds and
 * `lfo` with optional `rate`/`shape`, plus declaration-merged custom signals whose params are all optional or
 * `undefined`) accept a shorthand string (`'energy'`, `'lfo'`) or a `{ name }` object with optional `params`
 * (`{ name: 'energy', params: { minHz: 40 } }`, `{ name: 'lfo', params: { rate: '1', shape: 'sine' } }`). Signals
 * with required params require an object with `params`; registered custom signals without a declaration-merged name
 * use `customSignal(name)`. Adding unknown keys inside `params` or params on a paramless signal is rejected. The
 * analyzer resolves the same runtime values from shorthand strings and objects; unknown names resolve to `0` at
 * runtime for tolerant JS callers.
 */
export type SignalRef =
	| OptionalParamsSignalName
	| {
			[K in OptionalParamsSignalName]: { name: K; params?: SignalParamsMap[K] };
	  }[OptionalParamsSignalName]
	| {
			[K in RequiredParamsSignalName]: { name: K; params: SignalParamsMap[K] };
	  }[RequiredParamsSignalName]
	| CustomSignalRef;

/**
 * Numeric path targeted by a reaction. As a string, use `<kind>:<property>` where `property` is a dot-separated
 * numeric leaf: `transform:scale`, `transform:scale.x`, `transform:scale.y`, `transform:x`, `transform:y`,
 * `transform:rotation`, `transform:opacity`, `effects:blur`, `effects:hue`, `effects:brightness`,
 * `effects:saturation`, `paint:<dot.path>` (for example `paint:foreground.hue`) or `param:<dot.path>` (for example
 * `param:gain`). A string without a known kind
 * prefix is parsed as `param` with the whole string as its property. Alternatively pass an explicit
 * `{ kind, property }` object, which is used as-is without parsing.
 */
export type ReactionTarget =
	| string
	| {
			/** Target namespace, matching the string prefix forms (`transform`, `effects`, `paint` or `param`). */
			kind: 'transform' | 'effects' | 'paint' | 'param';
			/** Property name or dot-separated numeric leaf inside the selected namespace. */
			property: string;
	  };

/**
 * How a reaction combines its composed signal value with the layer's current base value: `'replace'` (default)
 * overrides it, `'add'` adds the composed value, and `'multiply'` multiplies the base by it. Non-finite operands are
 * treated as `0` by `applyReactionMode`; the scene clamps transform opacity to `0..1` and engine effects afterwards
 * (blur `0..100`, brightness `-1..1`, saturation `0..2`).
 */
export type ReactionMode = 'replace' | 'add' | 'multiply';

/**
 * How a reaction's per-signal mapped outputs combine before the reaction-level `mode` is applied: `'add'` (default)
 * sums them with identity `0`, and `'multiply'` multiplies them with identity `1`. Unknown runtime values fall back
 * to `'add'`.
 */
export type ReactionCompose = 'add' | 'multiply';

/**
 * Shaping parameters for one signal entry of a reaction, applied by `resolveReactionSignal` each frame. Processing
 * order is: finite raw signal → `input` bounds remap/clamp to `0..1` → attack/release follower (enabled when either
 * `attack` or `release` is set) → `curve` evaluation → `output` bounds mapping. Each signal entry keeps its own
 * persistent `ReactionSignalState` (`envelope`); the reaction's `compose` combines final mapped outputs after
 * `output` and its `mode` combines the composed value with the layer's base config. Use `mode: 'multiply'` for
 * relative pumps and `'add'` for offsets such as hue rotation. Legacy `range`, `to`, `smoothing`, `threshold` and
 * string/tuple curves are retired from the runtime model; use `migrateSignalMapping` for old persisted data
 * (`smoothing`/`threshold` are handled by QDD, not migrated by Kymo).
 */
export type ReactionSignalMap = {
	/**
	 * Input bounds remapped linearly to `0..1` before shaping, default `[0, 1]`. Values outside the bounds clamp to
	 * `0` or `1`; a zero span maps everything to `0`. Non-finite low falls back to `0` and non-finite high to `1`;
	 * reversed bounds are preserved and map decreasingly (`(raw - low) / (high - low)`). Renamed from legacy `range`.
	 */
	input?: [number, number];
	/**
	 * Curve applied after the envelope to shape the normalised `0..1` value, default `DEFAULT_SIGNAL_CURVE` (linear
	 * identity). Accepts arbitrary `SignalCurve` control points and curvature; unknown/malformed runtime values
	 * normalise to the linear fallback. No legacy string or cubic-bezier tuple values are accepted.
	 */
	curve?: SignalCurve;
	/**
	 * Output bounds after the curve, default `[0, 1]` (identity). Maps the curved normalised value as
	 * `low + curved * (high - low)`. Non-finite low falls back to `0` and non-finite high to `low`; reversed bounds
	 * are preserved. Pair only (renamed from legacy `to`; scalar `to` is retired). `input`, follower, `curve` and
	 * `output` all run before reaction `compose` folds signal entries.
	 */
	output?: [number, number];
	/**
	 * Rising exponential follower time constant in seconds, used when the normalised input is above the current
	 * envelope. `0` or omitted when the follower is active means instant rise. Setting either `attack` or `release`
	 * enables the follower stage; the other side defaults to `0` (instant). State persists across frames per signal
	 * entry.
	 */
	attack?: number;
	/**
	 * Falling exponential follower time constant in seconds, used when the normalised input is below the current
	 * envelope. `0` or omitted when the follower is active means instant fall; state persists across frames per
	 * signal entry.
	 */
	release?: number;
};

/**
 * One signal entry in a reaction: a typed `SignalRef` plus its own shaping mapping (`ReactionSignalMap`). Each entry
 * has its own persistent follower `envelope` state while the reaction is registered, and duplicate entries are
 * allowed and independent.
 */
export type ReactionSignal = ReactionSignalMap & {
	/** Signal read each pull via `analyzer.getSignal(signal)` and passed through this entry's mapping. */
	signal: SignalRef;
};

/**
 * A reaction binding one or more signals to one numeric target on a layer. Reactions are plain data consumed by
 * `Scene`, `<Reaction>` and `LayerHandle.addReaction`. Each signal entry maps independently through its shaping
 * mapping (including the optional `output` default `[0, 1]`), the reaction's `compose` folds the final mapped outputs,
 * and the reaction-level `mode` combines that composed value with the layer's base value once. Multiple reactions on
 * a layer still compose sequentially over the layer's base config. An empty `signals` array is inert.
 */
export type Reaction = {
	/** Optional stable identifier. If omitted, `Scene` generates one (`reaction-<n>`) when the reaction is added; used by `removeReaction`. */
	id?: string;
	/** Target layer id. Set by Scene/LayerHandle when a reaction is added imperatively; Svelte children inherit their parent layer id. */
	layer?: string;
	/** Numeric engine, paint or param path to override per frame; see `ReactionTarget`. */
	target: ReactionTarget;
	/** How the composed signal value combines with the layer's base value; default `'replace'`; see `ReactionMode`. */
	mode?: ReactionMode;
	/** How the reaction's signal outputs combine after `output`; default `'add'`; see `ReactionCompose`. */
	compose?: ReactionCompose;
	/** Ordered signal entries mapped independently and folded by `compose`; each entry keeps its own persistent state. An empty array is inert in `Scene`. */
	signals: ReactionSignal[];
};

/** Normalised reaction target after parsing a string `ReactionTarget` or copying an object one. */
export type ParsedTarget = {
	/** Target namespace: transform rig properties, per-layer effects, resolved paint leaves or resolved params leaves. */
	kind: 'transform' | 'effects' | 'paint' | 'param';
	/** Property name or dot-separated numeric leaf inside the selected namespace. */
	property: string;
};

/**
 * Persistent per-signal reaction state mutated by `resolveReactionSignal` across frames. One state object is kept per
 * signal entry of a live reaction by the scene, aligned with the reaction's signal list. Only the attack/release
 * follower envelope remains; smoothing, threshold and initialisation state are retired.
 */
export type ReactionSignalState = {
	/** Attack/release follower output in `0..1`; starts at `0` and is used only while `attack` or `release` is configured. */
	envelope: number;
};

/** Create a fresh zeroed `ReactionSignalState` for a new signal entry of a reaction instance. */
export function createReactionSignalState(): ReactionSignalState {
	return { envelope: 0 };
}

function pathSegments(path: string): string[] | null {
	if (typeof path !== 'string' || path.length === 0) return null;
	const segments = path.split('.');
	if (segments.some((segment) => segment.length === 0)) return null;
	if (
		segments.some(
			(segment) =>
				segment === '__proto__' || segment === 'constructor' || segment === 'prototype'
		)
	) {
		return null;
	}
	return segments;
}

/**
 * Read a finite numeric leaf at a dot-separated path in a layer-owned config object (for example
 * `'foreground.hue'`). Returns `null` for empty paths, empty segments, forbidden prototype-pollution segments
 * (`__proto__`, `constructor`, `prototype`), missing/non-object intermediates or non-finite/non-number values.
 */
export function readNumericPath(root: unknown, path: string): number | null {
	const segments = pathSegments(path);
	if (!segments) return null;
	let current: unknown = root;
	for (const segment of segments) {
		if (typeof current !== 'object' || current === null) return null;
		current = (current as Record<string, unknown>)[segment];
	}
	return typeof current === 'number' && Number.isFinite(current) ? current : null;
}

/**
 * Write a finite numeric leaf at a dot-separated path. All intermediate objects must already exist (this does not
 * create parents), the path must pass the same segment validation as `readNumericPath`, and non-finite values are
 * rejected. Returns `true` when the value was written, `false` otherwise.
 */
export function writeNumericPath(root: unknown, path: string, value: number): boolean {
	const segments = pathSegments(path);
	if (!segments || !Number.isFinite(value)) return false;
	let current: unknown = root;
	for (let index = 0; index < segments.length - 1; index += 1) {
		if (typeof current !== 'object' || current === null) return false;
		const next = (current as Record<string, unknown>)[segments[index]];
		if (typeof next !== 'object' || next === null) return false;
		current = next;
	}
	if (typeof current !== 'object' || current === null) return false;
	(current as Record<string, unknown>)[segments[segments.length - 1]] = value;
	return true;
}

/**
 * Parse a `ReactionTarget` into `{ kind, property }`. Object targets are copied without validation; string targets
 * split on the first `:`, require the prefix to be `transform`, `effects`, `paint` or `param`, and otherwise treat
 * the whole string as a `param` property (with an empty property when the colon form has no suffix).
 */
export function parseReactionTarget(target: ReactionTarget): ParsedTarget {
	if (typeof target === 'object' && target !== null) {
		return { kind: target.kind, property: target.property };
	}
	const text = String(target);
	const colon = text.indexOf(':');
	const kind = colon < 0 ? text : text.slice(0, colon);
	const property = colon < 0 ? '' : text.slice(colon + 1);
	if (kind === 'transform' || kind === 'effects' || kind === 'paint' || kind === 'param') {
		return { kind, property };
	}
	return { kind: 'param', property: text };
}

function finiteOr(value: unknown, fallback: number): number {
	return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function clamp01(value: number): number {
	return Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
}

/**
 * Combine a reaction's composed value with a layer's current base value using the reaction-level `mode`: `replace`
 * (or undefined) returns `mapped`, `add` returns `base + mapped`, and `multiply` returns `base * mapped`. Non-finite
 * operands are treated as `0`.
 */
export function applyReactionMode(
	base: number,
	mapped: number,
	mode: ReactionMode | undefined
): number {
	const safeBase = Number.isFinite(base) ? base : 0;
	const safeMapped = Number.isFinite(mapped) ? mapped : 0;
	let result: number;
	switch (mode) {
		case 'add':
			result = safeBase + safeMapped;
			break;
		case 'multiply':
			result = safeBase * safeMapped;
			break;
		default:
			result = safeMapped;
			break;
	}
	return result === 0 ? 0 : result;
}

/**
 * Advance one reaction signal entry and return its mapped output. `config` carries the entry's shaping fields (a
 * `ReactionSignalMap` or `ReactionSignal`); `rawSignal` is the current signal value; `dt` is seconds (clamped to
 * `0..0.25` internally). Shaping order is finite raw signal → `input` bounds remap/clamp → attack/release follower
 * (when either field is defined, updating `state.envelope`) → `evaluateSignalCurve(curve, x)` → `output` bounds
 * mapping. When `input`/`output` are omitted they default to `[0, 1]`; non-finite pair entries fall back per field
 * and reversed bounds are preserved. Runtime fields `range`, `to`, `smoothing` and `threshold` are retired and
 * ignored. The runtime mutates `state` in place so a live scene allocates nothing per frame; non-finite signal/map
 * values fall back to safe defaults and the result is always finite. Never reads or applies `mode`.
 */
export function resolveReactionSignal(
	config: ReactionSignalMap | ReactionSignal,
	rawSignal: number,
	dt: number,
	state: ReactionSignalState
): number {
	const map = config;
	const raw = Number.isFinite(rawSignal) ? rawSignal : 0;
	const step = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.25) : 0;

	const input = map.input as ArrayLike<unknown> | undefined;
	const from = input ? finiteOr(input[0], 0) : 0;
	const to = input ? finiteOr(input[1], 1) : 1;
	const span = to - from;
	let normalized = clamp01(span === 0 ? 0 : (raw - from) / span);

	if (map.attack !== undefined || map.release !== undefined) {
		const attack = Math.max(0, finiteOr(map.attack, 0));
		const release = Math.max(0, finiteOr(map.release, 0));
		if (normalized > state.envelope) {
			const factor = attack > 0 ? 1 - Math.exp(-step / attack) : 1;
			state.envelope += (normalized - state.envelope) * (step > 0 ? factor : 0);
		} else {
			const factor = release > 0 ? 1 - Math.exp(-step / release) : 1;
			state.envelope += (normalized - state.envelope) * (step > 0 ? factor : 0);
		}
		normalized = clamp01(state.envelope);
	}

	const curved = evaluateSignalCurve(map.curve ?? DEFAULT_SIGNAL_CURVE, normalized);
	const output = map.output as ArrayLike<unknown> | undefined;
	if (output === undefined) {
		// Default output mapping `[0, 1]` is identity on the curved normalised value.
		return curved;
	}
	const low = finiteOr(output[0], 0);
	const high = finiteOr(output[1], low);
	const mapped = low + curved * (high - low);
	return Number.isFinite(mapped) ? mapped : 0;
}

/**
 * Compose mapped signal outputs with `compose`: `'add'` sums the values with identity `0`, and `'multiply'`
 * multiplies them with identity `1`. An empty `values` input returns the compose identity, and a single value returns
 * that value for both operations. Unknown or undefined `compose` falls back to `'add'`. Non-finite values are treated
 * as `0`; if the accumulation overflows to a non-finite result, the compose identity is returned (`0` for add, `1` for
 * multiply).
 */
export function composeReactionValues(
	compose: ReactionCompose | undefined,
	values: ArrayLike<number>
): number {
	const multiply = compose === 'multiply';
	let result = multiply ? 1 : 0;
	for (let index = 0; index < values.length; index += 1) {
		const value = values[index];
		const safe = Number.isFinite(value) ? value : 0;
		result = multiply ? result * safe : result + safe;
	}
	if (!Number.isFinite(result)) return multiply ? 1 : 0;
	return result;
}

/**
 * Advance one reaction and return its composed mapped output. Iterates `reaction.signals` in order; each entry with a
 * matching `states[i]` maps `rawSignals[i]` through `resolveReactionSignal` (a missing raw value is treated as raw
 * `0` before mapping). Entries without a state are skipped and contribute nothing. Mapped outputs are folded with
 * the reaction's `compose` (`add` identity `0`, `multiply` identity `1`; empty signals return the identity; unknown
 * `compose` falls back to `add`), mutating each state in place and folding without per-frame array allocation. The
 * reaction-level `mode` is never applied here (use `applyReactionMode` with the composed value).
 */
export function resolveReaction(
	reaction: Pick<Reaction, 'signals' | 'compose'>,
	rawSignals: ArrayLike<number>,
	dt: number,
	states: readonly ReactionSignalState[]
): number {
	const multiply = reaction.compose === 'multiply';
	let result = multiply ? 1 : 0;
	const signals = reaction.signals;
	for (let index = 0; index < signals.length; index += 1) {
		const state = states[index];
		if (!state) continue;
		const raw = rawSignals[index];
		const mapped = resolveReactionSignal(
			signals[index],
			raw === undefined ? 0 : raw,
			dt,
			state
		);
		const safe = Number.isFinite(mapped) ? mapped : 0;
		result = multiply ? result * safe : result + safe;
	}
	if (!Number.isFinite(result)) return multiply ? 1 : 0;
	return result;
}
