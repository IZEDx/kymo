import { describe, expect, test } from 'bun:test';
import { mergeTextParams } from './text-params.js';
describe('mergeTextParams', () => {
    test('returns undefined when both params and text are omitted', () => {
        expect(mergeTextParams(undefined, undefined)).toBeUndefined();
    });
    test('keeps params.text untouched when text is omitted', () => {
        const params = { text: 'From params', fontSize: 24 };
        const merged = mergeTextParams(params, undefined);
        expect(merged).toBe(params);
        expect(merged).toEqual({ text: 'From params', fontSize: 24 });
    });
    test('leaves params without text untouched when text is omitted', () => {
        const params = { fontSize: 24 };
        expect(mergeTextParams(params, undefined)).toBe(params);
    });
    test('explicit text wins over params.text and preserves other params', () => {
        expect(mergeTextParams({ text: 'From params', fontSize: 24 }, 'From prop')).toEqual({
            text: 'From prop',
            fontSize: 24
        });
    });
    test('explicit empty text clears params.text', () => {
        expect(mergeTextParams({ text: 'From params', fontSize: 24 }, '')).toEqual({
            text: '',
            fontSize: 24
        });
    });
    test('builds params from text alone when params is omitted', () => {
        expect(mergeTextParams(undefined, 'From prop')).toEqual({ text: 'From prop' });
    });
});
