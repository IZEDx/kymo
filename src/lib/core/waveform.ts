import type { PreAnalysis } from '../analysis/index.js';

// Rolling time-domain ring buffer shared by Psyscope, spatial and generic waveform reads.
//
// A single AnalyserNode snapshot is capped at 32768 samples, which is shorter than one beat at slow tempos, so the
// analyzer appends new samples from successive snapshots into this ring. Layers read resampled windows; they never
// capture audio themselves.

/**
 * Channel selector for waveform reads: `mix` is the mono mix bus, `left`/`right` are the stereo channels (from split
 * nodes), and `mid`/`side` are derived from left/right as `(L + R) / 2` and `(L - R) / 2`.
 */
export type WaveformChannel = 'left' | 'right' | 'mix' | 'mid' | 'side';

/** Options for `Analyzer.waveformWindow` / `LayerFrame.waveformWindow`: beat-aligned, latest seconds, or explicit absolute segment. */
export type WaveformWindowOptions = {
	/** Requested beat count for a beat-aligned window; used only when positive and a positive BPM exists in pre-analysis, giving `seconds = beats * 60 / bpm` and `beatAligned: true`. Otherwise ignored in favour of `seconds`. */
	beats?: number;
	/** Window length in seconds when not beat-aligned. Default `0.5`; clamped to at least `0.01`, non-finite falls back to `0.5`. */
	seconds?: number;
	/** Phase shift as a fraction of the resolved window length: shifts the window end earlier behind the playhead by `phase * seconds`. Default `0`; non-finite falls back to `0` and values are not clamped. */
	phase?: number;
	/** Channel to read. Default `'mix'`. */
	channel?: WaveformChannel;
	/** Number of output samples to resample to; floored, minimum `2`, default `1024`. */
	points?: number;
	/** Optional per-layer pre-analysis override; defaults to the analyzer's pre-analysis. `null` disables beat alignment. */
	preAnalysis?: PreAnalysis | null;
	/** Explicit absolute playback start time in seconds; with `endTime`, reads that segment instead of the newest window (ignores `beats`/`seconds`/`phase`). */
	startTime?: number;
	/** Explicit absolute playback end time in seconds (used with `startTime`; clamped to at least `startTime`). */
	endTime?: number;
};

/** Options for `WaveformRing.readRange`: an age-based slice of history mapped onto output points. */
export type WaveformRangeOptions = {
	/** Age in seconds before the newest sample at the first output point. Default `0`; negative ages (future) read as zero. */
	startAge?: number;
	/** Age in seconds before the newest sample at the last output point. Default `0`; ages beyond filled history read as zero. */
	endAge?: number;
	/** Number of output points; floored, minimum `2`, default `1024`. */
	points?: number;
	/** Optional reusable output buffer; reused when its length equals `points`, otherwise replaced with a new array. */
	out?: Float32Array;
};

/** Options for `Analyzer.waveformSnapshot`: resampled latest analyzer snapshot. */
export type WaveformSnapshotOptions = {
	/** Channel to read; `mid`/`side` are derived from left/right when no direct snapshot exists. Default `'mix'`. */
	channel?: WaveformChannel;
	/** Output sample count; floored, minimum `2`, default `WAVEFORM_SAMPLES` (`1024`). */
	points?: number;
};

/** Result of `Analyzer.waveformSnapshot`. */
export type WaveformSnapshot = {
	/** Resampled time-domain snapshot of the current analyzer window, finite and clamped `-1..1`; reused buffer per channel/point count. */
	samples: Float32Array;
	/** Native sample rate of the analyzer tap in Hz. */
	sampleRate: number;
	/** Resolved channel that was read. */
	channel: WaveformChannel;
	/** Number of output samples; equals `samples.length`. */
	points: number;
};

/** Options for `Analyzer.waveformRaw`: newest native-rate raw samples. */
export type WaveformRawOptions = {
	/** Channel to read. Default `'mix'`. */
	channel?: WaveformChannel;
	/** Newest history to read at native sample rate. Default `0.5` seconds; clamped `0.001..10`. */
	seconds?: number;
};

/** Result of `Analyzer.waveformRaw`. */
export type WaveformRaw = {
	/** Native-rate time-domain samples, oldest to newest, finite and clamped to `[-1, 1]`. Reused per channel/length key. */
	samples: Float32Array;
	/** Native sample rate of the analyzer tap in Hz (fallback `48000`, minimum `1`). */
	sampleRate: number;
	/** Resolved channel that was read. */
	channel: WaveformChannel;
	/** Resolved duration of `samples` in seconds (`samples.length / sampleRate`, reflecting rounding and clamping of the request). */
	seconds: number;
};

