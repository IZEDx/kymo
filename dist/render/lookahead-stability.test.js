import { describe, expect, test } from 'bun:test';
import { fillPeakWindow } from './layers/lookahead-resample.js';
import { createSmoothedPlaybackClock } from './media-clock.js';
function columnValues(out) {
    const values = [];
    for (let i = 0; i < out.length / 4; i += 1) {
        values.push({ min: out[i * 4], max: out[i * 4 + 1] });
    }
    return values;
}
function edgePosition(out, threshold = 0.45) {
    const columns = out.length / 4;
    for (let i = 1; i < columns; i += 1) {
        const previous = out[(i - 1) * 4 + 1];
        const current = out[i * 4 + 1];
        if (previous < threshold && current >= threshold) {
            return i - 1 + (threshold - previous) / (current - previous);
        }
    }
    return -1;
}
describe('lookahead peak resampling', () => {
    test('samples bucket centers and interpolates between neighbors continuously', () => {
        const tier = {
            peaksPerSecond: 10,
            min: [-0.2, -0.6],
            max: [0.4, 0.8]
        };
        const out = new Float32Array(4 * 4);
        fillPeakWindow(tier, 0, 0.2, out);
        // Bucket centers at 0.05 s and 0.15 s are reproduced exactly.
        const centered = new Float32Array(2 * 4);
        fillPeakWindow(tier, 0, 0.2, centered);
        expect(centered[0]).toBeCloseTo(-0.2, 6);
        expect(centered[1]).toBeCloseTo(0.4, 6);
        expect(centered[4]).toBeCloseTo(-0.6, 6);
        expect(centered[5]).toBeCloseTo(0.8, 6);
        // Edge columns fade in/out over half a bucket; interior columns linearly interpolate.
        const values = columnValues(out);
        expect(values[0].min).toBeCloseTo(-0.1, 6);
        expect(values[0].max).toBeCloseTo(0.2, 6);
        expect(values[1].min).toBeCloseTo(-0.3, 6);
        expect(values[1].max).toBeCloseTo(0.5, 6);
        expect(values[2].min).toBeCloseTo(-0.5, 6);
        expect(values[2].max).toBeCloseTo(0.7, 6);
        expect(values[3].min).toBeCloseTo(-0.3, 6);
        expect(values[3].max).toBeCloseTo(0.4, 6);
        for (let i = 0; i < out.length / 4; i += 1) {
            expect(out[i * 4 + 2]).toBe(0);
            expect(out[i * 4 + 3]).toBe(1);
        }
    });
    test('tiny playhead steps produce tiny continuous window changes without snapping', () => {
        const count = 160;
        const min = new Array(count);
        const max = new Array(count);
        for (let b = 0; b < count; b += 1) {
            const envelope = 0.25 + 0.6 * Math.abs(Math.sin(b * 0.17));
            max[b] = envelope;
            min[b] = -envelope * 0.75;
        }
        const tier = { peaksPerSecond: 8, min, max };
        const columns = 64;
        const span = 4;
        const step = 1e-4;
        const previous = new Float32Array(columns * 4);
        const current = new Float32Array(columns * 4);
        fillPeakWindow(tier, 1, 1 + span, previous);
        let maxJump = 0;
        let worstSlope = 0;
        let bigJumps = 0;
        for (let k = 1; k <= 2000; k += 1) {
            const start = 1 + k * step;
            fillPeakWindow(tier, start, start + span, current);
            let frameJump = 0;
            for (let i = 0; i < current.length; i += 1) {
                const delta = Math.abs(current[i] - previous[i]);
                if (delta > frameJump)
                    frameJump = delta;
            }
            maxJump = Math.max(maxJump, frameJump);
            worstSlope = Math.max(worstSlope, frameJump / step);
            if (frameJump > 0.05)
                bigJumps += 1;
            previous.set(current);
        }
        expect(maxJump).toBeLessThan(0.005);
        expect(worstSlope).toBeLessThan(20);
        expect(bigJumps).toBe(0);
    });
    test('a moving feature edge shifts monotonically with small playhead increments', () => {
        const count = 160;
        const min = new Array(count).fill(0);
        const max = new Array(count).fill(0);
        for (let b = 20; b < 25; b += 1) {
            max[b] = 0.9;
            min[b] = -0.5;
        }
        const tier = { peaksPerSecond: 8, min, max };
        const columns = 64;
        const span = 4;
        const out = new Float32Array(columns * 4);
        const start0 = 1;
        const step = 0.002;
        let firstEdge = -1;
        let previousEdge = -1;
        let maxEdgeStep = 0;
        let backwards = 0;
        for (let k = 0; k < 100; k += 1) {
            const start = start0 + k * step;
            fillPeakWindow(tier, start, start + span, out);
            const edge = edgePosition(out);
            expect(edge).toBeGreaterThanOrEqual(0);
            if (k === 0)
                firstEdge = edge;
            if (previousEdge >= 0) {
                const delta = edge - previousEdge;
                if (delta > 1e-6)
                    backwards += 1;
                maxEdgeStep = Math.max(maxEdgeStep, Math.abs(delta));
            }
            previousEdge = edge;
        }
        expect(backwards).toBe(0);
        expect(maxEdgeStep).toBeLessThan(0.25);
        // The feature has moved left by about step * 99 / span * columns (~3.2 columns).
        expect(firstEdge - previousEdge).toBeGreaterThan(2.5);
    });
    test('pre-roll, track end and out-of-range samples stay finite and stable', () => {
        const tier = {
            peaksPerSecond: 4,
            min: [-0.4, -0.5, -0.6, 0.1],
            max: [0.8, 0.7, 0.5, 0.2]
        };
        const out = new Float32Array(16 * 4);
        fillPeakWindow(tier, -0.5, 1.5, out);
        for (let i = 0; i < out.length; i += 1)
            expect(Number.isFinite(out[i])).toBe(true);
        // Columns wholly before t = 0 are zero.
        for (let i = 0; i < 4; i += 1) {
            expect(out[i * 4]).toBe(0);
            expect(out[i * 4 + 1]).toBe(0);
            expect(out[i * 4 + 3]).toBe(1);
        }
        // Columns after the track end are zero.
        for (let i = 13; i < 16; i += 1) {
            expect(out[i * 4]).toBe(0);
            expect(out[i * 4 + 1]).toBe(0);
            expect(out[i * 4 + 3]).toBe(1);
        }
        // Sliding across the start boundary is continuous.
        const previous = new Float32Array(16 * 4);
        const current = new Float32Array(16 * 4);
        fillPeakWindow(tier, -0.4, 1.2, previous);
        let maxJump = 0;
        for (let k = 1; k <= 500; k += 1) {
            const start = -0.4 + k * 1e-4;
            fillPeakWindow(tier, start, start + 1.6, current);
            for (let i = 0; i < current.length; i += 1) {
                maxJump = Math.max(maxJump, Math.abs(current[i] - previous[i]));
            }
            previous.set(current);
        }
        expect(maxJump).toBeLessThan(0.005);
    });
    test('clamps values, sanitizes non-finite data and handles empty tiers and invalid inputs', () => {
        const wild = {
            peaksPerSecond: 10,
            min: [Number.NaN, -2, 0.5, -0.1],
            max: [Infinity, 3, 0.9, 0.1]
        };
        const out = new Float32Array(32 * 4);
        out.fill(99);
        fillPeakWindow(wild, 0, 0.4, out);
        for (let i = 0; i < 32; i += 1) {
            expect(Number.isFinite(out[i * 4])).toBe(true);
            expect(Number.isFinite(out[i * 4 + 1])).toBe(true);
            expect(out[i * 4]).toBeGreaterThanOrEqual(-1);
            expect(out[i * 4]).toBeLessThanOrEqual(1);
            expect(out[i * 4 + 1]).toBeGreaterThanOrEqual(-1);
            expect(out[i * 4 + 1]).toBeLessThanOrEqual(1);
            expect(out[i * 4 + 2]).toBe(0);
            expect(out[i * 4 + 3]).toBe(1);
        }
        for (const empty of [
            null,
            { peaksPerSecond: 0, min: [1], max: [1] },
            { peaksPerSecond: 10, min: [], max: [] },
            { peaksPerSecond: Number.NaN, min: [0.5], max: [0.5] }
        ]) {
            const zeros = new Float32Array(8 * 4);
            zeros.fill(7);
            fillPeakWindow(empty, 0, 1, zeros);
            for (let i = 0; i < 8; i += 1) {
                expect(zeros[i * 4]).toBe(0);
                expect(zeros[i * 4 + 1]).toBe(0);
                expect(zeros[i * 4 + 3]).toBe(1);
            }
        }
        const mismatched = { peaksPerSecond: 8, min: [-0.2, -0.4], max: [0.5] };
        const unmatched = new Float32Array(12 * 4);
        fillPeakWindow(mismatched, Number.NaN, Number.NaN, unmatched);
        for (let i = 0; i < unmatched.length; i += 1) {
            expect(Number.isFinite(unmatched[i])).toBe(true);
        }
        const reversed = new Float32Array(8 * 4);
        fillPeakWindow(mismatched, 2, 1, reversed);
        for (let i = 0; i < reversed.length; i += 1) {
            expect(Number.isFinite(reversed[i])).toBe(true);
        }
    });
});
describe('smoothed media playback clock', () => {
    test('fills in quantized media clock steps every frame without stalls or jumps', () => {
        let wall = 0;
        let raw = 0;
        const clock = createSmoothedPlaybackClock({
            time: () => raw,
            playing: () => true,
            playbackRate: () => 1
        }, { now: () => wall });
        let previous = clock.time();
        let stalls = 0;
        let maxStep = 0;
        for (let frame = 1; frame <= 600; frame += 1) {
            wall = frame / 60;
            // Simulate a media clock that only changes 4 times per second.
            raw = Math.floor(wall * 4) / 4;
            const current = clock.time();
            const step = current - previous;
            if (step <= 0)
                stalls += 1;
            maxStep = Math.max(maxStep, step);
            expect(Number.isFinite(current)).toBe(true);
            previous = current;
        }
        expect(stalls).toBe(0);
        expect(maxStep).toBeLessThan(0.025);
        expect(Math.abs(previous - 10)).toBeLessThan(0.05);
    });
    test('absorbs late clock updates smoothly instead of jumping', () => {
        let wall = 0;
        let raw = 0;
        const clock = createSmoothedPlaybackClock({
            time: () => raw,
            playing: () => true,
            playbackRate: () => 1
        }, { now: () => wall });
        let previous = clock.time();
        let maxStep = 0;
        let stalls = 0;
        for (let frame = 1; frame <= 600; frame += 1) {
            wall = frame / 60;
            raw = Math.max(0, Math.floor((wall - 0.03) * 4) / 4);
            const current = clock.time();
            const step = current - previous;
            if (step <= 0)
                stalls += 1;
            maxStep = Math.max(maxStep, step);
            expect(Number.isFinite(current)).toBe(true);
            previous = current;
        }
        expect(stalls).toBe(0);
        expect(maxStep).toBeLessThan(0.025);
        expect(Math.abs(previous - 10)).toBeLessThan(0.1);
    });
    test('snaps on forward seeks, loops and pause/resume', () => {
        let wall = 0;
        let raw = 5;
        let playing = true;
        const clock = createSmoothedPlaybackClock({
            time: () => raw,
            playing: () => playing,
            playbackRate: () => 1
        }, { now: () => wall });
        expect(clock.time()).toBe(5);
        wall = 0.1;
        const beforeSeek = clock.time();
        expect(beforeSeek).toBeGreaterThan(5.09);
        raw = 12;
        wall = 0.116;
        expect(clock.time()).toBe(12);
        wall = 0.3;
        raw = 0.25;
        expect(clock.time()).toBe(0.25);
        playing = false;
        raw = 0.4;
        wall = 0.5;
        expect(clock.time()).toBe(0.4);
        wall = 2;
        expect(clock.time()).toBe(0.4);
        raw = 1.75;
        expect(clock.time()).toBe(1.75);
        playing = true;
        raw = 1.75;
        wall = 2.1;
        expect(clock.time()).toBe(1.75);
        wall = 2.1167;
        const resumed = clock.time();
        expect(resumed).toBeGreaterThan(1.75);
        expect(resumed).toBeLessThan(1.77);
    });
    test('handles playback rate changes continuously and finite invalid readings', () => {
        let wall = 0;
        let raw = 2;
        let rate = 1;
        const clock = createSmoothedPlaybackClock({
            time: () => raw,
            playing: () => true,
            playbackRate: () => rate
        }, { now: () => wall });
        let previous = clock.time();
        for (let frame = 1; frame <= 60; frame += 1) {
            wall = frame / 60;
            raw = 2 + wall;
            previous = clock.time();
        }
        expect(Math.abs(previous - 3)).toBeLessThan(0.02);
        rate = 2;
        // Rate changes before the media clock reports its next position; output remains continuous.
        wall += 1 / 60;
        const changed = clock.time();
        expect(changed).toBeGreaterThan(previous);
        expect(changed - previous).toBeLessThan(0.04);
        let last = changed;
        for (let frame = 0; frame < 30; frame += 1) {
            wall += 1 / 60;
            raw += 2 / 60;
            const next = clock.time();
            expect(next).toBeGreaterThan(last);
            expect(next - last).toBeCloseTo(2 / 60, 2);
            last = next;
        }
        raw = Number.NaN;
        wall += 1 / 60;
        expect(Number.isFinite(clock.time())).toBe(true);
    });
});
