import { describe, expect, test } from 'bun:test';
import { analyzeAudio, analyzeAudioAsync, serializePreAnalysis } from './index.js';
import { KEY_PROFILES } from './key-profiles.js';
function makeFixture(bpm, seconds, options = {}) {
    const sampleRate = options.sampleRate ?? 44100;
    const channelCount = options.channels ?? 1;
    const n = Math.round(sampleRate * seconds);
    const channels = Array.from({ length: channelCount }, () => new Float32Array(n));
    const period = 60 / bpm;
    let state = (options.seed ?? 123456) >>> 0;
    const rand = () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 4294967296;
    };
    for (let c = 0; c < channelCount; c++) {
        const channel = channels[c];
        for (let i = 0; i < n; i++) {
            const t = i / sampleRate;
            const base = Math.sin(2 * Math.PI * 220 * t) * 0.15 +
                Math.sin(2 * Math.PI * 330 * t + (c === 0 ? 0 : 0.4)) * 0.1;
            channel[i] = base + (options.noise ?? 0) * (rand() * 2 - 1);
        }
        for (let beat = 0.1; beat < seconds - 0.05; beat += period) {
            const start = Math.round(beat * sampleRate);
            if (start < 0 || start >= n)
                continue;
            channel[start] += 0.7 - 0.15 * c;
            if (start + 1 < n)
                channel[start + 1] -= 0.4;
        }
    }
    return { sampleRate, channels };
}
function assertExact(sync, asyncResult) {
    expect(asyncResult).toEqual(sync);
    expect(serializePreAnalysis(asyncResult)).toBe(serializePreAnalysis(sync));
}
describe('analyzeAudioAsync equivalence', () => {
    test('matches analyzeAudio exactly across fixtures and options', async () => {
        const fixtures = [
            {
                name: 'mono click grid',
                input: makeFixture(120, 2.2),
                options: { yieldEveryMs: 0 }
            },
            {
                name: 'stereo noisy grid with custom options',
                input: makeFixture(140, 2.4, { channels: 2, noise: 0.03 }),
                options: {
                    peaksPerSecond: [8, 16, 128],
                    minBpm: 80,
                    maxBpm: 180,
                    onsetThreshold: 2.5,
                    windowSize: 1024,
                    hopSize: 256,
                    keyProfile: {
                        id: 'custom-test',
                        major: [...KEY_PROFILES.temperley.major],
                        minor: [...KEY_PROFILES.temperley.minor]
                    },
                    keyHarmonicAttenuation: true,
                    yieldEveryMs: 0
                }
            },
            {
                name: 'silence',
                input: { sampleRate: 44100, channels: [new Float32Array(44100)] }
            },
            {
                name: 'mismatched stereo channels at 48 kHz',
                input: {
                    sampleRate: 48000,
                    channels: [
                        new Float32Array(48000 * 1.2).fill(0.2),
                        new Float32Array(48000 * 0.5)
                    ]
                }
            },
            {
                name: 'low sample rate 8 kHz',
                input: makeFixture(100, 1.5, { sampleRate: 8000 }),
                options: { peaksPerSecond: [4, 32] }
            },
            {
                name: 'short clip below waveform bucket count',
                input: { sampleRate: 11025, channels: [new Float32Array([0.5, -0.5, 0.25])] }
            },
            {
                name: 'high sample rate 96 kHz resampling path',
                input: makeFixture(128, 1.3, { sampleRate: 96000, channels: 2 }),
                options: { yieldEveryMs: 2 }
            }
        ];
        for (const { name, input, options } of fixtures) {
            const sync = analyzeAudio(input, options);
            const asyncResult = await analyzeAudioAsync(input, options);
            try {
                assertExact(sync, asyncResult);
            }
            catch (error) {
                throw new Error(`Mismatch for ${name}: ${String(error)}`, { cause: error });
            }
        }
    });
    test('rejects with the same validation errors as the synchronous API', async () => {
        const cases = [
            { input: null },
            { input: { sampleRate: 0, channels: [new Float32Array(8)] } },
            { input: { sampleRate: 44100, channels: [] } },
            { input: { sampleRate: 44100, channels: [new Float32Array(0)] } },
            { input: { sampleRate: 44100, channels: [null] } }
        ];
        for (const { input, options } of cases) {
            let syncMessage = '';
            try {
                analyzeAudio(input, options);
            }
            catch (error) {
                syncMessage =
                    error instanceof Error ? `${error.name}: ${error.message}` : String(error);
            }
            expect(syncMessage).not.toBe('');
            await expect(analyzeAudioAsync(input, options)).rejects.toThrow();
            const asyncError = await analyzeAudioAsync(input, options).catch((error) => error);
            expect(`${asyncError.name}: ${asyncError.message}`).toBe(syncMessage);
        }
    });
});
describe('analyzeAudioAsync progress and yielding', () => {
    test('reports monotonic staged progress ending with complete', async () => {
        const input = makeFixture(120, 1.8, { channels: 2 });
        const events = [];
        const result = await analyzeAudioAsync(input, {
            yieldEveryMs: 0,
            onProgress: (progress) => events.push({ ...progress })
        });
        expect(result.version).toBe(1);
        expect(events.length).toBeGreaterThan(20);
        const stages = [...new Set(events.map((event) => event.stage))];
        expect(stages).toEqual([
            'mix',
            'peaks',
            'resample',
            'onsets',
            'tempo',
            'chroma',
            'key',
            'complete'
        ]);
        let last = -1;
        for (const event of events) {
            expect(event.fraction).toBeGreaterThanOrEqual(last);
            expect(event.fraction).toBeGreaterThanOrEqual(0);
            expect(event.fraction).toBeLessThanOrEqual(1);
            expect(event.stageProgress).toBeGreaterThanOrEqual(0);
            expect(event.stageProgress).toBeLessThanOrEqual(1);
            last = event.fraction;
        }
        expect(events[events.length - 1]).toEqual({
            stage: 'complete',
            stageProgress: 1,
            fraction: 1
        });
    });
    test('silent input skips tonal stages and completes cleanly', async () => {
        const events = [];
        const result = await analyzeAudioAsync({ sampleRate: 44100, channels: [new Float32Array(22050)] }, { yieldEveryMs: 0, onProgress: (progress) => events.push(progress) });
        expect(result.onsets).toEqual([]);
        expect(result.waveform).toHaveLength(256);
        expect(result.waveform.every((value) => value === 0)).toBe(true);
        const stages = [...new Set(events.map((event) => event.stage))];
        expect(stages).toEqual(['mix', 'peaks', 'key', 'complete']);
        expect(events[events.length - 1]?.fraction).toBe(1);
    });
    test('yields to the event loop and lets timers run during analysis', async () => {
        const input = makeFixture(128, 2.5, { channels: 2, noise: 0.02 });
        let yields = 0;
        let progressCalls = 0;
        let timerFired = false;
        setTimeout(() => {
            timerFired = true;
        }, 0);
        const result = await analyzeAudioAsync(input, {
            yieldEveryMs: 0,
            onProgress: () => {
                progressCalls++;
            },
            yieldTo: async () => {
                yields++;
                await new Promise((resolve) => setTimeout(resolve, 0));
            }
        });
        expect(result.version).toBe(1);
        expect(yields).toBeGreaterThan(10);
        expect(progressCalls).toBeGreaterThanOrEqual(yields);
        expect(timerFired).toBe(true);
    });
    test('works with the default cross-environment yield without passing yieldTo', async () => {
        const input = makeFixture(110, 2.2);
        let ticks = 0;
        const timer = setInterval(() => {
            ticks++;
        }, 1);
        try {
            const sync = analyzeAudio(input);
            const asyncResult = await analyzeAudioAsync(input, { yieldEveryMs: 0 });
            assertExact(sync, asyncResult);
        }
        finally {
            clearInterval(timer);
        }
        expect(ticks).toBeGreaterThan(0);
    });
    test('honours AbortSignal before and during analysis', async () => {
        const input = makeFixture(120, 3, { channels: 2, noise: 0.02 });
        const preAborted = new AbortController();
        preAborted.abort(new Error('cancelled before start'));
        let preProgressCalls = 0;
        await expect(analyzeAudioAsync(input, {
            signal: preAborted.signal,
            yieldEveryMs: 0,
            onProgress: () => {
                preProgressCalls++;
            }
        })).rejects.toThrow('cancelled before start');
        expect(preProgressCalls).toBe(0);
        const controller = new AbortController();
        const stages = [];
        await expect(analyzeAudioAsync(input, {
            signal: controller.signal,
            yieldEveryMs: 0,
            onProgress: (progress) => {
                stages.push(progress.stage);
                if (progress.stage === 'onsets' && progress.stageProgress > 0.1) {
                    controller.abort();
                }
            }
        })).rejects.toMatchObject({ name: 'AbortError' });
        expect(stages).toContain('onsets');
        expect(stages).not.toContain('complete');
        expect(stages).not.toContain('chroma');
    });
    test('propagates progress callback errors', async () => {
        const input = makeFixture(120, 1.5);
        await expect(analyzeAudioAsync(input, {
            yieldEveryMs: 0,
            onProgress: () => {
                throw new Error('progress listener failed');
            }
        })).rejects.toThrow('progress listener failed');
    });
});
