# Native rotation reaction mode

This is an active design specification for built-in angular reaction modes. It is not implemented yet; current
behaviour is described in `docs/architecture.md`, `docs/extending.md` and the source files named below.

## Problem

Applications driving rotation or hue with reactions currently have to express them as raw numeric `add` (or
`replace`) operations and handle periodicity themselves. `transform:rotation`, `effects:hue` and resolved paint
`hue` leaves are all angles in degrees, but `ReactionMode` treats every target as an unbounded scalar.

Consequences of the current model:

- `mode: 'add'` on `paint:foreground.hue` or `effects:hue` accumulates values across full turns (`370`, `-330`, ...).
  The renderers wrap visually, but `ResolvedColor.hue` and the per-frame resolved effects keep unbounded numbers. In
  `src/lib/core/paint.ts`, `rampKeyFor` includes `hue.toFixed(2)` without normalising, so `0` and `360` produce
  different cache keys and trigger redundant ramp/LUT rebuilds even though they render identically.
- `mode: 'replace'` on an angle target jumps between `359` and `1` numerically. This is fine for a hard pulse but not
  for signals that approach a target across the wrap boundary; applications that want shortest-path movement must
  track angle state themselves.
- Nothing in the reaction pipeline knows that a target is angular, so a reaction can mix a rotation mode with an
  unrelated scalar target, or use an angle target with no wrap guarantees. Target compatibility and units are entirely
  implicit in the consumer's `to` mapping.
- The `mode` vocabulary has no way to express "combine with the base angle, then normalise modulo a full turn" as a
  reusable, documented operation. The gap is recorded in the `docs/architecture.md` Backlog entry "Native rotation
  reaction mode".

## Desired outcome

Add first-class wrap-aware reaction modes for the two angular domains Kymo already exposes, so applications can drive
rotation and hue without hand-rolled modulo arithmetic or cache-key drift, while existing reaction modes keep their
exact numeric behaviour.

The design has two explicit modes rather than one inferred mode:

- **`rotate`** drives spatial angle targets, currently `transform:rotation` (degrees, positive clockwise around the
  layer box centre; see `src/lib/core/transform.ts` and the rig application in `src/lib/render/scene.ts`).
- **`hue-rotate`** drives color-angle targets, currently `effects:hue` (degrees passed to the composite shader's RGB
  hue rotation in `src/lib/render/scene.ts`) and resolved paint color hue leaves such as `paint:foreground.hue`
  (OKLCh hue rotation in `src/lib/core/paint.ts`).

Both modes are wrap-aware additive angular composition: `result = wrapDegrees(base + mapped)`. They do not add a
parallel stateful animation system or change per-signal shaping.

## Scope and non-goals

In scope:

- Extending `ReactionMode` and `applyReactionMode` in `src/lib/core/reactions.ts`, with a pure degree-wrapping helper
  and target-compatibility rules exported from core.
- Applying the new modes in `Scene` per-frame reaction resolution (`src/lib/render/scene.ts`) for the supported
  targets, with add-time target validation and documented unsupported-target behaviour.
- Svelte typing and documentation for `<Reaction mode="rotate" ...>` / `mode="hue-rotate"`, with no new `<Reaction>`
  or `<Signal>` props in the recommended first pass.
- Unit tests, documentation updates (`docs/architecture.md`, `docs/decisions.md`, `docs/extending.md`, `README.md`,
  `src/lib/core/reactions.ts` JSDoc, `src/lib/svelte/types.ts` and `src/lib/svelte/Reaction.svelte` prop comments), and
  a demo example if the demo routes change.

Non-goals for this change:

- Implementing the modes or changing source code in this specification commit.
- New signals, layers, view targets or transform kinds. Views are not a reaction target namespace today (`transform`,
  `effects`, `paint`, `param` only); 3D rotation axes do not exist in the current rig.
- Changing the existing `replace`, `add` or `multiply` modes, including on angle targets. Their numeric results stay
  unbounded.
