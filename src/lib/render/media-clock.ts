// Smooth playhead clock for HTML media elements. `HTMLMediaElement.currentTime` can advance in coarse,
// irregular steps (especially while playing), which makes a scrolling visualizer stall and jump even when the
// audio itself is steady. This clock extrapolates smoothly with wall time at the current playback rate, gently
// corrects small clock jitter when the media clock updates, and snaps on pauses, seeks, loops and rate changes.
// Pure TypeScript with injectable clock sources so it is deterministic in tests.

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

function defaultNowSeconds(): number {
	return typeof performance !== 'undefined' && typeof performance.now === 'function'
		? performance.now() / 1000
		: Date.now() / 1000;
}

/**
 * Stateful {@link PlaybackClock} for HTML media elements that hides coarse or irregular `currentTime` updates.
 * While playing it extrapolates the playhead with wall time at the current playback rate; when the media clock
 * reports a new position it absorbs small forward residual error exponentially over `correctionTau`, but snaps
 * immediately on backward jumps (loops/seeks), errors beyond `seekThreshold` (forward seeks), pauses, resumes and
 * playback-rate changes. Output is always finite and non-negative. Not thread-safe; call `time()` consistently once
 * per frame/analyzer pull.
 */
export class SmoothedPlaybackClock implements PlaybackClock {
	readonly #source: MediaClockSource;
	readonly #now: () => number;
	readonly #seekThreshold: number;
	readonly #correctionTau: number;

	#initialized = false;
	#playing = false;
	#rate = 1;
	#lastRaw = 0;
	#lastRawWall = 0;
	#anchorTime = 0;
	#anchorWall = 0;

	/**
	 * Construct a clock over `source` with optional wall clock and seek/correction tuning. Non-positive or non-finite
	 * options fall back to the documented defaults (`0.35` s seek threshold, `0.75` s correction time constant).
	 */
	constructor(source: MediaClockSource, options: SmoothedPlaybackClockOptions = {}) {
		this.#source = source;
		this.#now = options.now ?? defaultNowSeconds;
		this.#seekThreshold =
			typeof options.seekThreshold === 'number' &&
			Number.isFinite(options.seekThreshold) &&
			options.seekThreshold > 0
				? options.seekThreshold
				: 0.35;
		this.#correctionTau =
			typeof options.correctionTau === 'number' &&
			Number.isFinite(options.correctionTau) &&
			options.correctionTau > 0
				? options.correctionTau
				: 0.75;
	}

	/** Whether the underlying media source reports active playback (delegates to `source.playing()`). */
	playing(): boolean {
		return Boolean(this.#source.playing());
	}

	/**
	 * Return the smoothed playhead in seconds. First call seeds from the media position; while paused/seeking the raw
	 * position is authoritative; while playing it extrapolates from the last anchor at the playback rate and applies
	 * the seek/pause/rate-change snapping and jitter correction described on the class. Non-finite wall/source values
	 * fall back to the last anchor so the result stays finite and non-negative.
	 */
	time(): number {
		const rawNow = this.#now();
		const now = Number.isFinite(rawNow) ? rawNow : this.#anchorWall;
		const playing = this.playing();
		const rawRate = this.#source.playbackRate?.() ?? 1;
		const rate = Number.isFinite(rawRate) && rawRate >= 0 ? rawRate : 1;
		const rawValue = this.#source.time();
		const raw = Number.isFinite(rawValue) ? Math.max(0, rawValue) : Number.NaN;

		if (!this.#initialized) {
			const start = Number.isFinite(raw) ? raw : 0;
			this.#initialized = true;
			this.#playing = playing;
			this.#rate = rate;
			this.#lastRaw = start;
			this.#lastRawWall = now;
			this.#anchorTime = start;
			this.#anchorWall = now;
			return start;
		}

		if (!playing) {
			// Paused or seeking: the media clock is authoritative and must not be extrapolated.
			const pausedTime = Number.isFinite(raw) ? raw : this.#advance(now, this.#rate);
			this.#playing = false;
			this.#rate = rate;
			if (Number.isFinite(raw)) this.#lastRaw = raw;
			this.#anchorTime = pausedTime;
			this.#anchorWall = now;
			return pausedTime;
		}

		if (!Number.isFinite(raw)) {
			this.#playing = true;
			this.#anchorTime = this.#advance(now, this.#rate);
			this.#anchorWall = now;
			return this.#anchorTime;
		}

		if (!this.#playing) {
			// Resuming playback starts cleanly from the authoritative media position.
			this.#playing = true;
			this.#rate = rate;
			this.#lastRaw = raw;
			this.#lastRawWall = now;
			this.#anchorTime = raw;
			this.#anchorWall = now;
			return raw;
		}

		let predicted = this.#advance(now, this.#rate);
		if (Math.abs(rate - this.#rate) > 1e-9) {
			// Keep the current playhead continuous, then continue at the new rate.
			this.#anchorTime = predicted;
			this.#anchorWall = now;
			this.#rate = rate;
			predicted = this.#anchorTime;
		}

		if (Math.abs(raw - this.#lastRaw) > 1e-7) {
			const error = raw - predicted;
			const backward = raw < this.#lastRaw - 0.01;
			if (backward || Math.abs(error) > this.#seekThreshold) {
				// Seek or loop: snap to the media position immediately.
				this.#anchorTime = raw;
				this.#anchorWall = now;
				this.#lastRaw = raw;
				this.#lastRawWall = now;
				return raw;
			}
			// Normal quantized update: absorb the residual error smoothly over the correction time constant.
			const elapsed = Math.max(0, now - this.#lastRawWall);
			const alpha = 1 - Math.exp(-elapsed / this.#correctionTau);
			const corrected = Math.max(0, predicted + error * alpha);
			this.#anchorTime = corrected;
			this.#anchorWall = now;
			this.#lastRaw = raw;
			this.#lastRawWall = now;
			return corrected;
		}

		return Math.max(0, predicted);
	}

	#advance(now: number, rate: number): number {
		const elapsed = now - this.#anchorWall;
		if (!Number.isFinite(elapsed) || elapsed <= 0) return this.#anchorTime;
		return this.#anchorTime + elapsed * rate;
	}
}

/**
 * Convenience factory returning a new {@link SmoothedPlaybackClock} for `source` and `options`. Used as the default
 * playback clock by `createMediaAnalyzer` and freely injectable for tests or custom media transports.
 */
export function createSmoothedPlaybackClock(
	source: MediaClockSource,
	options: SmoothedPlaybackClockOptions = {}
): SmoothedPlaybackClock {
	return new SmoothedPlaybackClock(source, options);
}
