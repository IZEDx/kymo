import { type ColorInput, type Palette, type ResolvedColor } from '../../core/paint.js';
import { type SpectralView } from '../../core/bands.js';
import { type GridLabelSide } from '../grid.js';
/**
 * Rendering style for the spectrum shape. `fill` draws a solid, full-opacity fill below the curve plus a full-opacity
 * edge line; `line` draws the smooth stroke only; `ghost` draws a faint 35% fill with a 90% edge line; `bars` draws
 * one vertical bar per analyzer band with a fixed 18% horizontal gap and ignores `thickness`. The curve-based styles
 * (`fill`, `line`, `ghost`) trace a monotone cubic (Fritsch-Carlson) smooth curve through the band values, preserving
 * knots, peaks and valleys without overshooting between samples; non-bar styles use `thickness` for the curve stroke
 * and map the foreground gradient by plot height. Legacy `'smooth'` paint values validate as `'fill'`.
 */
export type SpectrumStyle = 'fill' | 'line' | 'ghost' | 'bars';
/**
 * Input paint for the `spectrum` layer. Color-valued fields accept `ColorInput` and are resolved to ramps; an
 * optional `palette` supplies fallbacks (`foreground`, `peaks.color` ← `accent`/`foreground`, `grid.color` ←
 * `grid`/`foreground`, `grid.labelColor` ← `label`/`foreground`), with explicit fields overriding palette roles.
 */
export type SpectrumPaint = {
    /** Shape style; defaults to `'fill'`. Actual alpha profiles per style are documented on {@link SpectrumStyle}. */
    style: SpectrumStyle;
    /**
     * Line thickness in CSS pixels, validated to `0.5..64` (default `2`). Used as the curve edge width for non-bar
     * styles and clamped to at least 0.7 px in the shader; ignored by `bars`.
     */
    thickness: number;
    /**
     * Main color or gradient ramp, default `#7c8cf8`. Non-bar styles sample it by vertical height fraction
     * (`0` bottom to `1` top); `bars` sample it by each bar's relative height (`y / barLevel`). Palette fallback:
     * `foreground`.
     */
    foreground: ColorInput;
    /**
     * Optional semantic palette roles consumed by validation: `foreground`, `peaks.color` (`accent` then
     * `foreground`), `grid.color` (`grid` then `foreground`) and `grid.labelColor` (`label` then `foreground`).
     * Explicit color fields override palette roles.
     */
    palette?: Palette;
    /** Peak-hold marker overlay showing the analyzer's per-band peak values above/on the spectrum. */
    peaks: {
        /** Whether to draw the thin peak markers; defaults to `false`. */
        show: boolean;
        /**
         * Peak marker color or gradient sampled at position 0 (flat roles use the first stop), default `#ffffff`.
         * Its resolved alpha controls opacity; palette fallback: `accent`, then `foreground`.
         */
        color: ColorInput;
    };
    /** Optional inset frequency/dB scale grid drawn behind the spectrum data in a cached high-DPI canvas. */
    grid: {
        /**
         * Whether the grid is shown; defaults to `false`. When true, the spectrum data quad is inset into the computed
         * plot rectangle; when false, the spectrum fills the whole layer box.
         */
        show: boolean;
        /**
         * Whether frequency (bottom) and dB (side) labels are drawn; defaults to `true`. Effective only when the layer
         * is at least 120×56 CSS pixels and the layout leaves a usable plot; narrow layouts drop right dB labels first.
         */
        labels: boolean;
        /** Whether minor log-frequency lines (5-7-8-9 per decade) are drawn; defaults to `true`. */
        minor: boolean;
        /**
         * Line/frame color or gradient, default `#c9d6f2` at 42% opacity. Grid lines and labels sample ramp position 0.
         * Palette fallback: `grid`, then `foreground`.
         */
        color: ColorInput;
        /** Label color or gradient, default `#e4ecff` at 86% opacity; palette fallback: `label`, then `foreground`. */
        labelColor: ColorInput;
        /**
         * Overall grid opacity multiplier in `0..1` (default `1`). Multiplies line and label alpha; values `<= 0` skip
         * drawing the scale entirely while the plot inset still applies and spectrum data remains visible.
         */
        opacity: number;
        /**
         * Main grid line/frame width in CSS pixels, validated to `0.5..4` (default `1`). Minor lines use 75% of this
         * width (minimum 0.5 px) and the outer frame at least 1 px.
         */
        width: number;
        /** Opacity multiplier in `0..1` for minor frequency lines relative to `opacity`; defaults to `0.42`. */
        minorOpacity: number;
        /** Spacing between dB level ticks/lines in dB, validated to `1..60` (default `6`); anchored at 0 dB. */
        dbStep: number;
        /**
         * Which sides show dB level labels; defaults to `'both'`. `'none'` suppresses dB labels while frequency labels
         * follow `labels`; labels may be thinned when vertical space is short.
         */
        dbLabels: GridLabelSide;
    };
};
/**
 * Resolved paint for the `spectrum` layer produced by its paint resolver: every color-valued field (`foreground`,
 * `peaks.color`, `grid.color`, `grid.labelColor`) is a {@link ResolvedColor} ramp with numeric hue/opacity leaves and
 * LUT keys; non-color fields keep their validated values and `palette` is consumed. Use `paint:<path>` reactions such
 * as `paint:foreground.hue` or `paint:grid.opacity` against these leaves.
 */
