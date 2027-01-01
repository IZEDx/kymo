# Signal curve mapping

This is an active design specification for arbitrary signal mapping curves, curve presets with icon previews,
retiring signal smoothing and threshold gating, and a reusable curve editor component. It is not implemented yet;
current behaviour is described in `docs/architecture.md`, `docs/decisions.md`, `docs/extending.md`, `README.md` and
the source files named below.

## Problem

Signal shaping in reactions is currently a fixed menu plus two stateful stages:

- `ReactionSignalMap` in `src/lib/core/reactions.ts` accepts `curve?: ReactionCurve`, where `ReactionCurve` is a union
  of five strings (`linear`, `exp`, `log`, `ease`, `smoothstep`) and a CSS-style cubic-bezier 4-tuple
  `[x1, y1, x2, y2]`. Applications cannot author arbitrary curves in a UI or store a curve the user designed.
- `smoothing` is a second exponential follower applied after the attack/release follower:
  `1 - exp(-dt / smoothing)`. Attack and release already implement the same first-order low-pass recurrence with
  separate rising and falling time constants, so the extra stage duplicates state and is not needed for the common
  case.
- `threshold` is a stateful hysteresis gate in the raw signal domain (`on`/`off`, latch in
  `ReactionSignalState.above`, initialised on the first frame). Its hard on/off behaviour can be expressed with
  input bounds and a steep curve segment, and its hysteresis state is the only part that cannot be expressed
  statelessly.
- There is no Svelte component for editing shaping curves. QDD currently keeps range low/high and output low/high
  fields separate from the curve selector and cannot show what the curve looks like over its input range.
- Built-in curves are only string literals; there is no discoverable preset catalogue with small icon previews for
  menu/preset-row rendering.

## Desired outcome

One self-contained, serializable curve model (control points with per-segment curvature) used by reactions and the
editor, with:

- an arbitrary `SignalCurve` value stored in each signal mapping;
- the old curve names and cubic-bezier tuples converted into built-in presets of that model by an exported migration
  helper, with exact mappings where mathematically possible and documented approximation limits where not;
- `smoothing` and `threshold` retired from the new mapping model, with explicit migration rules and warning codes;
- a controlled `<SignalCurveEditor>` Svelte component with point create/move/delete, segment curvature drag, optional
  editable input/output bounds replacing QDD's range/output fields, full keyboard and screen-reader support, and CSS
  hooks;
- built-in curve presets with Node-safe pure SVG icon path strings, a `<SignalCurvePresets>` component and helpers so
  QDD can render a row of preset icons under the editor;
- pure Node-safe curve math in `src/lib/core/` and the Svelte surface in `src/lib/svelte/`, keeping the existing
  boundary rules.

## Scope and non-goals

In scope:

- New pure core curve module and preset catalogue, exported from `kymo` and `kymo/presets`.
- Changes to `ReactionSignalMap`, `ReactionCurve` replacement, `ReactionSignalState`, `resolveReactionSignal` and
  migration helpers in `src/lib/core/reactions.ts`.
- New Svelte components and pure editor interaction helpers in `src/lib/svelte/`, exported from `kymo/svelte`.
- TypeScript types, JSDoc, tests, benchmarks and the documentation updates listed at the end.

Non-goals for this change:

- Implementing the feature or changing source code or demo routes in this specification commit.
- Per-segment free cubic-bezier handles, multi-parameter tension/tangent editing, or a spline interpolator. The model
  uses exactly one signed curvature value per segment.
- Restoring stateful threshold hysteresis or keeping `threshold`/`smoothing` as hidden runtime aliases. Migration is
  an explicit helper; the new runtime fields are the only accepted ones.
- Changing signal sources, reaction `compose`/`mode`, layer-owned value curves (for example spectrum fill/line/ghost
  monotone cubic smoothing in `src/lib/render/layers/curve-smoothing.ts`) or `lfo` shapes.
- A lookup-table/LUT curve cache in the first pass, or a demo route for the editor (component-level tests and a demo
  example are optional; QDD is the primary consumer).
- Refactoring QDD's UI or storage format in this repository.

## Evidence in current code

- `src/lib/core/reactions.ts`: `ReactionCurve = 'linear' | 'exp' | 'log' | 'ease' | 'smoothstep' | [number, number,
number, number]`; `applyCurve(curve, t)` clamps input, switches on the names, and solves cubic-bezier tuples with
  up to eight Newton iterations; unknown strings fall back to linear and cubic-bezier output can leave `0..1` when
  control `y` values do. `ReactionSignalMap` carries `range?: [number, number]`, `curve`, `to?: [number, number] |
number`, `attack?`, `release?`, `smoothing?`, `threshold?: number | { on: number; off?: number }`.
  `resolveReactionSignal` runs threshold hysteresis → `range` remap/clamp (zero span -> 0, non-finite low/high ->
  0/1) → attack/release follower (`1 - exp(-dt/tau)`, active when either field is defined) → `smoothing` follower →
  `applyCurve` → `to` mapping (omitted = identity, scalar multiplies, pair interpolates, non-finite fallbacks) and
  mutates `ReactionSignalState = { envelope, smoothed, above, initialized }`. `resolveReaction` folds mapped outputs
  with `compose` (`add`/`multiply`); `Scene` snapshots reactions and signal entries at add time.
- `src/lib/svelte/Signal.svelte` and `src/lib/svelte/types.ts` (`SignalProps`, `ReactionProps`): `<Signal>` passes
  `signal`, `to`, `range`, `curve`, `attack`, `release`, `smoothing`, `threshold` into a `ReactionSignal` entry;
  every prop change updates the entry and causes the parent `<Reaction>` to re-register, resetting signal state.
  `<Reaction>` renders no DOM; `<Signal>` renders no DOM.
- `src/lib/svelte/WaveformSeeker.svelte` and `src/lib/svelte/waveform.ts`: the repository's reference for a
  standalone controlled Svelte component (`position` prop plus required `onseek`, internal drag fraction preview,
  pure helpers in a sibling module, CSS custom properties with `--kymo-waveform-*` defaults, `.kymo-waveform-*`
  selectors, pointer capture, keyboard handling, Playwright fixture/SSR tests, no DOM/icon dependencies).
