# Signal curve mapping

This is an active design specification for arbitrary signal mapping curves, curve presets with SVG icon previews,
retiring signal smoothing and threshold gating, and a compact reusable curve editor component. It is not implemented
yet; current behaviour is described in `docs/architecture.md`, `docs/decisions.md`, `docs/extending.md`, `README.md`
and the source files named below.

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
  `ReactionSignalState.above`, initialised on the first frame). Apps need simple shaping bounds and curves, not a
  separate raw-domain stateful gate with a divergent configuration model.
- There is no Svelte component for editing shaping curves. QDD currently keeps range low/high and output low/high
  fields separate from the curve selector and cannot show what the curve looks like over its input range. QDD places
  the editor in a narrow sidebar, so the editor must be compact with bounds integrated into its axis rulers.
- Built-in curves are only string literals; there is no discoverable preset catalogue with small icon previews that
  QDD can render in its own preset buttons, and no icon-like component for previewing an arbitrary curve.

## Desired outcome

One self-contained, serializable curve model (control points with per-segment curvature) used by reactions and the
editor, with:

- an arbitrary `SignalCurve` value stored in each signal mapping;
- the old curve names and cubic-bezier tuples converted into built-in presets of that model by an exported migration
  helper, with exact mappings where mathematically possible and documented approximation limits where not;
- `smoothing` folded into attack and release and `threshold` retired from the new mapping model, with explicit
  migration rules and no runtime compatibility paths;
- a compact controlled `<CurveEditor>` Svelte component containing only the plot and its two axis rulers (X ruler at
  the bottom, Y ruler on the right), with double-click point add/delete, point move, bend-point curvature drag,
  inline ruler bound editing when `editableBounds` is enabled, full keyboard and screen-reader support, and CSS hooks;
- built-in curve presets (the migrated names plus new step/gate/steep curves) exported with pure Node-safe SVG icon
  path data from `kymo/presets`, and a `<CurvePreview>` component from `kymo/svelte` that renders any `SignalCurve`
  with Lucide-style icon props so QDD can build its own insert-only preset buttons;
- pure Node-safe curve math in `src/lib/core/` and the Svelte surface in `src/lib/svelte/`, keeping the existing
  boundary rules.

## Scope and non-goals

In scope:

- New pure core curve module and preset catalogue, exported from `kymo` and `kymo/presets`.
- Changes to `ReactionSignalMap`, `ReactionCurve` replacement, `ReactionSignalState`, `resolveReactionSignal` and
  migration helpers in `src/lib/core/reactions.ts`.
- New Svelte components `CurveEditor` and `CurvePreview`, and pure editor interaction helpers in `src/lib/svelte/`,
  exported from `kymo/svelte`.
- TypeScript types, JSDoc, tests, benchmarks and the documentation updates listed at the end.

Non-goals for this change:

- Implementing the feature or changing source code or demo routes in this specification commit.
- Per-segment free cubic-bezier handles, multi-parameter tension/tangent editing, or a spline interpolator. The model
  uses exactly one signed curvature value per segment.
- Restoring stateful threshold hysteresis or keeping `smoothing`, `threshold`, string curves, cubic-bezier tuples,
  `range` or scalar `to` as runtime aliases or shims. Migration is an explicit helper only; the new runtime fields are
  the only accepted ones.
- Changing signal sources, reaction `compose`/`mode`, layer-owned value curves (for example spectrum fill/line/ghost
  monotone cubic smoothing in `src/lib/render/layers/curve-smoothing.ts`) or `lfo` shapes.
- A lookup-table/LUT curve cache in the first pass, or a demo route for the editor (component-level tests and a demo
  example are optional; QDD is the primary consumer).
- A preset-row or other editor chrome inside Kymo components, preset selection/highlight state, or a preset matching
  API. QDD renders its own preset buttons from exported data and `CurvePreview`; preset buttons are insert-only.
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
  `description`, `tags`, `provenance`), `list*`/`get*` helpers and `PresetRegistry`; exported from `kymo` and
  directly from `kymo/presets` (package export points at `src/lib/core/presets.ts`). `src/lib/core/index.ts`
  re-exports core modules; `src/lib/svelte/index.ts` exports components, Svelte types and selected pure helpers.
- `docs/conventions/lucide-svelte.md` defines the icon contract Kymo's own `CurvePreview` should mirror: `size`,
  `color` defaulting to `currentColor`, `strokeWidth` default `2`, `absoluteStrokeWidth`, forwarded SVG/class/style
  attributes and decorative `aria-hidden="true"` unless accessibility props are supplied. Kymo components must not
  import Lucide or another icon package.
- `docs/decisions.md` "Reaction pipeline order and legacy curve names" fixes the old names, formulas and pipeline
  order; `docs/architecture.md` documents the same pipeline and `ReactionSignalState`; `docs/extending.md` and
  `README.md` show `<Signal>` and reaction examples with `curve`, `smoothing` and `threshold`.

## Proposed design

Names, limits and default values below reflect the resolved review decisions recorded in "Resolved decisions".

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
curvature clamped to `[-1, 1]` and non-finite values `0`. It never maps legacy strings or tuples. `signalCurvesEqual`
compares point count, every coordinate and every curvature within `epsilon` (default `1e-9`) on normalised copies.

### Legacy curve mapping and retired fields

The old curve names and tuples become built-in `SignalCurve` presets. Exact mappings and documented approximations:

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
Values (verified by tests against the old formulas over at least 1024 samples):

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

`smoothing` is folded into attack and release; `threshold` is removed without curve conversion, hysteresis
approximation or warning. No runtime alias, branch or shim reads the retired fields: `migrateSignalMapping` is the
only reader of legacy shapes, `ReactionSignalMap` and `resolveReactionSignal` use only the new fields. Backwards
compatibility now only matters for Emma's personal presets on QDD dev/prod (prod has one other user whose settings she
manages); once prod is up to date and migrated, a later round will cut the old migrations. This round keeps the
migration helper and serialization version only, without adding extra legacy paths.

### Signal mapping model and serialized format

New in-memory `ReactionSignalMap` uses `input` (renamed from old `range`) and `output` (renamed from old `to`):

```ts
export type ReactionSignalMap = {
	input?: [number, number]; // input bounds, default [0, 1]; inverted/reversed and zero-span semantics unchanged
	curve?: SignalCurve; // default DEFAULT_SIGNAL_CURVE; no string/tuple values
	output?: [number, number]; // output bounds, default [0, 1]; pair only, scalar to retired
	attack?: number; // unchanged
	release?: number; // unchanged
};
export type ReactionSignalState = {
	envelope: number; // only attack/release follower state; starts at 0
};
```

