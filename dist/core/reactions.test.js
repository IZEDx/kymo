import { describe, expect, test } from 'bun:test';
import { signalRefKey, signalRefName } from './analyzer.js';
import { applyReactionMode, BUILTIN_SIGNAL_NAMES, composeReactionValues, createReactionSignalState, customSignal, parseReactionTarget, readNumericPath, resolveReaction, resolveReactionSignal, writeNumericPath } from './reactions.js';
import { DEFAULT_SIGNAL_CURVE, evaluateSignalCurve, normalizeSignalCurve } from './signal-curve.js';
const expCurve = {
    points: [
        { x: 0, y: 0 },
        { x: 1, y: 1 }
    ],
    segments: [{ curvature: -0.5 }]
};
const logCurve = {
    points: [
        { x: 0, y: 0 },
        { x: 1, y: 1 }
    ],
    segments: [{ curvature: 0.5 }]
};
/** Type-checked valid and invalid SignalRef literals; executed to prove runtime values are unchanged. */
function checkedSignalRefs() {
    const valid = [
        'energy',
        { name: 'energy' },
        { name: 'energy', params: {} },
        { name: 'energy', params: { minHz: 40 } },
        { name: 'energy', params: { maxHz: 140 } },
        { name: 'energy', params: { minHz: 40, maxHz: 140 } },
        'beat',
        { name: 'onset' },
        { name: 'onset', params: undefined },
        'lfo',
        { name: 'lfo' },
        { name: 'lfo', params: {} },
        { name: 'lfo', params: { rate: '1/4' } },
        { name: 'lfo', params: { rate: '32' } },
        { name: 'lfo', params: { rate: '1/32' } },
        { name: 'lfo', params: { shape: 'sine' } },
        { name: 'lfo', params: { rate: '1/2', shape: 'triangle' } },
        customSignal('kickDrive'),
        'testOptional',
        { name: 'testOptional' },
        { name: 'testOptional', params: {} },
        { name: 'testOptional', params: { gain: 2 } },
        { name: 'testRequired', params: { gain: 2 } }
    ];
    // @ts-expect-error -- bandEnergy is removed and no longer a built-in shorthand.
    const bandShorthand = 'bandEnergy';
    // @ts-expect-error -- bandEnergy object references are rejected.
    const bandObject = { name: 'bandEnergy', params: { minHz: 40, maxHz: 140 } };
    // @ts-expect-error -- beatPhase is removed and no longer a built-in shorthand.
    const beatPhaseShorthand = 'beatPhase';
    // @ts-expect-error -- beatPhase object references are rejected.
    const beatPhaseObject = { name: 'beatPhase' };
    // @ts-expect-error -- unknown signal names are rejected.
    const unknown = 'kickdrive';
    // @ts-expect-error -- built-in signal names are checked for typos.
    const typo = 'beatphase';
    // @ts-expect-error -- paramless signals do not accept params.
    const paramlessParams = { name: 'onset', params: { on: 1 } };
    // @ts-expect-error -- unknown keys inside energy params are rejected.
    const unknownEnergyKey = { name: 'energy', params: { foo: 1 } };
    // @ts-expect-error -- energy param keys are checked for typos.
    const typoEnergyKey = { name: 'energy', params: { minHzz: 40 } };
    // @ts-expect-error -- energy bounds must be numbers.
    const badEnergyType = { name: 'energy', params: { minHz: '40' } };
    // @ts-expect-error -- lfo rate must be one of the LFO_RATES literals.
    const badLfoRate = { name: 'lfo', params: { rate: '3' } };
    // @ts-expect-error -- lfo shape must be one of the LFO_SHAPES literals.
    const badLfoShape = { name: 'lfo', params: { shape: 'pulse' } };
    // @ts-expect-error -- required-param custom signals cannot use shorthand strings.
    const requiredShorthand = 'testRequired';
    // @ts-expect-error -- required-param custom signals require params.
    const requiredNoParams = { name: 'testRequired' };
    // @ts-expect-error -- required-param custom signals require all required fields.
    const requiredEmptyParams = { name: 'testRequired', params: {} };
    // @ts-expect-error -- optional-param custom signals still reject unknown keys.
    const optionalUnknownKey = { name: 'testOptional', params: { foo: 1 } };
    return {
        valid,
        rejected: [
            bandShorthand,
            bandObject,
            beatPhaseShorthand,
            beatPhaseObject,
            unknown,
            typo,
            paramlessParams,
            unknownEnergyKey,
            typoEnergyKey,
            badEnergyType,
            badLfoRate,
            badLfoShape,
            requiredShorthand,
            requiredNoParams,
            requiredEmptyParams,
            optionalUnknownKey
        ]
    };
}
describe('reactions', () => {
    test('parses string and object targets', () => {
        expect(parseReactionTarget('transform:scale')).toEqual({
            kind: 'transform',
            property: 'scale'
        });
        expect(parseReactionTarget('effects:blur')).toEqual({ kind: 'effects', property: 'blur' });
        expect(parseReactionTarget('effects:hue')).toEqual({ kind: 'effects', property: 'hue' });
        expect(parseReactionTarget('effects:brightness')).toEqual({
            kind: 'effects',
            property: 'brightness'
        });
        expect(parseReactionTarget('effects:saturation')).toEqual({
            kind: 'effects',
            property: 'saturation'
        });
        expect(parseReactionTarget('paint:foreground.hue')).toEqual({
            kind: 'paint',
            property: 'foreground.hue'
        });
        expect(parseReactionTarget('paint:grid.opacity')).toEqual({
            kind: 'paint',
            property: 'grid.opacity'
        });
        expect(parseReactionTarget('param:gain')).toEqual({ kind: 'param', property: 'gain' });
        expect(parseReactionTarget('param:grid.opacity')).toEqual({
            kind: 'param',
            property: 'grid.opacity'
        });
        expect(parseReactionTarget({ kind: 'param', property: 'x' })).toEqual({
            kind: 'param',
            property: 'x'
        });
    });
    test('numeric path helpers read and write nested leaves safely', () => {
        const config = { gain: 1, foreground: { hue: 0, opacity: 0.8 }, grid: { opacity: 0.5 } };
        expect(readNumericPath(config, 'gain')).toBe(1);
        expect(readNumericPath(config, 'foreground.hue')).toBe(0);
        expect(readNumericPath(config, 'foreground.missing')).toBeNull();
        expect(readNumericPath(config, 'missing.value')).toBeNull();
        expect(readNumericPath(config, '')).toBeNull();
        expect(readNumericPath(config, '__proto__.polluted')).toBeNull();
        expect(writeNumericPath(config, 'foreground.hue', 30)).toBe(true);
        expect(config.foreground.hue).toBe(30);
        expect(writeNumericPath(config, 'grid.opacity', 0.2)).toBe(true);
        expect(config.grid.opacity).toBe(0.2);
        expect(writeNumericPath(config, 'missing.value', 1)).toBe(false);
        expect(writeNumericPath(config, 'foreground.hue', Number.NaN)).toBe(false);
        expect(config.polluted).toBeUndefined();
    });
    test('input remap and explicit output mapping', () => {
        const state = createReactionSignalState();
        expect(resolveReactionSignal({ input: [0, 10], output: [100, 200] }, 5, 0.016, state)).toBeCloseTo(150, 4);
        const state2 = createReactionSignalState();
        expect(resolveReactionSignal({ input: [0, 10], output: [0, 4] }, 5, 0.016, state2)).toBeCloseTo(2, 4);
        expect(resolveReactionSignal({ input: [0, 1], output: [0, 1] }, 99, 0.016, createReactionSignalState())).toBe(1);
        expect(resolveReactionSignal({ output: [0, 10] }, 0.2, 0.016, createReactionSignalState())).toBeCloseTo(2, 6);
    });
    test('omitted output defaults to identity [0, 1], equivalent to explicit output: [0, 1]', () => {
        expect(resolveReactionSignal({}, 0.5, 0.016, createReactionSignalState())).toBeCloseTo(0.5, 8);
        expect(resolveReactionSignal({ input: [0, 10] }, 5, 0.016, createReactionSignalState())).toBeCloseTo(0.5, 8);
        expect(resolveReactionSignal({}, 1.5, 0.016, createReactionSignalState())).toBe(1);
        expect(resolveReactionSignal({}, -0.5, 0.016, createReactionSignalState())).toBe(0);
        const shapes = [
            {},
            { input: [0, 10] },
            { curve: expCurve },
            { curve: logCurve, attack: 0.02 },
            { output: [-2, 2] },
            { attack: 0.05, release: 0.2, curve: logCurve }
        ];
        const inputs = [-1, 0, 0.25, 0.5, 2, 9];
        for (const shape of shapes) {
            for (const raw of inputs) {
                const implicitState = createReactionSignalState();
                const explicitState = createReactionSignalState();
                const implicit = resolveReactionSignal(shape, raw, 0.016, implicitState);
                const explicit = resolveReactionSignal({ ...shape, output: shape.output ?? [0, 1] }, raw, 0.016, explicitState);
                expect(implicit).toBe(explicit);
                expect(implicitState).toEqual(explicitState);
            }
        }
    });
    test('non-finite output mappings, input bounds and results fall back safely', () => {
        expect(resolveReactionSignal({ output: [Number.NaN, 10], curve: DEFAULT_SIGNAL_CURVE }, 0.5, 0.016, createReactionSignalState())).toBeCloseTo(5, 6);
        expect(resolveReactionSignal({ output: [5, Number.NaN], curve: DEFAULT_SIGNAL_CURVE }, 0.5, 0.016, createReactionSignalState())).toBe(5);
        expect(resolveReactionSignal({ output: [Number.NaN, Number.NaN] }, 0.5, 0.016, createReactionSignalState())).toBe(0);
        // Overflowing pair output is non-finite and falls back to 0.
        expect(resolveReactionSignal({ output: [Number.MAX_VALUE, -Number.MAX_VALUE] }, 1, 0.016, createReactionSignalState())).toBe(0);
        expect(resolveReactionSignal({ output: [Number.MAX_VALUE, -Number.MAX_VALUE] }, 0, 0.016, createReactionSignalState())).toBe(0);
        // Non-finite raw signal and input bounds are sanitized.
        expect(resolveReactionSignal({ input: [Number.NaN, Number.NaN], output: [0, 10] }, Number.NaN, 0.016, createReactionSignalState())).toBe(0);
        expect(resolveReactionSignal({ input: [Number.NaN, Number.NaN], output: [0, 10] }, 0.5, 0.016, createReactionSignalState())).toBeCloseTo(5, 6);
        // Retired scalar output is not accepted as a scaling factor at runtime.
        expect(resolveReactionSignal({ output: 4 }, 0.5, 0.016, createReactionSignalState())).toBe(0);
    });
    test('reversed and zero-span bounds keep documented semantics', () => {
        expect(resolveReactionSignal({ input: [10, 0], output: [0, 1] }, 2.5, 0.016, createReactionSignalState())).toBeCloseTo(0.75, 8);
        expect(resolveReactionSignal({ input: [0, 1], output: [1, 0] }, 0.25, 0.016, createReactionSignalState())).toBeCloseTo(0.75, 8);
        expect(resolveReactionSignal({ input: [10, 0], output: [0.5, 0.1] }, 2.5, 0.016, createReactionSignalState())).toBeCloseTo(0.2, 8);
        expect(resolveReactionSignal({ input: [5, 5], output: [10, 20] }, 5, 0.016, createReactionSignalState())).toBe(10);
    });
    test('pipeline order is input -> attack/release -> curve -> output', () => {
        expect(resolveReactionSignal({ input: [0, 10], curve: expCurve, output: [10, 20] }, 5, 0.016, createReactionSignalState())).toBeCloseTo(12.5, 8);
        const state = createReactionSignalState();
        const shape = {
            input: [0, 1],
            attack: 0.1,
            release: 0.2,
            curve: expCurve,
            output: [10, 20]
        };
        // dt 0.05 -> factor 1 - exp(-0.5) -> envelope ~0.393469, squared curve, output mapped.
        const first = resolveReactionSignal(shape, 1, 0.05, state);
        const envelope = 1 - Math.exp(-0.5);
        expect(state.envelope).toBeCloseTo(envelope, 10);
        expect(first).toBeCloseTo(10 + envelope * envelope * 10, 8);
    });
    test('retired legacy fields are ignored by runtime evaluation', () => {
        const legacy = {
            signal: 'energy',
            range: [0, 10],
            to: [100, 200],
            curve: 'exp',
            smoothing: 0.1,
            threshold: { on: 0.5, off: 0.2 }
        };
        const state = createReactionSignalState();
        expect(resolveReactionSignal(legacy, 0.4, 0.016, state)).toBeCloseTo(0.4, 8);
        expect(resolveReactionSignal(legacy, 2, 0.016, state)).toBe(1);
        expect(resolveReactionSignal(legacy, -1, 0.016, state)).toBe(0);
        expect(state).toEqual({ envelope: 0 });
    });
    test('curves shape 0..1 monotonically and preserve formula values', () => {
        for (const curve of [
            DEFAULT_SIGNAL_CURVE,
            expCurve,
            logCurve,
            normalizeSignalCurve({
                points: [
                    { x: 0, y: 0 },
                    { x: 0.5, y: 0.4 },
                    { x: 1, y: 1 }
                ],
                segments: [{ curvature: 0.3 }, { curvature: -0.2 }]
            })
        ]) {
            expect(evaluateSignalCurve(curve, 0)).toBeCloseTo(0, 4);
            expect(evaluateSignalCurve(curve, 1)).toBeCloseTo(1, 4);
            expect(evaluateSignalCurve(curve, 0.5)).toBeGreaterThanOrEqual(0);
            expect(evaluateSignalCurve(curve, 0.5)).toBeLessThanOrEqual(1);
        }
        expect(evaluateSignalCurve(expCurve, 0.5)).toBeLessThan(0.5);
        expect(evaluateSignalCurve(logCurve, 0.5)).toBeGreaterThan(0.5);
        expect(evaluateSignalCurve(expCurve, 0.25)).toBeCloseTo(0.0625, 8);
        expect(evaluateSignalCurve(logCurve, 0.25)).toBeCloseTo(0.4375, 8);
        // Malformed runtime curve normalises to linear.
        expect(resolveReactionSignal({ curve: 'exp' }, 0.25, 0.016, createReactionSignalState())).toBeCloseTo(0.25, 8);
    });
    test('attack and release follow a trigger pulse and clamp dt', () => {
        const state = createReactionSignalState();
        const shape = {
            output: [0, 1],
            attack: 0.01,
            release: 0.1,
            curve: DEFAULT_SIGNAL_CURVE
        };
        resolveReactionSignal(shape, 1, 0, state);
        let value = 0;
        for (let i = 0; i < 10; i += 1)
            value = resolveReactionSignal(shape, 1, 0.01, state);
        expect(value).toBeGreaterThan(0.5);
        const after = resolveReactionSignal(shape, 0, 0.02, state);
        expect(after).toBeLessThan(value);
        expect(after).toBeGreaterThan(0);
        const late = resolveReactionSignal(shape, 0, 1, state);
        expect(late).toBeLessThan(after);
        const clampedA = createReactionSignalState();
        const clampedB = createReactionSignalState();
        expect(resolveReactionSignal({ attack: 0.1, release: 0.2, output: [0, 1] }, 1, 1, clampedA)).toBe(resolveReactionSignal({ attack: 0.1, release: 0.2, output: [0, 1] }, 1, 0.25, clampedB));
    });
    test('independent signal states isolate follower envelopes', () => {
        const shape = { attack: 0.2, release: 0.2 };
        const stateA = createReactionSignalState();
        const stateB = createReactionSignalState();
        const a = resolveReactionSignal(shape, 1, 0.05, stateA);
        const b = resolveReactionSignal(shape, 0, 0.05, stateB);
        expect(a).toBeGreaterThan(0);
        expect(b).toBe(0);
        expect(stateA.envelope).toBeGreaterThan(0);
        expect(stateB.envelope).toBe(0);
    });
    test('resolveReactionSignal accepts a ReactionSignal entry and never reads mode', () => {
        const entry = { signal: 'energy', output: [0, 10] };
        expect(resolveReactionSignal(entry, 0.25, 0.016, createReactionSignalState())).toBeCloseTo(2.5, 6);
        const state = createReactionSignalState();
        const withMode = {
            signal: 'energy',
            output: [0, 10],
            mode: 'add'
        };
        expect(resolveReactionSignal(withMode, 0.25, 0.016, state)).toBeCloseTo(2.5, 6);
    });
    test('reaction modes combine with base values', () => {
        expect(applyReactionMode(2, 3, 'replace')).toBe(3);
        expect(applyReactionMode(2, 3, 'add')).toBe(5);
        expect(applyReactionMode(2, 3, 'multiply')).toBe(6);
        expect(applyReactionMode(2, 3, undefined)).toBe(3);
        expect(applyReactionMode(Number.NaN, 2, 'add')).toBe(2);
        expect(applyReactionMode(3, Number.NaN, 'multiply')).toBe(0);
        expect(applyReactionMode(0, -12, 'multiply')).toBe(0);
    });
    test('composeReactionValues folds with add/multiply identities and fallbacks', () => {
        expect(composeReactionValues('add', [])).toBe(0);
        expect(composeReactionValues('multiply', [])).toBe(1);
        expect(composeReactionValues(undefined, [])).toBe(0);
        expect(composeReactionValues('add', [0.25])).toBe(0.25);
        expect(composeReactionValues('multiply', [0.25])).toBe(0.25);
        expect(composeReactionValues('add', [0.1, 0.2])).toBeCloseTo(0.3, 12);
        expect(composeReactionValues('multiply', [0.5, 4])).toBe(2);
        expect(composeReactionValues('add', [1, 2, 3])).toBe(6);
        expect(composeReactionValues('multiply', [2, 3, 4])).toBe(24);
        expect(composeReactionValues('add', new Float64Array([1, 2, 3]))).toBe(6);
        expect(composeReactionValues('multiply', {
            length: 2,
            0: 2,
            1: 5
        })).toBe(10);
        // Unknown/omitted compose falls back to add.
        expect(composeReactionValues(undefined, [2, 3])).toBe(5);
        expect(composeReactionValues('combine', [2, 3])).toBe(5);
        // Negative values compose normally.
        expect(composeReactionValues('add', [-1, 2])).toBe(1);
        expect(composeReactionValues('multiply', [-2, 3])).toBe(-6);
        // Non-finite values are treated as 0.
        expect(composeReactionValues('add', [Number.NaN, 2])).toBe(2);
        expect(composeReactionValues('add', [Number.POSITIVE_INFINITY])).toBe(0);
        expect(composeReactionValues('multiply', [Number.NaN, 2])).toBe(0);
        expect(composeReactionValues('multiply', [Number.NEGATIVE_INFINITY])).toBe(0);
        // Overflowing accumulation returns the compose identity.
        expect(composeReactionValues('add', [Number.MAX_VALUE, Number.MAX_VALUE])).toBe(0);
        expect(composeReactionValues('multiply', [1e308, 1e308])).toBe(1);
        // Commutative reordering differs only in floating-point association.
        expect(composeReactionValues('add', [0.1, 0.2, 0.3])).toBeCloseTo(composeReactionValues('add', [0.3, 0.1, 0.2]), 12);
        expect(composeReactionValues('multiply', [0.3, 0.7, 1.1])).toBeCloseTo(composeReactionValues('multiply', [1.1, 0.3, 0.7]), 12);
    });
    test('resolveReaction composes multiple signals with add and multiply', () => {
        const signals = [
            { signal: 'energy', output: [0, 4] },
            { signal: 'beat', output: [0, 6] }
        ];
        expect(resolveReaction({ signals, compose: 'add' }, [0.5, 0.5], 0.016, [
            createReactionSignalState(),
            createReactionSignalState()
        ])).toBeCloseTo(5, 8);
        expect(resolveReaction({ signals, compose: 'multiply' }, [0.5, 0.5], 0.016, [
            createReactionSignalState(),
            createReactionSignalState()
        ])).toBeCloseTo(6, 8);
        const three = [
            { signal: 'energy', output: [0, 4] },
            { signal: 'beat', output: [0, 6] },
            { signal: 'onset', output: [0, 10] }
        ];
        expect(resolveReaction({ signals: three, compose: 'add' }, [0.5, 0.5, 0.2], 0.016, [
            createReactionSignalState(),
            createReactionSignalState(),
            createReactionSignalState()
        ])).toBeCloseTo(7, 8);
        expect(resolveReaction({ signals: three, compose: 'multiply' }, [0.5, 0.5, 0.2], 0.016, [
            createReactionSignalState(),
            createReactionSignalState(),
            createReactionSignalState()
        ])).toBeCloseTo(12, 8);
    });
    test('resolveReaction returns compose identity for empty signals and unknown compose falls back to add', () => {
        expect(resolveReaction({ signals: [], compose: undefined }, [], 0.016, [])).toBe(0);
        expect(resolveReaction({ signals: [], compose: 'add' }, [], 0.016, [])).toBe(0);
        expect(resolveReaction({ signals: [], compose: 'multiply' }, [], 0.016, [])).toBe(1);
        expect(resolveReaction({ signals: [], compose: 'combine' }, [], 0.016, [])).toBe(0);
        const signals = [
            { signal: 'energy', output: [0, 4] },
            { signal: 'beat', output: [0, 6] }
        ];
        expect(resolveReaction({ signals, compose: 'combine' }, [0.5, 0.5], 0.016, [createReactionSignalState(), createReactionSignalState()])).toBeCloseTo(5, 8);
    });
    test('resolveReaction handles missing raw values, missing states and duplicate entries', () => {
        const one = { signal: 'energy', output: [2, 4] };
        // Missing raw value is treated as 0 and then mapped through the entry (0 -> low 2).
        expect(resolveReaction({ signals: [one], compose: 'add' }, [], 0.016, [
            createReactionSignalState()
        ])).toBeCloseTo(2, 8);
        expect(resolveReaction({ signals: [one, { ...one }], compose: 'add' }, [0.5], 0.016, [
            createReactionSignalState(),
            createReactionSignalState()
        ])).toBeCloseTo(5, 8);
        // Missing states[i] skips that entry and contributes nothing.
        const state = createReactionSignalState();
        expect(resolveReaction({ signals: [one, { signal: 'beat', output: [0, 100] }], compose: 'add' }, [0.5, 1], 0.016, [state])).toBeCloseTo(3, 8);
        expect(state).toEqual({ envelope: 0 });
        expect(resolveReaction({ signals: [one], compose: 'add' }, [0.5], 0.016, [])).toBe(0);
        expect(resolveReaction({ signals: [one], compose: 'multiply' }, [0.5], 0.016, [])).toBe(1);
        // Duplicate entries keep independent follower states.
        const duplicate = {
            signal: 'energy',
            attack: 0.1,
            release: 0.1,
            output: [0, 1]
        };
        const signals = [duplicate, { ...duplicate }];
        const states = [createReactionSignalState(), createReactionSignalState()];
        const reaction = { signals, compose: 'add' };
        const first = resolveReaction(reaction, [0.6, 0.4], 0.1, states);
        expect(states[0].envelope).toBeGreaterThan(0);
        expect(states[1].envelope).toBeGreaterThan(0);
        expect(states[0].envelope).not.toBeCloseTo(states[1].envelope, 6);
        expect(first).toBeGreaterThan(0);
    });
    test('resolveReaction sanitizes non-finite inputs, composes negative values and handles overflow', () => {
        const mapped = [
            { signal: 'energy', output: [5, 10] },
            { signal: 'beat', output: [5, 10] }
        ];
        expect(resolveReaction({ signals: mapped, compose: 'add' }, [Number.NaN, Number.POSITIVE_INFINITY], 0.016, [createReactionSignalState(), createReactionSignalState()])).toBeCloseTo(10, 8);
        expect(resolveReaction({ signals: mapped, compose: 'multiply' }, [Number.NaN, Number.POSITIVE_INFINITY], 0.016, [createReactionSignalState(), createReactionSignalState()])).toBeCloseTo(25, 8);
        const negative = [
            { signal: 'energy', input: [0, 1], output: [-10, -2] },
            { signal: 'beat', output: [0, 2] }
        ];
        expect(resolveReaction({ signals: negative, compose: 'add' }, [0.5, 1], 0.016, [
            createReactionSignalState(),
            createReactionSignalState()
        ])).toBeCloseTo(-4, 8);
        expect(resolveReaction({ signals: negative, compose: 'multiply' }, [0.5, 1], 0.016, [
            createReactionSignalState(),
            createReactionSignalState()
        ])).toBeCloseTo(-12, 8);
        const huge = [
            { signal: 'energy', output: [0, 1e308] },
            { signal: 'beat', output: [0, 1e308] }
        ];
        expect(resolveReaction({ signals: huge, compose: 'add' }, [1, 1], 0.016, [
            createReactionSignalState(),
            createReactionSignalState()
        ])).toBe(0);
        expect(resolveReaction({ signals: huge, compose: 'multiply' }, [1, 1], 0.016, [
            createReactionSignalState(),
            createReactionSignalState()
        ])).toBe(1);
    });
    test('single-signal reactions match resolveReactionSignal for both compose identities', () => {
        const shapes = [
            { output: [0, 10], attack: 0.05, release: 0.2 },
            { input: [0, 10], curve: expCurve },
            {
                output: [-2, 2],
                attack: 0.01,
                release: 0.1,
                curve: logCurve
            },
            {}
        ];
        const raws = [0, 0.7, 0.3, -0.2, 1.2, 0];
        for (const shape of shapes) {
            for (const compose of ['add', 'multiply', undefined]) {
                const stateA = createReactionSignalState();
                const stateB = createReactionSignalState();
                for (const raw of raws) {
                    const direct = resolveReactionSignal(shape, raw, 0.03, stateA);
                    const composed = resolveReaction({ signals: [{ ...shape, signal: 'energy' }], compose }, [raw], 0.03, [stateB]);
                    expect(composed).toBeCloseTo(direct, 10);
                    expect(stateB.envelope).toBeCloseTo(stateA.envelope, 10);
                }
            }
        }
        // resolveReaction never applies reaction-level mode itself.
        const state = createReactionSignalState();
        const withMode = {
            signals: [{ signal: 'energy', output: [0, 10] }],
            compose: 'add',
            mode: 'add'
        };
        expect(resolveReaction(withMode, [0.2], 0.016, [state])).toBeCloseTo(2, 8);
    });
    test('reordered signal inputs compose to the same result', () => {
        const entries = [
            { signal: 'energy', output: [0, 0.1] },
            { signal: 'beat', output: [0, 0.2] },
            { signal: 'onset', output: [0, 0.3] }
        ];
        const forward = resolveReaction({ signals: entries, compose: 'add' }, [1, 1, 1], 0.016, [
            createReactionSignalState(),
            createReactionSignalState(),
            createReactionSignalState()
        ]);
        const reversed = resolveReaction({ signals: [entries[2], entries[0], entries[1]], compose: 'add' }, [1, 1, 1], 0.016, [createReactionSignalState(), createReactionSignalState(), createReactionSignalState()]);
        expect(forward).toBeCloseTo(reversed, 12);
        const productForward = resolveReaction({ signals: entries, compose: 'multiply' }, [0.7, 0.4, 0.9], 0.016, [createReactionSignalState(), createReactionSignalState(), createReactionSignalState()]);
        const productReversed = resolveReaction({ signals: [entries[1], entries[2], entries[0]], compose: 'multiply' }, [0.4, 0.9, 0.7], 0.016, [createReactionSignalState(), createReactionSignalState(), createReactionSignalState()]);
        expect(productForward).toBeCloseTo(productReversed, 12);
    });
    test('typed signal references accept energy bounds, built-ins and custom names', () => {
        expect(BUILTIN_SIGNAL_NAMES).toContain('energy');
        expect(BUILTIN_SIGNAL_NAMES).not.toContain('bandEnergy');
        expect(BUILTIN_SIGNAL_NAMES).not.toContain('beatPhase');
        expect(BUILTIN_SIGNAL_NAMES).toContain('lfo');
        expect(Array.from(BUILTIN_SIGNAL_NAMES)).toEqual([
            'energy',
            'bpm',
            'lfo',
            'onset',
            'beat',
            'waveformPeak',
            'stereoCorrelation',
            'sideEnergy',
            'width',
            'balance'
        ]);
        const { valid, rejected } = checkedSignalRefs();
        expect(valid.length).toBeGreaterThan(0);
        expect(rejected.length).toBeGreaterThan(0);
        expect(signalRefName(valid[0])).toBe('energy');
        expect(signalRefName(valid[7])).toBe('onset');
        expect(signalRefKey(valid[1])).toBe('energy');
        expect(signalRefKey(valid[2])).toBe('energy');
        expect(signalRefKey(valid[5])).toBe('energy:{"minHz":40,"maxHz":140}');
        expect(signalRefName(rejected[0])).toBe('bandEnergy');
        const kick = customSignal('kickDrive');
        expect(kick).toBe('kickDrive');
        expect(typeof kick).toBe('string');
        expect(signalRefName(kick)).toBe('kickDrive');
        expect(signalRefKey(kick)).toBe('kickDrive');
    });
    test('createReactionSignalState returns a fresh zeroed state with only envelope', () => {
        const a = createReactionSignalState();
        const b = createReactionSignalState();
        expect(a).toEqual({ envelope: 0 });
        expect(a).not.toBe(b);
    });
});
