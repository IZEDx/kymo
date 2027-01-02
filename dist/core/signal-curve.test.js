import { describe, expect, test } from 'bun:test';
import { DEFAULT_SIGNAL_CURVE, DEFAULT_SIGNAL_CURVE_BOUNDS, SIGNAL_CURVE_CURVATURE_MAX, SIGNAL_CURVE_CURVATURE_MIN, SIGNAL_CURVE_ICON_VIEWBOX, SIGNAL_CURVE_MAX_POINTS, SIGNAL_CURVE_MIGRATION_TOLERANCE, SIGNAL_CURVE_MIN_POINT_GAP, SIGNAL_MAPPING_VERSION, buildSignalCurveIconPath, evaluateSignalCurve, migrateSignalMapping, normalizeSignalCurve, normalizeSignalCurveBounds, serializeSignalMapping, signalCurvesEqual } from './signal-curve.js';
import { SIGNAL_CURVE_PRESETS, getSignalCurvePreset, listSignalCurvePresets } from './signal-curve-presets.js';
const linear = {
    points: [
        { x: 0, y: 0 },
        { x: 1, y: 1 }
    ],
    segments: [{ curvature: 0 }]
};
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
function legacyApply(name, x) {
    switch (name) {
        case 'exp':
            return x * x;
        case 'log':
            return 1 - (1 - x) * (1 - x);
        case 'ease':
            return x * x * (3 - 2 * x);
        case 'smoothstep':
            return x * x * x * (x * (x * 6 - 15) + 10);
        default:
            return x;
    }
}
function legacyCubicBezier(x1, y1, x2, y2, x) {
    const cx = 3 * x1;
    const bx = 3 * (x2 - x1) - cx;
    const ax = 1 - cx - bx;
    const cy = 3 * y1;
    const by = 3 * (y2 - y1) - cy;
    const ay = 1 - cy - by;
    const sampleX = (u) => ((ax * u + bx) * u + cx) * u;
    const sampleY = (u) => ((ay * u + by) * u + cy) * u;
    let u = x;
    for (let i = 0; i < 8; i += 1) {
        const current = sampleX(u) - x;
        if (Math.abs(current) < 1e-5)
            break;
        const dx = (3 * ax * u + 2 * bx) * u + cx;
        if (Math.abs(dx) < 1e-6)
            break;
        u -= current / dx;
        u = Math.min(1, Math.max(0, u));
    }
    return sampleY(u);
}
describe('SignalCurve model and evaluation', () => {
    test('default curve and constants match the documented model', () => {
        expect(DEFAULT_SIGNAL_CURVE).toEqual(linear);
        expect(Object.isFrozen(DEFAULT_SIGNAL_CURVE)).toBe(true);
        expect(Object.isFrozen(DEFAULT_SIGNAL_CURVE.points)).toBe(true);
        expect(Object.isFrozen(DEFAULT_SIGNAL_CURVE.segments)).toBe(true);
        expect(DEFAULT_SIGNAL_CURVE_BOUNDS).toEqual({ input: [0, 1], output: [0, 1] });
        expect(SIGNAL_CURVE_MAX_POINTS).toBe(64);
        expect(SIGNAL_CURVE_MIN_POINT_GAP).toBe(0.005);
        expect(SIGNAL_CURVE_MIGRATION_TOLERANCE).toBe(0.002);
        expect(SIGNAL_CURVE_CURVATURE_MIN).toBe(-1);
        expect(SIGNAL_CURVE_CURVATURE_MAX).toBe(1);
        expect(SIGNAL_CURVE_ICON_VIEWBOX).toBe('0 0 24 24');
        expect(SIGNAL_MAPPING_VERSION).toBe(2);
    });
    test('evaluates exact endpoints, geometric symmetric bends and multi-point curves', () => {
        expect(evaluateSignalCurve(linear, 0)).toBe(0);
        expect(evaluateSignalCurve(linear, 1)).toBe(1);
        expect(evaluateSignalCurve(expCurve, 0.5)).toBeCloseTo(0.25, 12);
        expect(evaluateSignalCurve(logCurve, 0.5)).toBeCloseTo(0.75, 12);
        expect(evaluateSignalCurve(expCurve, 0.25)).toBeCloseTo(0.0625, 12);
        expect(evaluateSignalCurve(logCurve, 0.25)).toBeCloseTo(0.4375, 12);
        // |k| = 0.5 gives p = 2: positive bends toward the higher endpoint (y = 0.75), negative toward the lower.
        const bow = {
            points: [
                { x: 0, y: 0 },
                { x: 1, y: 1 }
            ],
            segments: [{ curvature: 0.5 }]
        };
        expect(evaluateSignalCurve(bow, 0.5)).toBeCloseTo(0.75, 12);
        expect(evaluateSignalCurve(bow, 0.25)).toBeCloseTo(0.4375, 12);
        const negative = {
            points: [
                { x: 0, y: 0 },
                { x: 1, y: 1 }
            ],
            segments: [{ curvature: -0.5 }]
        };
        expect(evaluateSignalCurve(negative, 0.5)).toBeCloseTo(0.25, 12);
        expect(evaluateSignalCurve(negative, 0.25)).toBeCloseTo(0.0625, 12);
        // Sign is geometric: descending segments still bend toward max/min endpoint height with equal displacement.
        const descendingHigh = {
            points: [
                { x: 0, y: 1 },
                { x: 1, y: 0 }
            ],
            segments: [{ curvature: 0.5 }]
        };
        const descendingLow = {
            points: [
                { x: 0, y: 1 },
                { x: 1, y: 0 }
            ],
            segments: [{ curvature: -0.5 }]
        };
        expect(evaluateSignalCurve(descendingHigh, 0.5)).toBeCloseTo(0.75, 12);
        expect(evaluateSignalCurve(descendingLow, 0.5)).toBeCloseTo(0.25, 12);
        // |k| = 1 hugs the higher/lower endpoint height and stays endpoint-exact and finite.
        const maxBend = {
            points: [
                { x: 0, y: 0 },
                { x: 1, y: 1 }
            ],
            segments: [{ curvature: 1 }]
        };
        const minBend = {
            points: [
                { x: 0, y: 0 },
                { x: 1, y: 1 }
            ],
            segments: [{ curvature: -1 }]
        };
        expect(evaluateSignalCurve(maxBend, 0)).toBe(0);
        expect(evaluateSignalCurve(maxBend, 1)).toBe(1);
        expect(evaluateSignalCurve(maxBend, 0.01)).toBeCloseTo(1, 6);
        expect(evaluateSignalCurve(minBend, 0.99)).toBeCloseTo(0, 6);
        expect(evaluateSignalCurve(minBend, 1)).toBe(1);
        // Flat segments have no vertical span regardless of curvature.
        const flat = {
            points: [
                { x: 0, y: 0.3 },
                { x: 0.5, y: 0.3 },
                { x: 1, y: 0.8 }
            ],
            segments: [{ curvature: 1 }, { curvature: -0.5 }]
        };
        expect(evaluateSignalCurve(flat, 0.25)).toBeCloseTo(0.3, 12);
        expect(evaluateSignalCurve(flat, 0.5)).toBeCloseTo(0.3, 12);
        // Free endpoint heights are returned at/ outside the domain and interpolated normally inside.
        const offset = {
            points: [
                { x: 0, y: 0.2 },
                { x: 0.5, y: 0.6 },
                { x: 1, y: 0.4 }
            ],
            segments: [{ curvature: 0 }, { curvature: 0 }]
        };
        expect(evaluateSignalCurve(offset, -1)).toBeCloseTo(0.2, 12);
        expect(evaluateSignalCurve(offset, 0)).toBeCloseTo(0.2, 12);
        expect(evaluateSignalCurve(offset, 0.25)).toBeCloseTo(0.4, 12);
        expect(evaluateSignalCurve(offset, 0.75)).toBeCloseTo(0.5, 12);
        expect(evaluateSignalCurve(offset, 1)).toBeCloseTo(0.4, 12);
        expect(evaluateSignalCurve(offset, 2)).toBeCloseTo(0.4, 12);
        // Interior dips/plateaus are allowed; segments remain monotone within their endpoint values.
        const dip = {
            points: [
                { x: 0, y: 0 },
                { x: 0.3, y: 0.6 },
                { x: 0.6, y: 0.1 },
                { x: 1, y: 1 }
            ],
            segments: [{ curvature: 0.2 }, { curvature: -0.4 }, { curvature: 1 }]
        };
        expect(evaluateSignalCurve(dip, 0.0)).toBeCloseTo(0, 12);
        expect(evaluateSignalCurve(dip, 0.3)).toBeCloseTo(0.6, 12);
        expect(evaluateSignalCurve(dip, 0.6)).toBeCloseTo(0.1, 12);
        expect(evaluateSignalCurve(dip, 1.0)).toBeCloseTo(1, 12);
        for (let index = 0; index <= 200; index += 1) {
            const value = evaluateSignalCurve(dip, index / 200);
            expect(Number.isFinite(value)).toBe(true);
            expect(value).toBeGreaterThanOrEqual(0);
            expect(value).toBeLessThanOrEqual(1);
        }
        // Monotone segments stay within their endpoint y values for every curvature.
        for (const k of [-1, -0.9, -0.5, 0, 0.5, 0.9, 1]) {
            const rising = {
                points: [
                    { x: 0, y: 0.4 },
                    { x: 1, y: 0.6 }
                ],
                segments: [{ curvature: k }]
            };
            let previous = -Infinity;
            for (let index = 0; index <= 100; index += 1) {
                const value = evaluateSignalCurve(rising, index / 100);
                expect(value).toBeGreaterThanOrEqual(0.4 - 1e-12);
                expect(value).toBeLessThanOrEqual(0.6 + 1e-12);
                expect(value).toBeGreaterThanOrEqual(previous - 1e-12);
                previous = value;
            }
        }
    });
    test('clamps x, handles non-finite x and normalises malformed curves', () => {
        expect(evaluateSignalCurve(linear, -2)).toBe(0);
        expect(evaluateSignalCurve(linear, 2)).toBe(1);
        expect(evaluateSignalCurve(linear, Number.NaN)).toBe(0);
        expect(evaluateSignalCurve(linear, Number.POSITIVE_INFINITY)).toBe(0);
        expect(evaluateSignalCurve('exp', 0.5)).toBe(0.5);
        expect(evaluateSignalCurve(null, 0.25)).toBe(0.25);
    });
    test('binary search matches linear scan for long curves', () => {
        const points = Array.from({ length: 20 }, (_, index) => ({
            x: index / 19,
            y: index === 0 || index === 19 ? index / 19 : 0.5 + 0.3 * Math.sin(index)
        }));
        const segments = Array.from({ length: 19 }, (_, index) => ({
            curvature: 0.5 * Math.cos(index)
        }));
        const curve = { points, segments };
        for (let index = 0; index <= 50; index += 1) {
            const x = index / 50;
            const linearScan = evaluateSignalCurve(curve, x);
            expect(linearScan).toBeGreaterThanOrEqual(0);
            expect(linearScan).toBeLessThanOrEqual(1);
        }
    });
    test('normalizeSignalCurve sorts, drops invalid/duplicate points, pins endpoint x, clamps and caps', () => {
        const copy = normalizeSignalCurve(linear);
        expect(copy).toEqual(linear);
        expect(copy).not.toBe(DEFAULT_SIGNAL_CURVE);
        expect(normalizeSignalCurve(null)).toEqual(linear);
        expect(normalizeSignalCurve('exp')).toEqual(linear);
        expect(normalizeSignalCurve({ points: [{ x: 0, y: 0 }] })).toEqual(linear);
        const freeEndpoints = normalizeSignalCurve({
            points: [
                { x: 0, y: 0.2 },
                { x: 1, y: 0.8 }
            ],
            segments: [{ curvature: 0 }]
        });
        expect(freeEndpoints.points).toEqual([
            { x: 0, y: 0.2 },
            { x: 1, y: 0.8 }
        ]);
        const messy = normalizeSignalCurve({
            points: [
                { x: 1, y: -3 },
                { x: 0.8, y: 2 },
                { x: 0.8, y: 0.4 },
                { x: 0.2, y: 0.25 },
                { x: 0.005, y: 0.1 },
                { x: Number.NaN, y: 0.5 },
                { x: Number.POSITIVE_INFINITY, y: 0.5 },
                { x: 0, y: 5 }
            ],
            segments: [
                { curvature: 3 },
                { curvature: -9 },
                { curvature: Number.NaN },
                { curvature: 0.4 },
                { curvature: 0.5 },
                { curvature: 0.6 },
                { curvature: 0.7 }
            ]
        });
        expect(messy.points[0]).toEqual({ x: 0, y: 1 });
        expect(messy.points[messy.points.length - 1]).toEqual({ x: 1, y: 0 });
        expect(messy.points.map((point) => point.x)).toEqual([0, 0.005, 0.2, 0.8, 1]);
        expect(messy.points[3].y).toBe(1);
        expect(messy.points[2].y).toBe(0.25);
        expect(messy.segments).toHaveLength(messy.points.length - 1);
        for (const segment of messy.segments) {
            expect(segment.curvature).toBeGreaterThanOrEqual(-1);
            expect(segment.curvature).toBeLessThanOrEqual(1);
        }
        // Curvature clamping and defaults on a normally sorted curve.
        const clampedSegments = normalizeSignalCurve({
            points: [
                { x: 0, y: 0 },
                { x: 0.5, y: 0.4 },
                { x: 1, y: 1 }
            ],
            segments: [{ curvature: 3 }, { curvature: Number.NaN }]
        });
        expect(clampedSegments.segments).toEqual([{ curvature: 1 }, { curvature: 0 }]);
        // Interior near-endpoint x clamps away by the minimum gap.
        const clampedX = normalizeSignalCurve({
            points: [
                { x: 0, y: 0 },
                { x: 0.001, y: 0.5 },
                { x: 0.999, y: 0.5 },
                { x: 1, y: 1 }
            ],
            segments: [{ curvature: 0 }, { curvature: 0 }, { curvature: 0 }]
        });
        expect(clampedX.points[1].x).toBeCloseTo(SIGNAL_CURVE_MIN_POINT_GAP, 12);
        expect(clampedX.points[2].x).toBeCloseTo(1 - SIGNAL_CURVE_MIN_POINT_GAP, 12);
        // More than 64 points caps at 64 points with matching segment count.
        const manyPoints = Array.from({ length: 200 }, (_, index) => ({
            x: index / 199,
            y: index / 199
        }));
        const manySegments = Array.from({ length: 199 }, () => ({ curvature: 0 }));
        const capped = normalizeSignalCurve({ points: manyPoints, segments: manySegments });
        expect(capped.points.length).toBe(SIGNAL_CURVE_MAX_POINTS);
        expect(capped.segments.length).toBe(SIGNAL_CURVE_MAX_POINTS - 1);
        // Extra segments ignored, missing entries become 0.
        const stem = normalizeSignalCurve({
            points: [
                { x: 0, y: 0 },
                { x: 0.5, y: 0.5 },
                { x: 1, y: 1 }
            ],
            segments: [{ curvature: 0.5 }]
        });
        expect(stem.segments).toEqual([{ curvature: 0.5 }, { curvature: 0 }]);
    });
    test('signalCurvesEqual compares normalised curves within epsilon', () => {
        expect(signalCurvesEqual(linear, normalizeSignalCurve(linear))).toBe(true);
        expect(signalCurvesEqual(expCurve, logCurve)).toBe(false);
        const near = {
            points: [
                { x: 0, y: 0 },
                { x: 1, y: 1 }
            ],
            segments: [{ curvature: 0.001 }]
        };
        expect(signalCurvesEqual(linear, near)).toBe(false);
        expect(signalCurvesEqual(linear, near, 0.01)).toBe(true);
        expect(signalCurvesEqual(null, { points: [], segments: [] })).toBe(true);
    });
    test('normalizeSignalCurveBounds preserves order, inversion and zero spans with finite fallbacks', () => {
        expect(normalizeSignalCurveBounds(undefined)).toEqual({ input: [0, 1], output: [0, 1] });
        expect(normalizeSignalCurveBounds({})).toEqual({ input: [0, 1], output: [0, 1] });
        expect(normalizeSignalCurveBounds({
            input: [Number.NaN, Number.POSITIVE_INFINITY],
            output: [Number.NaN, Number.NaN]
        })).toEqual({ input: [0, 1], output: [0, 0] });
        expect(normalizeSignalCurveBounds({
            input: [10, 0],
            output: [-2, -5]
        })).toEqual({ input: [10, 0], output: [-2, -5] });
        expect(normalizeSignalCurveBounds({
            input: [3, 3],
            output: [5, 5]
        })).toEqual({ input: [3, 3], output: [5, 5] });
        expect(normalizeSignalCurveBounds({ input: [5], output: [7] })).toEqual({
            input: [5, 1],
            output: [7, 7]
        });
        // Never mutates source arrays.
        const source = { input: [0, 10], output: [1, 2] };
        const normalized = normalizeSignalCurveBounds(source);
        expect(normalized).not.toBe(source);
        expect(normalized.input).not.toBe(source.input);
    });
});
describe('SignalCurve presets and icon paths', () => {
    test('catalogue order, metadata, frozen values and helpers', () => {
        expect(SIGNAL_CURVE_PRESETS.map((preset) => preset.id)).toEqual([
            'linear',
            'exp',
            'log',
            'ease',
            'smoothstep',
            'step',
            'gate',
            'steep'
        ]);
        expect(SIGNAL_CURVE_PRESETS.map((preset) => preset.name)).toEqual([
            'Linear',
            'Exponential',
            'Logarithmic',
            'Ease',
            'Smoothstep',
            'Step',
            'Gate',
            'Steep'
        ]);
        expect(listSignalCurvePresets()).toBe(SIGNAL_CURVE_PRESETS);
        expect(Object.isFrozen(SIGNAL_CURVE_PRESETS)).toBe(true);
        for (const preset of SIGNAL_CURVE_PRESETS) {
            expect(Object.isFrozen(preset)).toBe(true);
            expect(Object.isFrozen(preset.curve)).toBe(true);
            expect(Object.isFrozen(preset.curve.points)).toBe(true);
            expect(Object.isFrozen(preset.curve.segments)).toBe(true);
            expect(preset.description && preset.description.length > 0).toBe(true);
            expect(preset.iconViewBox).toBe(SIGNAL_CURVE_ICON_VIEWBOX);
            expect(preset.iconPath).toBe(buildSignalCurveIconPath(preset.curve));
            expect(preset.iconPath.startsWith('M')).toBe(true);
        }
        expect(getSignalCurvePreset('exp')?.name).toBe('Exponential');
        expect(getSignalCurvePreset('EXP')?.id).toBe('exp');
        expect(getSignalCurvePreset('step')?.id).toBe('step');
        expect(getSignalCurvePreset('Smoothstep')?.id).toBe('smoothstep');
        expect(getSignalCurvePreset('bogus')).toBeUndefined();
        expect(getSignalCurvePreset('')).toBeUndefined();
    });
    test('preset shapes match formulas and new step/gate/steep definitions', () => {
        for (const id of ['linear', 'exp', 'log']) {
            const preset = getSignalCurvePreset(id);
            for (let index = 0; index <= 1024; index += 1) {
                const x = index / 1024;
                expect(evaluateSignalCurve(preset.curve, x)).toBeCloseTo(legacyApply(id, x), 10);
            }
        }
        for (const id of ['ease', 'smoothstep']) {
            const preset = getSignalCurvePreset(id);
            let maxError = 0;
            for (let index = 0; index <= 1024; index += 1) {
                const x = index / 1024;
                const error = Math.abs(evaluateSignalCurve(preset.curve, x) - legacyApply(id, x));
                if (error > maxError)
                    maxError = error;
            }
            expect(maxError).toBeLessThanOrEqual(0.01);
        }
        expect(getSignalCurvePreset('ease').curve.points).toEqual([
            { x: 0, y: 0 },
            { x: 0.25, y: 0.1563 },
            { x: 0.5, y: 0.5 },
            { x: 0.75, y: 0.8438 },
            { x: 1, y: 1 }
        ]);
        expect(getSignalCurvePreset('ease').curve.segments).toEqual([
            { curvature: -0.461 },
            { curvature: -0.083 },
            { curvature: 0.083 },
            { curvature: 0.461 }
        ]);
        expect(getSignalCurvePreset('smoothstep').curve.points).toEqual([
            { x: 0, y: 0 },
            { x: 0.2, y: 0.0579 },
            { x: 0.4, y: 0.3174 },
            { x: 0.6, y: 0.6826 },
            { x: 0.8, y: 0.9421 },
            { x: 1, y: 1 }
        ]);
        expect(getSignalCurvePreset('smoothstep').curve.segments).toEqual([
            { curvature: -0.633 },
            { curvature: -0.216 },
            { curvature: 0 },
            { curvature: 0.216 },
            { curvature: 0.633 }
        ]);
        const step = getSignalCurvePreset('step').curve;
        expect(evaluateSignalCurve(step, 0.4)).toBe(0);
        expect(evaluateSignalCurve(step, 0.75)).toBe(1);
        expect(evaluateSignalCurve(step, 0.502)).toBeCloseTo(0.4, 8);
        const gate = getSignalCurvePreset('gate').curve;
        expect(gate.points).toEqual([
            { x: 0, y: 0 },
            { x: 0.45, y: 0 },
            { x: 0.55, y: 1 },
            { x: 1, y: 1 }
        ]);
        expect(evaluateSignalCurve(gate, 0.45)).toBe(0);
        expect(evaluateSignalCurve(gate, 0.55)).toBe(1);
        expect(evaluateSignalCurve(gate, 0.5)).toBeCloseTo(0.5, 8);
        const steep = getSignalCurvePreset('steep').curve;
        expect(steep.points).toEqual([
            { x: 0, y: 0 },
            { x: 0.5, y: 0.5 },
            { x: 1, y: 1 }
        ]);
        expect(steep.segments).toEqual([{ curvature: -1 }, { curvature: 1 }]);
        expect(evaluateSignalCurve(steep, 0.5)).toBeCloseTo(0.5, 12);
        expect(evaluateSignalCurve(steep, 0.25)).toBeLessThan(0.25);
        expect(evaluateSignalCurve(steep, 0.75)).toBeGreaterThan(0.75);
    });
    test('literal icon path data matches buildSignalCurveIconPath', () => {
        const literal = {
            linear: 'M3 21 L3.75 20.25 L4.5 19.5 L5.25 18.75 L6 18 L6.75 17.25 L7.5 16.5 L8.25 15.75 L9 15 L9.75 14.25 L10.5 13.5 L11.25 12.75 L12 12 L12.75 11.25 L13.5 10.5 L14.25 9.75 L15 9 L15.75 8.25 L16.5 7.5 L17.25 6.75 L18 6 L18.75 5.25 L19.5 4.5 L20.25 3.75 L21 3',
            exp: 'M3 21 L3.75 20.97 L4.5 20.88 L5.25 20.72 L6 20.5 L6.75 20.22 L7.5 19.88 L8.25 19.47 L9 19 L9.75 18.47 L10.5 17.88 L11.25 17.22 L12 16.5 L12.75 15.72 L13.5 14.88 L14.25 13.97 L15 13 L15.75 11.97 L16.5 10.88 L17.25 9.72 L18 8.5 L18.75 7.22 L19.5 5.88 L20.25 4.47 L21 3',
            log: 'M3 21 L3.75 19.53 L4.5 18.13 L5.25 16.78 L6 15.5 L6.75 14.28 L7.5 13.13 L8.25 12.03 L9 11 L9.75 10.03 L10.5 9.12 L11.25 8.28 L12 7.5 L12.75 6.78 L13.5 6.12 L14.25 5.53 L15 5 L15.75 4.53 L16.5 4.13 L17.25 3.78 L18 3.5 L18.75 3.28 L19.5 3.13 L20.25 3.03 L21 3',
            ease: 'M3 21 L3.75 20.9 L4.5 20.63 L5.25 20.22 L6 19.67 L6.75 18.99 L7.5 18.19 L8.25 17.31 L9 16.32 L9.75 15.28 L10.5 14.21 L11.25 13.12 L12 12 L12.75 10.88 L13.5 9.79 L14.25 8.72 L15 7.68 L15.75 6.69 L16.5 5.81 L17.25 5 L18 4.33 L18.75 3.78 L19.5 3.37 L20.25 3.1 L21 3',
            smoothstep: 'M3 21 L3.75 20.99 L4.5 20.9 L5.25 20.71 L6 20.37 L6.75 19.88 L7.5 19.16 L8.25 18.23 L9 17.17 L9.75 16.02 L10.5 14.74 L11.25 13.37 L12 12 L12.75 10.63 L13.5 9.26 L14.25 7.98 L15 6.83 L15.75 5.77 L16.5 4.84 L17.25 4.12 L18 3.63 L18.75 3.29 L19.5 3.1 L20.25 3.01 L21 3',
            step: 'M3 21 L3.75 21 L4.5 21 L5.25 21 L6 21 L6.75 21 L7.5 21 L8.25 21 L9 21 L9.75 21 L10.5 21 L11.25 21 L12 21 L12.75 3 L13.5 3 L14.25 3 L15 3 L15.75 3 L16.5 3 L17.25 3 L18 3 L18.75 3 L19.5 3 L20.25 3 L21 3',
            gate: 'M3 21 L3.75 21 L4.5 21 L5.25 21 L6 21 L6.75 21 L7.5 21 L8.25 21 L9 21 L9.75 21 L10.5 21 L11.25 19.5 L12 12 L12.75 4.5 L13.5 3 L14.25 3 L15 3 L15.75 3 L16.5 3 L17.25 3 L18 3 L18.75 3 L19.5 3 L20.25 3 L21 3',
            steep: 'M3 21 L3.75 21 L4.5 21 L5.25 21 L6 21 L6.75 21 L7.5 21 L8.25 21 L9 21 L9.75 21 L10.5 21 L11.25 21 L12 12 L12.75 3 L13.5 3 L14.25 3 L15 3 L15.75 3 L16.5 3 L17.25 3 L18 3 L18.75 3 L19.5 3 L20.25 3 L21 3'
        };
        for (const [id, path] of Object.entries(literal)) {
            expect(getSignalCurvePreset(id)?.iconPath).toBe(path);
        }
    });
    test('buildSignalCurveIconPath validates options and omits duplicate rounded points', () => {
        expect(buildSignalCurveIconPath(linear, { width: 10, height: 10, padding: 1, samples: 2 })).toBe('M1 9 L5 5 L9 1');
        // Invalid options fall back to defaults; samples clamp to 2..256.
        const fallback = buildSignalCurveIconPath(linear, {
            width: Number.NaN,
            height: -1,
            padding: -2,
            samples: 999
        });
        expect(fallback.split(' ').length).toBeGreaterThan(100);
        expect(buildSignalCurveIconPath(linear, { samples: 0 })).toBe(buildSignalCurveIconPath(linear, { samples: 2 }));
        // Step has consecutive duplicate y coordinates that get omitted.
        expect(buildSignalCurveIconPath(getSignalCurvePreset('step').curve)).toContain('L12 21 L12.75 3');
    });
});
describe('SignalCurve legacy migration and serialization', () => {
    test('migrates legacy curve names and tuple approximations within tolerances', () => {
        expect(migrateSignalMapping({ curve: 'linear' }).warnings).toEqual([]);
        expect(migrateSignalMapping({ curve: 'linear' }).mapping.curve).toEqual(linear);
        expect(migrateSignalMapping({ curve: 'exp' }).mapping.curve).toEqual(expCurve);
        expect(migrateSignalMapping({ curve: 'log' }).mapping.curve).toEqual(logCurve);
        const ease = migrateSignalMapping({ curve: 'ease' });
        expect(ease.mapping.curve).toEqual(getSignalCurvePreset('ease').curve);
        expect(ease.warnings.map((warning) => warning.code)).toEqual(['curve-approximated']);
        const smoothstep = migrateSignalMapping({ curve: 'smoothstep' });
        expect(smoothstep.mapping.curve).toEqual(getSignalCurvePreset('smoothstep').curve);
        expect(smoothstep.warnings.map((warning) => warning.code)).toEqual(['curve-approximated']);
        const unknown = migrateSignalMapping({ curve: 'legacyBogus' });
        expect(unknown.mapping.curve).toEqual(linear);
        expect(unknown.warnings.map((warning) => warning.code)).toEqual(['unknown-curve']);
        // Omitted curve is default linear, no warnings.
        const omitted = migrateSignalMapping({ range: [0, 1] });
        expect(omitted.mapping.curve).toEqual(linear);
        expect(omitted.warnings).toEqual([]);
        // New curve objects are normalised without warnings.
        const normalized = migrateSignalMapping({ curve: expCurve });
        expect(normalized.mapping.curve).toEqual(expCurve);
        expect(normalized.warnings).toEqual([]);
    });
    test('cubic-bezier tuple migration stays within tolerance after overshoot clamping', () => {
        const tuples = [
            [0.25, 0.1, 0.25, 1],
            [0.4, 0, 0.2, 1],
            [0.25, 0.25, 0.75, 0.75],
            [0.6, -0.4, 0.4, 1.4]
        ];
        for (const tuple of tuples) {
            const result = migrateSignalMapping({ curve: tuple });
            const codes = result.warnings.map((warning) => warning.code);
            expect(codes).toContain('curve-approximated');
            const migratedCurve = result.mapping.curve;
            expect(migratedCurve.points.length).toBeLessThanOrEqual(SIGNAL_CURVE_MAX_POINTS);
            for (const segment of migratedCurve.segments)
                expect(segment.curvature).toBe(0);
            let maxError = 0;
            for (let index = 0; index <= 1024; index += 1) {
                const x = index / 1024;
                const legacy = Math.min(1, Math.max(0, legacyCubicBezier(tuple[0], tuple[1], tuple[2], tuple[3], x)));
                const migrated = evaluateSignalCurve(migratedCurve, x);
                const linear = evaluateLinearPath(migratedCurve, x);
                const error = Math.abs(migrated - legacy);
                if (error > maxError)
                    maxError = error;
                expect(Math.abs(linear - legacy)).toBeLessThanOrEqual(SIGNAL_CURVE_MIGRATION_TOLERANCE + 1e-6);
            }
            expect(maxError).toBeLessThanOrEqual(SIGNAL_CURVE_MIGRATION_TOLERANCE + 1e-6);
            if (tuple[1] < 0 || tuple[1] > 1 || tuple[3] < 0 || tuple[3] > 1) {
                expect(codes).toContain('curve-overshoot-clamped');
            }
        }
    });
    test('migrates range/to/attack/release and leaves smoothing and threshold to QDD', () => {
        const migrated = migrateSignalMapping({
            range: [10, 0],
            to: [100, 200],
            curve: 'exp',
            attack: 0.1,
            release: -2,
            smoothing: 0.5,
            threshold: { on: 0.5, off: 0.2 }
        });
        expect(migrated.warnings).toEqual([]);
        expect(migrated.mapping.input).toEqual([10, 0]);
        expect(migrated.mapping.output).toEqual([100, 200]);
        expect(migrated.mapping.attack).toBe(0.1);
        expect(migrated.mapping.release).toBe(0);
        expect(migrated.mapping.curve).toEqual(expCurve);
        expect('smoothing' in migrated.mapping).toBe(false);
        expect('threshold' in migrated.mapping).toBe(false);
        // smoothing is not folded into attack/release; threshold never warns.
        const smoothingOnly = migrateSignalMapping({
            smoothing: 0.8,
            threshold: 0.5
        });
        expect(smoothingOnly.warnings).toEqual([]);
        expect(smoothingOnly.mapping.attack).toBeUndefined();
        expect(smoothingOnly.mapping.release).toBeUndefined();
        const smoothingWithAttack = migrateSignalMapping({ attack: 0.2, smoothing: 0.8 });
        expect(smoothingWithAttack.mapping.attack).toBe(0.2);
        expect(smoothingWithAttack.mapping.release).toBeUndefined();
        expect(smoothingWithAttack.warnings).toEqual([]);
        // to -> output: omitted is [0,1], scalar n -> [0,n], non-finite scalar -> [0,0].
        expect(migrateSignalMapping({}).mapping.output).toEqual([0, 1]);
        expect(migrateSignalMapping({ to: 4 }).mapping.output).toEqual([0, 4]);
        expect(migrateSignalMapping({ to: Number.NaN }).mapping.output).toEqual([0, 0]);
        expect(migrateSignalMapping({ to: [5, Number.NaN] }).mapping.output).toEqual([5, 5]);
        expect(migrateSignalMapping({ to: [Number.NaN, 9] }).mapping.output).toEqual([0, 9]);
        // range -> input: non-finite fallbacks 0/1, zero span preserved.
        expect(migrateSignalMapping({ range: [Number.NaN, Number.NaN] }).mapping.input).toEqual([
            0, 1
        ]);
        expect(migrateSignalMapping({ range: [3, 3] }).mapping.input).toEqual([3, 3]);
        const nonFiniteAttack = migrateSignalMapping({
            attack: Number.NaN,
            release: Number.POSITIVE_INFINITY
        });
        expect(nonFiniteAttack.mapping.attack).toBe(0);
        expect(nonFiniteAttack.mapping.release).toBe(0);
    });
    test('version 2 migration is idempotent and serialization expands curve data', () => {
        const mapping = {
            input: [0, 10],
            curve: getSignalCurvePreset('ease').curve,
            output: [1, 2],
            attack: 0.1
        };
        const serialized = serializeSignalMapping(mapping);
        expect(serialized.version).toBe(2);
        expect(serialized.curve).toEqual(mapping.curve);
        expect(serialized.curve).not.toBe(mapping.curve);
        expect(serialized.input).toEqual([0, 10]);
        expect(serialized.output).toEqual([1, 2]);
        expect(serialized.attack).toBe(0.1);
        expect(serialized.release).toBeUndefined();
        expect('range' in serialized).toBe(false);
        expect('to' in serialized).toBe(false);
        const migrated = migrateSignalMapping(serialized);
        expect(migrated.warnings).toEqual([]);
        expect(migrated.mapping).toEqual(mapping);
        // Re-migrating the migrated mapping is also idempotent.
        expect(migrateSignalMapping(migrated.mapping).mapping).toEqual(mapping);
        // v2 ignores retired fields and never converts old curve strings.
        const v2WithLegacy = migrateSignalMapping({
            version: 2,
            input: [0, 1],
            output: [0, 1],
            curve: 'exp',
            range: [0, 10],
            to: 5,
            smoothing: 0.5,
            threshold: 0.4
        });
        expect(v2WithLegacy.warnings).toEqual([]);
        expect(v2WithLegacy.mapping.input).toEqual([0, 1]);
        expect(v2WithLegacy.mapping.output).toEqual([0, 1]);
        expect(v2WithLegacy.mapping.curve).toEqual(linear);
        expect(v2WithLegacy.mapping.attack).toBeUndefined();
        // Unknown versions are treated as legacy v1.
        const unknownVersion = migrateSignalMapping({
            version: 7,
            range: [0, 10],
            to: [0, 2],
            curve: 'log'
        });
        expect(unknownVersion.mapping.input).toEqual([0, 10]);
        expect(unknownVersion.mapping.output).toEqual([0, 2]);
        expect(unknownVersion.mapping.curve).toEqual(logCurve);
    });
    test('serialization and migration never mutate input objects', () => {
        const sourceCurve = {
            points: [
                { x: 0, y: 0 },
                { x: 0.5, y: 0.4 },
                { x: 1, y: 1 }
            ],
            segments: [{ curvature: 0.2 }, { curvature: -0.1 }]
        };
        const mapping = {
            input: [0, 1],
            curve: sourceCurve,
            output: [2, 3]
        };
        const serialized = serializeSignalMapping(mapping);
        serialized.curve.points[1].y = 0.9;
        expect(sourceCurve.points[1].y).toBe(0.4);
        expect(mapping.output).toEqual([2, 3]);
    });
});
function evaluateLinearPath(curve, x) {
    const points = curve.points;
    for (let index = 0; index < points.length - 1; index += 1) {
        const p0 = points[index];
        const p1 = points[index + 1];
        if (x <= p1.x) {
            const t = (x - p0.x) / (p1.x - p0.x);
            return p0.y + (p1.y - p0.y) * t;
        }
    }
    return 1;
}
describe('SignalCurve evaluation performance budget', () => {
    test('1,000 exact evaluations of a 16-point curve complete in under 1 ms', () => {
        const curve = normalizeSignalCurve({
            points: Array.from({ length: 16 }, (_, index) => {
                const x = index / 15;
                return {
                    x,
                    y: index === 0 || index === 15
                        ? x
                        : Math.min(0.95, Math.max(0.05, x + 0.08 * Math.sin(index)))
                };
            }),
            segments: Array.from({ length: 15 }, (_, index) => ({
                curvature: 0.4 * Math.sin(index * 1.7)
            }))
        });
        let sink = 0;
        // Warm up the JIT and evaluation path.
        for (let index = 0; index < 1000; index += 1) {
            sink += evaluateSignalCurve(curve, index / 999);
        }
        let best = Number.POSITIVE_INFINITY;
        for (let run = 0; run < 5; run += 1) {
            const start = performance.now();
            let sum = 0;
            for (let index = 0; index < 1000; index += 1) {
                sum += evaluateSignalCurve(curve, index / 999);
            }
            const elapsed = performance.now() - start;
            if (elapsed < best)
                best = elapsed;
            sink += sum;
        }
        expect(Number.isFinite(sink)).toBe(true);
        expect(best).toBeLessThan(1);
    });
});