- Unifying the two color hue paths. `effects:hue` is a scene composite RGB hue-rotation matrix; paint `hue` is an
  OKLCh shift applied per stop in the color sampler. The new mode only wraps the angle; it does not make their colors
  match.
- Stateful tweening, keyframes, easing between absolute angles or per-frame angular velocity integration. Signals and
  their `attack`/`release`/`smoothing` shaping remain the animation mechanism.
- Changing `dist/` in this spec commit; library source changes that implement the spec rebuild it.

## Evidence in current code

- `src/lib/core/reactions.ts`: `ReactionMode = 'replace' | 'add' | 'multiply'`; `applyReactionMode(base, mapped, mode)`
  is a pure scalar switch with non-finite operands treated as `0`; unknown runtime modes fall through to `replace`.
  `resolveReaction` composes mapped per-signal outputs after `to`; `resolveReactionSignal` owns threshold, range,
  attack/release, smoothing, curve and `to` shaping, plus the persistent `ReactionSignalState` (`envelope`, `smoothed`,
  `above`, `initialized`). `parseReactionTarget` returns `{ kind, property }` and does not validate property names.
- `src/lib/render/scene.ts`: per frame, each visible layer clones its base transform/effects/params/paint, iterates its
  registered reactions in insertion order, resolves `mapped = resolveReaction(...)`, then calls
  `applyReactionMode(base, mapped, mode)` for the parsed target. Unknown transform/effects properties fall through
  `default`. `transform:rotation` lands in the rig as `rig.rotation.z = (-transform.rotation * Math.PI) / 180`;
  `effects:hue` becomes the composite uniform `uHue = (resolvedEffects.hue * Math.PI) / 180` consumed by
  `cos`/`sin` in `hueRotate`, so both are periodic in degrees. Paint path writes set `paintTouched` and
  `refreshResolvedColors(paintState)` rebuilds ramps once after all reactions for the layer. `Scene.addReaction`
  snapshots the reaction and signals, parses the target once at add time and keeps one `ReactionSignalState` per
  signal entry; any `setConfig` reaction patch or Svelte prop change re-adds the reaction with fresh state.
- `src/lib/core/paint.ts`: `ResolvedColor.hue` is an overall hue rotation in degrees added to stop-owned hues;
  `sampleStops` wraps through `shiftHue` (`((hue + degrees) % 360 + 360) % 360`) and `lerpHue` interpolates gradients
  along the shortest hue path. `rampKeyFor` formats the raw `hue` leaf, so normalising the leaf before key
  computation is observable in `ResolvedColor.key` and texture upload behaviour.
- `src/lib/core/transform.ts`: `Transform.rotation` is degrees, positive clockwise, default `0`, non-finite falls back
  to `0`; `resolveTransform` passes finite rotation through unchanged without wrapping.
- `src/lib/svelte/Reaction.svelte`, `src/lib/svelte/Signal.svelte`, `src/lib/svelte/types.ts`: `<Reaction>` accepts
  reaction-level `mode`, `compose`, `target`, `id`, `layer`, optional `signals` array and child `<Signal>` entries.
  `<Signal>` has no `mode` or target knowledge. `ReactionProps.mode` is `ReactionMode | undefined`. Changing any
  reaction prop tears down and re-adds the reaction, resetting all per-signal state.
- `src/lib/core/reactions.test.ts` covers target parsing, mapping, shaping, modes, compose, empty signals and state;
  `src/lib/svelte/types.test.ts` and `src/lib/svelte/reaction-signals.test.ts` cover Svelte typing and signal
  registration. `src/lib/render/scene.test.ts` currently covers only registry requirements; there is no scene-level
  reaction integration test yet.

## Proposed design

The concrete names, range choices and invalid-target behaviour below are recommendations for review; each is repeated
in "Open questions" where it needs a decision before implementation.

### Mode vocabulary and math

Extend `ReactionMode` to:

```ts
export type ReactionMode = 'replace' | 'add' | 'multiply' | 'rotate' | 'hue-rotate';
```

Add a pure core helper, exported for tests and consumers:

