import { describe, expect, test } from 'bun:test';
import { layoutText, measureTextSpan, resolveDisplayText, wrapTextLines } from './layers/text-layout.js';
// Deterministic monospace-like measurer: 10 CSS px per character (codepoint).
const measure = (text) => Array.from(text).length * 10;
describe('resolveDisplayText', () => {
    test('uses non-blank text verbatim and falls back to non-blank placeholder', () => {
        expect(resolveDisplayText('  Hello\nworld  ', 'Fallback')).toBe('  Hello\nworld  ');
        expect(resolveDisplayText('', 'Fallback')).toBe('Fallback');
        expect(resolveDisplayText(' \n\t ', 'Fallback')).toBe('Fallback');
        expect(resolveDisplayText('Text', 'Fallback')).toBe('Text');
    });
    test('returns empty when both text and placeholder are missing or blank', () => {
        expect(resolveDisplayText('', '')).toBe('');
        expect(resolveDisplayText('   ', '\n ')).toBe('');
        expect(resolveDisplayText(null, undefined)).toBe('');
        expect(resolveDisplayText(42, { text: 'x' })).toBe('');
    });
});
describe('measureTextSpan', () => {
    test('adds manual letter-spacing between codepoints and handles empty text', () => {
        expect(measureTextSpan('', measure, 5)).toBe(0);
        expect(measureTextSpan('A', measure, 5)).toBe(10);
        expect(measureTextSpan('AB', measure, 5)).toBe(25);
        expect(measureTextSpan('😀a', measure, 2)).toBe(22);
        expect(measureTextSpan('AB', measure, -20)).toBe(0);
        expect(measureTextSpan('AB', () => Number.NaN, 0)).toBe(0);
    });
});
describe('wrapTextLines', () => {
    test('preserves explicit newlines and blank paragraphs', () => {
        expect(wrapTextLines('one\ntwo\n\nthree', 1000, measure)).toEqual([
            'one',
            'two',
            '',
            'three'
        ]);
        expect(wrapTextLines('one\r\ntwo\rthree', 1000, measure)).toEqual(['one', 'two', 'three']);
        expect(wrapTextLines('a\n   \nb', 1000, measure)).toEqual(['a', '', 'b']);
    });
    test('wraps words at the available width and respects letter-spacing', () => {
        // Each char 10 px; "hello world" is 110 px raw.
        expect(wrapTextLines('hello world', 100, measure)).toEqual(['hello', 'world']);
        expect(wrapTextLines('hello world', 110, measure)).toEqual(['hello world']);
        expect(wrapTextLines('ab cd ef', 50, measure)).toEqual(['ab cd', 'ef']);
        // Letter-spacing 5 px makes "ab cd" 20 + 30 + 15 = 65 px > 60.
        expect(wrapTextLines('ab cd', 60, measure, 5)).toEqual(['ab', 'cd']);
    });
    test('breaks overlong words between codepoints without dropping content', () => {
        expect(wrapTextLines('abcdefghij', 30, measure)).toEqual(['abc', 'def', 'ghi', 'j']);
        expect(wrapTextLines('abcdefghij xy', 30, measure)).toEqual([
            'abc',
            'def',
            'ghi',
            'j',
            'xy'
        ]);
        expect(wrapTextLines('a 😀😀😀 b', 30, measure)).toEqual(['a', '😀😀😀', 'b']);
    });
});
describe('layoutText', () => {
    const base = {
        text: 'Hello',
        width: 400,
        height: 200,
        fontSize: 20,
        lineHeight: 1.5,
        letterSpacing: 0,
        maxWidth: 0.5,
        align: 'center',
        verticalAlign: 'middle',
        measure
    };
    test('centers the max-width box and aligns lines horizontally', () => {
        const center = layoutText({ ...base, maxWidth: 0.5 });
        expect(center.maxWidth).toBe(200);
        expect(center.lineHeight).toBe(30);
        expect(center.blockHeight).toBe(30);
        expect(center.top).toBe(85);
        expect(center.lines).toEqual([{ text: 'Hello', width: 50, left: 175, x: 200, y: 100 }]);
        const left = layoutText({ ...base, align: 'left' });
        expect(left.lines[0]).toEqual({ text: 'Hello', width: 50, left: 100, x: 100, y: 100 });
        const right = layoutText({ ...base, align: 'right' });
        expect(right.lines[0]).toEqual({ text: 'Hello', width: 50, left: 250, x: 300, y: 100 });
        // Full-width maxWidth uses the whole box.
        const fill = layoutText({ ...base, maxWidth: 1, align: 'left' });
        expect(fill.lines[0]?.left).toBe(0);
        expect(fill.lines[0]?.x).toBe(0);
    });
    test('positions multi-line blocks for top, middle and bottom alignment', () => {
        const input = { ...base, text: 'a\nb\nc', lineHeight: 2, fontSize: 20 };
        const top = layoutText({ ...input, verticalAlign: 'top' });
        expect(top.lineHeight).toBe(40);
        expect(top.blockHeight).toBe(120);
        expect(top.top).toBe(0);
        expect(top.lines.map((line) => line.y)).toEqual([20, 60, 100]);
        const middle = layoutText({ ...input, verticalAlign: 'middle' });
        expect(middle.top).toBe(40);
        expect(middle.lines.map((line) => line.y)).toEqual([60, 100, 140]);
        const bottom = layoutText({ ...input, verticalAlign: 'bottom' });
        expect(bottom.top).toBe(80);
        expect(bottom.lines.map((line) => line.y)).toEqual([100, 140, 180]);
    });
    test('wraps multi-line text and applies letter-spacing to widths', () => {
        const layout = layoutText({
            ...base,
            text: 'hello world',
            maxWidth: 0.25,
            align: 'left',
            letterSpacing: 2,
            fontSize: 20
        });
        // maxWidth = 100 px; "hello" = 50 + 4*2 = 58, "hello world" would be 110 + 10*2 = 130.
        expect(layout.lines.map((line) => line.text)).toEqual(['hello', 'world']);
        expect(layout.lines[0]?.width).toBe(58);
        expect(layout.lines[1]?.width).toBe(58);
        expect(layout.lines[0]?.left).toBe(150);
        expect(layout.lines[0]?.y).toBe(85);
        expect(layout.lines[1]?.y).toBe(115);
    });
    test('sanitizes invalid inputs and returns no lines for empty text', () => {
        const empty = layoutText({ ...base, text: '' });
        expect(empty.lines).toEqual([]);
        expect(empty.blockHeight).toBe(0);
        const fallback = layoutText({
            ...base,
            text: 'x',
            fontSize: Number.NaN,
            lineHeight: Number.NaN,
            maxWidth: 99,
            align: 'bogus',
            verticalAlign: 'bogus'
        });
        expect(fallback.align).toBe('center');
        expect(fallback.verticalAlign).toBe('middle');
        expect(fallback.maxWidth).toBe(400);
        expect(fallback.lines[0]?.y).toBe(100);
    });
});