`ReactionSignalMap` no longer has `range`, `to`, `smoothing` or `threshold`; `ReactionSignalState` no longer has
`smoothed`, `above` or `initialized`; `createReactionSignalState()` returns `{ envelope: 0 }`. Runtime evaluation
order becomes: finite raw signal → `input` remap/clamp → attack/release follower (when either field is defined, same
recurrence as today) → `evaluateSignalCurve(curve ?? DEFAULT_SIGNAL_CURVE, x)` → `output` bounds. `compose` and
reaction `mode` are unchanged. Unknown/malformed `curve` at runtime normalises to the linear preset (tolerant
fallback, as unknown curve strings did). `input` keeps the old `range` fallbacks (`low non-finite -> 0`, `high
non-finite -> 1`, reversed bounds preserved numerically in `(raw - low) / (high - low)`, zero span -> `0`) and
`output` keeps the old pair `to` fallbacks (`low non-finite -> 0`, `high non-finite -> low`, reversed preserved in
`low + curved * (high - low)`). `output` accepts only `[low, high]`; scalar values are not accepted at runtime.
`applyCurve` and `ReactionCurve` are retired from public API and replaced by `evaluateSignalCurve` and `SignalCurve`;
`LegacySignalCurve` exists only for migration input types. Core exports a bounds coercion helper that preserves
order and span:

```ts
export type SignalCurveBounds = {
	input: [number, number];
	output: [number, number];
};
export const DEFAULT_SIGNAL_CURVE_BOUNDS: SignalCurveBounds; // { input: [0, 1], output: [0, 1] }
export function normalizeSignalCurveBounds(input: unknown): SignalCurveBounds;
```

`normalizeSignalCurveBounds` applies only finite fallbacks (`input` low/high defaults `0`/`1`, `output` low/high
defaults `0`/`low`) and never sorts, swaps, swaps ends, flips, clamps away inversion or replaces a zero span.

Serialized persistence uses an explicit version discriminator:

```ts
export const SIGNAL_MAPPING_VERSION = 2;
export type SerializedSignalMapping = {
	version: 2;
	input?: [number, number];
	curve: SignalCurve; // always expanded control points; never a preset id
	output?: [number, number];
	attack?: number;
	release?: number;
};
export type LegacySignalCurve =
	'linear' | 'exp' | 'log' | 'ease' | 'smoothstep' | [number, number, number, number];
export type LegacySignalMapping = {
	version?: 1;
	range?: [number, number];
	curve?: LegacySignalCurve;
	to?: [number, number] | number;
	attack?: number;
	release?: number;
	smoothing?: number;
	threshold?: number | { on: number; off?: number };
};
export type SignalMigrationWarning = {
	code: 'curve-approximated' | 'curve-overshoot-clamped' | 'unknown-curve';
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

Discriminator rules: any object with `version: 2` is validated/normalised as v2 (idempotent, no legacy field
conversion); missing or `version: 1` objects are legacy v1 input migrated to v2 in memory (`version` is added by
`serializeSignalMapping`, not required on in-memory reactions to keep existing call sites concise). An unknown
version is treated as legacy v1 and normalised; callers can inspect the returned mapping and warnings. Presets are
stored expanded as `SignalCurve` values (like paint presets are plain values), so saved files never depend on preset
ids. Non-finite `input`/`output` bounds follow the fallbacks above; inverted bounds are preserved.

Migration of `curve`, `range` → `input`, `to` → `output`, `attack`, `release`:

- `curve`: new `SignalCurve` object → `normalizeSignalCurve`; old preset name → mapped built-in preset (warning
  `curve-approximated` for `ease`/`smoothstep`, none for exact `linear`/`exp`/`log`); tuple → adaptive conversion
  (warning `curve-approximated`, plus `curve-overshoot-clamped` if clamped); omitted/undefined →
  `DEFAULT_SIGNAL_CURVE`; unknown string → linear preset + `unknown-curve`.
- `range` → `input`: preserved with the old fallbacks (`non-finite low -> 0`, `non-finite high -> 1`, reversed bounds
  preserved numerically, zero span -> `0` at runtime).
- `to` → `output`: omitted → `[0, 1]`; pair → preserved with old fallbacks (`low -> 0`, `high -> low`, reversed
  preserved); scalar `n` → `[0, n]`, exact old scalar semantics because `curved * n === 0 + curved * (n - 0)`;
  non-finite scalar → `[0, 0]`.
- `attack`/`release`: preserved with old non-negative/finite fallbacks.

Migration of `smoothing`: if omitted, non-finite or `<= 0`, it is dropped (old stage was disabled). If `smoothing >
0`, fold it into both time constants, treating omitted `attack`/`release` as `0`:
`attack' = attack + smoothing` and `release' = release + smoothing`, keeping both fields defined so the follower
stays active. This is exact when neither `attack` nor `release` was defined (both old and new stages start at `0`
and use the same `state += (input - state) * (1 - exp(-dt / tau))` recurrence with the same `dt` clamp `0..0.25`). With
a defined side the single lag replaces the two-stage cascade with the same summed time constant (same mean delay,
different higher-order step shape); document that approximation in the helper JSDoc and `docs/extending.md`. Emit no
warning for smoothing.

Migration of `threshold`: drop the field silently (no warning, no conversion path). Hysteresis, order differences and
threshold steps are not approximated into curves; users who want hard switching draw or pick a `step`/`gate` preset
and use input bounds themselves.

### Runtime evaluation, caching and performance

- Evaluation is exact per frame using the formula above, never sampled or quantised. `Scene.addReaction` /
  `resolveReactionSignal` snapshot/normalise each signal's curve once at registration (`normalizeSignalCurve` copies
  points/segments so caller mutation is never observed), then each frame does a linear scan for ≤ 8 points and
  binary search above that, with no allocation, no cubic solver and no string/legacy parsing. Legacy cubic-bezier
  solving exists only inside migration helpers, never in the frame loop.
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
  duplicate entries stay independent; empty signals stay inert; `compose` runs after `output` and reaction `mode`
  runs once against the base value. `curve` change during an editor drag therefore resets attack/release state on
  each committed update; QDD may debounce or apply edits on pointer-up if it needs continuous envelopes (documented,
  not changed in Kymo).

### CurveEditor component API and layout

Export `CurveEditor` from `kymo/svelte` (`src/lib/svelte/index.ts`), with pure interaction math in
`src/lib/svelte/curve-editor.ts` testable with `bun test`, and prop types in `src/lib/svelte/types.ts`:

```ts
export type CurveEditorProps = {
	curve: SignalCurve; // required, controlled
	bounds?: SignalCurveBounds; // default DEFAULT_SIGNAL_CURVE_BOUNDS; incoming inverted bounds preserved as-is
	editableBounds?: boolean; // default false; false => rulers are display-only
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

`<CurveEditor>` is controlled like `<WaveformSeeker>`: `curve` and `bounds` are props; edits call `onchange` (and
`onboundschange` when editable bounds change) with normalised `SignalCurve` or bounds copies; during an active pointer
drag/scrub an internal draft renders immediately and emits live, and on release it waits for the parent's new props (if
the parent does not update, the draft is discarded). `curve` and `onchange` are required; `bounds` defaults to unit
bounds. `editableBounds` defaults false; when true, `onboundschange` is required in JSDoc and runtime falls back to
display-only rulers if the callback is omitted rather than accepting silent edits. Components use Svelte 5 runes
props/state and `$props.id()` for SVG defs ids as `WaveformSeeker` does.