```ts
/** Normalise an angle in degrees into the canonical `[0, 360)` range; finite-safe and `-0`-free. */
export function wrapDegrees(value: number): number;
```

`wrapDegrees` returns a finite number in `[0, 360)`: non-finite input falls back to `0`, negative values wrap
positively (`-30 -> 330`), exact multiples of `360` return `0`, and `-0` becomes `+0`. It operates on the complete
degree value, so multi-turn inputs (`750 -> 30`, `-750 -> 330`) are handled in one step. Normalisation happens after
the addition (`wrapDegrees(base + mapped)`), not by reducing operands independently, so full turns in either operand
compose correctly. For very large finite inputs the modulo loses precision only as IEEE-754 degrees do; reactions that
normalise each frame do not accumulate unbounded magnitudes in the stored layer state.

`applyReactionMode(base, mapped, 'rotate' | 'hue-rotate')` returns `wrapDegrees(safeBase + safeMapped)`, where
non-finite operands are `0` as today. Both modes share the numeric implementation; the distinction is semantic
target ownership and future freedom to handle units or color-specific needs without breaking spatial rotation.
`applyReactionMode` needs no target parameter; `Scene` enforces which targets each mode accepts before applying it.

### What each mode drives

| Mode         | Accepted targets                                                                                                                                                       | Meaning                                                                |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `rotate`     | `transform:rotation` only (`{ kind: 'transform', property: 'rotation' }` or the string form)                                                                           | Spatial rotation in degrees, positive clockwise around the layer box.  |
| `hue-rotate` | `effects:hue` and resolved paint color `hue` leaves such as `paint:foreground.hue` (`{ kind: 'effects', property: 'hue' }` or `{ kind: 'paint', property: '...hue' }`) | Color hue angle in degrees on the effect composite or paint ramp leaf. |
| `replace`    | Unchanged: any parsed target as before                                                                                                                                 | Unchanged numeric override.                                            |
| `add`        | Unchanged: any parsed target as before                                                                                                                                 | Unchanged unbounded numeric addition, including on angle targets.      |
| `multiply`   | Unchanged: any parsed target as before                                                                                                                                 | Unchanged numeric multiplication.                                      |

Unsupported combinations for the new modes are rejected or ignored according to the validation rule below. In
particular, `rotate` does not accept `effects:hue` or paint hue leaves (use `hue-rotate`), `hue-rotate` does not accept
`transform:*` (use `rotate`), and neither mode accepts `transform:scale*`, `transform:x`/`y`/`opacity`/`z`,
`effects:blur` or `param:*`. `param:*` remains unsupported until a layer-owned angle schema exists; arbitrary custom
params may be angles in user code, but the engine cannot know that. A resolved paint leaf is treated as a hue target
when its final path segment is `hue` and the path resolves to a finite number in resolved paint; stop arrays
(`ResolvedColor.stops[i].hue`) are not writable through `writeNumericPath` today and are out of scope.

Layer/view targets: layers do not supply angle metadata to reactions and `view` is not a reaction target kind, so
there are no layer/view targets for the new modes. Layered angles reached through `param:*` or view conditions would
need a separate schema/metadata design.

### Wrap and accumulation semantics

- Both new modes are **additive modulo a full turn**: base angle and composed mapped value are added once per frame
  and wrapped into `[0, 360)`. They are stateless with respect to the angle; no previous-frame angle is stored.
- "Across full turns" means any integer multiple of `360` is an identity: `rotate(350, 370)` and
  `rotate(350, 10)` both yield `0`; composing several wrap-aware reactions over a base always equals the sum of all
  deltas modulo `360`, regardless of intermediate wrapping. Values never grow without bound in resolved
  `transform.rotation`, `effects.hue` or `ResolvedColor.hue`.
