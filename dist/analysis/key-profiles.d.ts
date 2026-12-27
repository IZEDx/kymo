/**
 * Built-in key-profile identifiers accepted by `AnalysisOptions.keyProfile`, `parsePreAnalysis` metadata and
 * `estimateKeyFromHistogram`. Custom profiles are validated objects rather than identifiers.
 */
export type KeyProfileId = 'krumhansl-kessler' | 'temperley' | 'temperley-kostka-payne' | 'shaath' | 'edma' | 'bgate';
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
/**
 * Built-in key profiles for pitch-class profile correlation, deep-frozen so shared weights cannot be mutated.
 *
 * The default profile is `'shaath'` (`KeyProfileId`). `temperley` is the 1999 Music Perception profile; the
 * separate `temperley-kostka-payne` entry holds the corpus-derived weights from Temperley (2007), also distributed
 * as Temperley 2005 / MIREX 2005 in some libraries.
 */
export declare const KEY_PROFILES: Readonly<Record<KeyProfileId, KeyProfile>>;
/**
 * Internal resolver for `AnalysisOptions.keyProfile` and `estimateKeyFromHistogram` profiles.
 *
 * Returns a frozen built-in profile for a known `KeyProfileId`, a frozen copy for a valid custom
 * `{ major, minor }` profile (id trimmed or `'custom'`, optional trimmed name/source strings), or the default
 * `'shaath'` profile for any invalid/missing input.
 */
export declare function resolveKeyProfile(input?: unknown): {
    profile: KeyProfile;
    profileId: string;
};