The component is only the editor panel and its axis rulers: no heading/title, no visible help text, no label bar, no
preset row, no extra chrome. `label`/`description` are accessibility-only (visually hidden instructions when needed).
The X ruler sits at the bottom of the plot; the Y ruler sits on the RIGHT side. Root `.kymo-curve-editor` is a
compact CSS grid sized for a QDD sidebar: columns `minmax(0, 1fr) var(--kymo-curve-ruler-size)` and rows
`minmax(0, 1fr) var(--kymo-curve-ruler-size)`, with the plot top-left, Y ruler right, X ruler bottom, and the
bottom-right corner blank. It fills the available sidebar width (`inline-size: 100%`, `min-inline-size: 0`,
`box-sizing: border-box`), with the plot's inner area square by default via `aspect-ratio:
var(--kymo-curve-aspect-ratio, 1 / 1)`, a compact default ruler thickness `18px`, `10px` labels, `4px` padding/gap
and a `96px` minimum plot size that resolves against available width (`min(100%, var(--kymo-curve-min-size))`) so it
never forces horizontal scroll in narrow sidebars; QDD can override aspect ratio or height through CSS variables.

Plot coordinates: bottom-left origin, screen x = normalised input `0..1` left to right, screen y = normalised output
`0..1` bottom to top (SVG y is flipped). A small inner plot padding (`--kymo-curve-padding`, default `4px`) keeps
edge points/strokes unclipped; rulers align to that inner plot box. The curve path is drawn by sampling exact
evaluated points (for example 24 samples per segment, capped at 256 points total) with endpoints fixed at bottom-left
and top-right. The grid (when `showGrid`) is a subtle normalised grid; the X and Y rulers each draw three ticks
(start, midpoint, end; midpoint unlabeled) and show the endpoint bound value labels at both ends. Rulers and labels
are compact: `--kymo-curve-font-size` default `10px`, endpoint labels formatted with a compact unitless number
formatter (up to 3 fraction digits, no grouping; raw text while editing).

Interactions and hit-testing:

- Point create: DOUBLE-CLICK on empty plot space (not on a point or bend handle; movement within the 3 CSS px
  pointer slop still counts as a click) adds a point at the pointer's normalised position. Single-click on empty
  space does nothing (it clears any point/segment selection and may focus the plot) and never adds a point. `x` is
  clamped between neighbours with `SIGNAL_CURVE_MIN_POINT_GAP`; `y` is clamped to `0..1`; the containing segment is
  split and both child segments inherit the old curvature (clamped to `[-1, 1]`). If already at the 64-point cap the
  double-click is ignored and announced in the live region. The new point becomes selected/focused.
- Point move: pointer down on an existing point selects/focuses it and drags it beyond the 3 px slop; interior points
  clamp `x` between neighbours minus the gap and `y` to `0..1`. Endpoints `(0,0)` and `(1,1)` are fixed: dragging
  them does nothing. Pointer capture is used; `Escape` during a drag restores the gesture-start curve/bounds; secondary
  pointers are ignored.
- Point delete: DOUBLE-CLICK on a non-endpoint point deletes it and joins the two adjacent segments into one straight
  segment (`curvature = 0`); endpoints cannot be deleted (ignored and announced). Delete/Backspace on a focused
  interior point does the same. A plain single click on a point only selects/focuses it.
- Bend point (segment curvature handle): each segment renders a bend handle at its midpoint x (`u = 0.5`) on the curve
  at `y = y_i + (y_{i+1} - y_i) * (0.5 + curvature / 4)`, with a 12 CSS px invisible hit target. Pointer-down and
  drag beyond the 3 px slop changes only that segment's curvature; a click without drag selects/focuses the segment
  control (no point creation). Using plot-normalised coordinates with y up: for pointer `(px, py)`,
  `u = clamp((px - x_i) / (x_{i+1} - x_i), 0.05, 0.95)`, `y_chord = y_i + (y_{i+1} - y_i) * u`; if
  `|(y_{i+1} - y_i) * u * (1 - u)| >= 0.005`, set `curvature = clamp((py - y_chord) / ((y_{i+1} - y_i) * u * (1 - u)),
-1, 1)` so the dragged segment passes through the pointer; otherwise fall back to
  `curvature = clamp(k_0 + 4 * (py - py_0) / signedDy, -1, 1)` with gesture-start values and
  `signedDy = sign(dy) * max(|dy|, 0.05)` (`sign(0) = 1`). The selected segment is highlighted while dragging. A
  segment's keyboard/accessible slider control is separate from the pointer bend handle.
- Hover cursors: point hit target either fixed or interior uses CSS `cursor: move` on draggable interior points (fixed
  endpoints keep `default`); bend handle uses CSS `cursor: ns-resize`; empty plot and ruler background use default
  cursor unless a bound control is active. Inline SVG `style="cursor:..."` or CSS selector hooks reflect these
  values; disabled state removes them.
- Segment rendering and all pointer math live in the pure helper module (pointer→normalised mapping, hit-testing
  points/bend handles/empty plot, insert, delete, move, curvature drag/fallback, keyboard step edits, bound
  drag/edit/step helpers, domain mapping) so tests cover them without a DOM.

Bounds inside the rulers (`editableBounds`):

- Bounds are edited inside the two rulers, not in separate fields. The input pair labels sit at the X ruler's left
  (low = `bounds.input[0]`, at normalised x `0`) and right (high = `bounds.input[1]`, at normalised x `1`) ends; the
  output pair labels sit at the Y ruler's bottom (low = `bounds.output[0]`, at normalised y `0`) and top (high =
  `bounds.output[1]`, at normalised y `1`) ends. Incoming inverted bounds are displayed and passed through without
  sorting or normalisation, preserving the old `range`/`to` semantics (`input[0] > input[1]` or `output[0] >
