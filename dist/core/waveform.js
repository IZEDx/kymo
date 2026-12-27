const CHANNEL_COUNT = 3; // mix, left, right
function channelMix(channel) {
    if (channel === 'left')
        return [[1, 1]];
    if (channel === 'right')
        return [[2, 1]];
    if (channel === 'mix')
        return [[0, 1]];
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
    sampleRate;
    /** Allocated capacity in samples per channel: `max(2048, ceil(sampleRate * max(0.5, seconds)))`; also bounds every read length. */
    capacity;
    #buffers;
    #writeIndex = 0;
    #filled = 0;
    /**
     * Allocate a ring for `seconds` of audio at `sampleRate`. `sampleRate` falls back to `48000` when non-finite and
     * clamps to at least `1`; `seconds` defaults to `2.5` when non-finite and clamps to at least `0.5`; capacity is
     * additionally floored at `2048` samples, so actual `historySeconds` can exceed the request at low rates.
     */
    constructor(sampleRate, seconds) {
        this.sampleRate = Math.max(1, Number.isFinite(sampleRate) ? sampleRate : 48000);
        const safeSeconds = Number.isFinite(seconds) ? Math.max(0.5, seconds) : 2.5;
        this.capacity = Math.max(2048, Math.ceil(this.sampleRate * safeSeconds));
        this.#buffers = Array.from({ length: CHANNEL_COUNT }, () => new Float32Array(this.capacity));
    }
    /** Number of valid samples currently stored per channel, from `0` up to `capacity`. */
    get filled() {
        return this.#filled;
    }
    /** Duration in seconds of the valid stored history (`filled / sampleRate`). */
    get latestTime() {
        return this.#filled / this.sampleRate;
    }
    /** Actual ring history capacity in seconds (may exceed the requested minimum at low sample rates). */
    get historySeconds() {
        return this.capacity / this.sampleRate;
    }
    /**
     * Append the newest `count` samples from each channel snapshot (mix, left, right). `count` is floored and clamped
     * to `0..capacity` (non-finite becomes `0`); samples are taken from the end of each source array, missing or
     * non-finite values become `0`, and values are clamped `-1..1`. Wraps around the ring and increments `filled`.
     */
    append(channels, count) {
        const n = Math.max(0, Math.min(Math.floor(Number.isFinite(count) ? count : 0), this.capacity));
        if (n === 0)
            return;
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
    reset() {
        for (const buffer of this.#buffers)
            buffer.fill(0);
        this.#writeIndex = 0;
        this.#filled = 0;
    }
    #sample(channelIndex, ageSamples) {
        if (!(ageSamples >= 0) || ageSamples >= this.#filled)
            return 0;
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
    readRaw(channel, seconds, target) {
        const requested = Math.max(1, Math.round(Math.max(0.001, Math.max(0, Number.isFinite(seconds) ? seconds : 0.001)) *
            this.sampleRate));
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
    read(channel, seconds, points) {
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
    readRange(channel, options = {}) {
        const count = Math.max(2, Math.floor(options.points !== undefined && Number.isFinite(options.points)
            ? options.points
            : 1024));
        const out = options.out && options.out.length === count ? options.out : new Float32Array(count);
        const channelIndices = channelMix(channel);
        const startAge = (options.startAge !== undefined && Number.isFinite(options.startAge)
            ? options.startAge
            : 0) * this.sampleRate;
        const endAge = (options.endAge !== undefined && Number.isFinite(options.endAge) ? options.endAge : 0) *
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
