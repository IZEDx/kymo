import { describe, expect, test } from 'bun:test';
import { frequencyLabel, frequencyTicks, levelTicks } from './ticks.js';
describe('render frequency ticks', () => {
    test('log ladder has 1-2-3-4-6 majors and lighter 5-7-8-9 minors', () => {
        const ticks = frequencyTicks(20, 20000);
        const majors = ticks.filter((tick) => tick.major);
        const minors = ticks.filter((tick) => !tick.major);
        expect(majors.map((tick) => tick.hz)).toEqual([
            20, 30, 40, 60, 100, 200, 300, 400, 600, 1000, 2000, 3000, 4000, 6000, 10000, 20000
        ]);
        for (const hz of [50, 500, 700, 800, 900, 5000, 7000, 9000]) {
            expect(minors.some((tick) => tick.hz === hz)).toBe(true);
        }
        expect(majors[0].position).toBe(0);
        expect(majors[majors.length - 1].position).toBe(1);
        expect(ticks[0].position).toBe(0);
        expect(ticks[ticks.length - 1].position).toBe(1);
        for (const tick of ticks) {
            expect(tick.position).toBeGreaterThanOrEqual(0);
            expect(tick.position).toBeLessThanOrEqual(1);
            expect(tick.label.length).toBeGreaterThan(0);
        }
        const at2k = ticks.find((tick) => tick.hz === 2000);
        expect(at2k?.position).toBeCloseTo(Math.log(2000 / 20) / Math.log(20000 / 20), 8);
    });
    test('compact labels use integers below 1 kHz and one-decimal kHz values above', () => {
        expect(frequencyLabel(30)).toBe('30');
        expect(frequencyLabel(250)).toBe('250');
        expect(frequencyLabel(999)).toBe('999');
        expect(frequencyLabel(1000)).toBe('1.0k');
        expect(frequencyLabel(1500)).toBe('1.5k');
        expect(frequencyLabel(10000)).toBe('10.0k');
        expect(frequencyLabel(20000)).toBe('20.0k');
        expect(frequencyLabel(Number.NaN)).toBe('');
        expect(frequencyLabel(-10)).toBe('');
    });
    test('arbitrary ranges include only ticks inside the view with log positions', () => {
        const ticks = frequencyTicks(25, 18000);
        expect(ticks.length).toBeGreaterThan(8);
        for (const tick of ticks) {
            expect(tick.hz).toBeGreaterThanOrEqual(25);
            expect(tick.hz).toBeLessThanOrEqual(18000);
            expect(tick.position).toBeGreaterThanOrEqual(0);
            expect(tick.position).toBeLessThanOrEqual(1);
        }
        expect(ticks.some((tick) => tick.hz === 20)).toBe(false);
        expect(ticks.some((tick) => tick.hz === 20000)).toBe(false);
        expect(ticks.some((tick) => tick.hz === 30 && tick.major)).toBe(true);
        const narrow = frequencyTicks(100, 1000);
        const majors = narrow.filter((tick) => tick.major);
        expect(majors[0].hz).toBe(100);
        expect(majors[0].position).toBe(0);
        expect(majors[majors.length - 1].hz).toBe(1000);
        expect(majors[majors.length - 1].position).toBe(1);
    });
    test('empty, inverted and invalid ranges yield no ticks', () => {
        expect(frequencyTicks(10000, 100)).toEqual([]);
        expect(frequencyTicks(2000, 2000)).toEqual([]);
        expect(frequencyTicks(0, 20000)).toEqual([]);
        expect(frequencyTicks(-20, 20000)).toEqual([]);
        expect(frequencyTicks(Number.NaN, 20000)).toEqual([]);
        expect(frequencyTicks(20, Number.POSITIVE_INFINITY)).toEqual([]);
    });
});
describe('render level ticks', () => {
    test('default 6 dB step produces clean multiples inside the range', () => {
        const ticks = levelTicks(-80, -10);
        expect(ticks.length).toBeGreaterThan(8);
        expect(ticks[0].db).toBe(-78);
        expect(ticks[ticks.length - 1].db).toBe(-12);
        for (let index = 0; index < ticks.length; index += 1) {
            expect(Math.abs(ticks[index].db % 6)).toBe(0);
            expect(ticks[index].position).toBeGreaterThanOrEqual(0);
            expect(ticks[index].position).toBeLessThanOrEqual(1);
            if (index > 0)
                expect(ticks[index].position).toBeGreaterThan(ticks[index - 1].position);
        }
    });
    test('explicit steps anchor to zero and cover floor/ceiling boundaries', () => {
        const ticks = levelTicks(-80, -10, 10);
        expect(ticks.map((tick) => tick.db)).toEqual([-80, -70, -60, -50, -40, -30, -20, -10]);
        expect(ticks[0].position).toBe(0);
        expect(ticks[ticks.length - 1].position).toBe(1);
        expect(levelTicks(0, 24, 6).map((tick) => tick.label)).toEqual([
            '0',
            '6',
            '12',
            '18',
            '24'
        ]);
        expect(levelTicks(0, 10, 2.5).map((tick) => tick.label)).toEqual([
            '0',
            '2.5',
            '5',
            '7.5',
            '10'
        ]);
    });
    test('inverted floor/ceiling normalizes and empty ranges yield no ticks', () => {
        expect(levelTicks(-10, -80, 10)).toEqual(levelTicks(-80, -10, 10));
        expect(levelTicks(-20, -20, 6)).toEqual([]);
        expect(levelTicks(Number.NaN, -10)).toEqual([]);
        expect(levelTicks(-80, Number.POSITIVE_INFINITY)).toEqual([]);
        expect(levelTicks(-80, -10, 0)).toEqual([]);
        expect(levelTicks(-80, -10, -6)).toEqual([]);
    });
});