output[1]` maps decreasingly); the plot always shows the normalised curve unchanged. Changing bounds never mutates
  curve points or segments.
- When `editableBounds` is false, rulers are display-only: endpoint bound labels are plain non-focusable text with no
  hit zones, drag or edit, and no bound controls are in the tab order.
- When `editableBounds` is true, each ruler endpoint bound has a hit zone covering the full ruler thickness and at
  least `max(var(--kymo-curve-ruler-size), var(--kymo-curve-bound-hit, 24px))` along the ruler axis at that end
  (input low left, input high right, output low bottom, output high top). The bound label is a compact inline numeric
  field styled to sit in the ruler (text input with `inputmode="decimal"`, accessible labels `Input low`, `Input
high`, `Output low`, `Output high`). Single click without drag focuses it and selects all text for typing
  (QDD-NumberField-like interaction); drag beyond the 3 px slop scrubs its value instead; pointer capture is used for
  scrubbing and `Escape` during a scrub restores the gesture-start bounds.
- Drag mapping: with `startValue` and signed `startSpan = startHigh - startLow` at gesture start and
  `plotAxisPx` the inner plot axis length in CSS px, `next = startValue + (deltaAxisPx / plotAxisPx) * startSpan`,
  where `deltaAxisPx` is pointer movement along the ruler's increasing normalised direction (right-positive for X,
  up-positive for Y, so screen deltaY is negated). This keeps the opposite end fixed and works for inverted spans
  (negative `startSpan` naturally reverses value movement).
- Typing: commit a trimmed finite decimal number on Enter or blur; Escape cancels and restores the previous value.
  Editing shows the inline input in place of that endpoint's formatted label while the sibling endpoint's low/high
  label remains visible (endpoint labels are always shown, midpoint ticks are unlabeled). Invalid, empty or non-finite
  text reverts to the previous value and announces `Invalid bounds, reverted` in the live region. While focused,
  ArrowUp/ArrowRight increases and ArrowDown/ArrowLeft decreases the bound by 1% of the current absolute span (Shift
  `10%`), committing each step.
- Clamping and orientation: bounds must keep a non-zero span of at least
  `minSpan = 1e-6 * max(1, |low|, |high|)` and edits preserve the current orientation instead of flipping it:
  ascending pairs clamp low to `high - minSpan` and high to `low + minSpan`; inverted pairs clamp low to
  `high + minSpan` and high to `low - minSpan`. Crossing values are clamped to the nearest allowed value (still finite
  and ordered in the current direction) and committed; no edit normalises an incoming inverted pair into ascending.
  Runtime still accepts inverted and zero-span bounds with the old semantics; editor edits never emit a zero span.
- Mapping between normalised curve coordinates and signal domain:
  `inputValue = input[0] + x * (input[1] - input[0])`,
  `outputValue = output[0] + y * (output[1] - output[0])` (valid with inverted pairs; inverse used to display point
  values and parse pointer positions). Bound announcements report signal-domain values; point labels report
  normalised coordinates and domain values when bounds are non-unit.

Keyboard and accessibility:

- The plot is focusable (`tabindex=0`, `role="group"`, `aria-label={label}`, `aria-roledescription="curve editor"`,
  `aria-describedby` pointing at a visually hidden instructions element when needed). A visible insertion crosshair
  is `aria-hidden` decoration; it starts at `(0.5, 0.5)` and moves with Arrow keys by `0.01` normalised (Shift `0.1`)
  within `[0, 1]`. Enter or Space inserts a point at the crosshair position under the same rules as double-click on
  empty space and focuses it; there is no single-click or single-keystroke pointer add path. Enter/Space is the
  keyboard equivalent of double-click add, Delete/Backspace of double-click delete.
- Tab order: plot → interior points in ascending `x` → segment controls in ascending segment order → bound controls
  in order input low, input high, output low, output high (only when `editableBounds`). Endpoints are fixed and not
  tab stops; bend handles are pointer targets and `aria-hidden` (the segment slider is their accessible control). A
  roving tabindex is not required; every interior point and segment is a normal focusable control in DOM order.
- Points have `tabindex=0`, `role="button"`, `aria-roledescription="curve point"`, `aria-label` like
  `Point 2 of 4: input 0.5, output 0.75` (domain values appended when bounds are non-unit), and `aria-keyshortcuts`.
  Arrow keys move by `0.01` normalised (Shift `0.1`), clamped to neighbours and `y` `0..1`; Delete/Backspace
  deletes; Escape cancels an active drag; focus stays on the point or moves to the nearest neighbour after delete.
  Double-click pointer delete and keyboard delete share the same helper.
- Segments expose an invisible focusable control with `role="slider"`, `aria-label` `Segment N curvature`,
  `aria-valuemin=-1`, `aria-valuemax=1`, `aria-valuenow`, `aria-valuetext` (for example `curvature 0.35, bowed
