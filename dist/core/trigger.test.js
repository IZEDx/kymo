import { describe, expect, test } from 'bun:test';
import { extractTriggerWindow, findTriggerCrossing, triggerWindow } from './trigger.js';
const sampleRate = 1000;
function periodic(kind, time, frequency = 10) {
    const phase = (((time * frequency) % 1) + 1) % 1;
    if (kind === 'sine')
        return Math.sin(phase * Math.PI * 2);
    if (kind === 'square')
        return phase < 0.5 ? 1 : -1;
    return phase < 0.5 ? phase * 4 - 1 : 3 - phase * 4;
}
function capture(kind, captureTime, length = 512) {
    const samples = new Float32Array(length);
    for (let index = 0; index < length; index += 1) {
        samples[index] = periodic(kind, captureTime + index / sampleRate);
    }
    return samples;
}
function maxAbsDiff(a, b) {
    expect(a.length).toBe(b.length);
    let max = 0;
    for (let index = 0; index < a.length; index += 1) {
        const diff = Math.abs((a[index] ?? 0) - (b[index] ?? 0));
        if (diff > max)
            max = diff;
    }
    return max;
}
describe('findTriggerCrossing', () => {
    test('finds a rising crossing with linear sub-sample interpolation', () => {
        const samples = [-0.5, -0.1, 0.3, 0.7];
        const crossing = findTriggerCrossing(samples, { hysteresis: 0.02, noiseGate: 0 });
        expect(crossing).not.toBeNull();
        expect(crossing?.direction).toBe('rising');
        expect(crossing?.level).toBe(0);
        expect(crossing?.index).toBe(1);
        expect(crossing?.fraction).toBeCloseTo(0.25, 6);
        expect(crossing?.position).toBeCloseTo(1.25, 6);
    });
    test('finds falling crossings and ignores the opposite slope', () => {
        const samples = [0.5, 0.1, -0.3, -0.7];
        const falling = findTriggerCrossing(samples, {
            direction: 'falling',
            hysteresis: 0.02,
            noiseGate: 0
        });
        expect(falling?.direction).toBe('falling');
        expect(falling?.index).toBe(1);
        expect(falling?.fraction).toBeCloseTo(0.25, 6);
        expect(falling?.position).toBeCloseTo(1.25, 6);
        expect(findTriggerCrossing(samples, { direction: 'rising', hysteresis: 0.02, noiseGate: 0 })).toBeNull();
    });
    test('honors a non-zero trigger level', () => {
        const samples = [-1, -0.5, 0.5, 1];
        const crossing = findTriggerCrossing(samples, {
            level: 0.2,
            hysteresis: 0.05,
            noiseGate: 0
        });
        expect(crossing?.index).toBe(1);
        expect(crossing?.position).toBeCloseTo(1.7, 6);
        expect(crossing?.level).toBe(0.2);
    });
    test('rejects chatter inside the hysteresis deadband and requires re-arming', () => {
        const chatter = new Float32Array(200);
        for (let index = 0; index < chatter.length; index += 1) {
            chatter[index] = index % 2 === 0 ? 0.005 : -0.005;
        }
        expect(findTriggerCrossing(chatter, { hysteresis: 0.02, noiseGate: 0 })).toBeNull();
        const mixed = [-0.005, 0.005, -0.005, 0.005, -0.2, -0.1, 0.1, 0.2];
        const crossing = findTriggerCrossing(mixed, { hysteresis: 0.02, noiseGate: 0 });
        expect(crossing?.index).toBe(5);
        expect(crossing?.position).toBeCloseTo(5.5, 6);
        // A wider hysteresis rejects a swing that the narrower one still accepts.
        const narrowSwing = [-0.03, 0.2, -0.03, 0.2];
        expect(findTriggerCrossing(narrowSwing, { hysteresis: 0.05, noiseGate: 0 })).toBeNull();
        expect(findTriggerCrossing(narrowSwing, { hysteresis: 0.01, noiseGate: 0 })?.index).toBe(0);
    });
    test('selects the first or last accepted crossing in scan order', () => {
        const samples = capture('sine', 0.013, 512);
        const first = findTriggerCrossing(samples, { hysteresis: 0.02, noiseGate: 0 });
        const last = findTriggerCrossing(samples, {
            hysteresis: 0.02,
            noiseGate: 0,
            select: 'last'
        });
        expect(first).not.toBeNull();
        expect(last).not.toBeNull();
        expect((last?.position ?? 0) > (first?.position ?? 0)).toBe(true);
    });
    test('supports search bounds and noise gate rejection', () => {
        const samples = capture('sine', 0.013, 512);
        const crossing = findTriggerCrossing(samples, {
            hysteresis: 0.02,
            noiseGate: 0,
            start: 200,
            end: 300
        });
        expect(crossing).not.toBeNull();
        expect(crossing.position).toBeGreaterThanOrEqual(200);
        expect(crossing.position).toBeLessThan(300);
        const quiet = new Float32Array(400);
        for (let index = 0; index < quiet.length; index += 1) {
            quiet[index] = Math.sin((index / 100) * Math.PI * 2) * 0.01;
        }
        expect(findTriggerCrossing(quiet, { hysteresis: 0.001, noiseGate: 0.05 })).toBeNull();
        expect(findTriggerCrossing(quiet, { hysteresis: 0.001, noiseGate: 0.005 })).not.toBeNull();
    });
    test('returns null for silence, DC and non-finite input', () => {
        expect(findTriggerCrossing(new Float32Array(64))).toBeNull();
        expect(findTriggerCrossing(new Float32Array(64).fill(0.5), { level: 0.1 })).toBeNull();
        expect(findTriggerCrossing(new Float32Array(64).fill(-0.5), { level: 0.1 })).toBeNull();
        expect(findTriggerCrossing(new Float32Array(64).fill(0.5), { level: 0 })).toBeNull();
        expect(findTriggerCrossing(new Float32Array([Number.NaN, Number.NaN]))).toBeNull();
        expect(findTriggerCrossing([])).toBeNull();
        expect(findTriggerCrossing([-1])).toBeNull();
        const withNaN = new Float32Array([Number.NaN, Number.NaN, -1, 0.5, 1]);
        const crossing = findTriggerCrossing(withNaN, { hysteresis: 0.01, noiseGate: 0 });
        expect(crossing?.index).toBe(2);
        expect(crossing?.position).toBeCloseTo(2 + 1 / 1.5, 6);
        expect(Number.isFinite(crossing?.position)).toBe(true);
    });
    test('handles exact-level samples and two-sample buffers', () => {
        const crossing = findTriggerCrossing([-1, 1], { hysteresis: 0, noiseGate: 0 });
        expect(crossing?.position).toBeCloseTo(0.5, 6);
        const atLevel = findTriggerCrossing([-1, 0, 1], { hysteresis: 0, noiseGate: 0 });
        expect(atLevel?.position).toBeCloseTo(1, 6);
        expect(findTriggerCrossing([-1, 0, 1], { hysteresis: 0, noiseGate: 0, select: 'last' })
            ?.position).toBeCloseTo(1, 6);
    });
});
describe('triggerWindow', () => {
    test('locks sine, square and saw captures with drifting phase to a stationary window', () => {
        for (const kind of ['sine', 'square', 'saw']) {
            let reference = null;
            for (const captureTime of [0, 0.0037, 0.0113, 0.0271, 0.0399, 0.0743]) {
                const samples = capture(kind, captureTime, 512);
                const result = triggerWindow(samples, {
                    direction: 'rising',
                    windowLength: 120,
                    points: 120,
                    position: 0,
                    hysteresis: 0.02,
                    noiseGate: 0.01,
                    select: 'last'
                });
                expect(result.found).toBe(true);
                expect(result.crossing?.direction).toBe('rising');
                expect(result.samples.length).toBe(120);
                expect(Math.abs(result.samples[0] ?? 0)).toBeLessThan(1e-5);
                expect(result.samples[1] ?? 0).toBeGreaterThan(0);
                if (!reference) {
                    reference = result.samples;
                }
                else {
                    expect(maxAbsDiff(result.samples, reference)).toBeLessThan(0.02);
                }
            }
            expect(reference).not.toBeNull();
        }
    });
    test('rising sine crossings land within sub-sample tolerance of the analytic crossing', () => {
        const frequency = 10;
        const captureTime = 0.013;
        const samples = capture('sine', captureTime, 512);
        for (const select of ['first', 'last']) {
            const crossing = findTriggerCrossing(samples, {
                hysteresis: 0.02,
                noiseGate: 0,
                select
            });
            expect(crossing).not.toBeNull();
            const position = crossing.position;
            const time = captureTime + position / sampleRate;
            const phase = time * frequency;
            const nearestInteger = Math.round(phase);
            expect(Math.abs(phase - nearestInteger) * (sampleRate / frequency)).toBeLessThan(0.02);
        }
    });
    test('falling mode locks to falling crossings across drifting captures', () => {
        let reference = null;
        for (const captureTime of [0, 0.0071, 0.0183, 0.0317]) {
            const result = triggerWindow(capture('sine', captureTime, 512), {
                direction: 'falling',
                windowLength: 100,
                points: 100,
                position: 0,
                hysteresis: 0.02,
                noiseGate: 0.01,
                select: 'last'
            });
            expect(result.found).toBe(true);
            expect(result.crossing?.direction).toBe('falling');
            expect(Math.abs(result.samples[0] ?? 0)).toBeLessThan(1e-5);
            expect(result.samples[1] ?? 0).toBeLessThan(0);
            if (!reference)
                reference = result.samples;
            else
                expect(maxAbsDiff(result.samples, reference)).toBeLessThan(0.02);
        }
        expect(reference).not.toBeNull();
    });
    test('off mode returns the raw window from the buffer start', () => {
        const source = Float32Array.from({ length: 16 }, (_, index) => index / 16);
        const result = triggerWindow(source, {
            direction: 'off',
            windowLength: 8,
            points: 8
        });
        expect(result.found).toBe(false);
        expect(result.direction).toBe('off');
        expect(result.crossing).toBeNull();
        expect(result.triggerPosition).toBeNull();
        expect(result.start).toBe(0);
        expect(Array.from(result.samples)).toEqual(Array.from(source.slice(0, 8)));
    });
    test('places the crossing at configurable window positions', () => {
        const samples = capture('sine', 0.013, 512);
        for (const [position, index] of [
            [0, 0],
            [0.5, 50],
            [1, 100]
        ]) {
            const result = triggerWindow(samples, {
                direction: 'rising',
                windowLength: 101,
                points: 101,
                position,
                hysteresis: 0.02,
                noiseGate: 0.01,
                select: 'last'
            });
            expect(result.found).toBe(true);
            expect(Math.abs(result.samples[index] ?? 0)).toBeLessThan(1e-5);
            if (position === 0) {
                expect(result.samples[1] ?? 0).toBeGreaterThan(0);
            }
            else if (position === 1) {
                expect(result.samples[index - 1] ?? 0).toBeLessThan(0);
            }
            else {
                expect(result.samples[index - 10] ?? 0).toBeLessThan(0);
                expect(result.samples[index + 10] ?? 0).toBeGreaterThan(0);
            }
        }
    });
    test('falls back to a centred finite raw window when no crossing exists', () => {
        const options = {
            direction: 'rising',
            windowLength: 32,
            points: 16,
            hysteresis: 0.02,
            noiseGate: 0.01
        };
        const silent = triggerWindow(new Float32Array(128), options);
        expect(silent.found).toBe(false);
        expect(silent.start).toBe(48);
        expect(silent.samples.length).toBe(16);
        expect(Array.from(silent.samples).every((value) => value === 0)).toBe(true);
        const dc = triggerWindow(new Float32Array(128).fill(0.5), options);
        expect(dc.found).toBe(false);
        expect(dc.samples.length).toBe(16);
        expect(Array.from(dc.samples).every((value) => value === 0.5)).toBe(true);
        const nan = new Float32Array(128).fill(Number.NaN);
        const nanResult = triggerWindow(nan, options);
        expect(nanResult.found).toBe(false);
        expect(nanResult.samples.length).toBe(16);
        expect(Array.from(nanResult.samples).every(Number.isFinite)).toBe(true);
        expect(Array.from(nanResult.samples).every((value) => value === 0)).toBe(true);
        const short = triggerWindow(new Float32Array(8), { ...options, fallback: 'start' });
        expect(short.start).toBe(0);
        expect(Array.from(short.samples).every(Number.isFinite)).toBe(true);
    });
    test('extracts fractional-start windows with linear interpolation and finite padding', () => {
        const samples = [0, 1, 2, 3];
        expect(Array.from(extractTriggerWindow(samples, 0.5, 3, 3))).toEqual([0.5, 1.5, 2.5]);
        expect(Array.from(extractTriggerWindow(samples, -1, 2, 2))).toEqual([0, 0]);
        expect(Array.from(extractTriggerWindow(samples, 3, 2, 3))).toEqual([3, 0, 0]);
        expect(Array.from(extractTriggerWindow([Number.NaN, 1], 0, 2, 2))).toEqual([0, 1]);
        expect(extractTriggerWindow(samples, 1, 3, 1).length).toBe(1);
        expect(triggerWindow([]).samples.every(Number.isFinite)).toBe(true);
    });
});
