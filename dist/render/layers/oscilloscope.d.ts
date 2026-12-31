import { type ColorInput, type Palette, type ResolvedColor } from '../../core/paint.js';
import { type TriggerMode } from '../../core/trigger.js';
import type { WaveformChannel } from '../../core/waveform.js';
/**
 * Rendering style for the oscilloscope trace. All three styles trace a monotone cubic (Fritsch-Carlson) smooth
 * curve through the resampled waveform, preserving sample knots, peaks and valleys without overshoot: `fill` draws a
 * genuine solid fill between the zero line and the curve plus the trace line; `ghost` draws a 95% line with a faint
 * 25% fill; `line` renders only the anti-aliased trace line with no fill. Legacy `'smooth'` paint values validate as
 * `'line'`.
 */
export type OscilloscopeStyle = 'fill' | 'line' | 'ghost';
/**
 * Trigger slope mode for the oscilloscope: `'rising'` locks to upward crossings, `'falling'` to downward crossings,
 * and `'off'` bypasses trigger search and uses the free-running resampled snapshot.
 */
export type OscilloscopeTriggerDirection = TriggerMode;
/**
 * Input paint for the `oscilloscope` layer. Color fields accept `ColorInput` and resolve to ramps; an optional
 * `palette` supplies role fallbacks (`color` ← `foreground`, `zeroLine.color` ← `zero`/`foreground`), with explicit
 * fields overriding palette roles.
 */
export type OscilloscopePaint = {
    /** Trace rendering style; defaults to `'fill'`. See {@link OscilloscopeStyle} for exact alpha behavior. */
    style: OscilloscopeStyle;
    /**
     * Trace stroke thickness in CSS pixels, validated to `0.5..64` (default `2`). Half-width is clamped to at least
     * 0.75 px in screen-space vertical coordinates and drives segment coverage anti-aliasing.
     */
    thickness: number;
    /**
     * Trace color or gradient, default `#7c8cf8`. Sampled by vertical position (`vUv.y`, bottom to top across the
     * layer), so gradients shade the waveform vertically. Palette fallback: `foreground`.
     */
    color: ColorInput;
    /** Optional semantic palette roles: `foreground`, `zero`, and `zeroLine.color` fallback chain. */
    palette?: Palette;
    /** Horizontal zero-signal reference line drawn at the vertical centre of the layer. */
    zeroLine: {
        /** Whether the zero line is drawn; defaults to `true`. */
        show: boolean;
        /**
         * Zero line color or gradient sampled at position 0 (flat roles use the first stop), default `#ffffff` at 30%
         * opacity. Drawn as a thin centre line (about 0.75 CSS px half-height) at 50% of its resolved alpha. Palette
         * fallback: `zero`, then `foreground`.
         */
        color: ColorInput;
    };
};
/**
 * Resolved paint for the `oscilloscope` layer: `color` and `zeroLine.color` are normalized {@link ResolvedColor}
 * ramps with numeric hue/opacity leaves; `palette` is consumed. Non-color fields keep their validated values.
 */
export type ResolvedOscilloscopePaint = {
    /** Validated trace style. */
    style: OscilloscopeStyle;
    /** Validated trace thickness in CSS pixels (`0.5..64`). */
    thickness: number;
    /** Resolved trace ramp sampled by vertical position. */
    color: ResolvedColor;
    /** Resolved zero-line configuration. */
    zeroLine: {
        /** Whether the zero line is drawn. */
        show: boolean;
        /** Resolved flat zero-line ramp sampled at `t = 0`. */
        color: ResolvedColor;
    };
};
/**
 * Zero-crossing trigger settings for the oscilloscope's raw-sample trigger search (`triggerWindow`). Trigger
 * geometry is evaluated on raw native-rate samples in normalized signal units before display `gain` is applied;
 * `direction: 'off'` skips all of these fields and renders the free-running snapshot instead.
 */