- `src/lib/core/presets.ts`: Node-safe preset catalogue pattern: frozen plain values, metadata records (`id`, `name`,
  `description`, `tags`, `provenance`), `list*`/`get*`/resolve helpers and `PresetRegistry`; exported from `kymo`
  and directly from `kymo/presets` (package export points at `src/lib/core/presets.ts`). `src/lib/core/index.ts`
  re-exports core modules; `src/lib/svelte/index.ts` exports components, Svelte types and selected pure helpers.
- `docs/decisions.md` "Reaction pipeline order and legacy curve names" fixes the old names, formulas and pipeline
  order; `docs/architecture.md` documents the same pipeline and `ReactionSignalState`; `docs/extending.md` and
  `README.md` show `<Signal>` and reaction examples with `curve`, `smoothing` and `threshold`.

## Proposed design

Names, limits and default values below are recommendations for review; decisions that need Emma's input are repeated
in "Open questions".

### Curve type and exact math

One curve is a function from normalised input `x` to normalised output `y` in the unit square. The curve always runs
from bottom-left `(0, 0)` to top-right `(1, 1)`.

```ts
export type SignalCurvePoint = { x: number; y: number };
export type SignalCurveSegment = { curvature: number };
export type SignalCurve = {
	points: SignalCurvePoint[];
	segments: SignalCurveSegment[];
};
export const DEFAULT_SIGNAL_CURVE: SignalCurve; // linear preset
export const SIGNAL_CURVE_MAX_POINTS = 64;
export const SIGNAL_CURVE_MIN_POINT_GAP = 0.005;
```

Rules:

- `points` has at least 2 and at most 64 points, sorted by strictly increasing `x`, with the first point fixed at
  `(0, 0)` and the last fixed at `(1, 1)`. Interior points satisfy `0 < x < 1`, `0 <= y <= 1`, and at least
  `SIGNAL_CURVE_MIN_POINT_GAP` in `x` from their neighbours and endpoints. Interior `y` may go up or down, so a
  curve can contain dips, plateaus and pulses.
- `segments.length === points.length - 1`; each `curvature` is finite and clamped to `[-1, 1]` (default `0`).
  Missing entries are `0`; extra entries are ignored.
- Segment `i` runs from `P_i = (x_i, y_i)` to `P_{i+1} = (x_{i+1}, y_{i+1})`. For `x` in `[x_i, x_{i+1}]`:

    ```text
    u = (x - x_i) / (x_{i+1} - x_i)
    v = u + curvature_i * u * (1 - u)
    y = y_i + (y_{i+1} - y_i) * v
    ```

    `curvature = 0` is a straight segment. Positive curvature bows the segment above the chord (`x²`-like easing is
    negative; see the table), negative bows below; `v(0.5) = 0.5 + curvature / 4`. Because `v'(u) = 1 +
curvature * (1 - 2u) >= 0` for `|curvature| <= 1`, `v` is monotone in `[0, 1]` and every segment stays within its
    endpoint `y` values. The curve is continuous at every point and is a function of `x` everywhere.

- Evaluation clamps `x` into `[0, 1]` (`x = 0` returns `0`, `x = 1` returns `1`, non-finite `x` returns `0`), scans or
  binary-searches the segment containing `x`, and returns `y` clamped to `[0, 1]`. Endpoints and values are finite;
  malformed curves normalise to `DEFAULT_SIGNAL_CURVE`.

Normalisation/evaluation helpers are pure and allocation-free when called with an already-normalised curve:

```ts
export function normalizeSignalCurve(input: unknown): SignalCurve;
export function evaluateSignalCurve(curve: SignalCurve, x: number): number;
export function signalCurvesEqual(a: SignalCurve, b: SignalCurve, epsilon?: number): boolean;
```

`normalizeSignalCurve` is tolerant, matching existing reaction behaviour: non-object input becomes
`DEFAULT_SIGNAL_CURVE`; points are sorted by `x`, non-finite coordinates are dropped/fallback, endpoints are pinned to
`(0, 0)`/`(1, 1)`, interior `x` is clamped away from endpoints by the minimum gap where possible, `y` is clamped to
`0..1`, near-duplicate `x` values are dropped, and the result is capped at 64 points / matching segments with
curvature clamped to `[-1, 1]` and non-finite values `0`. `signalCurvesEqual` compares point count, every coordinate
and every curvature within `epsilon` (default `1e-9`) on normalised copies.

### Legacy curve mapping and presets

The old names and tuples become built-in `SignalCurve` presets. Exact mappings:

| Old value       | New preset `curve`                        | Exactness                                                   |
| --------------- | ----------------------------------------- | ----------------------------------------------------------- |
| `linear`        | points `[(0,0),(1,1)]`, curvature `[0]`   | Exact `y = x`                                               |
| `exp`           | points `[(0,0),(1,1)]`, curvature `[-1]`  | Exact `y = x²`                                              |
| `log`           | points `[(0,0),(1,1)]`, curvature `[1]`   | Exact `y = 1 - (1 - x)² = 2x - x²`                          |
| `ease`          | approximate 5-point curve (below)         | Max abs error `<= 0.01` vs `x²(3 - 2x)`                     |
| `smoothstep`    | approximate 6-point curve (below)         | Max abs error `<= 0.01` vs `x³(6x² - 15x + 10)`             |
| `[x1,y1,x2,y2]` | adaptive control-point conversion (below) | Max abs error `<= 0.002` on `0..1` after clamping overshoot |

The single-curvature model contains `linear`, `exp` and `log` exactly; cubic `ease` and quintic `smoothstep` are not
representable exactly with piecewise quadratic-offset segments, so their presets are fixed frozen approximations.
Proposed values (verified by tests against the old formulas over at least 1024 samples):

- `ease`: `points = [(0,0),(0.25,0.1582),(0.5,0.5005),(0.75,0.8431),(1,1)]`,
  `segments curvature = [-0.886,-0.1615,0.1387,0.8996]` (measured max error about `0.0022`).
- `smoothstep`: `points = [(0,0),(0.2,0.0531),(0.4,0.3216),(0.6,0.6853),(0.8,0.9469),(1,1)]`,
  `segments curvature = [-1,-0.3008,-0.0468,0.2503,1]` (measured max error about `0.0049`).

