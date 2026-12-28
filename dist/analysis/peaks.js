import { runStepsSync } from './steps.js';
const PEAK_CHUNK = 64;
function cleanValue(v) {
    if (!Number.isFinite(v))
        return 0;
    if (v > 1)
        return 1;
    if (v < -1)
        return -1;
    return v === 0 ? 0 : v;
}
/**
 * Clean and sort requested peak-tier rates in buckets per second.
 *
 * Keeps only finite positive numbers, removes near-duplicates (within a relative tolerance of `1e-9`), sorts
 * ascending and falls back to `[16, 128]` when nothing valid remains.
 */
export function sanitizePeakRates(rates) {
    const result = [];
    if (Array.isArray(rates)) {
        for (const value of rates) {
            if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
                if (!result.some((r) => Math.abs(r - value) <= 1e-9 * Math.max(1, value))) {
                    result.push(value);
                }
            }
        }
    }
    if (result.length === 0)
        return [16, 128];
    result.sort((a, b) => a - b);
    return result;
}
/**
 * Compute one signed min/max peak tier per requested rate from the mono signal while reporting incremental progress.
 * Buckets are time-uniform: bucket `b` covers input samples `[b * sampleRate / pps, (b + 1) * sampleRate / pps)`,
 * non-finite samples are ignored, values are clamped to `-1..1`, and each tier's length is `ceil(duration * pps)`
 * (at least `1`).
 */
export function* computePeakTiersSteps(mono, sampleRate, duration, rates) {
    const n = mono.length;
    const tiers = [];
    let totalBuckets = 0;
    for (const pps of rates) {
        totalBuckets += Math.max(1, Math.ceil(duration * pps));
    }
    let doneBuckets = 0;
    for (const pps of rates) {
        const count = Math.max(1, Math.ceil(duration * pps));
        const min = new Array(count);
        const max = new Array(count);
        for (let b = 0; b < count; b++) {
            const start = Math.floor((b * sampleRate) / pps);
            const end = Math.min(n, Math.floor(((b + 1) * sampleRate) / pps));
            let lo = Infinity;
            let hi = -Infinity;
            if (start < n && end > start) {
                for (let i = start; i < end; i++) {
                    const v = mono[i];
                    if (!Number.isFinite(v))
                        continue;
                    if (v < lo)
                        lo = v;
                    if (v > hi)
                        hi = v;
                }
            }
            min[b] = cleanValue(lo === Infinity ? 0 : lo);
            max[b] = cleanValue(hi === -Infinity ? 0 : hi);
            doneBuckets++;
            if (doneBuckets % PEAK_CHUNK === 0 || doneBuckets === totalBuckets) {
                yield doneBuckets / totalBuckets;
            }
        }
        tiers.push({ peaksPerSecond: pps, min, max });
    }
    return tiers;
}
/**
 * Compute one signed min/max peak tier per requested rate from the mono signal. Buckets are time-uniform:
 * bucket `b` covers input samples `[b * sampleRate / pps, (b + 1) * sampleRate / pps)`, non-finite samples are
 * ignored, values are clamped to `-1..1`, and each tier's length is `ceil(duration * pps)` (at least `1`).
 */
export function computePeakTiers(mono, sampleRate, duration, rates) {
    return runStepsSync(computePeakTiersSteps(mono, sampleRate, duration, rates));
}
