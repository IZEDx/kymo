import { type ColorInput, type Palette, type ResolvedColor } from '../../core/paint.js';
/**
 * Orientation of the `level` meter fill: `'horizontal'` fills left-to-right along the layer box width, while
 * `'vertical'` fills bottom-to-top along the layer box height.
 */
export type LevelOrientation = 'horizontal' | 'vertical';
/**
 * Input paint for the `level` layer. Color fields accept `ColorInput` and resolve to ramps; an optional `palette`
 * supplies role fallbacks (`fill` ← `fill`/`level`/`accent`/`foreground`, `track.color` ←
 * `track`/`background`/`foreground`), with explicit fields overriding palette roles.
 */
export type LevelPaint = {
    /** Fill axis; defaults to `'horizontal'` (left-to-right) and supports `'vertical'` (bottom-to-top). */
    orientation: LevelOrientation;
    /**
     * Meter fill color or gradient, default `#7c8cf8`. Gradients are sampled along the fill axis by position across
     * the layer box, so the full ramp spans the track rather than the current level. Palette fallback: `fill`, then
     * `level`, then `accent`, then `foreground`.
     */
    fill: ColorInput;
    /** Optional unfilled track behind the fill. */
    track: {
        /** Whether the full-box track is drawn; defaults to `true` so silent input still shows the meter lane. */
        show: boolean;
        /**
         * Track color or gradient sampled at position 0, default `#e6ebff` at 16% opacity. Palette fallback: `track`,
         * then `background`, then `foreground`.
         */
        color: ColorInput;
    };
    /** Optional semantic palette roles consumed by validation for fill and track colors. */
    palette?: Palette;
};
/**
 * Resolved paint for the `level` layer: `fill` and `track.color` are normalized {@link ResolvedColor} ramps with
 * numeric hue/opacity leaves; orientation and the track show flag keep validated values.
 */
export type ResolvedLevelPaint = {
    /** Validated fill axis. */
    orientation: LevelOrientation;
    /** Resolved fill ramp sampled along the fill axis. */
    fill: ResolvedColor;
    /** Resolved track styling. */
    track: {
        /** Whether the full-box track is drawn. */
        show: boolean;
        /** Resolved flat track ramp sampled at `t = 0`. */
        color: ResolvedColor;
    };
};
/**
 * Validated parameters for the `level` layer, which draws a single audio-level meter from the analyzer `energy`
 * signal. Optional `minHz`/`maxHz` band bounds select the signal's frequency range; `gain` scales the reading and
 * `smoothing` applies a visual time-constant follower to the displayed level.
 */
export type LevelParams = {
    /**
     * Multiplier applied to the `energy` signal before display, validated to `0..4` (default `1`); large values
     * saturate at full. Reacts via `param:gain`.
     */
    gain: number;
    /**
     * Lower frequency bound in Hz for the band-limited `energy` signal, validated to `0..20000` (default `20`).
     * Combined with `maxHz` in the analyzer's default signal view; reversed bounds act as a range between them.
     */
    minHz: number;
    /**
     * Upper frequency bound in Hz for the band-limited `energy` signal, validated to `0..20000` (default `20000`).
     */
    maxHz: number;
    /**
     * Exponential visual smoothing time constant in seconds for the displayed level, validated to `0..2` (default
     * `0.08`). `0` disables smoothing after the first frame; non-finite frame deltas keep the previous level.
     */
    smoothing: number;
};
/**
 * Built-in `level` layer definition (cost `'low'`, anchors `fill`/`bottom`/`top`/`left`/`right`/`center`). Allocates
 * no spectral or waveform view; reads the analyzer `energy` signal each frame (optionally bounded to `minHz..maxHz`),
 * applies `gain` and exponential `smoothing`, and renders a full-box anti-aliased meter in the shader with optional
 * flat track and fill gradient sampled along the fill axis. Silent/non-finite input clamps to zero and draws only
 * the optional track. Owns `LevelParams` and `LevelPaint` with no view options.
 */
export declare const levelDefinition: import("../../index.js").LayerDefinition<LevelParams, LevelPaint, Record<string, never>, ResolvedLevelPaint>;
