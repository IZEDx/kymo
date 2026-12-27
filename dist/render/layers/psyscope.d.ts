import { type SubdivisionMode } from '../../core/beat-lock.js';
import { type ColorInput, type Palette, type ResolvedColor } from '../../core/paint.js';
/** Stereo source channel rendered by the `psyscope` layer: left-only, right-only or mono mix. */
export type PsyscopeChannel = 'left' | 'right' | 'mix';
/**
 * Rendering style for psyscope traces: `fill` and `smooth` are aliases that both draw the anti-aliased trace line plus
 * a 20% alpha fill between the centre and the trace (the distinct `smooth` value is kept for compatibility); `line`
 * draws only the line; `ghost` draws the line plus a 22% fill. With multiple channels enabled, overlapping trace
 * contributions are alpha-weighted per pixel.
 */
export type PsyscopeStyle = 'fill' | 'smooth' | 'line' | 'ghost';
/**
 * Input paint for the `psyscope` layer. Colors accept `ColorInput` and resolve to ramps; an optional `palette`
 * supplies role fallbacks (`left` ← `left`/`foreground`, `right` ← `right`/`accent`/`foreground`, `mix` ←
 * `mix`/`foreground`, `grid.color` ← `grid`/`foreground`, `subdivisions.color` ← `subdivision`/`grid`/`foreground`,
 * `centerLine.color` ← `baseline`/`foreground`), with explicit fields overriding palette roles.
 */
export type PsyscopePaint = {
    /** Trace style; defaults to `'fill'`. See {@link PsyscopeStyle}. */
    style: PsyscopeStyle;
    /**
     * Trace stroke thickness in CSS pixels, validated to `0.5..64` (default `2`). Half-width is clamped to at least
     * 0.75 px in vertical screen space and controls segment coverage anti-aliasing.
     */
    thickness: number;
    /**
     * Left-channel trace color/gradient, default `#5bcffa`; sampled by vertical position (`vUv.y`, bottom to top).
     * Palette fallback: `left`, then `foreground`.
     */
    left: ColorInput;
    /**
     * Right-channel trace color/gradient, default `#f5a9b8`; sampled by vertical position. Palette fallback: `right`,
     * then `accent`, then `foreground`.
     */
    right: ColorInput;
    /**
     * Mix-channel trace color/gradient, default `#7c8cf8`; sampled by vertical position and also used as the fallback
     * pixel color where no trace contributes alpha. Palette fallback: `mix`, then `foreground`.
     */
    mix: ColorInput;
    /** Optional semantic palette roles for traces, grid, subdivisions and center line. */
    palette?: Palette;
    /** Fixed beat-grid lines drawn only in beat-locked mode (not in the free-running seconds fallback). */
    grid: {
        /** Whether the beat grid and nested subdivision grid are drawn; defaults to `true`. */
        show: boolean;
        /**
         * Beat-line color or gradient sampled at position 0, default `#c7dbff` at 80% opacity; mixed at 50% alpha
         * overlay. Palette fallback: `grid`, then `foreground`.
         */
        color: ColorInput;
        /** Beat-line width in CSS pixels, validated to `0.5..16` (default `1.5`). */
        width: number;
    };
    /**
     * Fixed subdivision-grid lines (4 per beat for `16ths`, 3 per beat for `triplets`) drawn inside the beat grid
     * block: they are only visible in beat-locked mode while `grid.show` is true and the view subdivision is not
     * `off`, and have no separate show toggle.
     */
    subdivisions: {
        /**
         * Subdivision line color or gradient sampled at position 0, default `#c7dbff` at 40% opacity; mixed at 45%
         * alpha overlay. Palette fallback: `subdivision`, then `grid`, then `foreground`.
         */
        color: ColorInput;
        /** Subdivision line width in CSS pixels, validated to `0.5..16` (default `1`). */
        width: number;
    };
    /** Horizontal centre line at 50% of the layer height. */
    centerLine: {
        /** Whether the centre line is drawn; defaults to `true`. */
        show: boolean;
        /**
         * Centre line color or gradient sampled at position 0, default `#ffffff` at 35% opacity; drawn at half its
         * resolved alpha. Palette fallback: `baseline`, then `foreground`.
         */
        color: ColorInput;
    };
};
/**
 * Resolved paint for the `psyscope` layer: `left`, `right`, `mix`, `grid.color`, `subdivisions.color` and
 * `centerLine.color` are normalized {@link ResolvedColor} ramps with numeric hue/opacity leaves; `palette` is
 * consumed; widths and flags keep their validated values.
 */