- Wrapping is **additive**, not shortest-path. A signal whose mapped output is `+350` rotates 350 degrees clockwise
  (equivalently 10 counter-clockwise visually), and a transition from `350` to `10` over consecutive frames is
  whatever the signal and its follower/smoothing output produce; the mode does not infer a preferred arc. A
  shortest-path operation would need previous-frame angle state, would conflict with resolving every frame from the
  layer's base config, and would reset on reaction re-registration; it is deliberately not included. Applications that
  want a smooth shortest arc should shape or smooth the signal before `to` (or use a custom signal), or wait for a
  future stateful mode decision.
- The new modes do **not** accumulate across frames by themselves. Like `add`, each frame starts from the layer's base
  config. A continuously increasing signal (or a custom signal integrating `dt`) produces continuous rotation; the
  reaction only wraps its result. Repeated reactions on the same layer accumulate in insertion order, modulo `360`
  per wrap-aware step.
- If the layer's configured base rotation/hue is already outside `[0, 360)`, a wrap-aware reaction normalises it as
  part of applying the mode. With mapped output `0`, `base: 720` becomes `0`, which is visually identical but changes
  the numeric value observed by layer code and `ResolvedColor.key`. Without a wrap-aware reaction, base values stay
  unwrapped as today.

### Interaction with the reaction pipeline

The existing pipeline stays intact:

1. `resolveReactionSignal` per signal entry: threshold hysteresis -> `range` remap/clamp -> attack/release follower
   -> smoothing -> `curve` -> `to` output mapping. This runs in the signal's raw and normalised domains, unchanged by
   mode. `to` is still the way to map `0..1` into degrees (for example `to: [0, 360]` or `to: [-30, 30]`); values
   outside `0..360` are legal and wrap when combined.
2. `resolveReaction` folds final mapped outputs with reaction-level `compose` (`add` default or `multiply`), unchanged.
3. `Scene` applies the reaction-level `mode` once to the layer's current base value. For `rotate`/`hue-rotate`, the
   base is the value produced by earlier reactions on the same layer (or the layer's configured base if first), and
   the result is wrapped into `[0, 360)` before the next reaction sees it.
4. Multiple reactions remain sequential in insertion order. Two wrap-aware reactions commute modulo `360`; mixing
   them with `replace`/`add`/`multiply` remains order-sensitive exactly as today (`replace` after a wrap-aware mode
   discards the accumulated angle; a wrap-aware mode after `replace` wraps the replaced base plus its delta).
5. `paintTouched` and the single `refreshResolvedColors(paintState)` pass after all reactions are unchanged, so paint
   hue changes still rebuild ramps once per frame per touched layer. Normalised hue values make equivalent angles share
   the same `rampKeyFor` key; a signal that actually changes hue every frame still changes the key as expected.
6. Empty `signals` remain inert in `Scene` and never write the target or wrap the base. A single-signal reaction with
   `rotate` behaves as base + mapped, wrapped; `compose: 'multiply'` is still valid before the angular mode (the
   product is treated as a degree delta) and is not special-cased.

State and reset: the angular modes add no persistent state. They only use the per-signal `ReactionSignalState` that
already exists. In Svelte, changing `mode` tears down and re-adds the reaction and resets per-signal state, as today;
there is no additional angle state to reset. Removing a reaction restores the next frame from the layer's base config
(no residual wrap), because resolved transform/effects/paint are rebuilt from base each frame. Re-adding the same
reaction starts signal envelopes/smoothing from zero state. If a shortest-path or accumulator mode is added later, it
would need its own per-reaction state and explicit reset rules; this spec does not introduce one.

### Validation and error behaviour

Targets are parsed once at `Scene.addReaction` time. For the new modes, check compatibility once at add time and store
the result on the internal live reaction record rather than re-checking strings per frame. The proposed tolerant rule,
matching the repository's existing reaction behaviour (unknown target properties are ignored, unknown mode falls back
to `replace`):

- Unknown runtime mode strings continue to fall back to `replace` (no new error).
- A `rotate`/`hue-rotate` reaction with an unsupported or malformed target resolves and updates signal state normally
  but writes no target value on any frame. `Scene` reports the incompatibility once through its existing error callback
  when one is configured (or logs once through the existing scene error path), including the mode, target and layer id,
  rather than throwing from the frame loop or from Svelte's effect. The exact reporting channel is an open question.
