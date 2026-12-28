import { describe, expect, test } from 'bun:test';
import { Analyzer } from './analyzer.js';
import { beatLinePositions, beatLockAgeAt, beatLockTimeAt, gridLinePositions, planBeatLockUpdate, resolveBeatLock, subdivisionLinePositions, subdivisionsPerBeat, sweepPointCount } from './beat-lock.js';
import { WaveformRing } from './waveform.js';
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
class FlatTap {
    sampleRate = 100;
    fftSize = 128;
    mixDb = new Float32Array(64).fill(-45);
    leftDb = new Float32Array(64).fill(-45);
    rightDb = new Float32Array(64).fill(-45);
    mixWave = new Float32Array(128).fill(0.5);
    leftWave = new Float32Array(128).fill(0.25);
    rightWave = new Float32Array(128).fill(-0.25);
    read() {
        return {
            sampleRate: this.sampleRate,
            fftSize: this.fftSize,
            mixDb: this.mixDb,
            leftDb: this.leftDb,
            rightDb: this.rightDb,
            mixWave: this.mixWave,
            leftWave: this.leftWave,
            rightWave: this.rightWave
        };
    }
}
describe('beat-lock cycle alignment', () => {
    test('aligns one-beat cycles to offset and playhead', () => {
        const first = resolveBeatLock(0.25, { bpm: 120, offset: 0, beats: 1 });
        expect(first).not.toBeNull();
        expect(first?.interval).toBeCloseTo(0.5, 9);
        expect(first?.cycleSeconds).toBeCloseTo(0.5, 9);
        expect(first?.cycleIndex).toBe(0);
        expect(first?.cycleStart).toBeCloseTo(0, 9);
        expect(first?.cycleEnd).toBeCloseTo(0.5, 9);
        expect(first?.elapsed).toBeCloseTo(0.25, 9);
        expect(first?.phase).toBeCloseTo(0.5, 9);
        const offset = resolveBeatLock(0.4, { bpm: 120, offset: 0.1, beats: 1 });
        expect(offset?.cycleStart).toBeCloseTo(0.1, 9);
        expect(offset?.elapsed).toBeCloseTo(0.3, 9);
        expect(offset?.phase).toBeCloseTo(0.6, 9);
        const next = resolveBeatLock(0.6, { bpm: 120, offset: 0.1, beats: 1 });
        expect(next?.cycleIndex).toBe(1);
        expect(next?.cycleStart).toBeCloseTo(0.6, 9);
        expect(next?.phase).toBeCloseTo(0, 9);
    });
    test('supports multi-beat cycles and grid-anchored phase', () => {
        const lock = resolveBeatLock(1.6, { bpm: 120, offset: 0.1, beats: 2 });
        expect(lock?.cycleSeconds).toBeCloseTo(1, 9);
        expect(lock?.cycleIndex).toBe(1);
        expect(lock?.cycleStart).toBeCloseTo(1.1, 9);
        expect(lock?.elapsed).toBeCloseTo(0.5, 9);
        expect(lock?.phase).toBeCloseTo(0.5, 9);
        expect(beatLockTimeAt(lock, 0)).toBeCloseTo(1.1, 9);
        expect(beatLockTimeAt(lock, 0.5)).toBeCloseTo(1.6, 9);
        expect(beatLockTimeAt(lock, 1)).toBeCloseTo(2.1, 9);
        expect(beatLockAgeAt(lock, 0.5)).toBeCloseTo(0, 9);
        expect(beatLockAgeAt(lock, 0)).toBeCloseTo(0.5, 9);
        // Future phase maps to a negative age and is not drawn until swept.
        expect(beatLockAgeAt(lock, 0.75)).toBeCloseTo(-0.25, 9);
    });
    test('handles negative cycle starts before the offset anchor', () => {
        const lock = resolveBeatLock(0, { bpm: 120, offset: 0.05, beats: 1 });
        expect(lock?.cycleIndex).toBe(-1);
        expect(lock?.cycleStart).toBeCloseTo(-0.45, 9);
        expect(lock?.cycleEnd).toBeCloseTo(0.05, 9);
        expect(lock?.elapsed).toBeCloseTo(0.45, 9);
        expect(lock?.phase).toBeCloseTo(0.9, 9);
        expect(beatLockTimeAt(lock, 0)).toBeCloseTo(-0.45, 9);
        expect(beatLockTimeAt(lock, 0.5)).toBeCloseTo(-0.2, 9);
    });
    test('returns null without a usable BPM or beat count', () => {
        expect(resolveBeatLock(1, { bpm: 0, beats: 1 })).toBeNull();
        expect(resolveBeatLock(1, { bpm: -120, beats: 1 })).toBeNull();
        expect(resolveBeatLock(1, { bpm: Number.NaN, beats: 1 })).toBeNull();
        expect(resolveBeatLock(1, { bpm: 120, beats: 0 })).toBeNull();
    });
});
describe('subdivision grid positions', () => {
    test('maps subdivision modes to per-beat counts', () => {
        expect(subdivisionsPerBeat('off')).toBe(0);
        expect(subdivisionsPerBeat('16ths')).toBe(4);
        expect(subdivisionsPerBeat('triplets')).toBe(3);
        expect(subdivisionsPerBeat('unknown')).toBe(0);
    });
    test('places beat lines at grid boundaries for single and multi-beat windows', () => {
        expect(beatLinePositions(1)).toEqual([0, 1]);
        expect(beatLinePositions(2)).toEqual([0, 0.5, 1]);
        expect(beatLinePositions(4)).toEqual([0, 0.25, 0.5, 0.75, 1]);
        expect(beatLinePositions(0)).toEqual([]);
    });
    test('places 16th and triplet subdivisions between beat lines', () => {
        expect(subdivisionLinePositions(1, 'off')).toEqual([]);
        expect(subdivisionLinePositions(1, '16ths')).toEqual([0.25, 0.5, 0.75]);
        expect(subdivisionLinePositions(2, '16ths')).toEqual([
            0.125, 0.25, 0.375, 0.625, 0.75, 0.875
        ]);
        expect(subdivisionLinePositions(1, 'triplets')).toEqual([1 / 3, 2 / 3]);
        const tripletTwo = subdivisionLinePositions(2, 'triplets');
        expect(tripletTwo.length).toBe(4);
        expect(tripletTwo[0]).toBeCloseTo(1 / 6, 12);
        expect(tripletTwo[1]).toBeCloseTo(1 / 3, 12);
        expect(tripletTwo[2]).toBeCloseTo(2 / 3, 12);
        expect(tripletTwo[3]).toBeCloseTo(5 / 6, 12);
    });
    test('orders grid lines left to right with beat hierarchy at shared positions', () => {
        const lines = gridLinePositions(2, '16ths');
        expect(lines).toHaveLength(9);
        expect(lines[0]).toEqual({ position: 0, kind: 'beat' });
        const atHalf = lines.filter((line) => Math.abs(line.position - 0.5) < 1e-9);
        expect(atHalf.map((line) => line.kind)).toEqual(['beat']);
        expect(lines[lines.length - 1]).toEqual({ position: 1, kind: 'beat' });
        expect(lines.map((line) => line.position)).toEqual([...lines.map((line) => line.position)].sort((a, b) => a - b));
    });
});
describe('beat-lock sweep and persistence planning', () => {
    test('sweepPointCount includes the current phase point and clamps', () => {
        expect(sweepPointCount(0, 5)).toBe(1);
        expect(sweepPointCount(0.5, 5)).toBe(3);
        expect(sweepPointCount(0.51, 5)).toBe(3);
        expect(sweepPointCount(0.99, 5)).toBe(4);
        expect(sweepPointCount(1, 5)).toBe(5);
        expect(sweepPointCount(2, 5)).toBe(5);
        expect(sweepPointCount(Number.NaN, 5)).toBe(1);
    });
    test('plans continuous overwrite, natural boundaries and persistence toggle', () => {
        const first = planBeatLockUpdate({
            playhead: 0.1,
            playing: true,
            bpm: 120,
            offset: 0,
            beats: 1,
            points: 101
        });
        expect(first.mode).toBe('beat');
        expect(first.fallback).toBeNull();
        expect(first.lock?.cycleStart).toBeCloseTo(0, 9);
        expect(first.reset).toBe(true);
        expect(first.writeCount).toBe(21);
        expect(first.clearFrom).toBe(101);
        expect(first.cursor.mode).toBe('beat');
        const mid = planBeatLockUpdate({
            playhead: 0.2,
            playing: true,
            bpm: 120,
            offset: 0,
            beats: 1,
            points: 101,
            previous: first.cursor
        });
        expect(mid.reset).toBe(false);
        expect(mid.writeCount).toBe(41);
        expect(mid.clearFrom).toBe(101);
        // Natural cycle advance keeps the previous trace in the unswept region.
        const boundary = planBeatLockUpdate({
            playhead: 0.52,
            playing: true,
            bpm: 120,
            offset: 0,
            beats: 1,
            points: 101,
            previous: mid.cursor
        });
        expect(boundary.lock?.cycleIndex).toBe(1);
        expect(boundary.reset).toBe(false);
        expect(boundary.writeCount).toBe(5);
        expect(boundary.clearFrom).toBe(101);
        const noPersist = planBeatLockUpdate({
            playhead: 0.3,
            playing: true,
            bpm: 120,
            offset: 0,
            beats: 1,
            points: 101,
            previous: mid.cursor,
            persist: false
        });
        expect(noPersist.reset).toBe(false);
        expect(noPersist.writeCount).toBe(61);
        expect(noPersist.clearFrom).toBe(61);
    });
    test('freezes on pause without resetting', () => {
        const playing = planBeatLockUpdate({
            playhead: 0.2,
            playing: true,
            bpm: 120,
            offset: 0,
            beats: 1,
            points: 101
        });
        const paused = planBeatLockUpdate({
            playhead: 0.2,
            playing: false,
            bpm: 120,
            offset: 0,
            beats: 1,
            points: 101,
            previous: playing.cursor
        });
        expect(paused.frozen).toBe(true);
        expect(paused.reset).toBe(false);
        expect(paused.writeCount).toBe(0);
        expect(paused.clearFrom).toBe(101);
    });
    test('resets on backwards seeks, long forward jumps, config changes and mode transitions', () => {
        const base = planBeatLockUpdate({
            playhead: 0.4,
            playing: true,
            bpm: 120,
            offset: 0,
            beats: 1,
            points: 101
        });
        const backward = planBeatLockUpdate({
            playhead: 0.2,
            playing: true,
            bpm: 120,
            offset: 0,
            beats: 1,
            points: 101,
            previous: base.cursor
        });
        expect(backward.reset).toBe(true);
        const forwardJump = planBeatLockUpdate({
            playhead: 0.95,
            playing: true,
            bpm: 120,
            offset: 0,
            beats: 1,
            points: 101,
            previous: base.cursor
        });
        expect(forwardJump.reset).toBe(true);
        const bpmChange = planBeatLockUpdate({
            playhead: 0.42,
            playing: true,
            bpm: 124,
            offset: 0,
            beats: 1,
            points: 101,
            previous: base.cursor
        });
        expect(bpmChange.reset).toBe(true);
        const offsetChange = planBeatLockUpdate({
            playhead: 0.42,
            playing: true,
            bpm: 120,
            offset: 0.05,
            beats: 1,
            points: 101,
            previous: base.cursor
        });
        expect(offsetChange.reset).toBe(true);
        const beatsChange = planBeatLockUpdate({
            playhead: 0.42,
            playing: true,
            bpm: 120,
            offset: 0,
            beats: 2,
            points: 101,
            previous: base.cursor
        });
        expect(beatsChange.reset).toBe(true);
        const trackChange = planBeatLockUpdate({
            playhead: 0.42,
            playing: true,
            bpm: 120,
            offset: 0,
            beats: 1,
            durationSeconds: 42,
            points: 101,
            previous: base.cursor
        });
        expect(trackChange.reset).toBe(true);
        const fallback = planBeatLockUpdate({
            playhead: 0.42,
            playing: true,
            bpm: 0,
            offset: 0,
            beats: 1,
            points: 101,
            previous: base.cursor
        });
        expect(fallback.mode).toBe('seconds');
        expect(fallback.reset).toBe(true);
        expect(fallback.lock).toBeNull();
        expect(fallback.cursor.mode).toBe('seconds');
    });
    test('falls back when no BPM is available or the cycle exceeds ring history', () => {
        const noBpm = planBeatLockUpdate({
            playhead: 1,
            playing: true,
            bpm: 0,
            offset: 0,
            beats: 1,
            points: 101
        });
        expect(noBpm.mode).toBe('seconds');
        expect(noBpm.fallback).toBe('no-bpm');
        expect(noBpm.lock).toBeNull();
        expect(noBpm.writeCount).toBe(0);
        expect(noBpm.reset).toBe(true);
        const noBpmNext = planBeatLockUpdate({
            playhead: 1.1,
            playing: true,
            bpm: 0,
            offset: 0,
            beats: 1,
            points: 101,
            previous: noBpm.cursor
        });
        expect(noBpmNext.reset).toBe(false);
        const tooLong = planBeatLockUpdate({
            playhead: 1,
            playing: true,
            bpm: 60,
            offset: 0,
            beats: 4,
            points: 101,
            historySeconds: 2.5
        });
        expect(tooLong.mode).toBe('seconds');
        expect(tooLong.fallback).toBe('history');
        expect(tooLong.lock).toBeNull();
        const fits = planBeatLockUpdate({
            playhead: 1,
            playing: true,
            bpm: 60,
            offset: 0,
            beats: 2,
            points: 101,
            historySeconds: 2.5
        });
        expect(fits.mode).toBe('beat');
        expect(fits.lock?.cycleSeconds).toBeCloseTo(2, 9);
    });
    test('negative cycle starts still sweep zero-filled pre-roll points', () => {
        const plan = planBeatLockUpdate({
            playhead: 0,
            playing: true,
            bpm: 120,
            offset: 0.05,
            beats: 1,
            points: 101
        });
        expect(plan.lock?.cycleStart).toBeCloseTo(-0.45, 9);
        expect(plan.lock?.phase).toBeCloseTo(0.9, 9);
        expect(plan.writeCount).toBe(91);
    });
});
describe('waveform ring explicit ranges and segment reads', () => {
    test('readRange maps ages oldest to newest, zero-fills future/missing history', () => {
        const ring = new WaveformRing(1000, 1);
        const samples = new Float32Array(100);
        for (let i = 0; i < 100; i += 1)
            samples[i] = i / 100;
        const left = new Float32Array(100).fill(0.25);
        const right = new Float32Array(100).fill(-0.25);
        ring.append([samples, left, right], 100);
        expect(ring.historySeconds).toBeCloseTo(ring.capacity / ring.sampleRate, 9);
        const ramp = ring.readRange('mix', {
            startAge: 0.099,
            endAge: 0,
            points: 100
        });
        expect(ramp[0]).toBeCloseTo(0, 5);
        expect(ramp[99]).toBeCloseTo(0.99, 5);
        expect(ramp[50]).toBeCloseTo(0.5, 2);
        const future = ring.readRange('mix', { startAge: -0.02, endAge: -0.01, points: 4 });
        expect(Array.from(future)).toEqual([0, 0, 0, 0]);
        const missing = ring.readRange('mix', { startAge: 0.2, endAge: 0.15, points: 3 });
        expect(Array.from(missing)).toEqual([0, 0, 0]);
        const reused = new Float32Array(4);
        const mid = ring.readRange('mid', { startAge: 0.099, endAge: 0, points: 4, out: reused });
        expect(mid).toBe(reused);
        expect(mid.every((value) => Math.abs(value) < 0.01)).toBe(true);
        const side = ring.readRange('side', { startAge: 0.099, endAge: 0, points: 4 });
        expect(side.every((value) => Math.abs(value - 0.25) < 0.01)).toBe(true);
    });
    test('analyzer explicit segments zero negative pre-roll and preserve general beat windows', () => {
        const tap = new FlatTap();
        const analyzer = new Analyzer(tap, { fftSize: 128, preAnalysis: pre(120, 0) });
        analyzer.pull(0);
        analyzer.setPlayhead(0.25);
        analyzer.pull(1);
        expect(analyzer.waveformHistorySeconds).toBeGreaterThan(0);
        const segment = analyzer.waveformWindow({
            startTime: -0.25,
            endTime: 0.25,
            points: 11,
            channel: 'mix'
        });
        expect(segment.beatAligned).toBe(false);
        expect(segment.startTime).toBeCloseTo(-0.25, 9);
        expect(segment.endTime).toBeCloseTo(0.25, 9);
        expect(segment.seconds).toBeCloseTo(0.5, 9);
        expect(segment.historySeconds).toBeGreaterThanOrEqual(analyzer.waveformHistorySeconds);
        expect(segment.historySeconds).toBeGreaterThan(0.25);
        expect(segment.samples.length).toBe(11);
        expect(segment.samples[0]).toBe(0);
        expect(segment.samples[2]).toBe(0);
        expect(segment.samples[10]).toBeCloseTo(0.5, 5);
        const general = analyzer.waveformWindow({ beats: 1, points: 8, channel: 'mix' });
        expect(general.beatAligned).toBe(true);
        expect(general.seconds).toBeCloseTo(0.5, 9);
        expect(general.startTime).toBeCloseTo(-0.25, 9);
        expect(general.endTime).toBeCloseTo(0.25, 9);
        expect(general.historySeconds).toBeGreaterThan(0.25);
        const left = analyzer.waveformWindow({
            startTime: 0,
            endTime: 0.2,
            points: 4,
            channel: 'left'
        });
        expect(left.samples[3]).toBeCloseTo(0.25, 5);
        // A discontinuous seek drops stale ring history instead of exposing old audio at the new playhead.
        analyzer.setPlaying(false);
        analyzer.setPlayhead(0);
        analyzer.pull(2);
        const afterSeek = analyzer.waveformWindow({
            startTime: 0,
            endTime: 0,
            points: 2,
            channel: 'mix'
        });
        expect(afterSeek.samples[0]).toBe(0);
        expect(afterSeek.samples[1]).toBe(0);
        analyzer.dispose();
    });
});