export type ResolvedPsyscopePaint = {
    /** Validated trace style. */
    style: PsyscopeStyle;
    /** Validated trace thickness in CSS pixels (`0.5..64`). */
    thickness: number;
    /** Resolved left-channel ramp sampled by vertical position. */
    left: ResolvedColor;
    /** Resolved right-channel ramp sampled by vertical position. */
    right: ResolvedColor;
    /** Resolved mix-channel ramp sampled by vertical position. */
    mix: ResolvedColor;
    /** Resolved beat-grid configuration. */
    grid: {
        /** Whether the grid and subdivisions are drawn in beat-locked mode. */
        show: boolean;
        /** Resolved flat beat-grid ramp sampled at `t = 0`. */
        color: ResolvedColor;
        /** Beat-line width in CSS pixels. */
        width: number;
    };
    /** Resolved subdivision-grid configuration (visibility also requires `grid.show` and beat lock). */
    subdivisions: {
        /** Resolved flat subdivision-grid ramp sampled at `t = 0`. */
        color: ResolvedColor;
        /** Subdivision-line width in CSS pixels. */
        width: number;
    };
    /** Resolved centre-line configuration. */
    centerLine: {
        /** Whether the centre line is drawn. */
        show: boolean;
        /** Resolved flat centre-line ramp sampled at `t = 0`. */
        color: ResolvedColor;
    };
};
/** Validated parameters for the `psyscope` layer. */
export type PsyscopeParams = {
    /**
     * Trace display gain in `0..3` (default `1`). Multiplies channel samples in the shader, clamps them to `±1.4` and
     * maps them around the centre with a `0.44` vertical scale (a `±1` sample spans `±44%` of the layer height; the
     * `±1.4` clamp reaches `±61.6%`, where values can run past the layer edges and clip); reacts via `param:gain`.
     */
    gain: number;
};
/**
 * View options for the `psyscope` layer (no spectral view is allocated). Controls its beat-locked cycle, the
 * free-running fallback window, which stereo channels are overlaid, grid subdivisions and persistent overwrite.
 */
export type PsyscopeView = {
    /** Beat-locked cycle length in beats (default 1, so the kick starts at the left edge). Validated `0.25..8`. */
    beats: number;
    /** Free-running window in seconds, used when no BPM/pre-analysis is available or a cycle exceeds history. Validated `0.05..4`, default `0.5`. */
    seconds: number;
    /**
     * Channels to display, default `['left', 'right', 'mix']`. Validation keeps unique valid channel names in input
     * order and ignores invalid entries; an empty array draws no traces (grid/centre line can still render).
     */
    channels: PsyscopeChannel[];
    /**
     * Subdivision grid mode, default `'off'`: `off` is beat-only, `16ths` is 4 lines per beat, `triplets` is 3 per
     * beat. Drawn only in beat-locked mode when `paint.grid.show` is true.
     */
    subdivision: SubdivisionMode;
    /**
     * Keep the previous cycle's trace in the not-yet-overwritten region across natural beat-cycle boundaries (default
     * `true`). When `false`, the unswept tail is cleared each frame. Seeks, long forward jumps, BPM/offset/beats/
     * duration changes and beat/seconds mode switches always reset the persisted trace; pause freezes it.
     */
    persist: boolean;
};
/**
 * Built-in `psyscope` layer definition (cost `'low'`, anchors `center`/`fill`/`bottom`). Allocates no spectral
 * view; plans a beat-locked fixed-coordinate waveform sweep from pre-analysis BPM/offset using `planBeatLockUpdate`,
 * reads absolute cycle segments or a free-running seconds window from the analyzer waveform ring, freezes on pause,
 * resets on seeks/config changes and draws the three-channel traces with optional grid/subdivision/centre-line styles.
 * Owns `PsyscopeParams`, `PsyscopeView` and `PsyscopePaint`.
 */
export declare const psyscopeDefinition: import("../../index.js").LayerDefinition<PsyscopeParams, PsyscopePaint, PsyscopeView, ResolvedPsyscopePaint>;