export type OscilloscopeTriggerParams = {
    /** Trigger slope; `off` renders the free-running raw snapshot window. Defaults to `'rising'`. */
    direction: OscilloscopeTriggerDirection;
    /**
     * Horizontal trigger position in the view, `0` = left edge to `1` = right edge (validated `0..1`, default `0`).
     * Places the detected crossing at this fraction of the displayed window.
     */
    position: number;
    /**
     * Trigger level in normalized raw signal units, validated to `-1..1` (default `0`, i.e. zero crossings). The
     * searched sample must cross this value; display `gain` does not change the trigger threshold.
     */
    level: number;
    /**
     * Hysteresis band in raw signal units around `level`, validated to `0..0.5` (default `0.02`). A rising trigger
     * arms only after the signal has dropped to `level - hysteresis` (falling after reaching `level + hysteresis`),
     * rejecting chatter near the threshold; the trigger re-arms after each accepted crossing.
     */
    hysteresis: number;
    /**
     * Minimum peak deviation from `level` required in the searched buffer before a trigger is accepted, validated to
     * `0..1` (default `0.01`). Rejects silence and low-level noise; when it fails, the finite centred raw fallback is
     * used.
     */
    noiseGate: number;
};
/**
 * Validated parameters for the `oscilloscope` layer, which draws the live time-domain waveform around a zero line.
 * With triggering enabled it reads native-rate history from the analyzer's waveform ring, searches for a crossing
 * in the last `windowSeconds + 0.5` seconds, and resamples the selected window; with `trigger.direction: 'off'` it
 * uses the analyzer's resampled current snapshot.
 */
export type OscilloscopeParams = {
    /**
     * Display gain, validated to `0..3` (default `1`). Multiplies raw samples in the shader, clamps them to `±1.5` and
     * maps them around the centre with a `0.45` vertical scale (a `±1` sample spans `±45%` of the layer height; the
     * `±1.5` clamp reaches `±67.5%`, where values can run past the layer edges and clip); reacts via `param:gain`.
     */
    gain: number;
    /**
     * Raw time-domain display window in seconds, validated to `0.01..1` (default `0.1`). Used only in trigger modes
     * to size the captured window (`max(2, round(windowSeconds * sampleRate))` source samples) and the raw history
     * request (`windowSeconds + 0.5` s search room); ignored in `'off'` mode.
     */
    windowSeconds: number;
    /** Zero-crossing trigger configuration; see {@link OscilloscopeTriggerParams}. */
    trigger: OscilloscopeTriggerParams;
};
/**
 * View options for the `oscilloscope` layer. The oscilloscope allocates no spectral view; these values choose which
 * time-domain channel to read and how many sample points are resampled into the wave texture.
 */
export type OscilloscopeView = {
    /**
     * Time-domain channel read for the trace; one of `'mix'`, `'left'`, `'right'`, `'mid'` or `'side'`, default
     * `'mix'` (invalid values fall back to `'mix'`).
     */
    channel: WaveformChannel;
    /**
     * Number of resampled output points/vertices across the layer width, rounded and validated to `32..4096`;
     * defaults to `1024`. Higher values preserve more waveform detail at the cost of texture size.
     */
    points: number;
};
/**
 * Built-in `oscilloscope` layer definition (cost `'low'`, anchors `fill`/`bottom`/`center`). Allocates no spectral
 * view; renders a time-domain waveform either trigger-locked from raw history or free-running from the analyzer
 * snapshot, with a zero-line overlay. Owns `OscilloscopeParams`, `OscilloscopeView` and `OscilloscopePaint`.
 * `params` metadata lists the flat `gain` and `windowSeconds` controls; the nested `trigger` object is schema-owned
 * but cannot be represented by flat `LayerParamMeta`, so it is omitted from that metadata.
 */
export declare const oscilloscopeDefinition: import("../../index.js").LayerDefinition<OscilloscopeParams, OscilloscopePaint, OscilloscopeView, ResolvedOscilloscopePaint>;
