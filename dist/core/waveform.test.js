import { describe, expect, test } from 'bun:test';
import { WaveformRing } from './waveform.js';
const rate = 1000;
const mk = (value, length = 100) => new Float32Array(length).fill(value);
describe('WaveformRing', () => {
    test('appends and reads the newest window', () => {
        const ring = new WaveformRing(rate, 1);
        ring.append([Float32Array.from([1, 2, 3, 4]), mk(0.5, 4), mk(-0.5, 4)], 4);
        expect(ring.filled).toBe(4);
        const samples = ring.read('mix', 0.002, 5);
        expect(samples.length).toBe(5);
        expect(samples[0]).toBeGreaterThanOrEqual(0);
        expect(Number.isFinite(samples[4])).toBe(true);
    });
    test('zero fills history before audio arrives', () => {
        const ring = new WaveformRing(rate, 1);
        ring.append([mk(1, 10), mk(1, 10), mk(-1, 10)], 10);
        const samples = ring.read('mix', 1, 100);
        expect(samples[0]).toBe(0);
        expect(samples[99]).toBe(1);
    });
    test('channel selection and mid/side reads', () => {
        const ring = new WaveformRing(rate, 1);
        const left = new Float32Array(100).fill(0.8);
        const right = new Float32Array(100).fill(0.2);
        const mix = new Float32Array(100).fill(0.5);
        ring.append([mix, left, right], 100);
        expect(ring.read('left', 0.01, 8).every((v) => Math.abs(v - 0.8) < 0.05)).toBe(true);
        expect(ring.read('right', 0.01, 8).every((v) => Math.abs(v - 0.2) < 0.05)).toBe(true);
        expect(ring.read('mid', 0.01, 8).every((v) => Math.abs(v - 0.5) < 0.05)).toBe(true);
        const side = ring.read('side', 0.01, 8);
        expect(side.every((v) => Math.abs(v - 0.3) < 0.05)).toBe(true);
    });
    test('reads raw native-rate windows without resampling', () => {
        const ring = new WaveformRing(rate, 1);
        const mix = Float32Array.from({ length: 10 }, (_, index) => index / 10);
        ring.append([mix, mk(0.25, 10), mk(-0.25, 10)], 10);
        const raw = ring.readRaw('mix', 0.006);
        expect(raw.length).toBe(6);
        expect(Array.from(raw)).toEqual(Array.from(mix.slice(4)));
        const target = new Float32Array(6);
        expect(ring.readRaw('left', 0.006, target)).toBe(target);
        expect(Array.from(target).every((value) => Math.abs(value - 0.25) < 1e-6)).toBe(true);
        const mid = ring.readRaw('mid', 0.002);
        expect(mid.every((value) => Math.abs(value) < 1e-6)).toBe(true);
        const side = ring.readRaw('side', 0.002);
        expect(side.every((value) => Math.abs(value - 0.25) < 1e-6)).toBe(true);
        // Requests longer than the ring capacity are clipped to capacity.
        expect(ring.readRaw('mix', 5).length).toBe(ring.capacity);
    });
    test('wraps around and clamps values', () => {
        const ring = new WaveformRing(rate, 0.5);
        ring.append([Float32Array.from([5, -9, 0.25]), mk(0, 3), mk(0, 3)], 3);
        const samples = ring.read('mix', 0.002, 3);
        expect(Math.max(...samples)).toBeLessThanOrEqual(1);
        expect(Math.min(...samples)).toBeGreaterThanOrEqual(-1);
        for (let i = 0; i < 10; i += 1) {
            ring.append([mk(0.1 * i, 2), mk(0, 2), mk(0, 2)], 2);
        }
        expect(ring.read('mix', 0.01, 4).every(Number.isFinite)).toBe(true);
        ring.reset();
        expect(ring.filled).toBe(0);
    });
});