early`). ArrowUp/ArrowRight increases by `0.05` (Shift `0.25`), ArrowDown/ArrowLeft decreases, Home/End go to
  `-1`/`1`, and the `0` key resets to `0`. All updates clamp and emit normalised curves.
- Bound controls use native text-input keyboard editing described above, Enter/Space selects/edits, Escape cancels,
  Arrow keys step, and typing digits/decimal sign begins a replacement edit. They are reachable in the tab order only
  when `editableBounds` is true.
- Live announcements: a visually hidden `aria-live="polite"` region `.kymo-curve-live` announces point add, move,
  delete, segment curvature changes, bound commits/reverts/clamps and ignored actions (for example
  `Maximum points reached`, `Fixed endpoints cannot be deleted`, `Invalid bounds, reverted`). All interactive
  elements have visible `:focus-visible` outlines using `--kymo-curve-focus`; pointer targets are at least 12 CSS px
  for points and bend handles and at least the ruler thickness × 24 CSS px for bound zones. The component respects
  `disabled` by removing tab stops and ignoring pointer input, and sets `aria-disabled="true"` on the root.

Styling hooks and defaults (matching `WaveformSeeker`'s CSS-variable pattern):

- Classes: `.kymo-curve-editor` root (data attributes `data-disabled`, `data-editable-bounds`), `.kymo-curve-plot`,
  `.kymo-curve-svg`, `.kymo-curve-grid`, `.kymo-curve-path`, `.kymo-curve-bend`,
  `.kymo-curve-bend[data-active]`, `.kymo-curve-segment`, `.kymo-curve-segment[data-active]`,
  `.kymo-curve-point`, `.kymo-curve-point[data-fixed]`, `.kymo-curve-point[data-active]`, `.kymo-curve-crosshair`,
  `.kymo-curve-ruler`, `.kymo-curve-ruler-x`, `.kymo-curve-ruler-y`, `.kymo-curve-tick`, `.kymo-curve-tick-label`,
  `.kymo-curve-bound` (`data-bound="input-low"|"input-high"|"output-low"|"output-high"`), `.kymo-curve-bound-input`,
  `.kymo-curve-bound-label`, `.kymo-curve-live`.
- Variables (compact defaults): `--kymo-curve-bg` (`transparent`), `--kymo-curve-fg` (`currentColor`),
  `--kymo-curve-muted` (`rgba(127, 127, 127, 0.7)`), `--kymo-curve-grid` (`rgba(127, 127, 127, 0.22)`),
  `--kymo-curve-line` (`currentColor`), `--kymo-curve-line-width` (`2px`), `--kymo-curve-point` (`#f4f6ff`),
  `--kymo-curve-point-active` (`#7cc4ff`), `--kymo-curve-focus` (`#7cc4ff`), `--kymo-curve-surface`
  (`rgba(127, 127, 127, 0.12)`), `--kymo-curve-border` (`rgba(127, 127, 127, 0.35)`), `--kymo-curve-radius` (`8px`),
  `--kymo-curve-font-size` (`10px`), `--kymo-curve-aspect-ratio` (`1 / 1`), `--kymo-curve-min-size` (`96px`),
  `--kymo-curve-ruler-size` (`18px`), `--kymo-curve-padding` (`4px`), `--kymo-curve-gap` (`4px`),
  `--kymo-curve-bound-hit` (`24px`), `--kymo-curve-point-radius` (`4px`), `--kymo-curve-bend-radius` (`3px`).
- Defaults inherit text color and a transparent background so the editor sits on QDD's dark surfaces (or light
  surfaces) without a baked theme; QDD overrides variables or passes `class`/`style`. No icon package or external
  font is imported into `src/lib/**`.

### Preset catalogue, icon paths and CurvePreview

Core exports a frozen, Node-safe preset catalogue using the existing preset metadata style:

```ts
export type SignalCurvePreset = {
	id: string; // stable kebab-case id; migrated built-ins keep the old curve names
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
```

Built-ins (frozen catalogue order): migrated `linear`, `exp`, `log`, `ease`, `smoothstep` plus new `step`, `gate`,
`steep`. Each entry carries `id`, `name`, `description`, `curve`, `iconPath` and `iconViewBox`:

| id           | name        | Curve (`points` / `segments curvature`)                                                               | Purpose                                   |
| ------------ | ----------- | ----------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| `linear`     | Linear      | `[(0,0),(1,1)]` / `[0]`                                                                               | Exact identity `y = x`                    |
| `exp`        | Exponential | `[(0,0),(1,1)]` / `[-1]`                                                                              | Exact quadratic ease-in `y = x²`          |
| `log`        | Logarithmic | `[(0,0),(1,1)]` / `[1]`                                                                               | Exact quadratic ease-out `y = 2x - x²`    |
| `ease`       | Ease        | `[(0,0),(0.25,0.1582),(0.5,0.5005),(0.75,0.8431),(1,1)]` / `[-0.886,-0.1615,0.1387,0.8996]`           | Cubic ease-in-out approximation           |
| `smoothstep` | Smoothstep  | `[(0,0),(0.2,0.0531),(0.4,0.3216),(0.6,0.6853),(0.8,0.9469),(1,1)]` / `[-1,-0.3008,-0.0468,0.2503,1]` | Quintic smoothstep approximation          |
| `step`       | Step        | `[(0,0),(0.5,0),(0.505,1),(1,1)]` / `[0,0,0]`                                                         | Flat low, near-vertical switch, flat high |
| `gate`       | Gate        | `[(0,0),(0.45,0),(0.55,1),(1,1)]` / `[0,0,0]`                                                         | Flat low/high with a linear gate opening  |
| `steep`      | Steep       | `[(0,0),(0.5,0.5),(1,1)]` / `[-1,1]`                                                                  | Symmetric steep S-curve around midpoint   |

`buildSignalCurveIconPath` normalises `curve`, samples `x = i / samples` from `0` to `1` inclusive (defaults
`width: 24`, `height: 24`, `padding: 3`, `samples: 24`; invalid options fall back, `samples` clamped `2..256`), maps
each sample to `(padding + x * (width - 2 * padding), height - padding - y * (height - 2 * padding))`, rounds
coordinates to two decimals, omits consecutive duplicate rounded coordinates, and joins `M x y` with `L x y` commands.
It is pure, deterministic, Node-safe and has no SVG DOM/`window` dependency. Every preset's `iconPath` is that exact
output stored frozen; literal generated paths are tested and available as data:

