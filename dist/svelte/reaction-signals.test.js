import { describe, expect, test } from 'bun:test';
import { normalizeSignalCurve } from '../core/signal-curve.js';
import { getSignalCurvePreset } from '../core/signal-curve-presets.js';
import { combineReactionSignals, createReactionSignalRegistry } from './reaction-signals.js';
const bezierCurve = getSignalCurvePreset('ease').curve;
const energy = { signal: 'energy', output: [0, 2] };
const beat = { signal: 'beat', input: [0, 1], curve: bezierCurve };
const onset = { signal: 'onset', curve: getSignalCurvePreset('steep').curve };
describe('combineReactionSignals', () => {
    test('places prop entries first in array order, then child entries in registration order', () => {
        const combined = combineReactionSignals([energy, beat], [onset]);
        expect(combined.map((entry) => entry.signal)).toEqual(['energy', 'beat', 'onset']);
    });
    test('handles omitted prop signals, empty lists and child-only entries', () => {
        expect(combineReactionSignals(undefined, [onset])).toEqual([onset]);
        expect(combineReactionSignals(undefined, [])).toEqual([]);
        expect(combineReactionSignals([], [])).toEqual([]);
        expect(combineReactionSignals([energy], [])).toEqual([energy]);
    });
    test('returns an independent snapshot and does not mutate caller arrays or entries', () => {
        const propEnergy = { signal: 'energy', output: [0, 2] };
        const childBeat = {
            signal: 'beat',
            input: [0, 1],
            curve: normalizeSignalCurve(bezierCurve)
        };
        const childOnset = {
            signal: 'onset',
            curve: normalizeSignalCurve(getSignalCurvePreset('steep').curve)
        };
        const propSignals = [propEnergy];
        const childSignals = [childBeat, childOnset];
        const combined = combineReactionSignals(propSignals, childSignals);
        expect(combined).not.toBe(propSignals);
        expect(combined[0]).not.toBe(propEnergy);
        expect(combined[1]).not.toBe(childBeat);
        // Mutating the source arrays/entries after combining does not affect the snapshot.
        propSignals.push(onset);
        childSignals.pop();
        propEnergy.output = [0, 1];
        if (propEnergy.output)
            propEnergy.output[0] = 99;
        childBeat.input[0] = 0.5;
        childBeat.curve.points[1].y = 0.99;
        childOnset.curve.segments[0].curvature = 0.99;
        expect(combined).toHaveLength(3);
        expect(combined[0]).toEqual({ signal: 'energy', output: [0, 2] });
        expect(combined[1]).toEqual({
            signal: 'beat',
            input: [0, 1],
            curve: bezierCurve
        });
        expect(combined[2]).toEqual({
            signal: 'onset',
            curve: getSignalCurvePreset('steep').curve
        });
        // The source entries show the mutations; the snapshot stayed independent.
        expect(propSignals).toHaveLength(2);
        expect(childSignals).toHaveLength(1);
    });
});
describe('createReactionSignalRegistry', () => {
    test('registers in insertion order, updates entries in place and unregisters by token', () => {
        const registry = createReactionSignalRegistry();
        const first = Symbol('first');
        const second = Symbol('second');
        expect(registry.entries()).toEqual([]);
        expect(registry.register(first, energy)).toBe(true);
        expect(registry.register(second, beat)).toBe(true);
        expect(registry.entries().map((entry) => entry.signal)).toEqual(['energy', 'beat']);
        const replacement = { signal: 'onset', output: [0, 1] };
        expect(registry.register(first, replacement)).toBe(true);
        expect(registry.entries()).toEqual([replacement, beat]);
        expect(registry.unregister(second)).toBe(true);
        expect(registry.entries()).toEqual([replacement]);
        expect(registry.unregister(second)).toBe(false);
        expect(registry.unregister(Symbol('unknown'))).toBe(false);
        expect(registry.register(second, beat)).toBe(true);
        expect(registry.entries()).toEqual([replacement, beat]);
    });
    test('entries returns a fresh snapshot array', () => {
        const registry = createReactionSignalRegistry();
        const token = Symbol('token');
        registry.register(token, energy);
        const snapshot = registry.entries();
        snapshot.push(beat);
        expect(registry.entries()).toEqual([energy]);
        expect(registry.entries()).not.toBe(snapshot);
    });
    test('clear removes every registered entry', () => {
        const registry = createReactionSignalRegistry();
        registry.register(Symbol('a'), energy);
        registry.register(Symbol('b'), beat);
        registry.clear();
        expect(registry.entries()).toEqual([]);
    });
});
