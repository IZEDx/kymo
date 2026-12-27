/**
 * Built-in key-profile identifiers accepted by `AnalysisOptions.keyProfile`, `parsePreAnalysis` metadata and
 * `estimateKeyFromHistogram`. Custom profiles are validated objects rather than identifiers.
 */
export type KeyProfileId =
	'krumhansl-kessler' | 'temperley' | 'temperley-kostka-payne' | 'shaath' | 'edma' | 'bgate';

/**
 * Major/minor key-profile weights for Pearson correlation against a tuning-corrected 12-bin chroma histogram.
 *
 * Each array must contain exactly 12 finite numbers in chromatic order from the tonic (`index 0` is the tonic,
 * `index 1` the raised second, etc.). Built-in entries are frozen; custom profile objects are copied and validated,
 * with their `id` kept when it is a non-empty string (otherwise `'custom'`). Invalid custom shapes fall back to the
 * default `'shaath'` profile.
 */
export type KeyProfile = {
	/** Optional profile identifier; built-ins use their `KeyProfileId`, custom profiles use their trimmed `id` or `'custom'`. */
	id?: string;
	/** Optional human-readable profile name. */
	name?: string;
	/** Optional citation or provenance note for the profile weights. */
	source?: string;
	/** 12 finite major-mode weights in chromatic order from the tonic. */
	major: readonly number[];
	/** 12 finite minor-mode weights in chromatic order from the tonic. */
	minor: readonly number[];
};

function defineProfile(
	id: KeyProfileId,
	name: string,
	source: string,
	major: readonly number[],
	minor: readonly number[]
): KeyProfile {
	return Object.freeze({
		id,
		name,
		source,
		major: Object.freeze(major),
		minor: Object.freeze(minor)
	});
}

/**
 * Built-in key profiles for pitch-class profile correlation, deep-frozen so shared weights cannot be mutated.
 *
 * The default profile is `'shaath'` (`KeyProfileId`). `temperley` is the 1999 Music Perception profile; the
 * separate `temperley-kostka-payne` entry holds the corpus-derived weights from Temperley (2007), also distributed
 * as Temperley 2005 / MIREX 2005 in some libraries.
 */
export const KEY_PROFILES: Readonly<Record<KeyProfileId, KeyProfile>> = Object.freeze({
	'krumhansl-kessler': defineProfile(
		'krumhansl-kessler',
		'Krumhansl-Kessler',
		'Krumhansl & Kessler (1982), Psychological Review 89(4)',
		[6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88],
		[6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]
	),
	temperley: defineProfile(
		'temperley',
		'Temperley (1999)',
		'Temperley (1999), Music Perception 17(1)',
		[5, 2, 3.5, 2, 4.5, 4, 2, 4.5, 2, 3.5, 1.5, 4],
		[5, 2, 3.5, 4.5, 2, 4, 2, 4.5, 3.5, 2, 1.5, 4]
	),
	'temperley-kostka-payne': defineProfile(
		'temperley-kostka-payne',
		'Temperley-Kostka-Payne',
		'Temperley (2007), Music and Probability / Temperley-Kostka-Payne corpus (also known as Temperley 2005 / MIREX 2005; distinct from Temperley 1999)',
		[0.748, 0.06, 0.488, 0.082, 0.67, 0.46, 0.096, 0.715, 0.104, 0.366, 0.057, 0.4],
		[0.712, 0.084, 0.474, 0.618, 0.049, 0.46, 0.105, 0.747, 0.404, 0.067, 0.133, 0.33]
	),
	shaath: defineProfile(
		'shaath',
		"Sha'ath (2011)",
		"Sha'ath (2011), Estimation of key in digital music recordings (Birkbeck MSc); 12-bin profile as used by Essentia/Faraldo",
		[6.6, 2, 3.5, 2.3, 4.6, 4, 2.5, 5.2, 2.4, 3.7, 2.3, 3.4],
		[6.5, 2.7, 3.5, 5.4, 2.6, 3.5, 2.5, 5.2, 4, 2.7, 4.3, 3.2]
	),
	edma: defineProfile(
		'edma',
		'EDMA',
		'Faraldo et al. (2016), Key Estimation in Electronic Dance Music, ECIR',
		[
			0.16519551, 0.04749026, 0.08293076, 0.06687112, 0.09994645, 0.09274123, 0.05294487,
			0.13159476, 0.05218986, 0.07443653, 0.06940723, 0.0642515
		],
		[
			0.17235348, 0.05336489, 0.0761009, 0.10043649, 0.05621498, 0.08527853, 0.0497915,
			0.13451001, 0.07458916, 0.05003023, 0.09187879, 0.05545106
		]
	),
	bgate: defineProfile(
		'bgate',
		'BGate',
		'Faraldo et al. (2017), A Multi-Profile Method for Key Estimation in EDM, AES Semantic Audio',
		[1, 0, 0.42, 0, 0.53, 0.37, 0, 0.77, 0, 0.38, 0.21, 0.3],
		[1, 0, 0.36, 0.39, 0, 0.38, 0, 0.74, 0.27, 0, 0.42, 0.23]
	)
});

const DEFAULT_KEY_PROFILE: KeyProfileId = 'shaath';

function isTwelveFiniteNumbers(value: unknown): value is readonly number[] {
	if (!Array.isArray(value) || value.length !== 12) return false;
	const values = value as readonly unknown[];
	for (let i = 0; i < 12; i++) {
		const v = values[i];
		if (typeof v !== 'number' || !Number.isFinite(v)) return false;
	}
	return true;
}

/**
 * Internal resolver for `AnalysisOptions.keyProfile` and `estimateKeyFromHistogram` profiles.
 *
 * Returns a frozen built-in profile for a known `KeyProfileId`, a frozen copy for a valid custom
 * `{ major, minor }` profile (id trimmed or `'custom'`, optional trimmed name/source strings), or the default
 * `'shaath'` profile for any invalid/missing input.
 */
export function resolveKeyProfile(input?: unknown): {
	profile: KeyProfile;
	profileId: string;
} {
	if (typeof input === 'string') {
		if (Object.prototype.hasOwnProperty.call(KEY_PROFILES, input)) {
			const id = input as KeyProfileId;
			return { profile: KEY_PROFILES[id], profileId: id };
		}
	} else if (typeof input === 'object' && input !== null && !Array.isArray(input)) {
		const raw = input as Record<string, unknown>;
		if (isTwelveFiniteNumbers(raw.major) && isTwelveFiniteNumbers(raw.minor)) {
			const profileId =
				typeof raw.id === 'string' && raw.id.trim().length > 0 ? raw.id.trim() : 'custom';
			const profile: KeyProfile = {
				id: profileId,
				major: Object.freeze(Array.from(raw.major)),
				minor: Object.freeze(Array.from(raw.minor))
			};
			if (typeof raw.name === 'string' && raw.name.trim().length > 0) {
				profile.name = raw.name.trim();
			}
			if (typeof raw.source === 'string' && raw.source.trim().length > 0) {
				profile.source = raw.source.trim();
			}
			return { profile: Object.freeze(profile), profileId };
		}
	}
	return { profile: KEY_PROFILES[DEFAULT_KEY_PROFILE], profileId: DEFAULT_KEY_PROFILE };
}