Legacy cubic-bezier tuple conversion evaluates the old solver at adaptively subdivided `x` positions, inserts points
until the piecewise-linear curve (all curvatures `0`) is within `SIGNAL_CURVE_MIGRATION_TOLERANCE = 0.002` of the
legacy curve, clamps each `y` into `0..1`, caps at 64 points, and emits a warning if the old tuple overshot `0..1`
(`curve-overshoot-clamped`). The old tuple cannot be represented exactly without free Bezier handles; this
approximation is documented and tested. Unknown old curve strings map to the linear preset with a warning, matching
the old runtime fallback.

### Signal mapping model, retirements and serialized format

New in-memory `ReactionSignalMap`:

```ts
export type ReactionSignalMap = {
	range?: [number, number]; // input bounds, default [0, 1]; same zero-span/non-finite rules as today
	curve?: SignalCurve; // default DEFAULT_SIGNAL_CURVE; no string/tuple values
	to?: [number, number]; // output bounds, default [0, 1]; scalar `to` retired (migrated to [0, n])
	attack?: number; // unchanged
	release?: number; // unchanged
};
export type ReactionSignalState = {
	envelope: number; // only attack/release follower state; starts at 0
};
```

`ReactionSignalMap` no longer has `smoothing` or `threshold`; `ReactionSignalState` no longer has `smoothed`,
`above` or `initialized`; `createReactionSignalState()` returns `{ envelope: 0 }`. Runtime evaluation order becomes:
finite raw signal → `range` remap/clamp → attack/release follower (when either field is defined, same recurrence as
today) → `evaluateSignalCurve(curve ?? DEFAULT_SIGNAL_CURVE, x)` → `to` output bounds. `compose` and reaction `mode`
are unchanged. Unknown/malformed `curve` at runtime normalises to the linear preset (tolerant fallback, as unknown
curve strings did). `to` accepts `[low, high]`; a legacy scalar at runtime is treated as `[0, scalar]` for JS
compatibility while TypeScript exposes only the pair. `applyCurve` and `ReactionCurve` are retired from public API and
replaced by `evaluateSignalCurve` and `SignalCurve`; `LegacySignalCurve` exists only for migration input types.

Serialized persistence uses an explicit version discriminator:

```ts
export const SIGNAL_MAPPING_VERSION = 2;
export type SerializedSignalMapping = {
	version: 2;
	range?: [number, number];
	curve: SignalCurve; // always expanded control points; never a preset id
	to?: [number, number];
	attack?: number;
	release?: number;
};
export type LegacySignalMapping = {
	version?: 1;
	range?: [number, number];
	curve?: LegacySignalCurve; // old string names or 4-tuple
	to?: [number, number] | number;
	attack?: number;
	release?: number;
	smoothing?: number;
	threshold?: number | { on: number; off?: number };
};
export type SignalMigrationWarning = {
	code:
		| 'curve-approximated'
		| 'curve-overshoot-clamped'
		| 'unknown-curve'
		| 'smoothing-approximated'
		| 'threshold-approximated'
		| 'threshold-hysteresis-approximated'
		| 'threshold-order-approximated';
	field?: string;
	message: string;
};
export type SignalMappingMigrationResult = {
	mapping: ReactionSignalMap;
	warnings: SignalMigrationWarning[];
};
export function migrateSignalMapping(input: unknown): SignalMappingMigrationResult;
export function serializeSignalMapping(mapping: ReactionSignalMap): SerializedSignalMapping;
```

Discriminator rules: any object with `version: 2` is validated/normalised as v2 (idempotent, warnings only for
approximated fields present in a v1-shaped object; a v2 object keeps its curve after `normalizeSignalCurve`). Objects
without `version` or with `version: 1` are legacy v1 input; they are migrated to v2 in memory (`version` is added by
`serializeSignalMapping`, not required on in-memory reactions to keep existing call sites concise). An unknown
version is treated as legacy v1 and normalised; callers can inspect the returned mapping and warnings. Presets are
stored expanded as `SignalCurve` values (like paint presets are plain values), so saved files never depend on preset
ids.

Migration of `curve`, `range`, `to`, `attack`, `release`:

- `curve`: new `SignalCurve` object → `normalizeSignalCurve`; old preset name → mapped built-in preset (warnings
  `curve-approximated` for `ease`/`smoothstep`); tuple → adaptive conversion (warning `curve-approximated`, plus
  `curve-overshoot-clamped` if clamped); omitted/undefined → `DEFAULT_SIGNAL_CURVE`; unknown string → linear preset +
  `unknown-curve`.
- `range`: preserved as input bounds with the old fallbacks (`non-finite low -> 0`, `non-finite high -> 1`,
  reversed bounds preserved numerically with the old `(raw - low) / (high - low)` behaviour, zero span -> `0`).
- `to`: omitted → `[0, 1]`; pair → preserved with old fallbacks (`low -> 0`, `high -> low`, reversed preserved);
  scalar `n` → `[0, n]` (old scalar `curved * n` is `0 + curved * (n - 0)`, exact); non-finite scalar → `[0, 0]`.
- `attack`/`release`: preserved with old non-negative/finite fallbacks.

Migration of `smoothing`:

- `smoothing` omitted, non-finite or `<= 0`: dropped (old stage was disabled).
- `smoothing > 0` and neither `attack` nor `release` is defined: set `attack = smoothing` and
  `release = smoothing`. This is exact: both old smoothing and the new follower start at state `0` and apply
  `state += (input - state) * (1 - exp(-dt / tau))` with the same `dt` clamp `0..0.25`; there is no preceding follower
  stage in the old path. No warning.
- `smoothing > 0` with `attack` and/or `release` defined: approximate the cascaded follower + smoothing stages with a
  single follower by additive time constants: `attack' = (attack defined ? attack : 0) + smoothing`,
  `release' = (release defined ? release : 0) + smoothing`, keeping omitted sides defined so the follower stays
  active; emit `smoothing-approximated`. When the defined side was `0`, the single-stage result matches the old
  instant-follower-then-smoothing path on steps; with a non-zero defined side the cascade is replaced by a single
  lag with the same sum time constant (same mean delay, different higher-order step shape). Document the
  approximation limit in the helper JSDoc and `docs/extending.md`.

