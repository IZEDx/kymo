import { mapProgress, runStepsSync } from './steps.js';
const EMPTY_BEAT = {
    bpm: 0,
    offset: 0,
    confidence: 0,
    beats: [],
    candidates: []
};
function clamp01(v) {
    if (!Number.isFinite(v))
        return 0;
    return v < 0 ? 0 : v > 1 ? 1 : v;
}
function mod(v, m) {
    const r = v % m;
    return r < 0 ? r + m : r;
}
/**
 * Incremental mean-removed, variance-normalised autocorrelation of the onset detection function at integer lags.
 * Returns an array indexed by lag (length `maxLag + 2`); lags outside `[minLag - 1, maxLag + 1]` and inputs with
 * fewer than 4 frames or no variance stay `0`.
 */
export function* autocorrelationSteps(odf, minLag, maxLag) {
    const n = odf.length;
    const result = new Float64Array(maxLag + 2);
    if (n < 4)
        return result;
    let mean = 0;
    for (let i = 0; i < n; i++)
        mean += odf[i];
    mean /= n;
    const x = new Float64Array(n);
    let variance = 0;
    for (let i = 0; i < n; i++) {
        const v = odf[i] - mean;
        x[i] = v;
        variance += v * v;
    }
    if (!(variance > 0))
        return result;
    variance /= n;
    const lo = Math.max(1, minLag - 1);
    const hi = Math.min(n - 2, maxLag + 1);
    const lagSpan = Math.max(1, hi - lo + 1);
    for (let lag = lo; lag <= hi; lag++) {
        let sum = 0;
        const limit = n - lag;
        for (let i = 0; i < limit; i++)
            sum += x[i] * x[i + lag];
        result[lag] = sum / (limit * variance);
        if ((lag - lo + 1) % 4 === 0 || lag === hi) {
            yield (lag - lo + 1) / lagSpan;
        }
    }
    return result;
}
/**
 * Mean-removed, variance-normalised autocorrelation of the onset detection function at integer lags. Returns an
 * array indexed by lag (length `maxLag + 2`); lags outside `[minLag - 1, maxLag + 1]` and inputs with fewer than 4
 * frames or no variance stay `0`.
 */
