// Minimal copyable Kymo reaction template (not compiled into the package).
//
// Signals and target:
// - `signal` is a typed `SignalRef`: paramless built-ins (`'onset'`, `'beat'`, ...) accept shorthand strings or
//   `{ name }`; `energy` accepts optional `{ name: 'energy', params: { minHz?, maxHz? } }` bounds in Hz (no finite
//   bounds measures default-view energy; one bound defaults the other to 20/20000; out-of-view bounds clamp to the
//   nearest edge band; `bandEnergy` is removed); `lfo` accepts optional `{ rate?, shape? }` (`rate` is stored
//   cycles per beat from `LFO_RATE_OPTIONS`/`LFO_RATES`, note lengths `1/128`..`8`, default `'1'` = `1/4` note;
//   `shape` `'saw-up'`..`'random'` default `'saw-up'`; `beatPhase` is removed, use default `'lfo'`). Custom signals
//   use `customSignal('name')` or a declaration-merged `SignalParamsMap` name.
// - `target` is a string path (`transform:scale`, `effects:blur`, `effects:brightness`, `effects:saturation`,
//   `paint:foreground.hue`, `param:gain`) or an explicit `{ kind, property }` object.
// - Each `signals` entry maps independently: `input` bounds remap/clamp -> attack/release follower -> `curve`
//   (`SignalCurve` control points + per-segment curvature, default linear) -> `output` bounds pair (default
//   [0, 1]); entries keep independent persistent follower `envelope` state and duplicates are allowed. Legacy
//   `range`, `to`, `smoothing`, `threshold` and string/tuple curves are retired; migrate old persisted mappings
//   with `migrateSignalMapping` (QDD owns smoothing/threshold handling, not Kymo).
// - Reaction-level `compose` (`add` default, or `multiply`) folds final mapped outputs; reaction-level `mode`
//   (`replace` default, `add`, or `multiply`) combines the composed value with the layer's base value once.
//   Multiple reactions on one layer still apply sequentially in insertion order; empty `signals` are inert.
//
// Preferred Svelte form inside a layer component. Use the `signals` array prop, child <Signal> components, or mix
// both (prop entries first in array order, then children in registration order):
//
//   <RadialSpectrum
//     view={{ minHz: 20, maxHz: 1500, bands: 96 }}
//     paint={{ style: 'line', foreground: RainbowGradient }}
//     params={{ radius: 0.32, gain: 1 }}
//   >
//     <Reaction
//       target="transform:scale"
//       mode="multiply"
//       compose="add"
//       signals={[
//         { signal: 'onset', output: [1, 1.12], attack: 0.005, release: 0.25, curve: easeCurve }
//       ]}
//     />
//     <Reaction target="paint:foreground.hue" mode="add" compose="add">
//       <Signal
//         signal={{ name: 'energy', params: { minHz: 20, maxHz: 400 } }}
//         output={[-30, 30]}
//       />
//     </Reaction>
//     <!-- Mixed gate: beat pulse only while broadband energy is high; omitted `output` defaults to [0, 1]. -->
//     <Reaction
//       target="transform:scale"
//       mode="add"
//       compose="multiply"
//       signals={[{ signal: 'beat', output: [0, 0.12], attack: 0.004, release: 0.16 }]}
//     >
//       <Signal signal="energy" input={[0.15, 0.4]} />
//     </Reaction>
//   </RadialSpectrum>
//
// `<Reaction>` props are `id`, `layer`, `target`, `mode`, `compose`, optional `signals` and `children`; there are
// no flat `signal`/mapping props. `<Signal>` takes `signal` plus `input`/`curve`/`output`/`attack`/`release`,
// renders no DOM, and throws outside `<Reaction>`. Both components render no DOM wrapper and are SSR-safe (SSR adds
// no reactions). Any change to reaction props, the `signals` array/entries, or a child `<Signal>` tears down and
// re-adds the reaction, resetting all per-signal envelope state; arrays and entries are immutable registration
// snapshots (replace them instead of mutating). Child registration settles before a reaction writes targets;
// reordering mounted keyed children may preserve registration order, so use `signals` or keyed remounts when
// deterministic order matters. Empty/omitted signals with no children are inert.
//
// Core/imperative form:
import { getSignalCurvePreset, type Reaction } from 'kymo';

const easeCurve = getSignalCurvePreset('ease')!.curve;

export const pulseReaction: Reaction = {
	target: 'transform:scale',
	mode: 'multiply',
	compose: 'add',
	signals: [
		{
			signal: 'onset',
			output: [1, 1.12],
			attack: 0.005,
			release: 0.25,
			curve: easeCurve
		}
	]
};

export const hueReaction: Reaction = {
	target: 'paint:foreground.hue',
	mode: 'add',
	compose: 'add',
	signals: [
		{
			signal: { name: 'energy', params: { minHz: 20, maxHz: 400 } },
			output: [-30, 30]
		}
	]
};

export const gainReaction: Reaction = {
	target: 'param:gain',
	mode: 'multiply',
	signals: [
		{
			signal: 'beat',
			output: [1, 1.18],
			attack: 0.004,
			release: 0.16
		}
	]
};

// Two-signal gate with optional `output` left at its [0, 1] identity default.
export const gateReaction: Reaction = {
	target: 'transform:scale',
	mode: 'add',
	compose: 'multiply',
	signals: [
		{ signal: 'beat', output: [0, 0.12], attack: 0.004, release: 0.16 },
		{ signal: 'energy', input: [0.15, 0.4] }
	]
};

// Attach with scene.addReaction(layerId, pulseReaction) or handle.addReaction(pulseReaction), both returning an
// unsubscribe function; remove by id with scene.removeReaction(id)/handle.removeReaction(id). Adding snapshots the
// target, signal entries (input/output copies and a normalised curve copy) and per-signal state (target parsed
// once; caller mutation after add is not observed). transform:* and effects:* targets are engine-owned;
// param:<dot.path> and paint:<dot.path> address numeric leaves in the layer's resolved params/paint, and paint
// path changes refresh color LUTs once after all reactions. Multiple reactions compose sequentially in insertion
// order. Custom signals registered with analyzer.registerSignal are referenced with customSignal('name') from
// 'kymo', or made typed literals by declaration-merging the name (and optional/required params) into
// SignalParamsMap.