Migration of `threshold`:

- Omitted/undefined: unchanged. Numeric `t` becomes `{ on: t, off: t }`; object uses old defaults
  (`on = finiteOr(on, 0)`, `off = finiteOr(off ?? on, on)`). Old latch state starts inactive on the first frame
  (`raw >= on`) and turns on when `raw >= on`, off when `raw <= off`.
- Redundant gate: when `on <= rangeLow` the inactive region is already clamped to `x = 0` by `range` (and
  `curve(0) = 0` maps to output low), so the gate can be dropped exactly; no warning. Similarly if the gate is
  always on over the input range (`on <= rangeLow` and `off <= rangeLow`), drop it.
- Non-redundant threshold: there is no hysteresis latch in the new model. Convert the gate into a steep transition
  before the existing curve shape in normalised `x`:
    - compute `xOn = clamp01((on - rangeLow) / (rangeHigh - rangeLow))` and
      `xOff = clamp01((off - rangeLow) / (rangeHigh - rangeLow))` (zero span uses `xOn = xOff = 0`);
    - insert a point at `xOff` with `y = 0` (or at `max(0, xOn - w)` for a single threshold) and a point at `xOn`
      with `y = oldCurve(xOn)`, where transition width `w = max(SIGNAL_CURVE_MIN_POINT_GAP, 0.01)` (narrower when
      close to `0`/`1`), preserving existing points outside the transition and keeping the final `(1, 1)` endpoint;
    - for `on > off` (hysteresis band) label the transition across `[xOff, xOn]`, emit
      `threshold-hysteresis-approximated`, and document that rapid crossings no longer latch; for `on === off` emit
      `threshold-approximated` only when the transition visibly changes the curve (the old hard step is replaced by a
      slope over `w`). If attack/release is defined, emit `threshold-order-approximated` because the old gate ran
      before the follower while the curve step runs after it; the follower then shapes raw input before the step.
- Exactness limits: migration is exact for redundant gates and for `smoothing` without attack/release; it is
  approximate for non-redundant thresholds (slope width `w`, no latch, optional order difference) and for combined
  smoothing+follower. These limits are documented in the helper output and tests assert the warning codes and error
  bounds.

### Runtime evaluation, caching and performance

- Evaluation is exact per frame using the formula above, never sampled or quantised. `Scene.addReaction` /
  `resolveReactionSignal` snapshot/normalise each signal's curve once at registration (`normalizeSignalCurve` copies
  points/segments so caller mutation is never observed), then each frame does a linear scan for ≤ 8 points and
  binary search above that, with no allocation, no cubic solver and no string parsing. Legacy cubic-bezier solving
  exists only inside migration/editor preview helpers, never in the frame loop.
- No lookup table/LUT cache in the first pass. Exact evaluation of a typical 5–16 point curve is a few dozen flops,
  cheaper than a cache lookup plus interpolation, avoids quantisation error and cache-invalidation rules for edited
  curves, and keeps signal state minimal. If profiling later requires it, the seam is a pure `compileSignalCurve`
  helper returning an immutable snapshot with precomputed arrays; a future LUT must be keyed by normalised curve
  content (like `rampKeyFor` in `src/lib/core/paint.ts`) and document its max interpolation error; it is not part of
  this round.
- Performance budget: 1,000 exact evaluations of a 16-point curve in one JavaScript turn must complete in under
  1 ms on the repository reference machine (benchmark in `scripts/bench.ts` or an adjacent bench script), and the
  per-frame reaction loop must add no allocations per signal entry. Curve validation/migration runs only at
  registration/load time.
- Integration semantics stay consistent: one `ReactionSignalState` per signal entry; any Svelte `<Signal>`/reaction
  prop change or curve replacement still tears down and re-adds the reaction and resets `envelope` to `0`;
  duplicate entries stay independent; empty signals stay inert; `compose` runs after `to` and reaction `mode` runs
  once against the base value. `curve` change during an editor drag therefore resets attack/release state on each
  committed update; QDD may debounce or apply edits on pointer-up if it needs continuous envelopes (documented, not
  changed in Kymo).

### Editor component API and interaction

Export two components from `kymo/svelte` (`src/lib/svelte/index.ts`), with pure interaction math in
`signal-curve-editor.ts` (under `src/lib/svelte/`) testable with `bun test`, and prop types in
`src/lib/svelte/types.ts`:

```ts
export type SignalCurveBounds = {
	input: [number, number]; // x axis bounds; signal input range
	output: [number, number]; // y axis bounds; reaction output range
};

export type SignalCurveEditorProps = {
	curve: SignalCurve; // controlled; default DEFAULT_SIGNAL_CURVE if omitted? see below
	bounds?: SignalCurveBounds; // default { input: [0, 1], output: [0, 1] }
	editableBounds?: boolean; // default false; enables inline bound editing
	disabled?: boolean; // default false
	showGrid?: boolean; // default true
	label?: string; // accessible name, default 'Signal curve'
	description?: string; // optional accessible help text
	class?: string;
	style?: string;
	onchange: (curve: SignalCurve) => void;
	onboundschange?: (bounds: SignalCurveBounds) => void;
};
```

`<SignalCurveEditor>` is controlled like `<WaveformSeeker>`: `curve` and `bounds` are props, edits call `onchange`
(and `onboundschange` when editable bounds change) with normalised copies; during an active pointer drag an internal
draft renders immediately and emits live, and on release it waits for the parent's new props (if the parent does not
update, the draft is discarded). `curve` is required (`onchange` is required); `bounds` is optional and defaults to
unit bounds. `editableBounds` defaults false so QDD opts in; when true, `onboundschange` is required (or bounds editing
is inert with a console-free warning in dev; recommend requiring the callback in JSDoc). Components use Svelte 5
runes props/state and `$props.id()` for SVG defs ids as `WaveformSeeker` does; `MaybeGetter` remains the helper
convention in `src/lib/svelte/getter.ts` and is not needed for reactive component props.

Plot and interactions:

