import { describe, expect, test } from 'bun:test';
import { KEY_PROFILES, analyzeAudio, parsePreAnalysis, serializePreAnalysis } from './index.js';
import { TONIC_NAMES, estimateKeyFromHistogram } from './key.js';
import { resolveKeyProfile } from './key-profiles.js';
import { computeChromaFeatures, resolveHarmonicAttenuation } from './spectral.js';
/*
 * Chroma fixtures from a real music excerpt. No audio file is stored in the repository: the source was decoded to
 * mono 44.1 kHz Float32, resampled with `resampleForAnalysis` and folded with `computeChromaFeatures` at the default
 * analysis geometry (window 2048, hop 2048 at 22.05 kHz). The attenuated fixture uses the opt-in peak-matched
 * attenuation at alpha 0.5 (ratios 2/3/5, tolerance 0.35 semitones). Values are rounded to 6 decimal places for a
 * compact fixture.
 */
const REAL_TRACK_BASE_CHROMA = {
    histogram: [
        15.932465, 12.882119, 11.617353, 9.919723, 15.696121, 28.402855, 36.094564, 28.211276,
        41.188864, 80.295207, 107.19417, 45.232501, 19.811599, 13.143828, 10.252113, 9.472878,
        10.611414, 11.724325, 9.515734, 8.645558, 21.855026, 15.817548, 8.178909, 9.170814,
        12.29669, 12.295221, 15.587134, 17.307861, 29.629204, 43.140771, 56.747771, 34.540899,
        13.388493, 13.187926, 9.472096, 12.144356, 16.573686, 17.492102, 16.700693, 38.880604,
        46.842851, 25.031897, 16.301921, 8.832909, 10.410752, 14.212145, 17.533455, 17.844849,
        36.17808, 31.432336, 15.753131, 10.241655, 8.678361, 8.681002, 8.393151, 10.022613,
        14.35733, 22.680901, 28.626153, 42.104881, 57.714442, 31.785636, 16.068673, 12.634969,
        14.261308, 22.524956, 15.551804, 12.639094, 14.222467, 16.629151, 15.043196, 11.022937,
        12.448215, 22.2665, 14.333501, 12.708505, 15.312926, 21.842448, 32.919146, 68.17403,
        94.897835, 43.782286, 16.358562, 11.706049, 9.760531, 9.54319, 11.265832, 16.029464,
        11.893621, 11.200698, 14.641989, 13.817818, 11.968003, 13.803697, 21.280298, 17.355425,
        13.66541, 14.993911, 22.454105, 25.172954, 27.492289, 21.536837, 12.961169, 14.816512,
        16.045448, 18.220473, 31.785883, 43.59277, 25.198086, 41.527142, 62.126838, 36.38895,
        20.239479, 16.233228, 13.141705, 14.816165, 16.052561, 15.727858, 24.3972, 22.658766
    ],
    tuningCos: 691.100877,
    tuningSin: -320.886248
};
const REAL_TRACK_ATTENUATED_CHROMA = {
    histogram: [
        10.271897, 9.062924, 10.098683, 7.888767, 12.59877, 23.572458, 29.089546, 20.343679,
        27.634901, 54.338439, 68.398965, 30.743333, 15.728347, 10.441509, 8.638754, 7.601223,
        8.699186, 9.946462, 7.68387, 6.822156, 17.664178, 12.691639, 6.747005, 8.075588, 10.519509,
        9.969467, 12.500512, 12.415464, 20.073752, 26.232547, 32.391658, 21.208451, 9.671633,
        10.98954, 7.413629, 10.394987, 14.130937, 14.244568, 13.612554, 30.235589, 35.581293,
        19.054562, 13.062898, 6.629781, 7.325925, 9.862078, 12.665142, 11.663322, 20.877794,
        18.306424, 10.21833, 7.139003, 6.557125, 6.69374, 6.406778, 7.783517, 10.402666, 15.074101,
        18.022416, 27.26149, 36.46395, 21.030797, 11.691918, 9.432082, 10.694826, 15.902525,
        10.552555, 8.871363, 9.747517, 11.869945, 10.891577, 7.788258, 9.429381, 16.217556,
        9.869918, 8.976007, 9.523074, 12.448513, 18.398373, 38.021134, 51.911581, 25.974154,
        10.30084, 7.745836, 6.908842, 7.47623, 7.840294, 10.661051, 8.217561, 8.401959, 11.934947,
        14.1752, 10.14474, 14.506198, 20.620142, 16.428517, 11.543297, 10.484896, 13.171624,
        14.822063, 18.889565, 15.256622, 12.951558, 11.185629, 12.149305, 13.581636, 22.647013,
        31.628167, 17.62347, 29.176156, 44.112466, 26.710478, 14.391843, 11.496761, 9.079206,
        10.953576, 11.966324, 9.760905, 13.944307, 12.541468
    ],
    tuningCos: 394.917412,
    tuningSin: -167.783735
};
const EXPECTED_PROFILES = {
    'krumhansl-kessler': {
        major: [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88],
        minor: [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]
    },
    temperley: {
        major: [5, 2, 3.5, 2, 4.5, 4, 2, 4.5, 2, 3.5, 1.5, 4],
        minor: [5, 2, 3.5, 4.5, 2, 4, 2, 4.5, 3.5, 2, 1.5, 4]
    },
    'temperley-kostka-payne': {
        major: [0.748, 0.06, 0.488, 0.082, 0.67, 0.46, 0.096, 0.715, 0.104, 0.366, 0.057, 0.4],
        minor: [0.712, 0.084, 0.474, 0.618, 0.049, 0.46, 0.105, 0.747, 0.404, 0.067, 0.133, 0.33]
    },
    shaath: {
        major: [6.6, 2, 3.5, 2.3, 4.6, 4, 2.5, 5.2, 2.4, 3.7, 2.3, 3.4],
        minor: [6.5, 2.7, 3.5, 5.4, 2.6, 3.5, 2.5, 5.2, 4, 2.7, 4.3, 3.2]
    },
    edma: {
        major: [
            0.16519551, 0.04749026, 0.08293076, 0.06687112, 0.09994645, 0.09274123, 0.05294487,
            0.13159476, 0.05218986, 0.07443653, 0.06940723, 0.0642515
        ],
        minor: [
            0.17235348, 0.05336489, 0.0761009, 0.10043649, 0.05621498, 0.08527853, 0.0497915,
            0.13451001, 0.07458916, 0.05003023, 0.09187879, 0.05545106
        ]
    },
    bgate: {
        major: [1, 0, 0.42, 0, 0.53, 0.37, 0, 0.77, 0, 0.38, 0.21, 0.3],
        minor: [1, 0, 0.36, 0.39, 0, 0.38, 0, 0.74, 0.27, 0, 0.42, 0.23]
    }
};
const MINOR_INTERVALS = [0, 3, 7];
const MAJOR_INTERVALS = [0, 4, 7];
function midiToHz(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
}
function harmonicAmplitude(timbre, h) {
    if (timbre === 'sine')
        return h === 1 ? 1 : 0;
    if (timbre === 'harmonic')
        return h === 1 ? 1 : h === 2 ? 0.25 : h === 3 ? 0.12 : h === 4 ? 0.08 : 0;
    return 1 / h;
}
function renderChords(chords, sampleRate = 44100) {
    const durations = chords.map((chord) => chord.duration ?? 1.5);
    const totalDuration = durations.reduce((a, b) => a + b, 0);
    const n = Math.round(totalDuration * sampleRate);
    const samples = new Float32Array(n);
    let startTime = 0;
    for (let ci = 0; ci < chords.length; ci++) {
        const chord = chords[ci];
        const duration = durations[ci];
        const start = Math.round(startTime * sampleRate);
        const length = Math.round(duration * sampleRate);
        const allNotes = [...chord.notes, ...(chord.bass ?? [])];
        for (const note of allNotes) {
            const f0 = midiToHz(note.midi);
            const maxH = note.timbre === 'sine' ? 1 : note.timbre === 'harmonic' ? 4 : 10;
            const harmonics = [];
            for (let h = 1; h <= maxH; h++) {
                const amp = harmonicAmplitude(note.timbre, h);
                if (amp === 0 || f0 * h >= sampleRate * 0.49)
                    continue;
                harmonics.push({ amp, omega: (2 * Math.PI * f0 * h) / sampleRate });
            }
            for (let j = 0; j < length && start + j < n; j++) {
                const t = j / sampleRate;
                const fade = Math.min(1, t / 0.02, (duration - t) / 0.02);
                if (fade <= 0)
                    continue;
                let value = 0;
                for (const hm of harmonics)
                    value += hm.amp * Math.sin(hm.omega * j);
                samples[start + j] += note.amp * fade * value;
            }
        }
        startTime += duration;
    }
    let peak = 0;
    for (let i = 0; i < n; i++)
        peak = Math.max(peak, Math.abs(samples[i]));
    if (peak > 0) {
        const gain = 0.88 / peak;
        for (let i = 0; i < n; i++)
            samples[i] *= gain;
    }
    return { sampleRate, channels: [samples] };
}
function progression(roots, intervals, timbre = 'sine', amp = 0.2) {
    return renderChords(roots.map((root) => ({
        notes: intervals.map((interval) => ({ midi: root + interval, amp, timbre })),
        duration: 1.5
    })));
}
function cSharpMinorSawBass(timbre, chordAmp, bassAmp) {
    const roots = [61, 66, 68, 61]; // C#m, F#m, G#m, C#m
    return renderChords(roots.map((root) => ({
        notes: MINOR_INTERVALS.map((interval) => ({
            midi: root + interval,
            amp: chordAmp,
            timbre
        })),
        bass: [{ midi: root - 24, amp: bassAmp, timbre: 'saw' }],
        duration: 1.5
    })));
}
function keyShape(key) {
    return { tonic: key.tonic, mode: key.mode };
}
describe('key profiles', () => {
    test('exposes six frozen built-in profiles with published weights and metadata', () => {
        expect(Object.keys(KEY_PROFILES).sort()).toEqual(Object.keys(EXPECTED_PROFILES).sort());
        expect(Object.isFrozen(KEY_PROFILES)).toBe(true);
        for (const [id, expected] of Object.entries(EXPECTED_PROFILES)) {
            const profile = KEY_PROFILES[id];
            expect(profile.id).toBe(id);
            expect(profile.name?.length).toBeGreaterThan(0);
            expect(profile.source?.length).toBeGreaterThan(0);
            expect(profile.major).toEqual(expected.major);
            expect(profile.minor).toEqual(expected.minor);
            expect(Object.isFrozen(profile)).toBe(true);
            expect(Object.isFrozen(profile.major)).toBe(true);
            expect(Object.isFrozen(profile.minor)).toBe(true);
            for (const value of [...profile.major, ...profile.minor]) {
                expect(Number.isFinite(value)).toBe(true);
                expect(value).toBeGreaterThanOrEqual(0);
            }
        }
        expect(KEY_PROFILES['krumhansl-kessler'].source).toContain('Krumhansl & Kessler (1982)');
        expect(KEY_PROFILES.temperley.source).toContain('Temperley (1999)');
        expect(KEY_PROFILES['temperley-kostka-payne'].source).toContain('Temperley (2007)');
        expect(KEY_PROFILES['temperley-kostka-payne'].source).toContain('Temperley 1999');
        expect(KEY_PROFILES.shaath.source).toContain("Sha'ath (2011)");
        expect(KEY_PROFILES.edma.source).toContain('Faraldo et al. (2016)');
        expect(KEY_PROFILES.bgate.source).toContain('Faraldo et al. (2017)');
    });
    test('scores rotated profiles around the circle transposition-invariantly', () => {
        for (const mode of ['major', 'minor']) {
            const weights = KEY_PROFILES.shaath[mode];
            const base = new Float64Array(120);
            for (let pc = 0; pc < 12; pc++)
                base[pc * 10] = weights[pc];
            const baseResult = estimateKeyFromHistogram(base, 0, 0);
            expect(baseResult.tonic).toBe('C');
            expect(baseResult.mode).toBe(mode);
            expect(baseResult.profile).toBe('shaath');
            for (let shift = 1; shift < 12; shift++) {
                const shifted = new Float64Array(120);
                for (let pc = 0; pc < 12; pc++)
                    shifted[((pc + shift) % 12) * 10] = weights[pc];
                const result = estimateKeyFromHistogram(shifted, 0, 0);
                expect(result.tonic).toBe(TONIC_NAMES[shift]);
                expect(result.mode).toBe(mode);
                expect(result.profile).toBe('shaath');
                expect(result.confidence).toBeCloseTo(baseResult.confidence, 10);
            }
        }
    });
    test('validates custom profiles, copies arrays and falls back to Shaath on invalid input', () => {
        const major = Array.from({ length: 12 }, (_, i) => i + 1);
        const minor = Array.from({ length: 12 }, (_, i) => 12 - i);
        const custom = {
            id: '  my-profile  ',
            name: ' My Profile ',
            source: ' Test source ',
            major,
            minor
        };
        const resolved = resolveKeyProfile(custom);
        expect(resolved.profileId).toBe('my-profile');
        expect(resolved.profile).toEqual({
            id: 'my-profile',
            name: 'My Profile',
            source: 'Test source',
            major,
            minor
        });
        expect(resolved.profile.major).not.toBe(major);
        expect(resolved.profile.minor).not.toBe(minor);
        expect(Object.isFrozen(resolved.profile)).toBe(true);
        major[0] = 99;
        expect(resolved.profile.major[0]).toBe(1);
        const noId = resolveKeyProfile({ major: Array(12).fill(1), minor: Array(12).fill(2) });
        expect(noId.profileId).toBe('custom');
        expect(noId.profile.id).toBe('custom');
        const ones11 = [...Array.from({ length: 11 }, () => 1), Number.NaN];
        const invalid = [
            'not-a-profile',
            42,
            null,
            undefined,
            [1, 2, 3],
            { major: Array(11).fill(1), minor: Array(12).fill(1) },
            { major: ones11, minor: Array(12).fill(1) },
            {
                major: Array(12).fill(1),
                minor: [...Array.from({ length: 11 }, () => 1), Number.POSITIVE_INFINITY]
            }
        ];
        for (const value of invalid) {
            const fallback = resolveKeyProfile(value);
            expect(fallback.profileId).toBe('shaath');
            expect(fallback.profile).toBe(KEY_PROFILES.shaath);
        }
    });
    test('defaults to Shaath, records custom ids and falls back on invalid analyzeAudio profiles', () => {
        const input = progression([60, 65, 67, 60], MAJOR_INTERVALS);
        const baseline = analyzeAudio(input);
        expect(baseline.key.profile).toBe('shaath');
        expect(keyShape(baseline.key)).toEqual({ tonic: 'C', mode: 'major' });
        const custom = {
            id: '  kk-copy  ',
            name: 'KK copy',
            major: [...KEY_PROFILES['krumhansl-kessler'].major],
            minor: [...KEY_PROFILES['krumhansl-kessler'].minor]
        };
        const customResult = analyzeAudio(input, { keyProfile: custom });
        expect(customResult.key.profile).toBe('kk-copy');
        expect(keyShape(customResult.key)).toEqual(keyShape(baseline.key));
        const anonymous = {
            major: [...KEY_PROFILES['krumhansl-kessler'].major],
            minor: [...KEY_PROFILES['krumhansl-kessler'].minor]
        };
        expect(analyzeAudio(input, { keyProfile: anonymous }).key.profile).toBe('custom');
        const invalidProfiles = [
            'missing-profile',
            null,
            7,
            { major: Array(11).fill(1), minor: Array(12).fill(1) },
            { major: Array(12).fill(Number.NaN), minor: Array(12).fill(1) }
        ];
        for (const invalid of invalidProfiles) {
            const result = analyzeAudio(input, { keyProfile: invalid });
            expect(result.key).toEqual(baseline.key);
            expect(result.key.profile).toBe('shaath');
        }
        const silentInput = {
            sampleRate: 44100,
            channels: [new Float32Array(4410)]
        };
        expect(analyzeAudio(silentInput, { keyProfile: 'edma' }).key).toEqual({
            tonic: 'C',
            mode: 'major',
            confidence: 0,
            openKey: '1d',
            profile: 'edma'
        });
        const silentCustom = analyzeAudio(silentInput, { keyProfile: custom });
        expect(silentCustom.key.profile).toBe('kk-copy');
        expect(silentCustom.key.confidence).toBe(0);
    });
    test('restores Krumhansl-Kessler behavior and pins real-track chroma fixtures', () => {
        const baseHistogram = Float64Array.from(REAL_TRACK_BASE_CHROMA.histogram);
        const defaultResult = estimateKeyFromHistogram(baseHistogram, REAL_TRACK_BASE_CHROMA.tuningCos, REAL_TRACK_BASE_CHROMA.tuningSin);
        expect(defaultResult.profile).toBe('shaath');
        expect(defaultResult.tonic).toBe('C#');
        expect(defaultResult.mode).toBe('minor');
        expect(defaultResult.openKey).toBe('5m');
        expect(defaultResult.confidence).toBeCloseTo(0.3089013, 6);
        expect(estimateKeyFromHistogram(baseHistogram, REAL_TRACK_BASE_CHROMA.tuningCos, REAL_TRACK_BASE_CHROMA.tuningSin, 'shaath')).toEqual(defaultResult);
        const kkResult = estimateKeyFromHistogram(baseHistogram, REAL_TRACK_BASE_CHROMA.tuningCos, REAL_TRACK_BASE_CHROMA.tuningSin, 'krumhansl-kessler');
        expect(kkResult.profile).toBe('krumhansl-kessler');
        expect(kkResult.tonic).toBe('C#');
        expect(kkResult.mode).toBe('major');
        expect(kkResult.openKey).toBe('8d');
        expect(kkResult.confidence).toBeCloseTo(0.0066842, 6);
        const attenuated = estimateKeyFromHistogram(Float64Array.from(REAL_TRACK_ATTENUATED_CHROMA.histogram), REAL_TRACK_ATTENUATED_CHROMA.tuningCos, REAL_TRACK_ATTENUATED_CHROMA.tuningSin);
        expect(attenuated.profile).toBe('shaath');
        expect(attenuated.tonic).toBe('C#');
        expect(attenuated.mode).toBe('minor');
        expect(attenuated.confidence).toBeCloseTo(0.5693241, 6);
        const attenuatedKk = estimateKeyFromHistogram(Float64Array.from(REAL_TRACK_ATTENUATED_CHROMA.histogram), REAL_TRACK_ATTENUATED_CHROMA.tuningCos, REAL_TRACK_ATTENUATED_CHROMA.tuningSin, 'krumhansl-kessler');
        expect(attenuatedKk.profile).toBe('krumhansl-kessler');
        expect(attenuatedKk.tonic).toBe('C#');
        expect(attenuatedKk.mode).toBe('minor');
        expect(attenuatedKk.confidence).toBeCloseTo(0.34992, 6);
        const featurelessKk = estimateKeyFromHistogram(new Float64Array(120), 0, 0, 'krumhansl-kessler');
        expect(featurelessKk).toMatchObject({
            tonic: 'C',
            mode: 'major',
            confidence: 0,
            openKey: '1d',
            profile: 'krumhansl-kessler'
        });
    });
});
describe('legacy PreAnalysis key profiles', () => {
    const input = progression([60, 65, 67, 60], MAJOR_INTERVALS);
    const valid = analyzeAudio(input);
    const clone = () => JSON.parse(serializePreAnalysis(valid));
    test('missing profile in legacy serialized data normalizes to Krumhansl-Kessler', () => {
        const raw = clone();
        delete raw.key.profile;
        const parsed = parsePreAnalysis(raw);
        expect(parsed.key.profile).toBe('krumhansl-kessler');
        expect(parsed.key.tonic).toBe(valid.key.tonic);
        expect(parsed.key.mode).toBe(valid.key.mode);
        expect(parsed.key.confidence).toBe(valid.key.confidence);
        expect(parsed.key.openKey).toBe(valid.key.openKey);
        const roundTrip = parsePreAnalysis(JSON.parse(serializePreAnalysis(parsed)));
        expect(roundTrip).toEqual(parsed);
    });
    test('preserves present profile strings and rejects invalid profile values', () => {
        const raw = clone();
        raw.key.profile = 'custom-profile';
        const parsed = parsePreAnalysis(raw);
        expect(parsed.key.profile).toBe('custom-profile');
        expect(parsePreAnalysis(JSON.parse(serializePreAnalysis(parsed)))).toEqual(parsed);
        const invalidValues = [null, true, 42, '', '   ', []];
        for (const profile of invalidValues) {
            const bad = clone();
            bad.key.profile = profile;
            expect(() => parsePreAnalysis(bad)).toThrow(/Invalid PreAnalysis/);
        }
        for (const profile of [null, true, 42, '', '   ', []]) {
            const bad = clone();
            bad.key.profile = profile;
            expect(() => parsePreAnalysis(bad)).toThrow(/key\.profile/);
        }
    });
});
describe('synthetic C# minor saw-bass matrix', () => {
    test('default Shaath and opt-in attenuation resolve moderate saw-bass C#m cases that KK calls C# major', () => {
        const cases = [
            {
                name: 'sine chords with moderate single-octave saw bass',
                input: cSharpMinorSawBass('sine', 0.18, 0.3),
                defaultConfidence: 0.061883,
                attenuatedConfidence: 0.434572
            },
            {
                name: 'saw chords with saw bass',
                input: cSharpMinorSawBass('saw', 0.18, 0.45),
                defaultConfidence: 0.219435,
                attenuatedConfidence: 0.395804
            },
            {
                name: 'harmonic chords with saw bass',
                input: cSharpMinorSawBass('harmonic', 0.22, 0.45),
                defaultConfidence: 0.144999,
                attenuatedConfidence: 0.411344
            }
        ];
        for (const fixture of cases) {
            const def = analyzeAudio(fixture.input);
            expect(def.key.profile).toBe('shaath');
            expect(keyShape(def.key)).toEqual({ tonic: 'C#', mode: 'minor' });
            expect(def.key.confidence).toBeCloseTo(fixture.defaultConfidence, 5);
            const kk = analyzeAudio(fixture.input, { keyProfile: 'krumhansl-kessler' });
            expect(kk.key.profile).toBe('krumhansl-kessler');
            expect(keyShape(kk.key)).toEqual({ tonic: 'C#', mode: 'major' });
            const attenuated = analyzeAudio(fixture.input, { keyHarmonicAttenuation: true });
            expect(attenuated.key.profile).toBe('shaath');
            expect(keyShape(attenuated.key)).toEqual({ tonic: 'C#', mode: 'minor' });
            expect(attenuated.key.confidence).toBeCloseTo(fixture.attenuatedConfidence, 5);
            expect(attenuated.key.confidence).toBeGreaterThan(def.key.confidence);
            const attenuatedKk = analyzeAudio(fixture.input, {
                keyProfile: 'krumhansl-kessler',
                keyHarmonicAttenuation: true
            });
            expect(attenuatedKk.key.profile).toBe('krumhansl-kessler');
            expect(keyShape(attenuatedKk.key)).toEqual({ tonic: 'C#', mode: 'minor' });
            expect(parsePreAnalysis(JSON.parse(serializePreAnalysis(def)))).toEqual(def);
        }
    });
    test('C major and A/F# minor controls stay correct under default, KK and attenuated scoring', () => {
        const controls = [
            { input: progression([60, 65, 67, 60], MAJOR_INTERVALS), tonic: 'C', mode: 'major' },
            { input: progression([57, 62, 64, 57], MINOR_INTERVALS), tonic: 'A', mode: 'minor' },
            { input: progression([66, 71, 73, 66], MINOR_INTERVALS), tonic: 'F#', mode: 'minor' }
        ];
        for (const control of controls) {
            const expected = { tonic: control.tonic, mode: control.mode };
            const def = analyzeAudio(control.input);
            expect(def.key.profile).toBe('shaath');
            expect(keyShape(def.key)).toEqual(expected);
            const kk = analyzeAudio(control.input, { keyProfile: 'krumhansl-kessler' });
            expect(kk.key.profile).toBe('krumhansl-kessler');
            expect(keyShape(kk.key)).toEqual(expected);
            const attenuated = analyzeAudio(control.input, { keyHarmonicAttenuation: true });
            expect(attenuated.key.profile).toBe('shaath');
            expect(keyShape(attenuated.key)).toEqual(expected);
        }
    });
});
describe('key harmonic attenuation option', () => {
    test('resolves boolean and numeric options to an alpha in 0..1', () => {
        expect(resolveHarmonicAttenuation(undefined)).toBe(0);
        expect(resolveHarmonicAttenuation(false)).toBe(0);
        expect(resolveHarmonicAttenuation(0)).toBe(0);
        expect(resolveHarmonicAttenuation(-0.5)).toBe(0);
        expect(resolveHarmonicAttenuation(Number.NaN)).toBe(0);
        expect(resolveHarmonicAttenuation(Number.POSITIVE_INFINITY)).toBe(0);
        expect(resolveHarmonicAttenuation('0.5')).toBe(0);
        expect(resolveHarmonicAttenuation(true)).toBe(0.5);
        expect(resolveHarmonicAttenuation(0.25)).toBe(0.25);
        expect(resolveHarmonicAttenuation(1)).toBe(1);
        expect(resolveHarmonicAttenuation(2)).toBe(1);
    });
    test('analyzeAudio wires off/true/0.5/clamped/invalid attenuation values consistently', () => {
        const input = cSharpMinorSawBass('sine', 0.18, 0.3);
        const off = analyzeAudio(input);
        expect(keyShape(off.key)).toEqual({ tonic: 'C#', mode: 'minor' });
        const disabledOptions = [
            undefined,
            false,
            0,
            -1,
            Number.NaN,
            Number.POSITIVE_INFINITY,
            '0.5'
        ];
        for (const keyHarmonicAttenuation of disabledOptions) {
            const result = analyzeAudio(input, { keyHarmonicAttenuation });
            expect(result.key).toEqual(off.key);
        }
        const enabledTrue = analyzeAudio(input, { keyHarmonicAttenuation: true });
        const enabledHalf = analyzeAudio(input, { keyHarmonicAttenuation: 0.5 });
        expect(enabledTrue.key).toEqual(enabledHalf.key);
        expect(enabledTrue.key.profile).toBe('shaath');
        expect(keyShape(enabledTrue.key)).toEqual({ tonic: 'C#', mode: 'minor' });
        expect(enabledTrue.key.confidence).toBeGreaterThan(off.key.confidence);
        const alphaOne = analyzeAudio(input, { keyHarmonicAttenuation: 1 });
        const clampedAboveOne = analyzeAudio(input, { keyHarmonicAttenuation: 3 });
        expect(clampedAboveOne.key).toEqual(alphaOne.key);
        expect(alphaOne.key.confidence).toBeGreaterThan(enabledHalf.key.confidence);
    });
    test('computeChromaFeatures keeps the disabled path bit-identical and attenuates harmonic energy', () => {
        const sampleRate = 22050;
        const samples = new Float32Array(sampleRate);
        for (let i = 0; i < samples.length; i++) {
            const t = i / sampleRate;
            let saw = 0;
            for (let h = 1; h <= 10; h++) {
                saw += Math.sin(2 * Math.PI * 69.2957 * h * t) / h;
            }
            samples[i] = 0.25 * (saw + 0.4 * Math.sin(2 * Math.PI * 329.6276 * t));
        }
        const base = computeChromaFeatures(samples, sampleRate, {
            windowSize: 2048,
            hopSize: 2048
        });
        const offZero = computeChromaFeatures(samples, sampleRate, {
            windowSize: 2048,
            hopSize: 2048,
            harmonicAttenuation: 0
        });
        const offFalse = computeChromaFeatures(samples, sampleRate, {
            windowSize: 2048,
            hopSize: 2048,
            harmonicAttenuation: false
        });
        for (const off of [offZero, offFalse]) {
            expect(Array.from(off.pitchHistogram)).toEqual(Array.from(base.pitchHistogram));
            expect(off.tuningCos).toBe(base.tuningCos);
            expect(off.tuningSin).toBe(base.tuningSin);
        }
        const attenuated = computeChromaFeatures(samples, sampleRate, {
            windowSize: 2048,
            hopSize: 2048,
            harmonicAttenuation: true
        });
        const total = (histogram) => histogram.reduce((sum, value) => sum + value, 0);
        expect(total(attenuated.pitchHistogram)).toBeGreaterThan(0);
        expect(total(attenuated.pitchHistogram)).toBeLessThan(total(base.pitchHistogram));
        expect(Math.hypot(attenuated.tuningCos, attenuated.tuningSin)).toBeLessThan(Math.hypot(base.tuningCos, base.tuningSin));
    });
});
