import type { KeyEstimate } from './types.js';
import type { KeyProfile, KeyProfileId } from './key-profiles.js';
import { resolveKeyProfile } from './key-profiles.js';
import { openKeyOf } from './open-key.js';

/** Canonical sharp tonic note names indexed by pitch class `0..11`; used for `KeyEstimate.tonic` and validation. */
export const TONIC_NAMES = [
	'C',
	'C#',
	'D',
	'D#',
	'E',
	'F',
	'F#',
	'G',
	'G#',
	'A',
	'A#',
	'B'
] as const;

function clamp01(v: number): number {
	if (!Number.isFinite(v)) return 0;
	return v < 0 ? 0 : v > 1 ? 1 : v;
}

function pearsonCorrelation(a: Float64Array, b: readonly number[], offset: number): number {
	let sa = 0;
	let sb = 0;
	let saa = 0;
	let sbb = 0;
	let sab = 0;
	for (let i = 0; i < 12; i++) {
		const x = a[(offset + i) % 12];
		const y = b[i];
		sa += x;
		sb += y;
		saa += x * x;
		sbb += y * y;
		sab += x * y;
	}
	const cov = sab - (sa * sb) / 12;
	const va = saa - (sa * sa) / 12;
	const vb = sbb - (sb * sb) / 12;
	const denom = Math.sqrt(va * vb);
	if (!(denom > 0) || !Number.isFinite(denom)) return 0;
	const r = cov / denom;
	return Number.isFinite(r) ? r : 0;
}

/**
 * Detailed result of `estimateKeyFromHistogram`: the public `KeyEstimate` plus the tuning estimate and folded chroma
 * histogram used for diagnostics. `analyzeAudio` exposes only the `KeyEstimate` part in `PreAnalysis.key`.
 */
export type ChromaKeyResult = KeyEstimate & {
	/** Resolved profile identifier used for scoring (built-in id, custom profile id or `'custom'`); always populated. */
	profile: string;
	/**
	 * Estimated tuning deviation of detected spectral peaks from the equal-tempered semitone grid, in fractional
	 * semitones in `(-0.5, 0.5]`. Positive values mean peaks are sharp; `0` when there is no usable tonal energy or
	 * the circular tuning vector is too weak.
	 */
	tuningSemitones: number;
	/** 12-bin tuning-corrected pitch-class weights (index `0` = C ... `11` = B); normalised only by the histogram weights, not to sum to 1. */
	chroma: Float64Array;
};

/**
 * Fold a 120-bin pitch histogram into 12 chroma bins with tuning correction and score major/minor profile
 * correlations. `profile` selects a built-in `KeyProfileId` (default `'shaath'`) or a custom valid
 * `KeyProfile`; invalid profiles fall back to `'shaath'`. Returns the best key with confidence
 * `(best.r - second.r) / (1 - second.r)` clamped `0..1`, the resolved profile id, the estimated tuning offset in
 * semitones and the folded chroma histogram. Empty/featureless input falls back to C major with confidence `0`
 * under the resolved profile.
 */
export function estimateKeyFromHistogram(
	histogram: Float64Array,
	tuningCos: number,
	tuningSin: number,
	profile?: KeyProfileId | KeyProfile
): ChromaKeyResult {
	const resolved = resolveKeyProfile(profile);
	const fallback: KeyEstimate = {
		tonic: 'C',
		mode: 'major',
		confidence: 0,
		openKey: openKeyOf('C', 'major'),
		profile: resolved.profileId
	};
	let total = 0;
	for (let i = 0; i < histogram.length; i++) {
		const v = histogram[i];
		if (Number.isFinite(v) && v > 0) total += v;
	}
	if (!(total > 1e-9)) {
		return {
			...fallback,
			profile: resolved.profileId,
			tuningSemitones: 0,
			chroma: new Float64Array(12)
		};
	}

	let tuning = 0;
	if (Number.isFinite(tuningCos) && Number.isFinite(tuningSin)) {
		const mag = Math.hypot(tuningCos, tuningSin);
		if (mag > total * 1e-6) {
			tuning = Math.atan2(tuningSin, tuningCos) / (2 * Math.PI);
			if (tuning > 0.5) tuning -= 1;
			else if (tuning < -0.5) tuning += 1;
		}
	}

	const chroma = new Float64Array(12);
	for (let h = 0; h < 120; h++) {
		const w = histogram[h];
		if (!(w > 0)) continue;
		let pc = h / 10 - tuning;
		pc = ((pc % 12) + 12) % 12;
		const lo = Math.floor(pc);
		const frac = pc - lo;
		chroma[lo % 12] += w * (1 - frac);
		chroma[(lo + 1) % 12] += w * frac;
	}

	const major = resolved.profile.major;
	const minor = resolved.profile.minor;
	const scores: { tonicIndex: number; mode: 'major' | 'minor'; r: number }[] = [];
	for (let t = 0; t < 12; t++) {
		scores.push({
			tonicIndex: t,
			mode: 'major',
			r: pearsonCorrelation(chroma, major, t)
		});
		scores.push({
			tonicIndex: t,
			mode: 'minor',
			r: pearsonCorrelation(chroma, minor, t)
		});
	}
	scores.sort((x, y) => y.r - x.r);
	const best = scores[0];
	const second = scores[1];
	const denom = 1 - second.r;
	const confidence = clamp01(denom > 1e-9 ? (best.r - second.r) / denom : 0);
	const tonic = TONIC_NAMES[best.tonicIndex];
	return {
		tonic,
		mode: best.mode,
		confidence,
		openKey: openKeyOf(tonic, best.mode),
		profile: resolved.profileId,
		tuningSemitones: tuning,
		chroma
	};
}
