import type { PlaybackClock } from '../core/analyzer.js';
/**
 * Injectable media playback state read by {@link SmoothedPlaybackClock}. Values are sampled on every `time()` call;
 * `time()` is the coarse media position in seconds (clamped to non-negative), `playing()` should be true only while
 * playback is advancing (not paused, ended or seeking), and `playbackRate()` is the rate multiplier (default 1 when
 * omitted).
 */
export type MediaClockSource = {
    /** Current media position in seconds, typically `HTMLMediaElement.currentTime`. Non-finite values are tolerated. */
    time(): number;
    /** True while playback advances; false while paused, ended or seeking makes the raw time authoritative. */
    playing(): boolean;
    /** Optional playback rate multiplier (`1` = normal speed, `0` freezes extrapolation); defaults to `1`. */
    playbackRate?(): number;
};
/** Options for {@link SmoothedPlaybackClock}; durations are in seconds and invalid or non-positive values fall back. */
export type SmoothedPlaybackClockOptions = {
    /** Wall-clock seconds; defaults to performance.now()/1000 (or Date.now()/1000). */
    now?: () => number;
    /**
     * Prediction error above this many seconds is treated as a seek rather than clock jitter and snaps to the media
     * position. Must be positive; defaults to `0.35` seconds.
     */
    seekThreshold?: number;
    /**
     * Exponential time constant in seconds for absorbing small media-clock correction errors after each raw clock
     * update (`1 - exp(-elapsed / tau)` weight). Must be positive; defaults to `0.75` seconds.
     */
    correctionTau?: number;
};
/**
 * Stateful {@link PlaybackClock} for HTML media elements that hides coarse or irregular `currentTime` updates.
 * While playing it extrapolates the playhead with wall time at the current playback rate; when the media clock
 * reports a new position it absorbs small forward residual error exponentially over `correctionTau`, but snaps
 * immediately on backward jumps (loops/seeks), errors beyond `seekThreshold` (forward seeks), pauses, resumes and
 * playback-rate changes. Output is always finite and non-negative. Not thread-safe; call `time()` consistently once
 * per frame/analyzer pull.
 */
export declare class SmoothedPlaybackClock implements PlaybackClock {
    #private;
    /**
     * Construct a clock over `source` with optional wall clock and seek/correction tuning. Non-positive or non-finite
     * options fall back to the documented defaults (`0.35` s seek threshold, `0.75` s correction time constant).
     */
    constructor(source: MediaClockSource, options?: SmoothedPlaybackClockOptions);
    /** Whether the underlying media source reports active playback (delegates to `source.playing()`). */
    playing(): boolean;
    /**
     * Return the smoothed playhead in seconds. First call seeds from the media position; while paused/seeking the raw
     * position is authoritative; while playing it extrapolates from the last anchor at the playback rate and applies
     * the seek/pause/rate-change snapping and jitter correction described on the class. Non-finite wall/source values
     * fall back to the last anchor so the result stays finite and non-negative.
     */
    time(): number;
}
/**
 * Convenience factory returning a new {@link SmoothedPlaybackClock} for `source` and `options`. Used as the default
 * playback clock by `createMediaAnalyzer` and freely injectable for tests or custom media transports.
 */
export declare function createSmoothedPlaybackClock(source: MediaClockSource, options?: SmoothedPlaybackClockOptions): SmoothedPlaybackClock;