- Root `.kymo-signal-curve-editor` is a grid with the plot filling width, default square aspect ratio (`1 / 1`,
  overridable through `--kymo-curve-aspect-ratio`), bottom-left origin: screen x = normalised input `0..1` left to
  right, screen y = normalised output `0..1` bottom to top (SVG y is flipped). The curve path is drawn through
  evaluated points (exact curve samples, for example 48 segments per curve segment or 128 total samples) with the
  endpoints fixed at bottom-left and top-right. Axis labels show input bounds on x and output bounds on y (format
  with a compact number formatter; unitless values).
- Point create: a pointer click on empty plot space (not on a point, not dragging a segment, using a 3 CSS px drag
  slop) creates a point at the pointer's normalised position. `x` is clamped between neighbours with
  `SIGNAL_CURVE_MIN_POINT_GAP`; `y` is clamped to `0..1`; the containing segment is split and both child segments
  inherit the old curvature (clamped to `[-1, 1]`). If already at the 64-point cap the click is ignored and announced.
- Point move: pointer down on an existing point selects/focuses it and drags it; interior points clamp `x` between
  neighbours minus the gap and `y` to `0..1`. Endpoints `(0, 0)` and `(1, 1)` are fixed: dragging them does nothing.
  Pointer capture is used; `Escape` during a drag cancels and restores the gesture-start curve/bounds; secondary
  pointers are ignored.
- Point delete: double-click (dblclick) on a non-endpoint point deletes it and joins the two adjacent segments into one
  straight segment (`curvature = 0`); endpoints cannot be deleted. Delete/Backspace on a focused interior point does
  the same.
- Segment curvature: pointer down on a segment hit band (invisible band around the drawn segment, at least 10 CSS px
  effective width) and drag beyond the 3 px slop adjusts that segment's `curvature`; a click without dragging on the
  band creates a point like empty-space click. The drag math in plot-normalised coordinates: for pointer position
  `(px, py)`, project `u = clamp((px - x_i) / (x_{i+1} - x_i), 0.05, 0.95)`, chord `y_chord = y_i + (y_{i+1} -
y_i) * u`; if `|(y_{i+1} - y_i) * u * (1 - u)| >= 0.005`, set
  `curvature = clamp((py - y_chord) / ((y_{i+1} - y_i) * u * (1 - u)), -1, 1)` so the dragged segment passes through
  the pointer; otherwise fall back to
  `curvature = clamp(k_0 + 4 * (py - py_0) * (y_{i+1} - y_i < 0 ? -1 : 1), -1, 1)` with gesture start values. The
  selected segment is highlighted while dragging.
- Segment rendering and hit testing live in the pure editor helper module (pointer→normalised mapping, insert,
  delete, move, curvature drag, keyboard steps, bound edits) so pointer math is unit-tested without a DOM.

Editable bounds (flag `editableBounds`):

- When enabled, the editor shows four inline numeric controls at axis ends plus four axis-end drag handles. Input
  min/max labels sit at the left/right ends of the x axis; output min/max labels sit at the bottom/top ends of the y
  axis. Controls are real `<input type="number" step="any">` (or text with `inputmode="decimal"` and custom arrow
  handling) with accessible labels `Input minimum`, `Input maximum`, `Output minimum`, `Output maximum`; they commit
  on Enter/blur, cancel on Escape, and emit `onboundschange` with normalised bounds. Invalid, non-finite or
  non-ordered values revert to the previous value and are announced in the live region. Bounds must satisfy
  `low < high` with a minimum span `1e-6 * max(1, |low|, |high|)`; the editor clamps the edited side against its
  sibling.
- Dragging a bound handle changes only its bound value, keeping the curve's normalised points and segments unchanged
  (the plot always displays normalised `0..1`); the change is
  `next = startValue + (deltaPx / plotAxisPx) * startSpan`, clamped to preserve ordered bounds, where `deltaPx` is
  movement along the handle's axis and `startSpan = high - low` at drag start. Handles are rendered as small edge
  grips with `aria-hidden="true"` because the numeric inputs are the accessible control path. Changing bounds relabels
  the axes and changes runtime mapping; it never mutates point coordinates. Runtime evaluation still accepts
  reversed/zero spans with old semantics, but editor edits always emit ordered non-zero spans (sorting incoming
  reversed bounds visually? See open questions; default recommendation is to preserve incoming values for display and
  emit ordered values only after an edit).
- Mapping between normalised curve coordinates and signal domain: `input = inputMin + x * (inputMax - inputMin)`,
  `output = outputMin + y * (outputMax - outputMin)`, with the inverse used to display point values and parse
  pointer positions. Bound label accessibility announcements report signal-domain values; curve points announce both
  normalised and domain values.

Keyboard and accessibility:

- The plot is focusable (`tabindex=0`, `role="group"`, `aria-label={label}`, `aria-roledescription="signal curve
editor"`, `aria-describedby` pointing at an instructions element when needed). A visible insertion crosshair starts
  at `(0.5, 0.5)` and is moved with Arrow keys by `0.01` normalised (Shift `0.1`) within `[0, 1]`; Enter or Space
  inserts a point at the crosshair position under the same rules as a click and focuses it. The crosshair is
  `aria-hidden` decoration.
- Tab order: plot → interior points in ascending `x` → segment controls in ascending segment order → bound inputs
  in order input min, input max, output min, output max (when `editableBounds`). Endpoints are fixed and not tab
  stops. A roving tabindex is not required; every interior point and segment is a normal focusable control in DOM
  order.
- Points are `<g>`/buttons with `tabindex=0`, `role="button"`, `aria-roledescription="curve point"`,
  `aria-label` like `Point 2 of 4: input 0.5, output 0.75` (domain values appended when bounds are non-unit), and
  `aria-keyshortcuts`. Arrow keys move by `0.01` normalised (Shift `0.1`), clamped to neighbours and `y` `0..1`;
  Delete/Backspace deletes; Escape cancels an active drag; focus stays on the point or moves to the nearest
  neighbour after delete.
