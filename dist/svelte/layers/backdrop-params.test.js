import { describe, expect, test } from 'bun:test';
import { mergeBackdropParams } from './backdrop-params.js';
describe('mergeBackdropParams', () => {
    test('returns undefined when both params and src are omitted', () => {
        expect(mergeBackdropParams(undefined, undefined)).toBeUndefined();
    });
    test('keeps params.src untouched when src is omitted', () => {
        const params = { src: '/params.mp4', ripple: 0.5 };
        const merged = mergeBackdropParams(params, undefined);
        expect(merged).toBe(params);
        expect(merged).toEqual({ src: '/params.mp4', ripple: 0.5 });
    });
    test('leaves params without src untouched when src is omitted', () => {
        const params = { speed: 2 };
        expect(mergeBackdropParams(params, undefined)).toBe(params);
    });
    test('explicit src wins over params.src and preserves other params', () => {
        expect(mergeBackdropParams({ src: '/params.mp4', speed: 2 }, '/prop.mp4')).toEqual({
            src: '/prop.mp4',
            speed: 2
        });
    });
    test('explicit empty src clears params.src', () => {
        expect(mergeBackdropParams({ src: '/params.mp4', speed: 2 }, '')).toEqual({
            src: '',
            speed: 2
        });
    });
    test('builds params from src alone when params is omitted', () => {
        expect(mergeBackdropParams(undefined, '/prop.mp4')).toEqual({ src: '/prop.mp4' });
    });
});