export function autocorrelation(odf, minLag, maxLag) {
    return runStepsSync(autocorrelationSteps(odf, minLag, maxLag));
}
/** Weighted circular concentration of onset times modulo a beat period. */
function phaseConcentration(onsets, period) {
    let c = 0;
    let s = 0;
    let total = 0;
    for (let i = 0; i < onsets.length; i++) {
        const onset = onsets[i];
        const w = onset.strength > 0 ? onset.strength : 1e-6;
        const cycles = onset.time / period;
        const angle = 2 * Math.PI * (cycles - Math.floor(cycles));
        c += w * Math.cos(angle);
        s += w * Math.sin(angle);
        total += w;
    }
    if (!(total > 0))
        return { concentration: 0, phase: 0 };
    const mag = Math.hypot(c, s);
    let frac = Math.atan2(s, c) / (2 * Math.PI);
    if (frac < 0)
        frac += 1;
    let phase = frac * period;
    if (phase >= period - 1e-9)
        phase = 0;
    return { concentration: mag / total, phase };
}
function evaluateGrid(onsets, duration, bpm) {
    const period = 60 / bpm;
    const { concentration, phase } = phaseConcentration(onsets, period);
    const tolerance = Math.max(0.014, Math.min(0.05, 0.055 * period));
    let totalWeight = 0;
    let coveredWeight = 0;
    const matched = [];
    const seenK = new Set();
    for (let i = 0; i < onsets.length; i++) {
        const onset = onsets[i];
        const w = onset.strength > 0 ? onset.strength : 1e-6;
        totalWeight += w;
        const pos = (onset.time - phase) / period;
        const k = Math.round(pos);
        const beatTime = phase + k * period;
        if (beatTime < -1e-6 || beatTime > duration + 1e-6)
            continue;
        if (Math.abs(onset.time - beatTime) <= tolerance) {
            coveredWeight += w;
            matched.push({ k, time: onset.time, strength: w });
            seenK.add(k);
        }
    }
    const gridCount = phase <= duration + 1e-6 ? Math.floor((duration + 1e-6 - phase) / period) + 1 : 0;
    const coverage = totalWeight > 0 ? coveredWeight / totalWeight : 0;
    const precision = gridCount > 0 ? seenK.size / gridCount : 0;
    const score = clamp01(coverage) * clamp01(precision);
    return {
        bpm,
        period,
        phase,
        score,
        coverage: clamp01(coverage),
        precision: clamp01(precision),
        concentration,
        matched
    };
}
function refinePeriodByRegression(onsets, duration, evaluation, minBpm, maxBpm) {
    const period = evaluation.period;
    const tolerance = Math.max(0.014, Math.min(0.05, 0.055 * period));
    // Average matched onsets per beat index (weighted by strength).
    const buckets = new Map();
    for (let i = 0; i < onsets.length; i++) {
        const onset = onsets[i];
        const w = onset.strength > 0 ? onset.strength : 1e-6;
        const k = Math.round((onset.time - evaluation.phase) / period);
        const beatTime = evaluation.phase + k * period;
        if (beatTime < -1e-6 || beatTime > duration + 1e-6)
            continue;
        if (Math.abs(onset.time - beatTime) > tolerance)
            continue;
        const prev = buckets.get(k);
        if (prev) {
            prev.sum += onset.time * w;
            prev.weight += w;
        }
        else {
            buckets.set(k, { sum: onset.time * w, weight: w });
        }
    }
    if (buckets.size < 2)
        return evaluation;
    let n = 0;
    let sk = 0;
    let st = 0;
    let skk = 0;
    let skt = 0;
    let minK = Infinity;
    let maxK = -Infinity;
    for (const [k, bucket] of buckets) {
        const t = bucket.sum / bucket.weight;
        n++;
        sk += k;
        st += t;
        skk += k * k;
        skt += k * t;
        if (k < minK)
            minK = k;
        if (k > maxK)
            maxK = k;
    }
    if (n < 2 || maxK - minK < 1)
        return evaluation;
    const denom = n * skk - sk * sk;
    if (!(Math.abs(denom) > 1e-12))
        return evaluation;
    const slope = (n * skt - sk * st) / denom;
    const intercept = (st - slope * sk) / n;
    if (!(slope > 0) || !Number.isFinite(slope) || !Number.isFinite(intercept))
        return evaluation;
    const bpm = 60 / slope;
    if (!(bpm >= minBpm && bpm <= maxBpm))
        return evaluation;
    const next = evaluateGrid(onsets, duration, bpm);
    // Use the fitted phase when it improves or matches; evaluateGrid's circular phase is robust.
    if (next.score >= evaluation.score)
        return next;
    // Even when the score is close, keep the regression period with the fitted phase.
    const periodFit = slope;
    let phaseFit = mod(intercept, periodFit);
    if (phaseFit >= periodFit - 1e-9)
        phaseFit = 0;
    const manual = evaluateGridWithPhase(onsets, duration, bpm, phaseFit);
    return manual.score >= evaluation.score ? manual : evaluation;
}
function evaluateGridWithPhase(onsets, duration, bpm, phase) {
    const period = 60 / bpm;
    const tolerance = Math.max(0.014, Math.min(0.05, 0.055 * period));
    let totalWeight = 0;
    let coveredWeight = 0;
    const matched = [];
    const seenK = new Set();
    for (let i = 0; i < onsets.length; i++) {
        const onset = onsets[i];
        const w = onset.strength > 0 ? onset.strength : 1e-6;
        totalWeight += w;
        const k = Math.round((onset.time - phase) / period);
        const beatTime = phase + k * period;
        if (beatTime < -1e-6 || beatTime > duration + 1e-6)
            continue;
        if (Math.abs(onset.time - beatTime) <= tolerance) {
            coveredWeight += w;
            matched.push({ k, time: onset.time, strength: w });
            seenK.add(k);
        }
    }
    const gridCount = phase <= duration + 1e-6 ? Math.floor((duration + 1e-6 - phase) / period) + 1 : 0;
    const coverage = totalWeight > 0 ? coveredWeight / totalWeight : 0;
    const precision = gridCount > 0 ? seenK.size / gridCount : 0;
    const { concentration } = phaseConcentration(onsets, period);
    return {
        bpm,
        period,
        phase,
        score: clamp01(coverage) * clamp01(precision),
        coverage: clamp01(coverage),
        precision: clamp01(precision),
        concentration,
        matched
    };
}
function* refineCandidateSteps(onsets, duration, initialBpm, acfStrength, minBpm, maxBpm) {
    if (!(initialBpm > 0) || !Number.isFinite(initialBpm))
        return null;
    const center = Math.min(maxBpm, Math.max(minBpm, initialBpm));
    // Maximise circular phase concentration over a local BPM neighbourhood.
    const concentrationAt = (bpm) => {
        const period = 60 / bpm;
        return phaseConcentration(onsets, period).concentration;
    };
    const closeTo = (bpm) => bpm >= minBpm && bpm <= maxBpm;
    const span = 0.04;
    let lo = Math.max(minBpm, center * (1 - span));
    let hi = Math.min(maxBpm, center * (1 + span));
    if (!(hi > lo)) {
        lo = Math.max(minBpm, center * 0.99);
        hi = Math.min(maxBpm, center * 1.01);
    }
    if (!(hi > lo)) {
        if (!closeTo(center))
            return null;
        lo = hi = center;
    }
    const coarseSteps = 80;
    const fineSteps = 30;
    const totalChecks = coarseSteps + 1 + fineSteps + 1 + 4;
    let checks = 0;
    let bestBpm = center;
    let bestR = -Infinity;
    for (let i = 0; i <= coarseSteps; i++) {
        const bpm = lo + ((hi - lo) * i) / coarseSteps;
        const r = concentrationAt(bpm);
        if (r > bestR) {
            bestR = r;
            bestBpm = bpm;
        }
        checks++;
        if (checks % 4 === 0)
            yield checks / totalChecks;
    }
    const coarseHalf = (hi - lo) / coarseSteps;
    const fineLo = Math.max(minBpm, bestBpm - coarseHalf);
    const fineHi = Math.min(maxBpm, bestBpm + coarseHalf);
    let fineBest = bestBpm;
    let fineBestR = bestR;
    for (let i = 0; i <= fineSteps; i++) {
        const bpm = fineLo + ((fineHi - fineLo) * i) / fineSteps;
        const r = concentrationAt(bpm);
        if (r > fineBestR) {
            fineBestR = r;
            fineBest = bpm;
        }
        checks++;
        if (checks % 4 === 0)
            yield checks / totalChecks;
    }
    yield checks / totalChecks;
    let evaluation = evaluateGrid(onsets, duration, fineBest);
    checks++;
    yield checks / totalChecks;
    for (let iter = 0; iter < 3; iter++) {
        const next = refinePeriodByRegression(onsets, duration, evaluation, minBpm, maxBpm);
        checks++;
        yield checks / totalChecks;
        if (next === evaluation || Math.abs(next.bpm - evaluation.bpm) < 1e-9) {
            evaluation = next;
            break;
        }
        evaluation = next;
    }
    if (!(evaluation.bpm > 0) || !Number.isFinite(evaluation.bpm))
        return null;
    return {
        bpm: evaluation.bpm,
        phase: evaluation.phase,
        score: evaluation.score,
        concentration: evaluation.concentration,
        acf: acfStrength
    };
}
/**
 * Incremental tempo, phase and beat-grid estimation yielding progress in `0..1`. The synchronous `estimateBeat`
 * wrapper returns the same result.
 */
