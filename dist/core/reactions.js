// Reaction runtime: shape one or more named signals through input bounds, attack/release, curve and output bounds,
// compose them with add or multiply, then combine the result with a layer property. Reactions are data, reusable
// across layers; the engine composes them over each layer's base values.
import { DEFAULT_SIGNAL_CURVE, evaluateSignalCurve } from './signal-curve.js';
export * from './signal-curve.js';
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
];
/**
 * Create a typed reference to a custom signal registered with `analyzer.registerSignal`. At runtime this is just the
 * plain name string; the brand only narrows the TypeScript type so arbitrary strings are not accepted as `SignalRef`.
 */
export function customSignal(name) {
    return name;
}
/** Create a fresh zeroed `ReactionSignalState` for a new signal entry of a reaction instance. */
export function createReactionSignalState() {
    return { envelope: 0 };
}
function pathSegments(path) {
    if (typeof path !== 'string' || path.length === 0)
        return null;
    const segments = path.split('.');
    if (segments.some((segment) => segment.length === 0))
        return null;
    if (segments.some((segment) => segment === '__proto__' || segment === 'constructor' || segment === 'prototype')) {
        return null;
    }
    return segments;
}
/**
 * Read a finite numeric leaf at a dot-separated path in a layer-owned config object (for example
 * `'foreground.hue'`). Returns `null` for empty paths, empty segments, forbidden prototype-pollution segments
 * (`__proto__`, `constructor`, `prototype`), missing/non-object intermediates or non-finite/non-number values.
 */
export function readNumericPath(root, path) {
    const segments = pathSegments(path);
    if (!segments)
        return null;
    let current = root;
    for (const segment of segments) {
        if (typeof current !== 'object' || current === null)
            return null;
        current = current[segment];
    }
    return typeof current === 'number' && Number.isFinite(current) ? current : null;
}
/**
 * Write a finite numeric leaf at a dot-separated path. All intermediate objects must already exist (this does not
 * create parents), the path must pass the same segment validation as `readNumericPath`, and non-finite values are
 * rejected. Returns `true` when the value was written, `false` otherwise.
 */
export function writeNumericPath(root, path, value) {
    const segments = pathSegments(path);
    if (!segments || !Number.isFinite(value))
        return false;
    let current = root;
    for (let index = 0; index < segments.length - 1; index += 1) {
        if (typeof current !== 'object' || current === null)
            return false;
        const next = current[segments[index]];
        if (typeof next !== 'object' || next === null)
            return false;
        current = next;
    }
    if (typeof current !== 'object' || current === null)
        return false;
    current[segments[segments.length - 1]] = value;
    return true;
}
/**
 * Parse a `ReactionTarget` into `{ kind, property }`. Object targets are copied without validation; string targets
 * split on the first `:`, require the prefix to be `transform`, `effects`, `paint` or `param`, and otherwise treat
 * the whole string as a `param` property (with an empty property when the colon form has no suffix).
 */
export function parseReactionTarget(target) {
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
function finiteOr(value, fallback) {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}
function clamp01(value) {
    return Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
}
/**
 * Combine a reaction's composed value with a layer's current base value using the reaction-level `mode`: `replace`
 * (or undefined) returns `mapped`, `add` returns `base + mapped`, and `multiply` returns `base * mapped`. Non-finite
 * operands are treated as `0`.
 */
export function applyReactionMode(base, mapped, mode) {
    const safeBase = Number.isFinite(base) ? base : 0;
    const safeMapped = Number.isFinite(mapped) ? mapped : 0;
    let result;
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
export function resolveReactionSignal(config, rawSignal, dt, state) {
    const map = config;
    const raw = Number.isFinite(rawSignal) ? rawSignal : 0;
    const step = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.25) : 0;
    const input = map.input;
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
        }
        else {
            const factor = release > 0 ? 1 - Math.exp(-step / release) : 1;
            state.envelope += (normalized - state.envelope) * (step > 0 ? factor : 0);
        }
        normalized = clamp01(state.envelope);
    }
    const curved = evaluateSignalCurve(map.curve ?? DEFAULT_SIGNAL_CURVE, normalized);
    const output = map.output;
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
export function composeReactionValues(compose, values) {
    const multiply = compose === 'multiply';
    let result = multiply ? 1 : 0;
    for (let index = 0; index < values.length; index += 1) {
        const value = values[index];
        const safe = Number.isFinite(value) ? value : 0;
        result = multiply ? result * safe : result + safe;
    }
    if (!Number.isFinite(result))
        return multiply ? 1 : 0;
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
export function resolveReaction(reaction, rawSignals, dt, states) {
    const multiply = reaction.compose === 'multiply';
    let result = multiply ? 1 : 0;
    const signals = reaction.signals;
    for (let index = 0; index < signals.length; index += 1) {
        const state = states[index];
        if (!state)
            continue;
        const raw = rawSignals[index];
        const mapped = resolveReactionSignal(signals[index], raw === undefined ? 0 : raw, dt, state);
        const safe = Number.isFinite(mapped) ? mapped : 0;
        result = multiply ? result * safe : result + safe;
    }
    if (!Number.isFinite(result))
        return multiply ? 1 : 0;
    return result;
}
