import { isColorValue, paletteColor, parseHex, resolveColor, sampleColor, toHex } from '../core/paint.js';
/** Maximum number of peak samples drawn by `WaveformSeeker`; longer inputs are bucketed. */
export const MAX_WAVEFORM_SAMPLES = 400;
/** Default number of sampled stops used to approximate a Kymo gradient in SVG/CSS; clamped to `2..64`. */
export const WAVEFORM_GRADIENT_STEPS = 16;
/** Seconds moved by an arrow key in `WaveformSeeker`. */
export const KEY_SEEK_SECONDS = 5;
/** Seconds moved by a page key or a shifted arrow key in `WaveformSeeker`. */
export const PAGE_SEEK_SECONDS = 30;
/** Minimum interval between pointer-drag seek callbacks in milliseconds. */
export const DRAG_SEEK_INTERVAL_MS = 120;
/** Default amount (`0..1`) the buffered waveform tier is lightened toward white from its source paint. */
export const WAVEFORM_BUFFERED_LIGHTEN = 0.14;
/** Minimum opacity (`0..1`) applied to the buffered waveform tier so it stays slightly brighter than the muted remainder. */
export const WAVEFORM_BUFFERED_MIN_OPACITY = 0.56;
const PATH_WIDTH = 100;
const PATH_HEIGHT = 100;
const MIN_HALF_HEIGHT = 0.6;
function clampAmplitude(value) {
    if (!Number.isFinite(value))
        return 0;
    return Math.min(1, Math.abs(value));
}
function clampFraction(value) {
    if (!Number.isFinite(value))
        return 0;
    return Math.min(1, Math.max(0, value));
}
/**
 * Normalize a peak amplitude list for drawing: non-finite values become `0`, values are converted to magnitudes
 * clamped to `0..1`, and lists longer than `max` are reduced by taking the loudest value in each bucket.
 */
export function normalizeWaveformPeaks(peaks, max = MAX_WAVEFORM_SAMPLES) {
    if (!peaks || peaks.length === 0)
        return null;
    const limit = Number.isFinite(max) ? Math.max(1, Math.floor(max)) : MAX_WAVEFORM_SAMPLES;
    if (peaks.length <= limit)
        return Array.from(peaks, clampAmplitude);
    const sampled = [];
    const bucketSize = peaks.length / limit;
    for (let bucket = 0; bucket < limit; bucket += 1) {
        const start = Math.floor(bucket * bucketSize);
        const end = Math.min(peaks.length, Math.max(start + 1, Math.floor((bucket + 1) * bucketSize)));
        let loudest = 0;
        for (let index = start; index < end; index += 1) {
            const value = clampAmplitude(peaks[index] ?? 0);
            if (value > loudest)
                loudest = value;
        }
        sampled.push(loudest);
    }
    return sampled;
}
/**
 * Build a closed, mirrored SVG waveform path in a `0 0 100 100` view box from normalized peak samples. Silent
 * buckets keep a small hairline instead of collapsing to zero height.
 */
export function buildWaveformPath(samples) {
    if (!samples || samples.length === 0)
        return '';
    const step = PATH_WIDTH / samples.length;
    const top = [];
    const bottom = [];
    for (let index = 0; index < samples.length; index += 1) {
        const x = ((index + 0.5) * step).toFixed(2);
        const amplitude = clampAmplitude(samples[index] ?? 0);
        const half = Math.max(MIN_HALF_HEIGHT, amplitude * (PATH_HEIGHT / 2 - 2));
        top.push(`${x} ${(PATH_HEIGHT / 2 - half).toFixed(2)}`);
        bottom.unshift(`${x} ${(PATH_HEIGHT / 2 + half).toFixed(2)}`);
    }
    return `M ${top.join(' L ')} L ${bottom.join(' L ')} Z`;
}
/** Convert a pointer X coordinate to a `0..1` fraction inside a horizontal rectangle, clamped at both ends. */
export function fractionAtClientX(clientX, rect) {
    if (!Number.isFinite(clientX) || !Number.isFinite(rect.left) || !Number.isFinite(rect.width)) {
        return 0;
    }
    if (rect.width <= 0)
        return 0;
    return clampFraction((clientX - rect.left) / rect.width);
}
/** Convert a playback time in seconds to a `0..1` fraction of `duration`, clamped at both ends. */
export function fractionAtTime(position, duration) {
    if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(position))
        return 0;
    return clampFraction(position / duration);
}
/** Convert a `0..1` fraction of `duration` in seconds to a time, clamped to `0..duration`. */
export function timeAtFraction(fraction, duration) {
    if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(fraction))
        return 0;
    return clampFraction(fraction) * duration;
}
/**
 * Resolve a keyboard key press to an absolute seek time in seconds, or `null` when the key is not handled by the
 * waveform slider. Arrow keys move by `KEY_SEEK_SECONDS` (or `PAGE_SEEK_SECONDS` with Shift); Page Up/Down move by
 * `PAGE_SEEK_SECONDS`; Home and End jump to the start and end.
 */
