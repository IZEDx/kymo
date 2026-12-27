import { describe, expect, test } from 'bun:test';
import { combineReactionSignals, createReactionSignalRegistry } from './reaction-signals.js';
const energy = { signal: 'energy', to: [0, 2] };
const beat = { signal: 'beat', range: [0, 1], curve: [0.2, 0, 0.8, 1] };
const onset = { signal: 'onset', threshold: { on: 0.5, off: 0.2 } };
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
        const propEnergy = { signal: 'energy', to: [0, 2] };
        const childBeat = {
            signal: 'beat',
            range: [0, 1],
            curve: [0.2, 0, 0.8, 1]
        };
        const childOnset = { signal: 'onset', threshold: { on: 0.5, off: 0.2 } };
        const propSignals = [propEnergy];
        const childSignals = [childBeat, childOnset];
        const combined = combineReactionSignals(propSignals, childSignals);
        expect(combined).not.toBe(propSignals);
        expect(combined[0]).not.toBe(propEnergy);
        expect(combined[1]).not.toBe(childBeat);
        // Mutating the source arrays/entries after combining does not affect the snapshot.
        propSignals.push(onset);
        childSignals.pop();
        propEnergy.range = [0, 1];
        if (Array.isArray(propEnergy.to))
            propEnergy.to[0] = 99;
        if (Array.isArray(childBeat.curve))
            childBeat.curve[2] = 0.1;
        if (typeof childOnset.threshold === 'object')
            childOnset.threshold.on = 99;
        expect(combined).toHaveLength(3);
        expect(combined[0]).toEqual({ signal: 'energy', to: [0, 2] });
        expect(combined[1]).toEqual({
            signal: 'beat',
            range: [0, 1],
            curve: [0.2, 0, 0.8, 1]
        });
        expect(combined[2]).toEqual({ signal: 'onset', threshold: { on: 0.5, off: 0.2 } });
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
        const replacement = { signal: 'onset', to: 1 };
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