- Segments expose an invisible focusable control with `role="slider"`, `aria-label` `Segment N curvature`,
  `aria-valuemin=-1`, `aria-valuemax=1`, `aria-valuenow`, `aria-valuetext` (for example `curvature 0.35, bowed
early`). ArrowUp/ArrowRight increases by `0.05` (Shift `0.25`), ArrowDown/ArrowLeft decreases, Home/End go to
  `-1`/`1`, and the `0` key resets to `0`. All updates clamp and emit normalised curves.
- Bound controls use native input keyboard editing plus ArrowUp/ArrowDown steps of 1% of the current span (Shift
  10%) when focused, with Enter/blur commit and Escape cancel.
- Live announcements: a visually hidden `aria-live="polite"` region `.kymo-signal-curve-live` announces point add,
  move, delete, segment curvature changes, bound commits and ignored actions (for example `Maximum points reached`
  or `Invalid bounds, reverted`). All interactive elements have visible `:focus-visible` outlines using
  `--kymo-curve-focus`; pointer targets are at least 12 CSS px for points and 10 CSS px for segments. The component
  respects `disabled` by removing tab stops and ignoring pointer input, and sets `aria-disabled="true"` on the root.

Styling hooks and defaults (matching `WaveformSeeker`'s CSS-variable pattern):

- Classes: `.kymo-signal-curve-editor` root, `.kymo-signal-curve-plot` plot wrapper, `.kymo-signal-curve-svg`,
  `.kymo-signal-curve-grid`, `.kymo-signal-curve-axis`, `.kymo-signal-curve-path`, `.kymo-signal-curve-segment-hit`,
  `.kymo-signal-curve-segment-active`, `.kymo-signal-curve-point`, `.kymo-signal-curve-point[data-fixed]`,
  `.kymo-signal-curve-point[data-active]`, `.kymo-signal-curve-cursor`, `.kymo-signal-curve-bounds`,
  `.kymo-signal-curve-bound`, `.kymo-signal-curve-bound-handle`, `.kymo-signal-curve-bound-input`,
  `.kymo-signal-curve-live`; root data attributes `data-disabled`, `data-editable-bounds`.
- Variables (defaults in parentheses): `--kymo-curve-bg` (`transparent`), `--kymo-curve-fg` (`currentColor`),
  `--kymo-curve-muted` (`rgba(127, 127, 127, 0.7)`), `--kymo-curve-grid` (`rgba(127, 127, 127, 0.22)`),
  `--kymo-curve-line` (`currentColor`), `--kymo-curve-line-width` (`2px`), `--kymo-curve-point` (`#f4f6ff`),
  `--kymo-curve-point-active` (`#7cc4ff`), `--kymo-curve-focus` (`#7cc4ff`), `--kymo-curve-surface`
  (`rgba(127, 127, 127, 0.12)`), `--kymo-curve-border` (`rgba(127, 127, 127, 0.35)`), `--kymo-curve-radius`
  (`10px`), `--kymo-curve-font-size` (`11px`), `--kymo-curve-aspect-ratio` (`1 / 1`),
  `--kymo-curve-point-radius` (`4px`), `--kymo-curve-preset-size` (`32px`), `--kymo-curve-preset-gap` (`6px`).
- Defaults inherit text color and a transparent background so the editor sits on QDD's dark surfaces (or light
  surfaces) without a baked theme; QDD overrides variables or passes `class`/`style`. No icon package or external
  font is imported into `src/lib/**`.

### Preset catalogue, icons and `<SignalCurvePresets>`

Core exports a frozen, Node-safe preset catalogue using the existing preset metadata style:

```ts
export type SignalCurvePreset = {
	id: string; // stable kebab-case id; built-ins use the old curve names
	name: string; // human/display name and default aria label
	description?: string;
	curve: SignalCurve; // frozen built-in curve value
	iconPath: string; // SVG path d in the preset icon viewBox
	iconViewBox: string; // default '0 0 24 24'
};
export const SIGNAL_CURVE_PRESETS: readonly SignalCurvePreset[];
export const SIGNAL_CURVE_ICON_VIEWBOX = '0 0 24 24';
export function listSignalCurvePresets(): readonly SignalCurvePreset[];
export function getSignalCurvePreset(id: string): SignalCurvePreset | undefined;
export function buildSignalCurveIconPath(
	curve: SignalCurve,
	options?: { width?: number; height?: number; padding?: number; samples?: number }
): string;
export function matchSignalCurvePreset(
	curve: SignalCurve,
	presets?: readonly SignalCurvePreset[]
): SignalCurvePreset | undefined;
```

Built-ins: `linear`, `exp`, `log`, `ease`, `smoothstep` (the migrated old names), each with a short description.
Icons are produced by pure evaluation of the same `SignalCurve` (for example `width: 24`, `height: 24`,
`padding: 2`, `samples: 24`): sample `x = i / samples`, evaluate `y`, map to `(padding + x * innerWidth, height -
padding - y * innerHeight)`, and join an SVG path (`M … L …`, round to two decimals). The path is a deterministic
string, contains no SVG DOM/`window` dependency, and can be rendered by QDD directly with
`<svg viewBox={preset.iconViewBox} aria-hidden="true"><path d={preset.iconPath} /></svg>`. Presets and icons are
re-exported from the direct `kymo/presets` entry (by re-exporting from `src/lib/core/presets.ts`) as well as `kymo`
root, so server catalogues and QDD can use the same data without Svelte.

`<SignalCurvePresets>` renders a row of native `<button type="button">` preset icons under an editor:

```ts
export type SignalCurvePresetsProps = {
	curve?: SignalCurve; // active state matching; omitted = none active
	activeId?: string; // explicit active override (for example QDD's selected preset id)
	presets?: readonly SignalCurvePreset[]; // default SIGNAL_CURVE_PRESETS; pass custom/overridden array
	label?: string; // group aria-label, default 'Signal curve presets'
	showLabels?: boolean; // default false (icons only; name remains accessible/title tooltip)
	disabled?: boolean;
	class?: string;
	style?: string;
	onpick: (preset: SignalCurvePreset, curve: SignalCurve) => void;
};
```