export function seekTargetForKey(key, position, duration, shiftKey = false) {
    if (!Number.isFinite(duration) || duration <= 0)
        return null;
    const current = Number.isFinite(position) ? Math.min(duration, Math.max(0, position)) : 0;
    const arrowStep = shiftKey ? PAGE_SEEK_SECONDS : KEY_SEEK_SECONDS;
    switch (key) {
        case 'ArrowLeft':
        case 'ArrowDown':
            return Math.max(0, current - arrowStep);
        case 'ArrowRight':
        case 'ArrowUp':
            return Math.min(duration, current + arrowStep);
        case 'PageDown':
            return Math.max(0, current - PAGE_SEEK_SECONDS);
        case 'PageUp':
            return Math.min(duration, current + PAGE_SEEK_SECONDS);
        case 'Home':
            return 0;
        case 'End':
            return duration;
        default:
            return null;
    }
}
/** Whether enough time has passed since the previous drag seek callback. */
export function isSeekDue(lastSeekAt, now, interval = DRAG_SEEK_INTERVAL_MS) {
    if (!Number.isFinite(lastSeekAt) || !Number.isFinite(now))
        return true;
    return now - lastSeekAt >= Math.max(0, interval);
}
/** Format a time in seconds as `m:ss`, or `h:mm:ss` past an hour. Invalid or negative values return an empty string. */
export function formatWaveformTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0)
        return '';
    const whole = Math.round(seconds);
    const remainder = whole % 60;
    const minutes = Math.floor(whole / 60);
    if (minutes < 60)
        return `${minutes}:${String(remainder).padStart(2, '0')}`;
    const hours = Math.floor(minutes / 60);
    return `${hours}:${String(minutes % 60).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
}
/** Whether `value` is one of the supported `WaveformSeeker` buffered display modes. */
export function isWaveformBufferedMode(value) {
    return value === 'none' || value === 'line' || value === 'region' || value === 'waveform';
}
/** Resolve a buffered mode input to a supported mode, falling back to the `'waveform'` default. */
export function resolveWaveformBufferedMode(value) {
    return isWaveformBufferedMode(value) ? value : 'waveform';
}
/**
 * Resolve the buffered-but-not-yet-played waveform segment in `'waveform'` mode. Returns `null` when the buffered
 * fraction does not extend past the played fraction (including `0`), so played content is never duplicated or
 * darkened and the played tier stays on top.
 */
export function resolveWaveformBufferedSegment(activeFraction, bufferedFraction) {
    const active = clampFraction(activeFraction);
    const buffered = clampFraction(bufferedFraction);
    if (buffered <= active)
        return null;
    return { start: active, width: buffered - active };
}
/**
 * Resolve how the buffered zone should render for a mode and the current fractions. `'line'` shows a thin marker
 * at the buffered position (including the right edge at `1`), `'region'` shows the band up to buffered, `'waveform'`
 * shows the clipped bright waveform segment beyond played, and `'none'` or `buffered <= 0` shows nothing.
 */
export function resolveWaveformBufferedPresentation(mode, activeFraction, bufferedFraction) {
    const normalized = resolveWaveformBufferedMode(mode);
    const fraction = clampFraction(bufferedFraction);
    const active = clampFraction(activeFraction);
    const hidden = {
        mode: normalized,
        fraction,
        lineFraction: null,
        regionFraction: null,
        waveSegment: null
    };
    if (normalized === 'none' || fraction <= 0)
        return hidden;
    if (normalized === 'line')
        return { ...hidden, lineFraction: fraction };
    if (normalized === 'region')
        return { ...hidden, regionFraction: fraction };
    return { ...hidden, waveSegment: resolveWaveformBufferedSegment(active, fraction) };
}
const WAVEFORM_PAINT_ROLE_FALLBACKS = {
    wave: ['wave'],
    played: ['played', 'foreground', 'accent'],
    buffered: ['buffered'],
    track: ['track', 'background']
};
function clampAlpha(value) {
    return Math.min(1, Math.max(0, Number.isFinite(value) ? value : 1));
}
function cssFromRgba([r, g, b, a]) {
    const channel = (value) => Math.round(Math.min(1, Math.max(0, value)) * 255);
    return `rgba(${channel(r)}, ${channel(g)}, ${channel(b)}, ${clampAlpha(a).toFixed(3)})`;
}
function stopFromRgba(offset, rgba) {
    const rgb = [rgba[0], rgba[1], rgba[2]];
    return {
        offset,
        color: toHex(rgb),
        opacity: Math.round(clampAlpha(rgba[3]) * 1000) / 1000
    };
}
function clampGradientSteps(steps) {
    if (!Number.isFinite(steps))
        return WAVEFORM_GRADIENT_STEPS;
    return Math.min(64, Math.max(2, Math.floor(steps)));
}
/**
 * Select the `ColorInput` for one `WaveformSeeker` paint region. A color-shaped `explicit` override (for example
 * the top-level `playedGradient` prop) wins first, then explicit `paint[role]` values when color-shaped
 * (`isColorValue`); otherwise matching `palette` roles supply the fallback (`played`: `played`, `foreground`,
 * `accent`; `track`: `track`, `background`; `wave`: `wave`; `buffered`: `buffered`). Returns `undefined` when none
 * is present so the component keeps its `--kymo-waveform-*` CSS custom property default.
 */
export function resolveWaveformPaintInput(paint, role, explicit = undefined) {
    if (explicit !== undefined && isColorValue(explicit))
        return explicit;
    if (!paint)
        return undefined;
    const field = paint[role];
    if (field !== undefined && isColorValue(field))
        return field;
    if (!paint.palette)
        return undefined;
    for (const paletteRole of WAVEFORM_PAINT_ROLE_FALLBACKS[role]) {
        const value = paletteColor(paint.palette, paletteRole);
        if (value !== undefined)
            return value;
    }
    return undefined;
}
/**
 * Resolve a `ColorInput` paint value through the core OKLCh ramp into stops and CSS strings. Solid inputs
 * (strings, `Color`, single-stop or non-gradient ramps) produce one stop and a flat `rgba(...)` color; gradients
 * are sampled at `steps` evenly spaced positions (`WAVEFORM_GRADIENT_STEPS` by default, clamped to `2..64`) so SVG
 * and CSS render the OKLCh-interpolated ramp (including `hue`, stop opacity and overall opacity) instead of relying
 * on browser sRGB gradient interpolation.
 */
export function resolveWaveformPaint(input, steps = WAVEFORM_GRADIENT_STEPS) {
    const ramp = resolveColor(input);
    const solid = ramp.stops.length <= 1 || !ramp.gradient;
    if (solid) {
        const rgba = sampleColor(ramp, 0);
        const css = cssFromRgba(rgba);
        return {
            gradient: false,
            stops: [stopFromRgba(0, rgba)],
            css,
            background: css,
            key: ramp.key
        };
    }
    const count = clampGradientSteps(steps);
    const stops = [];
    const parts = [];
    for (let index = 0; index < count; index += 1) {
        const offset = index / (count - 1);
        const rgba = sampleColor(ramp, offset);
        stops.push(stopFromRgba(offset, rgba));
        parts.push(`${cssFromRgba(rgba)} ${(offset * 100).toFixed(2)}%`);
    }
    return {
        gradient: true,
        stops,
        css: cssFromRgba(sampleColor(ramp, 0)),
        background: `linear-gradient(90deg, ${parts.join(', ')})`,
        key: ramp.key
    };
}
/**
 * Derive a brighter waveform paint for the buffered-but-not-yet-played tier from a resolved paint role (normally
 * `paint.buffered`/palette `buffered`, falling back to `paint.wave`). Stops are lightened toward white by `lighten`
 * (default `WAVEFORM_BUFFERED_LIGHTEN`) and opacity is raised to at least `minOpacity` (default
 * `WAVEFORM_BUFFERED_MIN_OPACITY`), preserving solid/gradient shape, offsets and gradient background string.
 */
export function brightenWaveformPaint(input, options = {}) {
    const lighten = clampFraction(options.lighten ?? WAVEFORM_BUFFERED_LIGHTEN);
    const minOpacity = clampFraction(options.minOpacity ?? WAVEFORM_BUFFERED_MIN_OPACITY);
    const sourceStops = input.stops.length > 0 ? input.stops : [{ offset: 0, color: '#7c8cf8', opacity: 1 }];
    const stops = sourceStops.map((stop) => {
        const rgb = parseHex(stop.color) ?? [0, 0, 0];
        const brightened = [
            rgb[0] + (1 - rgb[0]) * lighten,
            rgb[1] + (1 - rgb[1]) * lighten,
            rgb[2] + (1 - rgb[2]) * lighten
        ];
        return {
            offset: stop.offset,
            color: toHex(brightened),
            opacity: Math.round(Math.max(clampAlpha(stop.opacity), minOpacity) * 1000) / 1000
        };
    });
    const rgbaFromStop = (stop) => {
        const rgb = parseHex(stop.color) ?? [0, 0, 0];
        return [rgb[0], rgb[1], rgb[2], clampAlpha(stop.opacity)];
    };
    const first = stops[0];
    const gradient = input.gradient && stops.length > 1;
    if (!gradient) {
        const css = cssFromRgba(rgbaFromStop(first));
        return {
            gradient: false,
            stops: [first],
            css,
            background: css,
            key: `${input.key}:buffered`
        };
    }
    const parts = stops.map((stop) => `${cssFromRgba(rgbaFromStop(stop))} ${(stop.offset * 100).toFixed(2)}%`);
    return {
        gradient: true,
        stops,
        css: cssFromRgba(rgbaFromStop(first)),
        background: `linear-gradient(90deg, ${parts.join(', ')})`,
        key: `${input.key}:buffered`
    };
}
