import { describe, expect, test } from 'bun:test';
import { resolveLayerParams, resolveLayerPaint, resolveLayerView } from '../core/layer.js';
import { lookaheadDefinition } from './layers/lookahead-waveform.js';
import { PEAK_BUCKETS } from './layers/lookahead-resample.js';
function makePeakTier(peaksPerSecond, amplitude) {
    const count = Math.ceil(peaksPerSecond * 2);
    return {
        peaksPerSecond,
        min: new Array(count).fill(-amplitude),
        max: new Array(count).fill(amplitude)
    };
}
const TIERS = [makePeakTier(10, 0.2), makePeakTier(50, 0.5), makePeakTier(200, 0.8)];
function makePreAnalysis() {
    return {
        version: 1,
        duration: 2,
        sampleRate: 48000,
        peaks: { tiers: TIERS },
        waveform: new Array(256).fill(0),
        onsets: [],
        beat: { bpm: 120, offset: 0, confidence: 0.9, beats: [], candidates: [120] },
        key: { tonic: 'C', mode: 'major', confidence: 0.8, openKey: '1d' }
    };
}
function makeFrame(options) {
    const view = resolveLayerView(lookaheadDefinition.view, {
        peaks: options.peaks ?? 'high',
        windowBeats: options.windowBeats ?? 1
    });
    const params = resolveLayerParams(lookaheadDefinition, {
        playheadFraction: options.playheadFraction ?? 0.25
    });
    const paint = resolveLayerPaint(lookaheadDefinition.paint, {});
    const preAnalysis = makePreAnalysis();
    const playhead = options.playhead ?? 1;
    const frame = {
        spectrum: null,
        view,
        params,
        paint,
        transform: { opacity: 1 },
        effects: { blur: 0, hue: 0, brightness: 0, saturation: 1 },
        width: 400,
        height: 200,
        aspect: 2,
        time: playhead,
        dt: 0.016,
        frame: 0,
        layerId: 'lookahead',
        preAnalysis,
        playhead,
        playing: true,
        bpm: 120,
        signal: () => 0,
        waveformSnapshot: () => {
            throw new Error('lookahead does not use waveformSnapshot');
        },
        waveformRaw: () => {
            throw new Error('lookahead does not use waveformRaw');
        },
        waveformWindow: () => {
            throw new Error('lookahead does not use waveformWindow');
        }
    };
    return frame;
}
function setup() {
    const instance = lookaheadDefinition.create({
        canvas: null,
        renderer: null,
        scene: null,
        width: 400,
        height: 200
    });
    const mesh = instance.object;
    const material = mesh.material;
    const peaksTexture = material.uniforms.uPeaks.value;
    return {
        instance,
        uniforms: material.uniforms,
        data: peaksTexture.image.data,
        peaksTexture
    };
}
function maxEnvelope(data) {
    let max = 0;
    for (let index = 0; index < PEAK_BUCKETS; index += 1) {
        const value = data[index * 4 + 1] ?? 0;
        if (value > max)
            max = value;
    }
    return max;
}
describe('lookahead peak choice', () => {
    test('validates low/high/auto and positive numeric choices, falling back to high', () => {
        for (const choice of ['low', 'high', 'auto', 64]) {
            expect(resolveLayerView(lookaheadDefinition.view, { peaks: choice }).peaks).toBe(choice);
        }
        expect(resolveLayerView(lookaheadDefinition.view, { peaks: 'bogus' }).peaks).toBe('high');
        expect(resolveLayerView(lookaheadDefinition.view, { peaks: -5 }).peaks).toBe('high');
        expect(resolveLayerView(lookaheadDefinition.view, { peaks: 0 }).peaks).toBe('high');
        expect(resolveLayerView(lookaheadDefinition.view, { peaks: Number.NaN }).peaks).toBe('high');
    });
    test('selects the highest tier for both auto and high, the lowest for low and nearest for numeric', () => {
        const cases = [
            ['low', 0.2],
            ['high', 0.8],
            ['auto', 0.8],
            [45, 0.5],
            [190, 0.8],
            [5, 0.2]
        ];
        for (const [peaks, expectedMax] of cases) {
            const { instance, data } = setup();
            try {
                instance.update(makeFrame({ peaks }));
                expect(maxEnvelope(data)).toBeCloseTo(expectedMax, 4);
            }
            finally {
                instance.dispose();
            }
        }
    });
});
describe('lookahead playheadFraction effective clamp', () => {
    test('validates 0..1 and clamps the rendered playhead/window fraction to 0..0.95', () => {
        expect(resolveLayerParams(lookaheadDefinition, {}).playheadFraction).toBe(0.25);
        expect(resolveLayerParams(lookaheadDefinition, { playheadFraction: 1 }).playheadFraction).toBe(1);
        expect(resolveLayerParams(lookaheadDefinition, { playheadFraction: -1 }).playheadFraction).toBe(0);
        expect(resolveLayerParams(lookaheadDefinition, { playheadFraction: 9 }).playheadFraction).toBe(1);
        const { instance, uniforms } = setup();
        try {
            instance.update(makeFrame({ playheadFraction: 1 }));
            expect(uniforms.uPlayheadX.value).toBeCloseTo(0.95, 6);
            // 1 beat at 120 BPM = 0.5 s; clamped fraction 0.95 puts the window start at 1 - 0.475 s.
            // Beat phase = (startTime - offset) / interval = 0.525 / 0.5 = 1.05.
            expect(uniforms.uBeatPhase.value).toBeCloseTo(1.05, 6);
            instance.update(makeFrame({ playheadFraction: 0.25 }));
            expect(uniforms.uPlayheadX.value).toBeCloseTo(0.25, 6);
        }
        finally {
            instance.dispose();
        }
    });
});