/** Result of `Analyzer.waveformWindow`: a resampled ring-buffer window and its absolute time bounds. */
export type WaveformWindow = {
	/** Window samples (length equals requested/resolved `points`), oldest to newest, finite and clamped `-1..1`; newly allocated per call. */
	samples: Float32Array;
	/** Native ring sample rate in Hz. */
	sampleRate: number;
	/** Resolved window length in seconds (after fallback when no beat grid exists). */
	seconds: number;
	/** Absolute playback time in seconds of the first (oldest) output sample. */
	startTime: number;
	/** Absolute playback time in seconds of the last (newest) output sample; `startTime + seconds` for standard windows. */
	endTime: number;
	/** True when the window length came from the beat grid (`beats > 0` with a positive BPM). */
	beatAligned: boolean;
	/** Analyzer playhead at read time in seconds. */
	playhead: number;
	/** Ring-buffer history capacity in seconds; aligned cycles longer than this are not fully available. */
	historySeconds: number;
};

const CHANNEL_COUNT = 3; // mix, left, right

function channelMix(channel: WaveformChannel): ReadonlyArray<readonly [number, number]> {
	if (channel === 'left') return [[1, 1]];
	if (channel === 'right') return [[2, 1]];
	if (channel === 'mix') return [[0, 1]];
	if (channel === 'mid')
		return [
			[1, 0.5],
			[2, 0.5]
		];
	return [
		[1, 0.5],
		[2, -0.5]
	];
}

/**
 * Rolling time-domain ring buffer for three source channels (`mix`, `left`, `right`), shared by `Analyzer` and read
 * by layers for waveform snapshots/raw history/windows. Storing native-rate audio longer than one `AnalyserNode`
 * snapshot lets beat-locked windows read pre-roll. Every output sample is finite and clamped to `-1..1`.
 */
export class WaveformRing {
	/** Effective sample rate in Hz; finite positive input (fallback `48000`), clamped to at least `1`. */
	readonly sampleRate: number;
	/** Allocated capacity in samples per channel: `max(2048, ceil(sampleRate * max(0.5, seconds)))`; also bounds every read length. */
	readonly capacity: number;
	readonly #buffers: Float32Array[];
	#writeIndex = 0;
	#filled = 0;