```text
linear: M3 21 L3.75 20.25 L4.5 19.5 L5.25 18.75 L6 18 L6.75 17.25 L7.5 16.5 L8.25 15.75 L9 15 L9.75 14.25 L10.5 13.5 L11.25 12.75 L12 12 L12.75 11.25 L13.5 10.5 L14.25 9.75 L15 9 L15.75 8.25 L16.5 7.5 L17.25 6.75 L18 6 L18.75 5.25 L19.5 4.5 L20.25 3.75 L21 3
exp: M3 21 L3.75 20.97 L4.5 20.88 L5.25 20.72 L6 20.5 L6.75 20.22 L7.5 19.88 L8.25 19.47 L9 19 L9.75 18.47 L10.5 17.88 L11.25 17.22 L12 16.5 L12.75 15.72 L13.5 14.88 L14.25 13.97 L15 13 L15.75 11.97 L16.5 10.88 L17.25 9.72 L18 8.5 L18.75 7.22 L19.5 5.88 L20.25 4.47 L21 3
log: M3 21 L3.75 19.53 L4.5 18.13 L5.25 16.78 L6 15.5 L6.75 14.28 L7.5 13.13 L8.25 12.03 L9 11 L9.75 10.03 L10.5 9.13 L11.25 8.28 L12 7.5 L12.75 6.78 L13.5 6.12 L14.25 5.53 L15 5 L15.75 4.53 L16.5 4.13 L17.25 3.78 L18 3.5 L18.75 3.28 L19.5 3.13 L20.25 3.03 L21 3
ease: M3 21 L3.75 20.88 L4.5 20.61 L5.25 20.21 L6 19.66 L6.75 18.98 L7.5 18.15 L8.25 17.26 L9 16.32 L9.75 15.32 L10.5 14.27 L11.25 13.16 L12 11.99 L12.75 10.84 L13.5 9.75 L14.25 8.69 L15 7.69 L15.75 6.73 L16.5 5.82 L17.25 5 L18 4.32 L18.75 3.78 L19.5 3.38 L20.25 3.12 L21 3
smoothstep: M3 21 L3.75 20.96 L4.5 20.83 L5.25 20.63 L6 20.34 L6.75 19.9 L7.5 19.11 L8.25 18.19 L9 17.15 L9.75 15.97 L10.5 14.69 L11.25 13.37 L12 12.01 L12.75 10.64 L13.5 9.23 L14.25 7.95 L15 6.83 L15.75 5.82 L16.5 4.91 L17.25 4.1 L18 3.66 L18.75 3.37 L19.5 3.17 L20.25 3.04 L21 3
step: M3 21 L3.75 21 L4.5 21 L5.25 21 L6 21 L6.75 21 L7.5 21 L8.25 21 L9 21 L9.75 21 L10.5 21 L11.25 21 L12 21 L12.75 3 L13.5 3 L14.25 3 L15 3 L15.75 3 L16.5 3 L17.25 3 L18 3 L18.75 3 L19.5 3 L20.25 3 L21 3
gate: M3 21 L3.75 21 L4.5 21 L5.25 21 L6 21 L6.75 21 L7.5 21 L8.25 21 L9 21 L9.75 21 L10.5 21 L11.25 19.5 L12 12 L12.75 4.5 L13.5 3 L14.25 3 L15 3 L15.75 3 L16.5 3 L17.25 3 L18 3 L18.75 3 L19.5 3 L20.25 3 L21 3
steep: M3 21 L3.75 20.94 L4.5 20.75 L5.25 20.44 L6 20 L6.75 19.44 L7.5 18.75 L8.25 17.94 L9 17 L9.75 15.94 L10.5 14.75 L11.25 13.44 L12 12 L12.75 10.56 L13.5 9.25 L14.25 8.06 L15 7 L15.75 6.06 L16.5 5.25 L17.25 4.56 L18 4 L18.75 3.56 L19.5 3.25 L20.25 3.06 L21 3
```