- `paint:*.hue` that does not resolve to a finite numeric leaf (missing color, wrong path, array stop) behaves like
  the existing paint target: no write. It is not an error beyond target compatibility.
- TypeScript accepts any `ReactionMode` with any `ReactionTarget` because targets are strings/objects and modes are a
  runtime property; JSDoc and docs state the accepted combinations. No new generic type parameter or discriminated
  union is proposed unless a target/mode pair type is requested (see open questions).
- `parseReactionTarget` and target parsing stay unchanged. Object targets `{ kind, property }` are matched against
  the same rules as their string equivalents.

### Public API and Svelte surface

- `ReactionMode` gains `'rotate' | 'hue-rotate'`; existing exported helpers and the default `mode` (`replace`) do not
  change. `Reaction.mode?: ReactionMode`, `ReactionProps.mode?: ReactionMode` and core `kymo` / `kymo/svelte` type
  re-exports pick up the union automatically.
- New exported pure helpers from `src/lib/core/reactions.ts` (via `kymo`): `wrapDegrees` and a target-compatibility
  predicate such as `reactionTargetSupportsMode(mode, target)` for hosts, validation UI and tests. Names are open for
  review; no new Svelte prop or component is added.
- Units: target units remain degrees everywhere. `to` and `range` stay unitless numbers interpreted in the target's
  unit (degrees for angle targets). The recommended first pass does **not** add `unit` or `turn` options; users
  convert turns/radians themselves or map directly in `to` (for example `to: [0, 360]`). A reaction-level `unit`
  option would need conversion rules per target and is left as an explicit open question rather than silently
  accepted. `SignalRef`/`SignalParamsMap` and per-signal shaping types are unchanged.
- Svelte usage uses the existing `<Reaction>` props only; `<Signal>` is unchanged:

```svelte
<Shape transform={{ anchor: 'center', scale: 0.35 }} paint={{ fill: EmberGradient }}>
	<Reaction
		target="transform:rotation"
		mode="rotate"
		signals={[{ signal: 'onset', to: [0, 45], attack: 0.005, release: 0.25, curve: 'ease' }]}
	/>
</Shape>

<RadialSpectrum paint={{ style: 'line', foreground: RainbowGradient }}>
	<Reaction
		target="paint:foreground.hue"
		mode="hue-rotate"
		signals={[{ signal: 'energy', to: [-30, 30], smoothing: 0.08 }]}
	/>
</RadialSpectrum>
```

A continuous one-turn sweep can use the default `lfo` (`rate: '1'`, `shape: 'saw-up'`) directly, because its
`0 -> 1` ramp with a `1 -> 0` reset is the same orientation as `0 -> 360` (`360 -> 0`):

```svelte
<Layer type="text" params={{ text: 'kymo' }} transform={{ anchor: 'center', rotation: 15 }}>
	<Reaction
		target="transform:rotation"
		mode="rotate"
		signals={[{ signal: 'lfo', to: [0, 360] }]}
	/>
</Layer>
```

Imperative core form, same snapshot and remove semantics as existing reactions:

```ts
const layer = scene.addLayer({ type: 'shape', transform: { anchor: 'center', scale: 0.35 } });
const stopRotate = layer.addReaction({
	target: 'transform:rotation',
	mode: 'rotate',
	signals: [{ signal: 'onset', to: [0, 45], attack: 0.005, release: 0.25, curve: 'ease' }]
});
const stopHue = layer.addReaction({
	target: 'effects:hue',
	mode: 'hue-rotate',
	signals: [{ signal: 'energy', to: [0, 90], smoothing: 0.1 }]
});
```

### Alternatives considered

- **Keep teaching `mode: 'add'` plus consumer modulo.** Rejected as the status quo: every application repeats angle
  wrapping, unbounded hue values produce non-canonical `ResolvedColor.key` values, and multi-reaction composition is
  easy to get wrong across wrap boundaries.