Active state: if `activeId` is given, the entry with that id is active; otherwise the first preset satisfying
`signalCurvesEqual(curve, preset.curve)` is active (edited custom curves match nothing). Active buttons set
`aria-pressed="true"`, `data-active="true"` and use `--kymo-curve-point-active`/active styling; inactive buttons set
`aria-pressed="false"`. Each button has `aria-label={preset.name}` (or `aria-label` including description), `title`
with the name, and an inline SVG icon with `aria-hidden="true"` and `focusable="false"`; labels render as visible
`.kymo-signal-curve-preset-label` only when `showLabels`. Buttons are natively tabbable/activatable (Enter/Space);
the group is `role="group"` with the `label`. Clicking emits `onpick(preset, preset.curve)`; QDD writes the returned
curve into its controlled editor state. `presets` replaces the built-in row and is the override mechanism: QDD can
map `SIGNAL_CURVE_PRESETS` to override names/icons/curves or add custom entries (custom entries can omit `iconPath`
and let the component fall back to `buildSignalCurveIconPath(curve)`). CSS hooks: `.kymo-signal-curve-presets`,
`.kymo-signal-curve-preset`, `.kymo-signal-curve-preset[data-active]`, `.kymo-signal-curve-preset-icon`,
`.kymo-signal-curve-preset-label`, and `--kymo-curve-preset-size` / `--kymo-curve-preset-gap` variables.

### Public exports and module layout

- New core module `signal-curve.ts` under `src/lib/core/` (Node-safe, no DOM/Svelte/three): types
  `SignalCurvePoint`, `SignalCurveSegment`, `SignalCurve`, `SignalCurveBounds`, `SignalCurvePreset`,
  `LegacySignalCurve`, `LegacySignalMapping`, `SerializedSignalMapping`, `SignalMigrationWarning`,
  `SignalMappingMigrationResult`; constants `DEFAULT_SIGNAL_CURVE`, `SIGNAL_CURVE_MAX_POINTS`,
  `SIGNAL_CURVE_MIN_POINT_GAP`, `SIGNAL_CURVE_MIGRATION_TOLERANCE`, `SIGNAL_CURVE_CURVATURE_MIN`,
  `SIGNAL_CURVE_CURVATURE_MAX`, `SIGNAL_MAPPING_VERSION`, `SIGNAL_CURVE_ICON_VIEWBOX`; helpers
  `normalizeSignalCurve`, `evaluateSignalCurve`, `signalCurvesEqual`, `normalizeSignalCurveBounds`,
  `buildSignalCurveIconPath`, `matchSignalCurvePreset`, `migrateSignalMapping`, `serializeSignalMapping`.
- Presets catalogue `signal-curve-presets.ts` under `src/lib/core/` (or in `signal-curve.ts` if no circular import
  with the icon builder), re-exported by `src/lib/core/presets.ts` so it is available from both `kymo` and
  `kymo/presets`; no new package entry is needed.
- `src/lib/core/reactions.ts` exports the updated `ReactionSignalMap`, `ReactionSignal`, `ReactionSignalState`,
  `createReactionSignalState`, `resolveReactionSignal`, and the core curve types/helpers through
  `src/lib/core/index.ts` (root `kymo`). `applyCurve`/`ReactionCurve` are removed from the public surface; legacy
  types stay as migration input types.
- Svelte: `SignalCurveEditor.svelte`, `SignalCurvePresets.svelte` and pure helper module `signal-curve-editor.ts`
  under `src/lib/svelte/`; export components `SignalCurveEditor`, `SignalCurvePresets` and prop types
  `SignalCurveEditorProps`, `SignalCurvePresetsProps`, `SignalCurveBounds` (re-exported from core), plus the pure
  core curve/preset helpers from `src/lib/svelte/index.ts` for `kymo/svelte` consumers. Keep all curve math in
  core; the Svelte module imports core only and contains no scan/detection or icon-package imports. `Signal.svelte`
  and `SignalProps` replace `curve`/`smoothing`/`threshold` with `curve?: SignalCurve` and keep `range`, `to`,
  `attack`, `release` (JSDoc updated for bounds pairs and migration notes). No DOM is added to `<Signal>`/`<Signal>`
  and reaction re-registration reset behaviour stays unchanged.

### Alternatives considered

- **Keep the string curve menu and add a separate custom-curve field.** Rejected: two representations drift, presets
  are not editable as points, and QDD would need to branch on both.
- **Store per-segment cubic-bezier handles or free power/tension parameters.** Rejected for the first pass: two or
  four handles per segment complicate validation, resizing and pointer editing, while one scalar curvature plus
  control points covers arbitrary shapes (multiple points give stronger bends). The cost is documented
  approximations for `ease`/`smoothstep`/legacy cubic-bezier tuples.
- **Keep old names as runtime aliases and keep `smoothing`/`threshold` as hidden fields.** Rejected for consistency
  with previous Kymo retirements: migration is explicit and testable, runtime types and state stay small, and
  unsupported legacy fields cannot silently trigger old stateful behaviour. A separate migration helper preserves
  saved data with warning codes.
- **Preserve threshold hysteresis via state.** Rejected because hysteresis cannot be expressed by `range` + curve;
  keeping it would reintroduce raw-domain state and an extra pipeline stage. Migration approximates the step and
  documents the loss of latching.
- **Ship icons as pre-rendered images or a Svelte-only component.** Rejected: SVG path strings generated from the
  same curve evaluation are tiny, themeable with `currentColor`, Node-safe and usable by QDD's own buttons; the
  Svelte preset component is a convenience on top of plain data.
- **Use a LUT cache for curve evaluation.** Rejected in the first pass: exact piecewise math is cheaper than a
  cache lookup for typical point counts and avoids quantization/cache-key policy. The pure compiler seam is left
  open if profiling demands it later.

### Documentation and demo updates when implemented

- `src/lib/core/reactions.ts` JSDoc for `ReactionSignalMap`, `ReactionSignalState`, simplified pipeline, retirement
  notes and migration helpers; new core/Svelte JSDoc for curve model, presets, icons and component props (survives
  `svelte-package` into `dist/`).
- `docs/architecture.md`: replace the current reaction signal shaping description, curve formulas/state, add curve
  model/evaluation/presets/editor component to the runtime and Svelte sections; remove the old smoothing/threshold
  fields from the current shape.
