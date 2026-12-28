import { runStepsSync } from './steps.js';
/** Fixed number of buckets in the display waveform envelope. */
export const DISPLAY_WAVEFORM_BUCKETS = 256;
/** Display headroom for the loudest bucket of the normalised envelope. */
export const DISPLAY_WAVEFORM_HEADROOM = 0.9;
/** Power curve applied to the normalised per-bucket RMS envelope. */
export const DISPLAY_WAVEFORM_GAMMA = 0.6;
const WAVEFORM_CHUNK = 16;
/** Return a zeroed display waveform envelope of the fixed bucket count. */
export function zeroDisplayWaveform() {
    return new Array(DISPLAY_WAVEFORM_BUCKETS).fill(0);
}
/**
 * Compute the fixed-length display waveform envelope from the mono mix while reporting incremental progress.
 *
 * The signal is split into 256 proportional buckets: bucket `b` covers input samples from `floor(b * n / 256)` up to
 * `floor((b + 1) * n / 256)` (exclusive), where `n` is the mono sample count. Each non-empty bucket stores the linear
 * RMS `sqrt(mean(sample^2))` of its samples; empty buckets are `0`. The RMS values are normalised by the loudest
 * bucket and mapped with a gentle fixed curve and headroom: `0.9 * (rms / maxRms)^0.6`, clamped to `0..1`.
 * Silence (all buckets zero) returns 256 zeros. Results are deterministic, finite and in `0..1`.
 */
export function* computeDisplayWaveformSteps(mono) {
    const n = mono.length;
    const rms = new Array(DISPLAY_WAVEFORM_BUCKETS).fill(0);
    let maxRms = 0;
    for (let bucket = 0; bucket < DISPLAY_WAVEFORM_BUCKETS; bucket++) {
        const start = Math.floor((bucket * n) / DISPLAY_WAVEFORM_BUCKETS);
        const end = Math.floor(((bucket + 1) * n) / DISPLAY_WAVEFORM_BUCKETS);
        let sum = 0;
        let count = 0;
        for (let i = start; i < end; i++) {
            const sample = mono[i];
            if (!Number.isFinite(sample))
                continue;
            sum += sample * sample;
            count++;
        }
        const value = count > 0 ? Math.sqrt(sum / count) : 0;
        rms[bucket] = Number.isFinite(value) ? value : 0;
        if (rms[bucket] > maxRms)
            maxRms = rms[bucket];
        if ((bucket + 1) % WAVEFORM_CHUNK === 0 || bucket === DISPLAY_WAVEFORM_BUCKETS - 1) {
            yield (bucket + 1) / DISPLAY_WAVEFORM_BUCKETS;
        }
    }
    if (!(maxRms > 0))
        return zeroDisplayWaveform();
    const waveform = new Array(DISPLAY_WAVEFORM_BUCKETS);
    for (let bucket = 0; bucket < DISPLAY_WAVEFORM_BUCKETS; bucket++) {
        const value = rms[bucket];
        if (!(value > 0)) {
            waveform[bucket] = 0;
            continue;
        }
        const mapped = DISPLAY_WAVEFORM_HEADROOM * Math.pow(value / maxRms, DISPLAY_WAVEFORM_GAMMA);
        waveform[bucket] = Number.isFinite(mapped) ? Math.min(1, Math.max(0, mapped)) : 0;
    }
    return waveform;
}
/**
 * Compute the fixed-length display waveform envelope from the mono mix: bucket `b` covers input samples from
 * `floor(b * n / 256)` up to `floor((b + 1) * n / 256)` (exclusive), stores linear RMS and maps the loudest bucket to
 * `0.9` through `0.9 * (rms / maxRms)^0.6`. Empty buckets and silence are `0`.
 */
export function computeDisplayWaveform(mono) {
    return runStepsSync(computeDisplayWaveformSteps(mono));
}
