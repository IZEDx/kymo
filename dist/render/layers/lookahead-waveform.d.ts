import { type ColorInput, type Palette, type ResolvedColor } from '../../core/paint.js';
/**
 * Which pre-analysis peak-resolution tier the lookahead waveform samples. `'low'` picks the tier with the fewest
 * `peaksPerSecond`; `'high'` picks the highest resolution; `'auto'` is currently an alias for `'high'` and also picks
 * the highest-resolution tier (no heuristic); a positive number picks the tier whose `peaksPerSecond` is closest to
 * that value. Invalid or non-positive values validate to `'high'`.
 */
export type LookaheadPeakChoice = 'low' | 'high' | 'auto' | number;
/**
 * Rendering style for the lookahead waveform: `fill` draws the peak envelope fill plus half-alpha top/bottom edge
 * lines; `line` draws only the two edge lines; `ghost` draws a 32% fill with 90% edge lines; `bars` draws 256 fixed
 * bar slots that aggregate envelope samples across each slot with a 16% gap and ignore `thickness`.
 */
export type LookaheadStyle = 'fill' | 'line' | 'ghost' | 'bars';
/**
 * Input paint for the `lookahead-waveform` layer. Color fields accept `ColorInput` and resolve to ramps; an optional
 * `palette` supplies role fallbacks (`color` ← `foreground`, `grid.color` ← `grid`/`foreground`, `onsets.color` ←
 * `accent`/`foreground`, `playhead.color` ← `playhead`/`foreground`, `baseline.color` ← `baseline`/`foreground`).
 */
export type LookaheadPaint = {
    /** Waveform style; defaults to `'fill'`. See {@link LookaheadStyle}. */
    style: LookaheadStyle;
    /**
     * Peak edge line thickness in CSS pixels, validated to `0.5..64` (default `1.5`). Half-width is clamped to at least
     * 0.75 px in vertical screen space; ignored by `bars`.
     */
    thickness: number;
    /**
     * Waveform color or gradient, default `#7c8cf8`. Sampled by vertical position (`vUv.y`, bottom to top) for the
     * envelope fill/lines/bars. Palette fallback: `foreground`.
     */
    color: ColorInput;
    /** Optional semantic palette roles for waveform, grid, onsets, playhead and baseline colors. */
    palette?: Palette;
    /** Beat grid derived from pre-analysis BPM/offset (BPM falls back to `120` when absent) drawn across the lane. */
    grid: {
        /** Whether beat grid lines are drawn; defaults to `true`. */
        show: boolean;
        /**
         * Grid line color or gradient sampled at position 0 (flat roles use the first stop), default `#d9e6ff` at 65%
         * opacity. Drawn with half alpha overlay mixing. Palette fallback: `grid`, then `foreground`.
         */
        color: ColorInput;
        /** Grid line width in CSS pixels, validated to `0.5..16` (default `1.5`). */
        width: number;
    };
    /** Vertical onset markers for pre-analysis onsets that fall inside the visible time window. */
    onsets: {
        /** Whether onset markers are drawn; defaults to `true`. */
        show: boolean;
        /**
         * Onset marker color or gradient sampled at position 0, default `#fff2bf` at 95% opacity. Luminance/alpha mixes at
         * up to 80% opacity. Up to 64 onsets inside the window are uploaded per frame. Palette fallback: `accent`, then
         * `foreground`.
         */
        color: ColorInput;
        /** Onset marker width in CSS pixels, validated to `0.5..16` (default `1.5`). */
        width: number;
    };
    /** Vertical playhead line marking the current playback position inside the scrolling window. */
    playhead: {
        /** Whether the playhead line is drawn; defaults to `true`. */
        show: boolean;
        /**
         * Playhead line color or gradient sampled at position 0, default opaque `#ffffff`. Palette fallback: `playhead`,
         * then `foreground`.
         */
        color: ColorInput;
        /** Playhead line width in CSS pixels, validated to `0.5..16` (default `1.5`). */
        width: number;
    };
    /** Horizontal centre baseline drawn so silence or missing pre-analysis still reads as a waveform lane. */
    baseline: {
        /** Whether the baseline is drawn; defaults to `true`. */
        show: boolean;
        /**
         * Baseline color or gradient sampled at position 0, default `#ffffff` at 30% opacity; drawn at half of its
         * resolved alpha. Palette fallback: `baseline`, then `foreground`.
         */
        color: ColorInput;
    };
};
/**
 * Resolved paint for the `lookahead-waveform` layer: `color`, `grid.color`, `onsets.color`, `playhead.color` and
 * `baseline.color` are normalized {@link ResolvedColor} ramps with numeric hue/opacity leaves; `palette` is consumed;
 * widths and flags stay validated numeric/boolean values.
 */
