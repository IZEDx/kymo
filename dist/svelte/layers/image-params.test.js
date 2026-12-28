import { describe, expect, test } from 'bun:test';
import { mergeImageParams } from './image-params.js';
describe('mergeImageParams', () => {
    test('returns undefined when both params and src are omitted', () => {
        expect(mergeImageParams(undefined, undefined)).toBeUndefined();
    });
    test('keeps params.src untouched when src is omitted', () => {
        const params = { src: '/params.png', radius: 12 };
        const merged = mergeImageParams(params, undefined);
        expect(merged).toBe(params);
        expect(merged).toEqual({ src: '/params.png', radius: 12 });
    });
    test('leaves params without src untouched when src is omitted', () => {
        const params = { fit: 'contain' };
        expect(mergeImageParams(params, undefined)).toBe(params);
    });
    test('explicit src wins over params.src and preserves other params', () => {
        expect(mergeImageParams({ src: '/params.png', fit: 'contain' }, '/prop.png')).toEqual({
            src: '/prop.png',
            fit: 'contain'
        });
    });
    test('explicit empty src clears params.src', () => {
        expect(mergeImageParams({ src: '/params.png', radius: 8 }, '')).toEqual({
            src: '',
            radius: 8
        });
    });
    test('builds params from src alone when params is omitted', () => {
        expect(mergeImageParams(undefined, '/prop.png')).toEqual({ src: '/prop.png' });
    });
});
