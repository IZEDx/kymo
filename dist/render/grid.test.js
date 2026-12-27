import { describe, expect, test } from 'bun:test';
import { frequencyTicks, levelTicks } from './ticks.js';
import { clampLabelCenter, computeGridLayout, gridFontSize, monospaceTextWidth, visibleFrequencyLabels, visibleLevelLabels } from './grid.js';
describe('spectrum grid layout', () => {
    test('fits an inset plot with label margins for both-side dB labels', () => {
        const layout = computeGridLayout({
            width: 900,
            height: 440,
            labels: true,
            dbLabels: 'both',
            dbLabelWidth: 24
        });
        expect(layout.showLabels).toBe(true);
        expect(layout.sides).toEqual({ left: true, right: true });
        expect(layout.fontSize).toBe(12);
        expect(layout.plot.x).toBeGreaterThan(20);
        expect(layout.plot.y).toBeGreaterThan(5);
        expect(layout.plot.x + layout.plot.width).toBeLessThanOrEqual(880);
        expect(layout.plot.y + layout.plot.height).toBeLessThanOrEqual(430);
        expect(layout.plot.width).toBeGreaterThan(700);
        expect(layout.plot.height).toBeGreaterThan(350);
    });
    test('drops right-side dB labels first on narrow plots and hides labels when tiny', () => {
        const narrow = computeGridLayout({
            width: 140,
            height: 110,
            labels: true,
            dbLabels: 'both',
            dbLabelWidth: 20
        });
        expect(narrow.showLabels).toBe(true);
        expect(narrow.sides.left).toBe(true);
        expect(narrow.sides.right).toBe(false);
        expect(narrow.plot.width).toBeGreaterThan(80);
        const tiny = computeGridLayout({ width: 80, height: 40, labels: true, dbLabels: 'both' });
        expect(tiny.showLabels).toBe(false);
        expect(tiny.sides).toEqual({ left: false, right: false });
        expect(tiny.plot.width).toBeGreaterThan(0);
        expect(tiny.plot.height).toBeGreaterThan(0);
    });
    test('hidden labels collapse margins to the frame pad', () => {
        const layout = computeGridLayout({
            width: 600,
            height: 300,
            labels: false,
            dbLabels: 'both',
            dbLabelWidth: 40
        });
        expect(layout.showLabels).toBe(false);
        expect(layout.plot.x).toBe(layout.pad);
        expect(layout.plot.y).toBe(layout.pad);
        expect(layout.plot.width).toBe(600 - layout.pad * 2);
        expect(layout.plot.height).toBe(300 - layout.pad * 2);
    });
    test('font size stays within bounds across sizes', () => {
        expect(gridFontSize(900, 440)).toBe(12);
        expect(gridFontSize(300, 180)).toBe(9);
    });
});
describe('spectrum grid label selection', () => {
    test('keeps all non-overlapping frequency labels on a wide plot and thins on a narrow one', () => {
        const ticks = frequencyTicks(20, 20000);
        const majorCount = ticks.filter((tick) => tick.major).length;
        const wide = visibleFrequencyLabels(ticks, { x: 40, width: 800 }, 880, 11, monospaceTextWidth);
        expect(wide.length).toBe(majorCount);
        const narrow = visibleFrequencyLabels(ticks, { x: 24, width: 180 }, 216, 10, monospaceTextWidth);
        expect(narrow.length).toBeGreaterThan(0);
        expect(narrow.length).toBeLessThan(majorCount);
        const gap = Math.max(4, Math.round(10 * 0.5));
        let lastRight = -Infinity;
        for (const tick of narrow) {
            const width = monospaceTextWidth(tick.label, 10);
            const center = clampLabelCenter(24 + tick.position * 180, width, 216, 2);
            const left = center - width / 2;
            expect(left).toBeGreaterThanOrEqual(lastRight + gap - 1e-6);
            lastRight = center + width / 2;
        }
    });
    test('thins dB labels to clean multiples when vertical spacing is tight', () => {
        const ticks = levelTicks(-80, -10, 6);
        const tall = visibleLevelLabels(ticks, 300, 10);
        expect(tall.length).toBe(ticks.length);
        const short = visibleLevelLabels(ticks, 80, 10);
        expect(short.length).toBeLessThan(ticks.length);
        expect(short.length).toBeGreaterThan(0);
        for (let index = 0; index < short.length; index += 1) {
            expect(Math.abs(short[index].db % 6)).toBe(0);
            if (index > 0) {
                expect(short[index].db - short[index - 1].db).toBeGreaterThanOrEqual(12);
            }
        }
    });
});