- **Silently wrap `add`/`replace` when the target is angular.** Rejected: it changes existing numeric results and
  cache keys for current consumers, makes `param:*`/custom targets ambiguous, and removes the opt-in choice between
  raw numeric addition and angular composition. Existing modes stay unchanged; applications opt into `rotate` or
  `hue-rotate`.
- **One target-inferred mode (`mode: 'rotate'`) for both spatial and hue targets.** Simpler vocabulary, but it hides
  the unit/domain distinction, lets a spatial rotation silently write a color hue (or vice versa), and makes
  error reporting and docs weaker. Two explicit modes cost one extra string and keep target validation meaningful.
- **A boolean or option on `Reaction` (`wrap: true` or `angular: true`) instead of a mode.** Rejected: `mode` is
  already the documented operation selector and Svelte prop; a separate flag has to define interaction with
  `replace`/`add`/`multiply` and is harder to discover in types/documentation.
- **Reaction-level `unit` option (`degrees`/`radians`/`turns`) in the first pass.** Deferred pending a decision: it
  needs conversion before/after wrapping and a rule for whether `range`/`to` are in the chosen unit, while all
  existing targets are degree-based. Degrees-only keeps the first change small and additive.
- **Stateful shortest-path or angular accumulator modes.** Deferred: they need per-reaction state, reset behaviour on
  reaction changes, and clear interaction with base config and sequential reactions. The additive wrap-aware mode
  solves the stated full-turn/caching problem without adding state.
- **Normalise inside `paint.ts`/`scene.ts` rendering only.** Rejected as a substitute: it would still leave
  `ResolvedColor.key` and resolved effect/transform numbers non-canonical unless those paths changed too, and would
  alter existing modes' observable values. Normalising at the reaction mode is the narrow, explicit seam.

### Performance considerations

`wrapDegrees` is constant-time arithmetic per reaction per frame with no allocation; the reaction loop and
`rawValues` buffer in `Scene` are unchanged. Target compatibility is computed once in `addReaction`, not in the frame
loop. Because `Scene` snapshots reactions and reuses per-signal state, the only added frame cost is one addition and a
modulo for reactions using the new modes. Normalised paint hues can reduce redundant `ResolvedColor.key` changes (and
thus ramp texture uploads) when equivalent full-turn values are produced, without changing the update path for genuinely
varying hues.

### Documentation and demo updates when implemented

- `src/lib/core/reactions.ts` JSDoc for `ReactionMode`, `applyReactionMode`, `Reaction`, `ReactionTarget` and the new
  helper; `src/lib/svelte/types.ts` and `src/lib/svelte/Reaction.svelte` prop docs.
- `docs/extending.md` reaction section and `docs/templates/reaction.ts` example comments.
- `README.md` reaction overview and analyzer/scene example; `docs/architecture.md` current reaction semantics and
  remove the Backlog entry; `docs/decisions.md` record the chosen mode names, wrap range, degrees-only choice,
  additive-not-shortest-path semantics, invalid-target behaviour and state/reset rules.
- Optional demo: a rotation or hue example in an existing route using the new mode, with an e2e assertion only if the
  demo changes. This specification is deleted when its outcome is promoted into those documents.

## Acceptance criteria and verification

When implemented, the feature is accepted when:

- `ReactionMode` includes `'rotate'` and `'hue-rotate'`, `applyReactionMode` wraps `base + mapped` into `[0, 360)` for
  both modes, and `replace`/`add`/`multiply` produce byte-for-byte the same results as before (existing tests
  unchanged).
- `wrapDegrees` handles negative inputs, exact multiples, multi-turn inputs, non-finite inputs, `-0` and large finite
  values; tests cover `0`, `360`, `-0`, `-30 -> 330`, `750 -> 30`, `-750 -> 330`, `Infinity`/`NaN -> 0`.
- Core tests prove target compatibility: `rotate` accepts only `transform:rotation`; `hue-rotate` accepts
  `effects:hue` and paint paths whose final segment is `hue`; unsupported pairs write nothing, report at most once and
  do not throw; empty signals remain inert and do not wrap the base.