Presets and `buildSignalCurveIconPath` are exported from the direct `kymo/presets` entry (re-exported through
`src/lib/core/presets.ts`) as well as the `kymo` root, so server catalogues and QDD use the same data without Svelte.
There is no preset matching helper, active/selected preset state or highlight logic in Kymo: preset buttons are
insert-only (clicking inserts that preset's `curve` into the editor state), so consumers never need active matching.
Consumers pass an instantiated `SignalCurve` (frozen values are cloned/normalised by the editor on edit) back through
`<CurveEditor onchange>`.

`<CurvePreview>` is the single icon-like preview component exported from `kymo/svelte`
(`src/lib/svelte/CurvePreview.svelte`), rendering any `SignalCurve` as an inline SVG stroke path and mirroring
`@lucide/svelte` icon props so QDD can use it like any other icon inside its own buttons:

```ts
export type CurvePreviewProps = Omit<
	SVGAttributes<SVGSVGElement>,
	| 'viewBox'
	| 'width'
	| 'height'
	| 'fill'
	| 'stroke'
	| 'stroke-width'
	| 'stroke-linecap'
	| 'stroke-linejoin'
> & {
	curve: SignalCurve; // required; normalized with normalizeSignalCurve
	size?: number | string; // default 24; sets width and height
	color?: string; // default 'currentColor'; sets stroke
	strokeWidth?: number | string; // default 2
	absoluteStrokeWidth?: boolean; // default false; scales stroke by 24 / numeric size
};
```

- Rendering: root `<svg>` has `xmlns="http://www.w3.org/2000/svg"`, `width={size}`, `height={size}`,
  `viewBox="0 0 24 24"` (`SIGNAL_CURVE_ICON_VIEWBOX`), `fill="none"`, `stroke={color}`,
  `stroke-width={effectiveStrokeWidth}`, `stroke-linecap="round"`, `stroke-linejoin="round"`, base class
  `.kymo-curve-preview` merged with caller `class`, and one `<path d={buildSignalCurveIconPath(normalizeSignalCurve(curve))}
/>` using the same defaults as the preset icons. `absoluteStrokeWidth` computes
  `strokeWidth * 24 / sizePx` when `size` is a finite positive number or numeric string, otherwise leaves
  `strokeWidth` unchanged. No fill option is added.
- Forwarded attributes: all other `SVGAttributes<SVGSVGElement>` props (`class`, `style`, `role`, `aria-*`,
  `data-*`, `id`, event and focus attributes) spread onto the root `<svg>`; the owned `width`/`height`/`viewBox`/
  `fill`/`stroke`/`stroke-width`/`stroke-linecap`/`stroke-linejoin` attributes are set by the component and are not
  overridden by rest props. There are no child/slot props. Svelte's `class` prop is used (`className` is not added).
- Accessibility mirrors Lucide: `aria-hidden="true"` is emitted by default; when the caller passes `aria-label`,
  `aria-labelledby` or `role`, `aria-hidden` is omitted unless explicitly passed; an explicit `aria-hidden` prop
  always wins. A meaningful standalone icon can use `role="img"` plus `aria-label`; decorative icons inside labelled
  buttons keep the default `aria-hidden="true"`.
- Purity and SSR: the path is computed with `$derived` from `curve` using the pure core helper; rendering uses no
  DOM measurement, `window`, effects or client-only APIs, so server and client markup match and any `SignalCurve`
  (including multi-point dips/pulses or malformed input normalizing to linear) renders safely without throwing. No
  CSS or stylesheet is required; stroke uses `color`/`currentColor` and sizing uses `size`. QDD loops over
  `SIGNAL_CURVE_PRESETS`/`listSignalCurvePresets()`, renders `<CurvePreview curve={preset.curve} />` inside its own
  `<button>` and inserts `preset.curve` on click; QDD owns labels, titles, button layout and styling.

### Public exports and module layout

- New core module `signal-curve.ts` under `src/lib/core/` (Node-safe, no DOM/Svelte/three): types
  `SignalCurvePoint`, `SignalCurveSegment`, `SignalCurve`, `SignalCurveBounds`, `SignalCurvePreset`,
  `LegacySignalCurve`, `LegacySignalMapping`, `SerializedSignalMapping`, `SignalMigrationWarning`,
  `SignalMappingMigrationResult`; constants `DEFAULT_SIGNAL_CURVE`, `DEFAULT_SIGNAL_CURVE_BOUNDS`,
  `SIGNAL_CURVE_MAX_POINTS`, `SIGNAL_CURVE_MIN_POINT_GAP`, `SIGNAL_CURVE_MIGRATION_TOLERANCE`,
  `SIGNAL_CURVE_CURVATURE_MIN`, `SIGNAL_CURVE_CURVATURE_MAX`, `SIGNAL_MAPPING_VERSION`,
  `SIGNAL_CURVE_ICON_VIEWBOX`; helpers `normalizeSignalCurve`, `evaluateSignalCurve`, `signalCurvesEqual`,
  `normalizeSignalCurveBounds`, `buildSignalCurveIconPath`, `migrateSignalMapping`, `serializeSignalMapping`.
- Presets catalogue `signal-curve-presets.ts` under `src/lib/core/` (or in `signal-curve.ts` if no circular import
  with the icon builder), re-exported by `src/lib/core/presets.ts` so it is available from both `kymo` and
  `kymo/presets`; no new package entry is needed. Exports `SIGNAL_CURVE_PRESETS`, `listSignalCurvePresets`,
  `getSignalCurvePreset`, `buildSignalCurveIconPath`, `SIGNAL_CURVE_ICON_VIEWBOX`, `SignalCurvePreset`.
- `src/lib/core/reactions.ts` exports the updated `ReactionSignalMap`, `ReactionSignal`, `ReactionSignalState`,
  `createReactionSignalState`, `resolveReactionSignal`, and the core curve types/helpers through
  `src/lib/core/index.ts` (root `kymo`). `applyCurve`/`ReactionCurve` are removed from the public surface; legacy
  types stay as migration input types.
- Svelte: `CurveEditor.svelte`, `CurvePreview.svelte` and pure helper module `curve-editor.ts` under `src/lib/svelte/`;
  export components `CurveEditor`, `CurvePreview` and prop types `CurveEditorProps`, `CurvePreviewProps` (and
  re-exported `SignalCurveBounds`) from `src/lib/svelte/index.ts` for `kymo/svelte` consumers, along with selected
  pure core curve/preset helpers. Keep all curve math in core; the Svelte module imports core only and contains no
  scan/detection or icon-package imports. `Signal.svelte` and `SignalProps` replace the old `curve`/`range`/`to`/
  `smoothing`/`threshold` props with `curve?: SignalCurve`, `input?: [number, number]`, `output?: [number, number]`,
  `attack?`, `release?` (JSDoc updated for bounds pairs and migration notes). No DOM is added to `<Signal>`/`<Signal>`
  and reaction re-registration reset behaviour stays unchanged.

### Alternatives considered

- **Keep the string curve menu and add a separate custom-curve field.** Rejected: two representations drift, presets
  are not editable as points, and QDD would need to branch on both.
- **Store per-segment cubic-bezier handles or free power/tension parameters.** Rejected for the first pass: two or
  four handles per segment complicate validation, resizing and pointer editing, while one scalar curvature plus
  control points covers arbitrary shapes (multiple points give stronger bends). The cost is documented
  approximations for `ease`/`smoothstep`/legacy cubic-bezier tuples.
- **Keep old names as runtime aliases and keep `smoothing`/`threshold` as hidden fields.** Rejected for consistency
  with previous Kymo retirements: migration is explicit and testable, runtime types/state stay small, and unsupported
  legacy fields cannot silently trigger old stateful behaviour. The migration helper is kept temporarily for QDD
  dev/prod presets; the runtime has no shim branches or legacy parsing.
- **Convert non-redundant thresholds into steep curve segments or keep hysteresis state.** Rejected: a steep curve
  cannot represent the latch, a post-follower step has different order semantics, and extra approximation warnings
  are not needed. The field is dropped silently; users who want switching can use input bounds with a `step`/`gate`
  preset.
- **Ship a row of preset buttons or active preset matching in Kymo.** Rejected: QDD owns its preset row layout,
  labels and styling, preset buttons insert curves and never highlight selection, and a preset-row component or
  matching helper would duplicate QDD's UI and state. Kymo exports frozen preset data and a Lucide-style
  `CurvePreview` icon component that renders any curve.
- **Ship icons as pre-rendered images or depend on Lucide in the library.** Rejected: deterministic SVG path
  strings generated from the same curve evaluation are tiny, themeable with `currentColor`, Node-safe and
  usable inside QDD's own buttons; importing Lucide into `src/lib/**` is forbidden.
- **Use a LUT cache for curve evaluation.** Rejected in the first pass: exact piecewise math is cheaper than a
  cache lookup for typical point counts and avoids quantization/cache-key policy. The pure compiler seam is left
  open if profiling demands it later.

### Documentation and demo updates when implemented

- `src/lib/core/reactions.ts` JSDoc for `ReactionSignalMap`, `ReactionSignalState`, simplified pipeline, retirement
  notes and migration helpers; new core/Svelte JSDoc for curve model, presets, icon paths, `CurveEditor` and
  `CurvePreview` props (survives `svelte-package` into `dist/`).
- `docs/architecture.md`: replace the current reaction signal shaping description, curve formulas/state, add curve
  model/evaluation/presets/editor and preview components to the runtime and Svelte sections; remove the old
  smoothing/threshold fields from the current shape; note the temporary migration window for QDD presets.
- `docs/decisions.md`: add a decision record for the arbitrary curve model/curvature formula, exact vs approximate
  legacy mappings, retirement of `smoothing`/`threshold` and migration policy, exact-evaluation/no-LUT choice, and
  editor/preset/preview API (including no active preset matching and Lucide-style preview props); update "Reaction
  pipeline order and legacy curve names" to note it is superseded.
- `docs/extending.md`, `docs/templates/reaction.ts` (if signalled by implementation), `README.md` reactive/Signal
  examples, `docs/conventions/svelte-library.md` component/export rules and `docs/conventions/lucide-svelte.md`
  (note Kymo's own Lucide-style `CurvePreview` without importing Lucide into `src/lib/**`).
- Delete this specification when the outcome is promoted into those documents; keep `AGENTS.md` "Current work" and
  the active-spec list accurate.

## Resolved decisions

All review questions are resolved; the design above reflects them:

1. **Segment shape model.** One signed curvature per segment with `v = u + k·u(1-u)`. Accepted; exact for
   `linear`/`exp`/`log`, documented approximations for `ease`/`smoothstep`/cubic-bezier tuples.
2. **Legacy curve migration fidelity.** Accept documented approximations: `ease`/`smoothstep` max error `<= 0.01`
   and old cubic-bezier tuples `<= 0.002` after clamping to `0..1`. Accepted.
3. **Retirement compatibility.** Drop `smoothing`, `threshold`, string curves, cubic-bezier tuples, `range`, scalar
   `to` and the old pair `to` field names from runtime types and evaluation; provide only the explicit
   `migrateSignalMapping`/`serializeSignalMapping` helpers. Backwards compatibility is only needed now for Emma's
   personal presets on QDD dev/prod (prod has one other managed user); once prod is migrated a later round will cut
   old migrations. Keep migrations for now, but no extra legacy runtime paths, branches or shims.
4. **Smoothing with attack/release.** Fold smoothing into both time constants:
   `attack' = attack + smoothing`, `release' = release + smoothing` (missing sides treated as `0`, both defined when
   `smoothing > 0`). No warning; remove warning codes/behaviour tied to smoothing.
5. **Threshold policy.** Drop `threshold` entirely: no steep-transition curve conversion, no hysteresis
   approximation, no order conversion path, no warning for the removed field. Migration just removes it.
6. **Mapping fields and `to` shape.** New pairs are `input: [number, number]` (renamed from `range`) and
   `output: [number, number]` (renamed from `to`); scalar `to` is dropped from new types. Migration maps scalar `n`
   to `[0, n]` (exact old `curved * n` semantics; non-finite scalar to `[0, 0]`). Editor bounds use
   `SignalCurveBounds = { input, output }`; bound fields live in the ruler UI.
7. **Editor/bounds API.** Component is `CurveEditor` with only the plot and axis rulers (no title/preset row/extra
   chrome), controlled separate callbacks `onchange(curve)` and `onboundschange(bounds)`, and `editableBounds`
   defaulting false. Inverted incoming bounds are preserved unnormalised with the same runtime semantics as existing
   range/to; edits preserve orientation and non-zero spans.
8. **Preset catalogue and preview scope.** Ship migrated built-ins `linear`, `exp`, `log`, `ease`, `smoothstep` plus
   new `step`, `gate`, `steep` in `SIGNAL_CURVE_PRESETS` under `kymo/presets` (and `kymo` root). Ship
   `CurvePreview` from `kymo/svelte` mirroring Lucide icon props; QDD builds its own preset buttons that insert
   curves on click. Preset buttons are insert-only with no selected/active matching or highlighting; Kymo exposes no
   preset matching helper or selection state.

## Acceptance criteria and verification

When implemented, the feature is accepted when:

- `evaluateSignalCurve` matches the exact formula at endpoints, midpoint (`v = 0.5 + k/4`), both curvature signs and
  interior points; `curvature = 0` is piecewise linear; output is always finite and in `0..1` for normalised
  curves; malformed/non-finite inputs are safe.
- `normalizeSignalCurve` enforces sorted unique endpoints, point gap, `0..1` coordinates, curvature clamp and the
  64-point cap; `signalCurvesEqual` is order/epsilon correct; `DEFAULT_SIGNAL_CURVE` is the linear preset;
  `normalizeSignalCurveBounds` preserves order/inversion/zero spans and only applies finite fallbacks.
- Built-in presets `linear`, `exp`, `log` match the old `applyCurve` formulas exactly (numeric equality within
  floating tolerance); `ease`/`smoothstep` presets stay within the documented `0.01` max error over the sampled
  domain; new `step`/`gate`/`steep` presets have the defined flat/transition/midpoint shapes; every preset has
  frozen metadata (`id`, `name`, `description`, `curve`, `iconPath`, `iconViewBox`) and deterministic icon paths
  matching `buildSignalCurveIconPath` (including the literal path data above); legacy tuple migration stays within
  `0.002` after overshoot clamping; tests cover unknown strings, non-finite bounds, scalar `to` → `[0, n]`, reversed/
  zero input and output bounds, inverted bounds preservation and already-v2 idempotence.
- Migration tests cover `smoothing` folded into attack/release with no warnings (exact when neither defined,
  additive when present), `threshold` dropped silently with no conversion, updated `range`/`to` → `input`/`output`
  names, and warning codes limited to `curve-approximated`, `curve-overshoot-clamped`, `unknown-curve`;
  `ReactionSignalMap` runtime has no `smoothing`/`threshold`/`range`/`to` fields or legacy branches,
  `ReactionSignalState` has only `envelope`, and the new pipeline order is input → attack/release → curve → output;
  existing compose/mode/reset/empty-signal behaviour and pure tests are updated accordingly.
- Svelte type tests accept `curve` as `SignalCurve` on `<Signal>`, accept `input`/`output` pairs, reject string/tuple
  curves, `smoothing`, `threshold`, `range`, `to` and scalar output with `@ts-expect-error`, and component prop
  types/JSX/Svelte a11y compile. Pure `curve-editor` helpers test double-click add on empty space, single click not
  adding, double-click delete, drag move, bend-handle curvature drag/fallback, pointer hit-testing (points, bend
  handles, empty plot), cursor mapping (`move`, `ns-resize`), keyboard add via crosshair Enter/Space, ruler bound
  drag mapping, click-to-edit typing/commit/revert/step, clamping preserving orientation and non-zero span, inverted
  incoming bounds passthrough, domain mapping and display-only rulers when `editableBounds` is false.
- Playwright component fixtures or the demo test layout (X ruler bottom, Y ruler right), absence of title/preset row/
  extra chrome, compact default CSS variables, pointer interactions (double-click add, double-click point delete,
  drag point, bend drag, ruler drag and click-to-edit), keyboard focus order, ARIA labels/values, live announcements,
  disabled state, `editableBounds` on/off, inverted bounds and SSR (no DOM globals in core and no client-side crash
  during SSR rendering of the components). `CurvePreview` tests cover icon props/defaults (`size` 24, `color`
  `currentColor`, `strokeWidth` 2, `absoluteStrokeWidth` scaling), class/style/rest attribute forwarding, default
  `aria-hidden="true"` with `role`/`aria-label` overrides, rendering any `SignalCurve` and SSR safety.
- Exports: `CurveEditor` and `CurvePreview` are exported from `kymo/svelte` with no preset-row component or preset
  matching/selection API; core helpers/presets are exported from `kymo` and `kymo/presets`, including
  `buildSignalCurveIconPath` and `SIGNAL_CURVE_PRESETS`; `bun run check`, `bun run lint`, `bun run format:check`,
  `bun run docs:check`, `bun run test:unit` pass; the 1,000-evaluation performance budget is demonstrated by the
  benchmark; `bun run build` regenerates deterministic `dist/` and `publint` passes; `bun run test:e2e` runs for any
  demo/fixture changes; the active specification is deleted and `AGENTS.md` updated.