	/**
	 * Allocate a ring for `seconds` of audio at `sampleRate`. `sampleRate` falls back to `48000` when non-finite and
	 * clamps to at least `1`; `seconds` defaults to `2.5` when non-finite and clamps to at least `0.5`; capacity is
	 * additionally floored at `2048` samples, so actual `historySeconds` can exceed the request at low rates.
	 */
	constructor(sampleRate: number, seconds: number) {
		this.sampleRate = Math.max(1, Number.isFinite(sampleRate) ? sampleRate : 48000);
		const safeSeconds = Number.isFinite(seconds) ? Math.max(0.5, seconds) : 2.5;
		this.capacity = Math.max(2048, Math.ceil(this.sampleRate * safeSeconds));
		this.#buffers = Array.from(
			{ length: CHANNEL_COUNT },
			() => new Float32Array(this.capacity)
		);
	}

	/** Number of valid samples currently stored per channel, from `0` up to `capacity`. */
	get filled(): number {
		return this.#filled;
	}

	/** Duration in seconds of the valid stored history (`filled / sampleRate`). */
	get latestTime(): number {
		return this.#filled / this.sampleRate;
	}

	/** Actual ring history capacity in seconds (may exceed the requested minimum at low sample rates). */
	get historySeconds(): number {
		return this.capacity / this.sampleRate;
	}

	/**
	 * Append the newest `count` samples from each channel snapshot (mix, left, right). `count` is floored and clamped
	 * to `0..capacity` (non-finite becomes `0`); samples are taken from the end of each source array, missing or
	 * non-finite values become `0`, and values are clamped `-1..1`. Wraps around the ring and increments `filled`.
	 */
	append(
		channels: readonly [ArrayLike<number>, ArrayLike<number>, ArrayLike<number>],
		count: number
	): void {
		const n = Math.max(
			0,
			Math.min(Math.floor(Number.isFinite(count) ? count : 0), this.capacity)
		);
		if (n === 0) return;
		for (let channel = 0; channel < CHANNEL_COUNT; channel += 1) {
			const source = channels[channel];
			const buffer = this.#buffers[channel];
			const offset = Math.max(0, source.length - n);
			for (let i = 0; i < n; i += 1) {
				const value = source[offset + i] ?? 0;
				buffer[(this.#writeIndex + i) % this.capacity] =
					typeof value === 'number' && Number.isFinite(value)
						? Math.min(1, Math.max(-1, value))
						: 0;
			}
		}
		this.#writeIndex = (this.#writeIndex + n) % this.capacity;
		this.#filled = Math.min(this.capacity, this.#filled + n);
	}

	/** Clear all channel buffers, reset the write index and set `filled` to `0`. */
	reset(): void {
		for (const buffer of this.#buffers) buffer.fill(0);
		this.#writeIndex = 0;
		this.#filled = 0;
	}

	#sample(channelIndex: number, ageSamples: number): number {
		if (!(ageSamples >= 0) || ageSamples >= this.#filled) return 0;
		const buffer = this.#buffers[channelIndex];
		const index = (this.#writeIndex - 1 - ageSamples + this.capacity * 4) % this.capacity;
		return buffer[index];
	}

	/**
	 * Read the newest `seconds` of one channel at native sample rate, without resampling. `seconds` clamps to at
	 * least `0.001` (non-finite defaults to `0.001`), length is `min(capacity, max(1, round(seconds * sampleRate)))`,
	 * and older unavailable history (before `filled` samples) reads as `0`. Returns samples oldest to newest, finite
	 * and clamped `-1..1`; reuses `target` when its length equals the resolved length. `mid`/`side` are derived from
	 * left/right.
	 */
	readRaw(channel: WaveformChannel, seconds: number, target?: Float32Array): Float32Array {
		const requested = Math.max(
			1,
			Math.round(
				Math.max(0.001, Math.max(0, Number.isFinite(seconds) ? seconds : 0.001)) *
					this.sampleRate
			)
		);
		const length = Math.min(this.capacity, requested);
		const out = target && target.length === length ? target : new Float32Array(length);
		const channelIndices = channelMix(channel);
		for (let i = 0; i < length; i += 1) {
			const age = length - 1 - i;
			let value = 0;
			for (const [channelIndex, weight] of channelIndices) {
				value += this.#sample(channelIndex, age) * weight;
			}
			out[i] = Number.isFinite(value) ? Math.min(1, Math.max(-1, value)) : 0;
		}
		return out;
	}

	/**
	 * Read the newest `seconds` of one channel, linearly interpolated to `points` samples. `points` is floored and
	 * clamped to at least `2` (non-finite defaults to `512`); `seconds` is clamped to at least `0.001` (non-finite
	 * reads as zeros). Returns a new array of length `points`, oldest to newest, zero-filled for unavailable history,
	 * finite and clamped `-1..1`.
	 */
	read(channel: WaveformChannel, seconds: number, points: number): Float32Array {
		const count = Math.max(2, Math.floor(Number.isFinite(points) ? points : 512));
		const out = new Float32Array(count);
		const length = Math.max(1, Math.round(Math.max(0.001, seconds) * this.sampleRate));
		const channelIndices = channelMix(channel);

		for (let i = 0; i < count; i += 1) {
			const position = (i / Math.max(1, count - 1)) * (length - 1);
			const age = length - 1 - position;
			const lowAge = Math.floor(age);
			const highAge = lowAge + 1;
			const frac = age - lowAge;
			let value = 0;
			for (const [channelIndex, weight] of channelIndices) {
				const a = this.#sample(channelIndex, lowAge);
				const b = this.#sample(channelIndex, highAge);
				value += (a + (b - a) * frac) * weight;
			}
			out[i] = Number.isFinite(value) ? Math.min(1, Math.max(-1, value)) : 0;
		}
		return out;
	}

	/**
	 * Read a resampled range defined by ages before the newest sample. `startAge` maps to the first output point and
	 * `endAge` to the last, linearly interpolated in age (they may be equal, reversed or negative; non-finite falls
	 * back to `0`); ages before `0` (future) or at/beyond `filled` (missing history) read as zero. `points` defaults
	 * to `1024` (floored, minimum `2`), output is finite and clamped `-1..1`, and `out` is reused when its length
	 * equals `points`.
	 */
	readRange(channel: WaveformChannel, options: WaveformRangeOptions = {}): Float32Array {
		const count = Math.max(
			2,
			Math.floor(
				options.points !== undefined && Number.isFinite(options.points)
					? options.points
					: 1024
			)
		);
		const out =
			options.out && options.out.length === count ? options.out : new Float32Array(count);
		const channelIndices = channelMix(channel);
		const startAge =
			(options.startAge !== undefined && Number.isFinite(options.startAge)
				? options.startAge
				: 0) * this.sampleRate;
		const endAge =
			(options.endAge !== undefined && Number.isFinite(options.endAge) ? options.endAge : 0) *
			this.sampleRate;
		const span = endAge - startAge;
		const denominator = Math.max(1, count - 1);

		for (let i = 0; i < count; i += 1) {
			const age = startAge + span * (i / denominator);
			if (!(age >= 0)) {
				out[i] = 0;
				continue;
			}
			const lowAge = Math.floor(age);
			const highAge = lowAge + 1;
			const frac = age - lowAge;
			let value = 0;
			for (const [channelIndex, weight] of channelIndices) {
				const a = this.#sample(channelIndex, lowAge);
				const b = this.#sample(channelIndex, highAge);
				value += (a + (b - a) * frac) * weight;
			}
			out[i] = Number.isFinite(value) ? Math.min(1, Math.max(-1, value)) : 0;
		}
		return out;
	}
}