- Scene-level tests prove `transform:rotation`, `effects:hue` and `paint:foreground.hue` receive wrapped values after
  sequential reactions, that paint LUT refresh still happens once after all reactions for the layer, that an
  unsupported target leaves base config untouched, and that removing a reaction restores the configured base on the
  next frame. If Scene tests cannot construct a WebGL scene in unit tests, extract a pure reaction-target application
  helper tested directly and cover the live wiring in the browser e2e suite.
- Svelte type tests accept `mode="rotate"` and `mode="hue-rotate"` on `<Reaction>`, reject invalid mode literals with
  `@ts-expect-error`, and existing reaction state-reset behaviour is unchanged (changing `mode` re-adds the reaction).
- `docs/extending.md`, `README.md`, `docs/architecture.md` and `docs/decisions.md` describe the final decided
  semantics, the active specification is deleted, and the docs check passes.
- Verification commands from the repository root: `bun run test:unit`, `bun run check`, `bun run lint`,
  `bun run format:check`, `bun run docs:check`, then `bun run verify`; run `bun run build` and commit deterministic
  rebuilt `dist/` with the implementation commit because library source and exports change; run `bun run test:e2e`
  only if the demo or browser rendering changes.

## Open questions

Decisions needed before implementation; the proposed design above records a recommendation for each:

1. **Mode names and shape.** Use two modes (`'rotate'` and `'hue-rotate'`) as recommended, or a single `'rotate'`
   whose target determines spatial vs color handling? Are these the preferred public strings compared with
   `'rotation'` / `'hueRotation'` or `'rotate-hue'`?
2. **Canonical wrap range.** Normalise to `[0, 360)` as recommended, or to `[-180, 180)` (signed, keeps negative
   direction local), or preserve continuous unwrapped angles for spatial rotation so `frame.transform.rotation`
   reads `0, 360, 720...`? Wrapping to `[0, 360)` is what makes paint `rampKeyFor` canonical and keeps all three
   angle targets consistent; confirm that numeric canonicalisation is acceptable to layers/consumers reading
   resolved values.
3. **Shortest-path / override semantics.** Should the first pass stay additive-wrap only with existing `replace`
   unchanged (recommended), or is a wrap-aware replace/shortest-arc mode needed now? If needed, should it be a third
   mode (for example `'rotate-shortest'`) with per-reaction previous-angle state, and what are its reset rules?
4. **Units.** Keep degrees only in the first pass (recommended) with `to` expressed in degrees, or add a reaction-level
   `unit: 'degrees' | 'radians' | 'turns'` option? If added, does `unit` apply to `to`/`range` or only to the composed
   value before wrapping? Should `range` remain signal-domain `0..1` units rather than angles?
5. **Unsupported target behaviour.** On a `rotate`/`hue-rotate` reaction with an unsupported target, recommend
   resolving signals but writing nothing and reporting once through the scene's error path (or console when no
   callback is wired). Is a silent no-op, an add-time thrown error from `Scene.addReaction`, or a development-mode
   warning preferred? Should TypeScript expose a discriminated mode/target helper or stay permissive?
6. **Hue target detection.** Is accepting any resolved paint leaf whose final path segment is `hue` acceptable, or
   should `hue-rotate` require schema knowledge (for example a layer-declared paint field type or only known paths
   like `paint:foreground.hue` / `paint:grid.labelColor.hue`)? Should `param:*` angle fields ever be accepted, or stay
   unsupported until layers can declare angular params?
7. **Interaction with `compose: 'multiply'`.** Keep it allowed with angular modes (recommended, since compose runs
   before mode and produces a degree delta) or reject it as meaningless for angles?
8. **Normalising a non-zero base with a zero mapped output.** Confirm that applying `rotate`/`hue-rotate` normalises
   the configured base even when the composed signal output is `0` (for example base `720` becomes `0`), or preserve
   an already-in-range/unwrapped base when the delta is zero.
