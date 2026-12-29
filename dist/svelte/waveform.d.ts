import { type ColorInput } from '../core/paint.js';
import type { WaveformBufferedMode, WaveformSeekerPaint } from './types.js';
/** Maximum number of peak samples drawn by `WaveformSeeker`; longer inputs are bucketed. */
export declare const MAX_WAVEFORM_SAMPLES = 400;
/** Default number of sampled stops used to approximate a Kymo gradient in SVG/CSS; clamped to `2..64`. */
export declare const WAVEFORM_GRADIENT_STEPS = 16;
/** Seconds moved by an arrow key in `WaveformSeeker`. */
export declare const KEY_SEEK_SECONDS = 5;
/** Seconds moved by a page key or a shifted arrow key in `WaveformSeeker`. */
export declare const PAGE_SEEK_SECONDS = 30;
/** Minimum interval between pointer-drag seek callbacks in milliseconds. */
export declare const DRAG_SEEK_INTERVAL_MS = 120;
/** Default amount (`0..1`) the buffered waveform tier is lightened toward white from its source paint. */
export declare const WAVEFORM_BUFFERED_LIGHTEN = 0.14;
/** Minimum opacity (`0..1`) applied to the buffered waveform tier so it stays slightly brighter than the muted remainder. */
export declare const WAVEFORM_BUFFERED_MIN_OPACITY = 0.56;
/**
 * Normalize a peak amplitude list for drawing: non-finite values become `0`, values are converted to magnitudes
 * clamped to `0..1`, and lists longer than `max` are reduced by taking the loudest value in each bucket.
 */
export declare function normalizeWaveformPeaks(peaks: readonly number[] | null | undefined, max?: number): number[] | null;
/**
 * Build a closed, mirrored SVG waveform path in a `0 0 100 100` view box from normalized peak samples. Silent
 * buckets keep a small hairline instead of collapsing to zero height.
 */
export declare function buildWaveformPath(samples: readonly number[] | null | undefined): string;
/** Convert a pointer X coordinate to a `0..1` fraction inside a horizontal rectangle, clamped at both ends. */
export declare function fractionAtClientX(clientX: number, rect: {
    left: number;
    width: number;
}): number;
/** Convert a playback time in seconds to a `0..1` fraction of `duration`, clamped at both ends. */
export declare function fractionAtTime(position: number, duration: number): number;
/** Convert a `0..1` fraction of `duration` in seconds to a time, clamped to `0..duration`. */
export declare function timeAtFraction(fraction: number, duration: number): number;
/**
 * Resolve a keyboard key press to an absolute seek time in seconds, or `null` when the key is not handled by the
 * waveform slider. Arrow keys move by `KEY_SEEK_SECONDS` (or `PAGE_SEEK_SECONDS` with Shift); Page Up/Down move by
 * `PAGE_SEEK_SECONDS`; Home and End jump to the start and end.
 */
export declare function seekTargetForKey(key: string, position: number, duration: number, shiftKey?: boolean): number | null;
/** Whether enough time has passed since the previous drag seek callback. */
export declare function isSeekDue(lastSeekAt: number, now: number, interval?: number): boolean;
/** Format a time in seconds as `m:ss`, or `h:mm:ss` past an hour. Invalid or negative values return an empty string. */
export declare function formatWaveformTime(seconds: number): string;
/** Paintable regions of `WaveformSeeker`. */
export type WaveformPaintRole = 'wave' | 'played' | 'buffered' | 'track';
/** Whether `value` is one of the supported `WaveformSeeker` buffered display modes. */
export declare function isWaveformBufferedMode(value: unknown): value is WaveformBufferedMode;
/** Resolve a buffered mode input to a supported mode, falling back to the `'waveform'` default. */
export declare function resolveWaveformBufferedMode(value: unknown): WaveformBufferedMode;
/** One clipped fraction range of the waveform used by `'waveform'` buffered rendering. */
export type WaveformBufferedSegment = {
    /** Start fraction (`0..1`) along the waveform. */
    start: number;
    /** Non-zero width fraction of the segment. */
    width: number;
};
/**
 * Resolve the buffered-but-not-yet-played waveform segment in `'waveform'` mode. Returns `null` when the buffered
 * fraction does not extend past the played fraction (including `0`), so played content is never duplicated or
 * darkened and the played tier stays on top.
 */