export type ResolvedLookaheadPaint = {
    /** Validated waveform style. */
    style: LookaheadStyle;
    /** Validated edge line thickness in CSS pixels (`0.5..64`). */
    thickness: number;
    /** Resolved waveform ramp sampled by vertical position. */
    color: ResolvedColor;
    /** Resolved beat grid styling. */
    grid: {
        /** Whether beat grid lines are drawn. */
        show: boolean;
        /** Resolved flat grid ramp sampled at `t = 0`. */
        color: ResolvedColor;
        /** Grid line width in CSS pixels. */
        width: number;
    };
    /** Resolved onset marker styling. */
    onsets: {
        /** Whether onset markers are drawn. */
        show: boolean;
        /** Resolved flat onset ramp sampled at `t = 0`. */
        color: ResolvedColor;
        /** Onset line width in CSS pixels. */
        width: number;
    };
    /** Resolved playhead styling. */
    playhead: {
        /** Whether the playhead line is drawn. */
        show: boolean;
        /** Resolved flat playhead ramp sampled at `t = 0`. */
        color: ResolvedColor;
        /** Playhead line width in CSS pixels. */
        width: number;
    };
    /** Resolved baseline styling. */
    baseline: {
        /** Whether the baseline is drawn. */
        show: boolean;
        /** Resolved flat baseline ramp sampled at `t = 0`. */
        color: ResolvedColor;
    };
};
/**
 * Validated parameters for the `lookahead-waveform` layer, which scrolls multi-resolution pre-analysis peak envelopes
 * through a beat-sized window with a playhead, beat grid and onset markers. Requires pre-analysis for content; without
 * it the window is empty (only grid at fallback 120 BPM and baseline remain).
 */
export type LookaheadParams = {
    /**
     * Envelope display gain in `0..3` (default `1`). Multiplies interpolated min/max peak values before clamping to
     * `±1` and mapping to `±0.44` of the layer height around the centre; reacts via `param:gain`.
     */
    gain: number;
    /**
     * Playhead horizontal position as a fraction of the window, validated to `0..1` (default `0.25`). The visible
     * window is `[playhead - fraction * windowSeconds, start + windowSeconds]`, so `0` places the playhead at the left
     * edge (all lookahead) and `0.25` shows 25% past / 75% future. The validated value stays `0..1`, but the renderer
     * clamps the effective fraction used for the window and playhead uniform to `0..0.95` so the playhead never sits on
     * the right edge (configured `1` renders effectively as `0.95`).
     */
    playheadFraction: number;
};
/**
 * View options for the `lookahead-waveform` layer (no spectral view is allocated). Chooses which pre-analysis peak
 * resolution tier to draw and how many beats wide the scrolling window is.
 */
export type LookaheadView = {
    /**
     * Peak tier selection, default `'high'`. Accepts `'low'`, `'high'`, `'auto'` or a positive target
     * `peaksPerSecond`; numbers select the nearest tier. Invalid values fall back to `'high'`; `'auto'` currently
     * behaves like `'high'` (highest resolution).
     */
    peaks: LookaheadPeakChoice;
    /**
     * Visible window length in beats, validated to `1..64` (default `16`). Converted to seconds using the
     * pre-analysis BPM (fallback `120` BPM), so larger values show more musical time across the same width.
     */
    windowBeats: number;
};
/**
 * Built-in `lookahead-waveform` layer definition (cost `'low'`, anchors `bottom`/`fill`/`center`). Allocates no
 * spectral view; continuously resamples pre-analysis peak tiers through `fillPeakWindow` over a beat-scaled window
 * centered around `playheadFraction` and draws beat grid, up to 64 onset markers, playhead and baseline from paint.
 * Owns `LookaheadParams`, `LookaheadView` and `LookaheadPaint`.
 */
export declare const lookaheadDefinition: import("../../index.js").LayerDefinition<LookaheadParams, LookaheadPaint, LookaheadView, ResolvedLookaheadPaint>;
