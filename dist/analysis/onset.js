import { runStepsSync } from './steps.js';
const DETECT_CHUNK = 4096;
/**
 * Incremental onset selection from an onset detection function and spectral-centroid track, yielding progress in
 * `0..1`. The synchronous `detectOnsets` wrapper returns the same result.
 */
export function* detectOnsetsSteps(odf, centroid, hopSeconds, options) {
    const n = odf.length;
    if (n === 0)
        return [];
    // Progress is reported over the fixed passes below; yields are chunked to keep slices short.
    const totalWork = Math.max(1, n * 6);
    let work = 0;
    const report = function* () {
        yield Math.min(1, work / totalWork);
    };
    // Light temporal smoothing suppresses frame-to-frame noise without blurring transients.
    const smooth = new Float64Array(n);
    for (let start = 0; start < n; start += DETECT_CHUNK) {
        const end = Math.min(n, start + DETECT_CHUNK);
        for (let i = start; i < end; i++) {
            const prev = i > 0 ? odf[i - 1] : 0;
            const next = i + 1 < n ? odf[i + 1] : 0;
            smooth[i] = 0.25 * prev + 0.5 * odf[i] + 0.25 * next;
        }
        work += end - start;
        yield* report();
    }
    let globalMax = 0;
    for (let start = 0; start < n; start += DETECT_CHUNK) {
        const end = Math.min(n, start + DETECT_CHUNK);
        for (let i = start; i < end; i++) {
            if (smooth[i] > globalMax)
                globalMax = smooth[i];
        }
        work += end - start;
        yield* report();
    }
    if (!(globalMax > 0))
        return [];
    const thresholdFactor = options.onsetThreshold !== undefined &&
        Number.isFinite(options.onsetThreshold) &&
        options.onsetThreshold > 0
        ? options.onsetThreshold
        : 3.5;
    const radius = Math.max(1, Math.round(0.12 / hopSeconds));
    const exclude = Math.max(0, Math.round(0.025 / hopSeconds));
    const floor = globalMax * 0.02;
    const minGap = Math.max(1, Math.round(0.05 / hopSeconds));
    const correction = (options.windowSize / 4 - options.hopSize / 2) / options.sampleRate;
    const prefix = new Float64Array(n + 1);
    const prefixSq = new Float64Array(n + 1);
    for (let start = 0; start < n; start += DETECT_CHUNK) {
        const end = Math.min(n, start + DETECT_CHUNK);
        for (let i = start; i < end; i++) {
            prefix[i + 1] = prefix[i] + smooth[i];
            prefixSq[i + 1] = prefixSq[i] + smooth[i] * smooth[i];
        }
        work += end - start;
        yield* report();
    }
    const candidates = [];
    for (let start = 0; start < n; start += DETECT_CHUNK) {
        const end = Math.min(n, start + DETECT_CHUNK);
        for (let t = start; t < end; t++) {
            const value = smooth[t];
            if (!(value > floor))
                continue;
            if (t > 0 && value < smooth[t - 1])
                continue;
            if (t + 1 < n && value <= smooth[t + 1])
                continue;
            // Local mean/std over +/-120 ms, excluding the +/-25 ms around the candidate.
            const leftStart = Math.max(0, t - radius);
            const leftEnd = Math.min(n - 1, t - exclude);
            const rightStart = Math.max(0, t + exclude);
            const rightEnd = Math.min(n - 1, t + radius);
            let sum = 0;
            let sumSq = 0;
            let count = 0;
            if (leftEnd >= leftStart) {
                count += leftEnd - leftStart + 1;
                sum += prefix[leftEnd + 1] - prefix[leftStart];
                sumSq += prefixSq[leftEnd + 1] - prefixSq[leftStart];
            }
            if (rightEnd >= rightStart) {
                count += rightEnd - rightStart + 1;
                sum += prefix[rightEnd + 1] - prefix[rightStart];
                sumSq += prefixSq[rightEnd + 1] - prefixSq[rightStart];
            }
            if (count === 0)
                continue;
            const mean = sum / count;
            const variance = Math.max(0, sumSq / count - mean * mean);
            const threshold = Math.max(mean + thresholdFactor * Math.sqrt(variance), floor);
            if (!(value > threshold))
                continue;
            const a = t > 0 ? smooth[t - 1] : 0;
            const b = value;
            const c = t + 1 < n ? smooth[t + 1] : 0;
            const denom = a - 2 * b + c;
            let delta = 0;
            if (denom < 0) {
                delta = (0.5 * (a - c)) / denom;
                if (delta > 0.5)
                    delta = 0.5;
                else if (delta < -0.5)
                    delta = -0.5;
            }
            const refined = b - 0.25 * (a - c) * delta;
            let time = (t + delta) * hopSeconds + correction;
            if (time < 0)
                time = 0;
            if (time > options.duration)
                time = options.duration;
            candidates.push({
                frame: t,
                time,
                rawStrength: refined > 0 ? refined : b,
                centroid: centroid[t]
            });
        }
        work += end - start;
        yield* report();
    }
    // Minimum inter-onset spacing: keep the stronger of any clashing peaks.
    const selected = [];
    for (let i = 0; i < candidates.length; i++) {
        const cand = candidates[i];
        const last = selected.length > 0 ? selected[selected.length - 1] : undefined;
        if (last && cand.frame - last.frame < minGap) {
            if (cand.rawStrength > last.rawStrength)
                selected[selected.length - 1] = cand;
        }
        else {
            selected.push(cand);
        }
    }
    work += n;
    yield* report();
    let maxStrength = 0;
    for (let i = 0; i < selected.length; i++) {
        if (selected[i].rawStrength > maxStrength)
            maxStrength = selected[i].rawStrength;
    }
    if (!(maxStrength > 0))
        return [];
    const onsets = [];
    for (let i = 0; i < selected.length; i++) {
        const cand = selected[i];
        const strength = cand.rawStrength / maxStrength;
        const clamped = Number.isFinite(strength) ? Math.min(1, Math.max(0, strength)) : 0;
        let band;
        if (cand.centroid < 300)
            band = 'low';
        else if (cand.centroid > 2000)
            band = 'high';
        else
            band = 'mid';
        onsets.push({
            time: cand.time === 0 ? 0 : cand.time,
            strength: clamped === 0 ? 0 : clamped,
            band
        });
    }
    work += n;
    yield* report();
    return onsets;
}
/**
 * Pick onset peaks from an onset detection function (ODF) and spectral-centroid track.
 *
 * The ODF is lightly smoothed, searched for local maxima above an adaptive `localMean + threshold * localStd` (with
 * a `2%` global-max floor), sub-frame refined by parabolic interpolation, checked against a minimum ~50 ms spacing
 * (the stronger peak wins) and normalised so the strongest onset has strength `1`. The returned onsets are sorted by
 * ascending time; each includes a coarse `band` from the centroid at that frame.
 */
export function detectOnsets(odf, centroid, hopSeconds, options) {
    return runStepsSync(detectOnsetsSteps(odf, centroid, hopSeconds, options));
}
