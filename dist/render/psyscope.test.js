import { describe, expect, test } from 'bun:test';
import { resolveLayerPaint, resolveLayerParams, resolveLayerView } from '../core/layer.js';
import { psyscopeDefinition } from './layers/psyscope.js';
const POINTS = 2048;
function pre(bpm = 120, offset = 0) {
    return {
        version: 1,
        duration: 10,
        sampleRate: 48000,
        peaks: { tiers: [{ peaksPerSecond: 10, min: [0], max: [0] }] },
        waveform: new Array(256).fill(0),
        onsets: [],
        beat: { bpm, offset, confidence: 0.9, beats: [], candidates: [bpm] },
        key: { tonic: 'C', mode: 'major', confidence: 0.8, openKey: '1d' }
    };
}
function cycleSample(channel, time) {
    if (time < 0)
        return 0;
    if (channel === 'mix')
        return Math.sin(time * 4) * 0.5;
    if (channel === 'left')
        return Math.cos(time * 3) * 0.4;
    if (channel === 'right')
        return Math.sin(time * 5) * 0.3;
    if (channel === 'mid')
        return (cycleSample('left', time) + cycleSample('right', time)) * 0.5;
    return (cycleSample('left', time) - cycleSample('right', time)) * 0.5;
}
function fallbackSample(channel) {
    if (channel === 'mix')
        return 0.75;
    if (channel === 'left')
        return 0.5;
    if (channel === 'right')
        return 0.25;
    if (channel === 'mid')
        return 0.375;
    return 0.125;
}
function makeFrame(options) {
    const playhead = options.playhead;
    const playing = options.playing ?? true;
    const historySeconds = options.historySeconds ?? 2.5;
    const preAnalysis = options.preAnalysis === undefined ? pre() : options.preAnalysis;
    const view = resolveLayerView(psyscopeDefinition.view, options.view ?? {});
    const paint = resolveLayerPaint(psyscopeDefinition.paint, options.paint ?? {});
    const waveformWindow = (windowOptions = {}) => {
        const points = Math.max(2, Math.floor(windowOptions.points ?? 1024));
        const channel = windowOptions.channel ?? 'mix';
        const samples = new Float32Array(points);
        if (windowOptions.startTime !== undefined && windowOptions.endTime !== undefined) {
            const startTime = windowOptions.startTime;
            const endTime = Math.max(startTime, windowOptions.endTime);
            const seconds = endTime - startTime;
            const denominator = Math.max(1, points - 1);
            for (let i = 0; i < points; i += 1) {
                const time = startTime + (seconds * i) / denominator;
                samples[i] = cycleSample(channel, time);
            }
            return {
                samples,
                sampleRate: 1000,
                seconds,
                startTime,
                endTime,
                beatAligned: false,
                playhead,
                historySeconds
            };
        }
        const seconds = windowOptions.seconds ?? 0.5;
        samples.fill(fallbackSample(channel));
        return {
            samples,
            sampleRate: 1000,
            seconds,
            startTime: playhead - seconds,
            endTime: playhead,
            beatAligned: false,
            playhead,
            historySeconds
        };
    };
    const frame = {
        spectrum: null,
        view,
        params: resolveLayerParams(psyscopeDefinition, { gain: 1 }),
        paint,
        transform: { opacity: 1 },
        effects: { blur: 0, hue: 0, brightness: 0, saturation: 1 },
        width: 400,
        height: 200,
        aspect: 2,
        time: playhead,
        dt: 0.016,
        frame: 0,
        layerId: 'psyscope',
        preAnalysis,
        playhead,
        playing,
        bpm: preAnalysis?.beat?.bpm ?? 0,
        signal: () => 0,
        waveformSnapshot: () => ({
            samples: new Float32Array(2),
            sampleRate: 1000,
            channel: 'mix',
            points: 2
        }),
        waveformWindow
    };
    return frame;
}
function setup() {
    const instance = psyscopeDefinition.create({
        canvas: null,
        renderer: null,
        scene: null,
        width: 400,
        height: 200
    });
    const mesh = instance.object;
    const wave = mesh.material.uniforms.uWave.value;
    return {
        instance,
        uniforms: mesh.material.uniforms,
        data: wave.image.data
    };
}
function channelAt(data, index, channel) {
    const offset = channel === 'left' ? 0 : channel === 'right' ? 1 : 2;
    return data[index * 4 + offset] ?? 0;
}
function sweepCount(phase) {
    if (phase <= 0)
        return 1;
    return Math.min(POINTS, Math.floor(phase * (POINTS - 1)) + 1);
}
describe('Psyscope beat-lock configuration', () => {
    test('view owns beat-lock window, subdivision mode and persistence behavior', () => {
        expect(resolveLayerView(psyscopeDefinition.view, {})).toEqual({
            beats: 1,
            seconds: 0.5,
            channels: ['left', 'right', 'mix'],
            subdivision: 'off',
            persist: true
        });
        const configured = resolveLayerView(psyscopeDefinition.view, {
            beats: 2,
            seconds: 1,
            subdivision: '16ths',
            persist: false
        });
        expect(configured.subdivision).toBe('16ths');
        expect(configured.persist).toBe(false);
        expect(configured.beats).toBe(2);
        const invalid = resolveLayerView(psyscopeDefinition.view, {
            subdivision: '32nds',
            persist: 'nope'
        });
        expect(invalid.subdivision).toBe('off');
        expect(invalid.persist).toBe(true);
        expect(resolveLayerParams(psyscopeDefinition, { gain: 4 })).toEqual({ gain: 3 });
    });
    test('maps every declared style value to its uniform index, including aliases', () => {
        const { instance, uniforms } = setup();
        try {
            const styles = [
                ['fill', 0],
                ['smooth', 1],
                ['line', 2],
                ['ghost', 3]
            ];
            for (const [style, index] of styles) {
                instance.update(makeFrame({ playhead: 0.1, paint: { style }, preAnalysis: pre(120, 0) }));
                expect(uniforms.uStyle.value).toBe(index);
            }
        }
        finally {
            instance.dispose();
        }
    });
    test('paint owns beat and subdivision grid styling plus channel colors', () => {
        const paint = resolveLayerPaint(psyscopeDefinition.paint, {
            left: '#111111',
            right: '#222222',
            mix: '#333333',
            grid: { show: false, color: '#445566', width: 3 },
            subdivisions: { color: '#778899', width: 1.5 }
        });
        expect(paint.left.color).toBe('#111111');
        expect(paint.right.color).toBe('#222222');
        expect(paint.mix.color).toBe('#333333');
        expect(paint.grid.show).toBe(false);
        expect(paint.grid.color.color).toBe('#445566');
        expect(paint.grid.width).toBe(3);
        expect(paint.subdivisions.color.color).toBe('#778899');
        expect(paint.subdivisions.width).toBe(1.5);
        const palette = resolveLayerPaint(psyscopeDefinition.paint, {
            palette: { grid: '#aaaaaa', subdivision: '#bbbbbb' }
        });
        expect(palette.grid.color.color).toBe('#aaaaaa');
        expect(palette.subdivisions.color.color).toBe('#bbbbbb');
    });
});
describe('Psyscope beat-locked persistence', () => {
    test('overwrites left to right, keeps old trace across natural boundaries and pauses frozen', () => {
        const { instance, data } = setup();
        const frame = (playhead, playing = true) => instance.update(makeFrame({ playhead, playing, preAnalysis: pre(120, 0) }));
        frame(0.1);
        const firstCount = sweepCount(0.1 / 0.5);
        for (let i = 0; i < firstCount; i += 1) {
            const time = (i / (POINTS - 1)) * 0.5;
            expect(channelAt(data, i, 'mix')).toBeCloseTo(cycleSample('mix', time), 5);
            expect(channelAt(data, i, 'left')).toBeCloseTo(cycleSample('left', time), 5);
            expect(channelAt(data, i, 'right')).toBeCloseTo(cycleSample('right', time), 5);
        }
        expect(channelAt(data, firstCount, 'mix')).toBe(0);
        frame(0.3);
        const secondCount = sweepCount(0.3 / 0.5);
        expect(secondCount).toBeGreaterThan(firstCount);
        expect(channelAt(data, secondCount - 1, 'mix')).toBeCloseTo(cycleSample('mix', ((secondCount - 1) / (POINTS - 1)) * 0.5), 5);
        // The unswept tail from the first frame remains zero, not yet overwritten.
        expect(channelAt(data, secondCount, 'mix')).toBe(0);
        // Nearly fill the first cycle, then cross into cycle 1.
        frame(0.49999);
        const filledCount = sweepCount(0.49999 / 0.5);
        expect(filledCount).toBe(POINTS - 1);
        expect(channelAt(data, POINTS - 2, 'mix')).toBeCloseTo(cycleSample('mix', ((POINTS - 2) / (POINTS - 1)) * 0.5), 5);
        frame(0.51);
        const nextCount = sweepCount((0.51 - 0.5) / 0.5);
        expect(nextCount).toBeLessThan(60);
        for (let i = 0; i < nextCount; i += 1) {
            const time = 0.5 + (i / (POINTS - 1)) * 0.5;
            expect(channelAt(data, i, 'mix')).toBeCloseTo(cycleSample('mix', time), 5);
        }
        // Ahead of the new sweep, the previous cycle's trace persists until overwritten.
        for (const index of [nextCount, 200, 1500, POINTS - 2]) {
            const previousTime = (index / (POINTS - 1)) * 0.5;
            expect(channelAt(data, index, 'mix')).toBeCloseTo(cycleSample('mix', previousTime), 5);
        }
        const frozen = Array.from(data);
        frame(0.51, false);
        expect(Array.from(data)).toEqual(frozen);
        instance.dispose();
    });
    test('clears persisted trace on backwards seeks and long forward jumps', () => {
        const { instance, data } = setup();
        const frame = (playhead, playing = true) => instance.update(makeFrame({ playhead, playing, preAnalysis: pre(120, 0) }));
        frame(0.49999);
        frame(0.51);
        expect(channelAt(data, 1500, 'mix')).not.toBe(0);
        const frozenOld = Array.from(data);
        // Jump more than one cycle forward from 0.51 to 1.05: reset before sweeping.
        frame(1.05);
        const jumpCount = sweepCount((1.05 - 1.0) / 0.5);
        expect(channelAt(data, jumpCount, 'mix')).toBe(0);
        expect(channelAt(data, 1500, 'mix')).toBe(0);
        expect(frozenOld[1500 * 4 + 2]).not.toBe(0);
        frame(1.4);
        expect(channelAt(data, 1500, 'mix')).not.toBe(0);
        // Backwards seek resets and resumes at the new cycle phase.
        frame(1.1);
        const seekCount = sweepCount((1.1 - 1.0) / 0.5);
        expect(channelAt(data, seekCount, 'mix')).toBe(0);
        expect(channelAt(data, 1500, 'mix')).toBe(0);
        expect(channelAt(data, 0, 'mix')).toBeCloseTo(cycleSample('mix', 1.0), 5);
        instance.dispose();
    });
    test('persist false clears the unswept region while persist true keeps it', () => {
        const persistent = setup();
        const transient = setup();
        const cycleFrame = (playhead) => makeFrame({ playhead, preAnalysis: pre(120, 0) });
        for (const layer of [persistent, transient]) {
            layer.instance.update(cycleFrame(0.49999));
            layer.instance.update(cycleFrame(0.51));
        }
        expect(channelAt(persistent.data, 1500, 'mix')).not.toBe(0);
        // A second instance configured with persist false clears the tail each frame.
        transient.instance.update(makeFrame({
            playhead: 0.52,
            preAnalysis: pre(120, 0),
            view: { persist: false }
        }));
        const count = sweepCount((0.52 - 0.5) / 0.5);
        expect(channelAt(transient.data, 1500, 'mix')).toBe(0);
        expect(channelAt(transient.data, count - 1, 'mix')).toBeCloseTo(cycleSample('mix', 0.5 + ((count - 1) / (POINTS - 1)) * 0.5), 5);
        // The default persistent instance still keeps the previous trace at the same playhead.
        persistent.instance.update(makeFrame({ playhead: 0.52, preAnalysis: pre(120, 0) }));
        expect(channelAt(persistent.data, 1500, 'mix')).not.toBe(0);
        persistent.instance.dispose();
        transient.instance.dispose();
    });
});
describe('Psyscope fallback and grid uniforms', () => {
    test('falls back to free-running seconds without a beat grid when BPM is absent', () => {
        const { instance, uniforms, data } = setup();
        instance.update(makeFrame({ playhead: 0.25, preAnalysis: null }));
        expect(uniforms.uBeatAligned.value).toBe(0);
        expect(uniforms.uBeats.value).toBe(0);
        expect(uniforms.uSubdivPerBeat.value).toBe(0);
        for (let i = 0; i < POINTS; i += 1) {
            expect(channelAt(data, i, 'mix')).toBeCloseTo(0.75, 5);
            expect(channelAt(data, i, 'left')).toBeCloseTo(0.5, 5);
            expect(channelAt(data, i, 'right')).toBeCloseTo(0.25, 5);
        }
        instance.dispose();
    });
    test('falls back when the configured cycle exceeds waveform history', () => {
        const { instance, uniforms, data } = setup();
        instance.update(makeFrame({
            playhead: 1,
            preAnalysis: pre(60, 0),
            view: { beats: 4 },
            historySeconds: 2.5
        }));
        expect(uniforms.uBeatAligned.value).toBe(0);
        expect(uniforms.uBeats.value).toBe(0);
        expect(uniforms.uSubdivPerBeat.value).toBe(0);
        expect(channelAt(data, 0, 'mix')).toBeCloseTo(0.75, 5);
        expect(channelAt(data, POINTS - 1, 'mix')).toBeCloseTo(0.75, 5);
        instance.dispose();
    });
    test('sets fixed beat count and subdivision uniforms for off, 16ths and triplets', () => {
        const { instance, uniforms } = setup();
        const update = (subdivision) => instance.update(makeFrame({
            playhead: 0.2,
            preAnalysis: pre(120, 0),
            view: { beats: 2, subdivision }
        }));
        update('off');
        expect(uniforms.uBeatAligned.value).toBe(1);
        expect(uniforms.uBeats.value).toBe(2);
        expect(uniforms.uSubdivPerBeat.value).toBe(0);
        expect(uniforms.uShowGrid.value).toBe(1);
        update('16ths');
        expect(uniforms.uSubdivPerBeat.value).toBe(4);
        expect(uniforms.uBeats.value).toBe(2);
        update('triplets');
        expect(uniforms.uSubdivPerBeat.value).toBe(3);
        instance.update(makeFrame({
            playhead: 0.2,
            preAnalysis: pre(120, 0),
            view: { beats: 2, subdivision: '16ths' },
            paint: { grid: { show: false }, subdivisions: { width: 2.5 } }
        }));
        expect(uniforms.uShowGrid.value).toBe(0);
        expect(uniforms.uSubdivWidth.value).toBe(2.5);
        instance.dispose();
    });
});