export function* estimateBeatSteps(odf, onsets, options) {
    const { hopSeconds, duration } = options;
    const minBpm = options.minBpm;
    const maxBpm = options.maxBpm;
    if (onsets.length < 2 || !(duration > 0) || !(hopSeconds > 0)) {
        return { ...EMPTY_BEAT, beats: [], candidates: [] };
    }
    const n = odf.length;
    let maxOdf = 0;
    for (let i = 0; i < n; i++) {
        const v = odf[i];
        if (v > maxOdf)
            maxOdf = v;
    }
    if (!(maxOdf > 0))
        return { ...EMPTY_BEAT, beats: [], candidates: [] };
    const lagMin = Math.max(1, Math.floor(60 / (maxBpm * hopSeconds)));
    const lagMax = Math.max(lagMin, Math.min(n - 2, Math.ceil(60 / (minBpm * hopSeconds))));
    const acf = yield* mapProgress(autocorrelationSteps(odf, lagMin, lagMax), 0.02, 0.35);
    let maxAcf = 0;
    for (let lag = lagMin; lag <= lagMax; lag++) {
        if (acf[lag] > maxAcf)
            maxAcf = acf[lag];
    }
    const initial = [];
    if (maxAcf > 1e-6) {
        for (let lag = lagMin; lag <= lagMax; lag++) {
            const v = acf[lag];
            if (!(v > 0) || v < maxAcf * 0.05)
                continue;
            const prev = lag > 1 ? acf[lag - 1] : 0;
            const next = lag < n - 2 ? acf[lag + 1] : 0;
            if (v < prev || v < next)
                continue;
            const denom = prev - 2 * v + next;
            let delta = 0;
            if (denom < 0) {
                delta = (0.5 * (prev - next)) / denom;
                if (delta > 0.5)
                    delta = 0.5;
                else if (delta < -0.5)
                    delta = -0.5;
            }
            const refinedLag = lag + delta;
            if (!(refinedLag > 0))
                continue;
            const bpm = 60 / (refinedLag * hopSeconds);
            if (bpm < minBpm * 0.85 || bpm > maxBpm * 1.15)
                continue;
            initial.push({ bpm, strength: v });
        }
    }
    initial.sort((a, b) => b.strength - a.strength);
    // Inter-onset interval candidate helps when autocorrelation peaks are smeared.
    const intervals = [];
    for (let i = 1; i < onsets.length; i++) {
        const dt = onsets[i].time - onsets[i - 1].time;
        if (dt > 0)
            intervals.push(dt);
    }
    if (intervals.length > 0) {
        intervals.sort((a, b) => a - b);
        const median = intervals[Math.floor(intervals.length / 2)];
        const bpm = 60 / median;
        if (bpm >= minBpm * 0.85 && bpm <= maxBpm * 1.15) {
            initial.push({ bpm, strength: Math.max(maxAcf * 0.8, 1e-6) });
        }
    }
    yield 0.36;
    if (initial.length === 0)
        return { ...EMPTY_BEAT, beats: [], candidates: [] };
    // Deduplicate close initial candidates and keep the strongest handful.
    const uniqueInitial = [];
    for (const cand of initial) {
        if (uniqueInitial.some((u) => Math.abs(u.bpm - cand.bpm) / u.bpm < 0.005))
            continue;
        uniqueInitial.push(cand);
        if (uniqueInitial.length >= 8)
            break;
    }
    yield 0.38;
    const refined = [];
    const refineCount = Math.max(1, uniqueInitial.length);
    for (let index = 0; index < uniqueInitial.length; index++) {
        const cand = uniqueInitial[index];
        const from = 0.4 + (0.55 * index) / refineCount;
        const to = 0.4 + (0.55 * (index + 1)) / refineCount;
        const result = yield* mapProgress(refineCandidateSteps(onsets, duration, cand.bpm, cand.strength, minBpm, maxBpm), from, to);
        if (!result)
            continue;
        const duplicate = refined.findIndex((r) => Math.abs(r.bpm - result.bpm) / result.bpm < 0.002);
        if (duplicate >= 0) {
            if (result.score > refined[duplicate].score)
                refined[duplicate] = result;
        }
        else {
            refined.push(result);
        }
    }
    if (refined.length === 0)
        return { ...EMPTY_BEAT, beats: [], candidates: [] };
    refined.sort((a, b) => b.score - a.score || b.concentration - a.concentration);
    const best = refined[0];
    if (!(best.bpm > 0) || !(best.score > 0) || !Number.isFinite(best.bpm)) {
        return { ...EMPTY_BEAT, beats: [], candidates: [] };
    }
    const period = 60 / best.bpm;
    let phase = mod(best.phase, period);
    if (phase >= period - 1e-9)
        phase = 0;
    const beats = [];
    const count = phase <= duration + 1e-6 ? Math.floor((duration + 1e-6 - phase) / period) + 1 : 0;
    for (let k = 0; k < count; k++) {
        let t = phase + k * period;
        if (t > duration)
            t = duration;
        if (t < -1e-9)
            continue;
        beats.push(t === 0 ? 0 : t);
    }
    if (beats.length === 0)
        return { ...EMPTY_BEAT, beats: [], candidates: [] };
    yield 0.96;
    const candidates = [];
    const pushCandidate = (bpm) => {
        if (!Number.isFinite(bpm) || bpm <= 0)
            return;
        if (bpm < minBpm * 0.98 || bpm > maxBpm * 1.02)
            return;
        if (candidates.some((c) => Math.abs(c - bpm) / bpm < 0.004))
            return;
        candidates.push(bpm);
    };
    pushCandidate(best.bpm);
    const alternates = [best.bpm / 2, best.bpm * 2];
    for (const bpm of alternates)
        pushCandidate(bpm);
    for (const cand of refined) {
        if (cand.score > 0.25)
            pushCandidate(cand.bpm);
    }
    // Sort alternates after the primary by refined/tempo plausibility.
    candidates.sort((a, b) => {
        if (a === best.bpm)
            return -1;
        if (b === best.bpm)
            return 1;
        const ra = refined.find((r) => Math.abs(r.bpm - a) / a < 0.005);
        const rb = refined.find((r) => Math.abs(r.bpm - b) / b < 0.005);
        return (rb ? rb.score : 0) - (ra ? ra.score : 0);
    });
    const confidence = clamp01(0.7 * best.score + 0.3 * best.concentration);
    yield 1;
    return {
        bpm: best.bpm,
        offset: phase,
        confidence,
        beats,
        candidates
    };
}
/**
 * Estimate tempo, phase and a beat grid from ODF autocorrelation peaks, inter-onset intervals and phase
 * concentration, refined by weighted linear regression over matched onsets. Returns the zeroed `BeatGrid` when
 * there are fewer than two onsets, no ODF energy or no candidate passes the `minBpm`/`maxBpm` bounds. `candidates`
 * lists the primary BPM first followed by half/double-time and strong alternates.
 */
export function estimateBeat(odf, onsets, options) {
    return runStepsSync(estimateBeatSteps(odf, onsets, options));
}