export type ResolvedSpectrumPaint = {
    /** Validated shape style. */
    style: SpectrumStyle;
    /** Validated line thickness in CSS pixels (`0.5..64`). */
    thickness: number;
    /** Resolved foreground ramp sampled by vertical height/bar-height fraction. */
    foreground: ResolvedColor;
    /** Resolved peak overlay configuration. */
    peaks: {
        /** Whether peak markers are shown. */
        show: boolean;
        /** Resolved flat peak color ramp (sampled at `t = 0`). */
        color: ResolvedColor;
    };
    /** Resolved grid configuration. */
    grid: {
        /** Whether the grid canvas is shown and the plot is inset. */
        show: boolean;
        /** Whether frequency/dB labels are requested (subject to responsive layout hiding). */
        labels: boolean;
        /** Whether minor frequency lines are drawn. */
        minor: boolean;
        /** Resolved grid line/frame ramp sampled at `t = 0`. */
        color: ResolvedColor;
        /** Resolved label ramp sampled at `t = 0`. */
        labelColor: ResolvedColor;
        /** Grid opacity multiplier `0..1`. */
        opacity: number;
        /** Main line/frame width in CSS pixels. */
        width: number;
        /** Minor line opacity multiplier `0..1`. */
        minorOpacity: number;
        /** dB tick spacing. */
        dbStep: number;
        /** dB label side selection. */
        dbLabels: GridLabelSide;
    };
};
/** Validated parameters for the `spectrum` layer. */
export type SpectrumParams = {
    /**
     * Linear display gain in `0..3` (default `1`). Multiplies band levels and peak markers in the shader before
     * clamping to `0..1`; reacts through `param:gain`.
     */
    gain: number;
};
/**
 * Spectral view options for the `spectrum` layer: a {@link SpectralView} whose defaults are the shared analyzer view
 * (`minHz` 20, `maxHz` 20000, `bands` 128, weighting `'a'`, tilt 0 dB/oct, floor `-80` dB, ceiling `-10` dB,
 * smoothing `0.5`, peak gravity `3.8`, scaling `1`). Bands provide the horizontal samples and the view's dB window
 * sets the plot's vertical scale/grid levels.
 */
export type SpectrumView = SpectralView;
/**
 * Built-in `spectrum` layer definition (cost `'low'`, anchors `fill`/`bottom`/`center`). Requests characteristic
 * spectral bands through `data: spectralViewData`, draws band levels across the layer box in four styles (`fill`,
 * `line`, `ghost` on a monotone cubic smooth curve plus `bars`), optionally overlays peaks, and lays out/caches an
 * inset log-frequency and dB scale grid in a high-DPI canvas. Owns `SpectrumParams`, `SpectrumPaint` and
 * `SpectrumView`.
 */
export declare const spectrumDefinition: import("../../index.js").LayerDefinition<SpectrumParams, SpectrumPaint, SpectralView, ResolvedSpectrumPaint>;
