import { describe, expect, test } from 'bun:test';
import { extract } from './getter.js';
describe('extract', () => {
    test('returns static values and resolves getters', () => {
        expect(extract(42)).toBe(42);
        expect(extract('value')).toBe('value');
        expect(extract(() => 42)).toBe(42);
        expect(extract(() => null)).toBeNull();
    });
    test('treats missing and undefined values as undefined', () => {
        expect(extract(undefined)).toBeUndefined();
        expect(extract(() => undefined)).toBeUndefined();
    });
    test('calls the getter on every read so reactive inputs stay live', () => {
        let current = 1;
        expect(extract(current)).toBe(1);
        current = () => 2;
        expect(extract(current)).toBe(2);
        let count = 0;
        const getter = () => ++count;
        expect(extract(getter)).toBe(1);
        expect(extract(getter)).toBe(2);
    });
    test('preserves falsy values', () => {
        expect(extract(0)).toBe(0);
        expect(extract(false)).toBe(false);
        expect(extract('')).toBe('');
    });
});