- `docs/decisions.md`: add a decision record for the arbitrary curve model/curvature formula, exact vs approximate
  legacy mappings, retirement of `smoothing`/`threshold` and migration policy, exact-evaluation/no-LUT choice and
  editor/preset API; update "Reaction pipeline order and legacy curve names" to note it is superseded.
- `docs/extending.md`, `docs/templates/reaction.ts` (if signalled by implementation), `README.md` reactive/Signal
  examples and `docs/conventions/svelte-library.md` component/export rules.
- Delete this specification when the outcome is promoted into those documents; keep `AGENTS.md` "Current work" and
  the active-spec list accurate.

## Acceptance criteria and verification

When implemented, the feature is accepted when:

- `evaluateSignalCurve` matches the exact formula at endpoints, midpoint (`v = 0.5 + k/4`), both curvature signs and
  interior points; `curvature = 0` is piecewise linear; output is always finite and in `0..1` for normalised
  curves; malformed/non-finite inputs are safe.
- `normalizeSignalCurve` enforces sorted unique endpoints, point gap, `0..1` coordinates, curvature clamp and the
  64-point cap; `signalCurvesEqual` is order/epsilon correct; `DEFAULT_SIGNAL_CURVE` is the linear preset.
- Built-in presets `linear`, `exp`, `log` match the old `applyCurve` formulas exactly (numeric equality within
  floating tolerance); `ease`/`smoothstep` presets stay within the documented `0.01` max error over the sampled
  domain; legacy tuple migration stays within `0.002` after overshoot clamping; tests cover unknown strings,
  non-finite bounds, scalar `to`, reversed/zero range and already-v2 idempotence.
- `ReactionSignalMap` runtime has no `smoothing`/`threshold` stages, `ReactionSignalState` has only `envelope`, and
  the new pipeline order is range → attack/release → curve → `to`; existing compose/mode/reset/empty-signal
  behaviour and pure tests are updated accordingly. Migrated smoothing-only signals produce numerically identical
  output to the old smoothing recurrence; approximate migrations emit the documented warning codes.
- Svelte type tests accept `curve` as `SignalCurve` on `<Signal>`, reject string/tuple curves and
  `smoothing`/`threshold` with `@ts-expect-error`, and component prop types/JSX/Svelte a11y compile. Pure editor
  helpers test click-add, drag-move, double-click delete, segment curvature drag/fallback, bounds clamping and
  normalised/domain mapping; Playwright component fixtures or the demo test pointer/keyboard focus order, ARIA
  labels/values, live announcements, disabled state, editable bounds and SSR (no DOM globals in core and no
  client-side crash during SSR rendering of the components).
- `<SignalCurveEditor>` and `<SignalCurvePresets>` are exported from `kymo/svelte`; core helpers/presets are
  exported from `kymo` and `kymo/presets`; `bun run check`, `bun run lint`, `bun run format:check`,
  `bun run docs:check`, `bun run test:unit` pass; the 1,000-evaluation performance budget is demonstrated by the
  benchmark; `bun run build` regenerates deterministic `dist/` and `publint` passes; `bun run test:e2e` runs for any
  demo/fixture changes; the active specification is deleted and `AGENTS.md` updated.

## Open questions

Decisions needed before implementation; the design above records a recommendation for each:

1. **Segment shape model.** Use one signed curvature per segment with the quadratic-offset formula
   `v = u + k·u(1-u)` (recommended: simple single drag, exact `linear`/`exp`/`log`, documented approximations for
   `ease`/`smoothstep`/cubic-bezier tuples), or prefer a richer per-segment cubic target that preserves more legacy
   curves exactly at the cost of two handles and a more complex drag/keyboard model?
2. **Legacy curve migration fidelity.** Accept the documented approximations for `ease` (`<= 0.01`), `smoothstep`
   (`<= 0.01`) and old cubic-bezier tuples (`<= 0.002`, clamped to `0..1`) as recommended, or keep an exact legacy
   formula for migrated tuples/presets (for example a retained legacy curve discriminant) even though it would not
   be editable as control points?
3. **Retirement compatibility.** Remove `smoothing`, `threshold`, string curves and 4-tuples from runtime types and
   evaluation, with a pure `migrateSignalMapping` helper only (recommended), or keep a transitional runtime path
   that accepts legacy fields with a one-time warning?
4. **Smoothing when attack/release already exist.** Migrate by adding smoothing to both time constants
   (`attack' = attack + smoothing`, `release' = release + smoothing`) and warn (recommended approximate), or drop
   smoothing with a warning, or choose another rule such as max/quadrature?
5. **Threshold migration policy.** Convert non-redundant thresholds into a steep curve transition over
   `w ≈ 0.01` normalised input and approximate hysteresis, accepting lost latch state and post-follower order
   (recommended), or drop non-redundant thresholds with a warning and let QDD ask users to redraw? Should the
   transition width `w` be fixed (`0.01`) or configurable?
6. **Mapping fields and `to` shape.** Keep `range`/`to` names with input/output bounds (recommended, minimal churn),
   drop scalar `to` in TypeScript in favour of `[low, high]` pairs, and keep `version: 2` only in
   `SerializedSignalMapping` rather than requiring it on in-memory reaction entries — or introduce a new nested
   `bounds: { input, output }` object on the signal model?
7. **Editor/bounds API.** Confirm the component names `<SignalCurveEditor>` and `<SignalCurvePresets>` and the
   controlled callback shape (`curve`/`bounds` props; `onchange(curve)` plus `onboundschange(bounds)`; `editableBounds`
   flag default off), versus one combined `onchange({ curve, bounds })` value or presets embedded as a prop/snippet
   inside the editor. Also confirm inverted incoming bounds should be preserved for display and ordered on edit, or
   normalised immediately.
8. **Preset catalogue scope and icon active state.** Ship only the five migrated built-ins in `SIGNAL_CURVE_PRESETS`
   (recommended) or add new presets (for example step/gate/steep curves) now? Should curve presets live in the
   existing `kymo/presets` entry alongside color/gradient/palette presets (recommended), and should active matching
   require exact `signalCurvesEqual` (recommended) or a fuzzy/tolerance match so edited curves can still show the
   nearest preset?
