/** Maximum number of peak samples drawn by `WaveformSeeker`; longer inputs are bucketed. */
export declare const MAX_WAVEFORM_SAMPLES = 400;
/** Seconds moved by an arrow key in `WaveformSeeker`. */
export declare const KEY_SEEK_SECONDS = 5;
/** Seconds moved by a page key or a shifted arrow key in `WaveformSeeker`. */
export declare const PAGE_SEEK_SECONDS = 30;
/** Minimum interval between pointer-drag seek callbacks in milliseconds. */
export declare const DRAG_SEEK_INTERVAL_MS = 120;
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