export declare function resolveWaveformBufferedSegment(activeFraction: number, bufferedFraction: number): WaveformBufferedSegment | null;
/** Resolved rendering details for one `bufferedMode` and the current played/buffered fractions. */
export type WaveformBufferedPresentation = {
    /** Normalized mode (`'waveform'` when the input is omitted or invalid). */
    mode: WaveformBufferedMode;
    /** Clamped buffered fraction (`0..1`). */
    fraction: number;
    /** Fraction at which to draw the `'line'` edge indicator, or `null` when no line is shown. */
    lineFraction: number | null;
    /** Width fraction of the `'region'` band, or `null` when no region is shown. */
    regionFraction: number | null;
    /** Clip segment of the bright `'waveform'` tier, or `null` when there is no buffered space past played. */
    waveSegment: WaveformBufferedSegment | null;
};
/**
 * Resolve how the buffered zone should render for a mode and the current fractions. `'line'` shows a thin marker
 * at the buffered position (including the right edge at `1`), `'region'` shows the band up to buffered, `'waveform'`
 * shows the clipped bright waveform segment beyond played, and `'none'` or `buffered <= 0` shows nothing.
 */
export declare function resolveWaveformBufferedPresentation(mode: WaveformBufferedMode | null | undefined, activeFraction: number, bufferedFraction: number): WaveformBufferedPresentation;
/** One sampled stop of a resolved waveform paint ramp. */
export type WaveformGradientStop = {
    /** Position along the ramp from `0` (left) to `1` (right). */
    offset: number;
    /** Lowercase `#rrggbb` sample color. */
    color: string;
    /** Sample opacity `0..1` (includes ramp and stop opacity/alpha). */
    opacity: number;
};
/**
 * Resolved paint for one `WaveformSeeker` region: sampled stops from `resolveColor`/`sampleColor`, a flat CSS color
 * for solid ramps, and a CSS `linear-gradient(90deg, ...)` expression for bars/background regions.
 */
export type ResolvedWaveformPaint = {
    /** True when the ramp has multiple stops and should be drawn as a gradient. */
    gradient: boolean;
    /** Sampled stops in ascending offset order; one stop for solid colors, `steps` samples for gradients. */
    stops: readonly WaveformGradientStop[];
    /** CSS `rgba(...)` color for solid ramps; for gradients this is the sample at offset `0`. */
    css: string;
    /** CSS `background` value: a `linear-gradient(90deg, ...)` for gradients or `rgba(...)` for solid ramps. */
    background: string;
    /** Resolved ramp cache key from `resolveColor`. */
    key: string;
};
/**
 * Select the `ColorInput` for one `WaveformSeeker` paint region. A color-shaped `explicit` override (for example
 * the top-level `playedGradient` prop) wins first, then explicit `paint[role]` values when color-shaped
 * (`isColorValue`); otherwise matching `palette` roles supply the fallback (`played`: `played`, `foreground`,
 * `accent`; `track`: `track`, `background`; `wave`: `wave`; `buffered`: `buffered`). Returns `undefined` when none
 * is present so the component keeps its `--kymo-waveform-*` CSS custom property default.
 */
export declare function resolveWaveformPaintInput(paint: WaveformSeekerPaint | null | undefined, role: WaveformPaintRole, explicit?: ColorInput | undefined): ColorInput | undefined;
/**
 * Resolve a `ColorInput` paint value through the core OKLCh ramp into stops and CSS strings. Solid inputs
 * (strings, `Color`, single-stop or non-gradient ramps) produce one stop and a flat `rgba(...)` color; gradients
 * are sampled at `steps` evenly spaced positions (`WAVEFORM_GRADIENT_STEPS` by default, clamped to `2..64`) so SVG
 * and CSS render the OKLCh-interpolated ramp (including `hue`, stop opacity and overall opacity) instead of relying
 * on browser sRGB gradient interpolation.
 */
export declare function resolveWaveformPaint(input: ColorInput, steps?: number): ResolvedWaveformPaint;
/**
 * Derive a brighter waveform paint for the buffered-but-not-yet-played tier from a resolved paint role (normally
 * `paint.buffered`/palette `buffered`, falling back to `paint.wave`). Stops are lightened toward white by `lighten`
 * (default `WAVEFORM_BUFFERED_LIGHTEN`) and opacity is raised to at least `minOpacity` (default
 * `WAVEFORM_BUFFERED_MIN_OPACITY`), preserving solid/gradient shape, offsets and gradient background string.
 */
export declare function brightenWaveformPaint(input: ResolvedWaveformPaint, options?: {
    lighten?: number;
    minOpacity?: number;
}): ResolvedWaveformPaint;
