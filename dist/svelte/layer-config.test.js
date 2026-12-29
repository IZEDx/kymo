import { describe, expect, test } from 'bun:test';
import { buildLayerConfigPatch } from './layer-config.js';
const preAnalysis = { duration: 10 };
describe('buildLayerConfigPatch', () => {
    test('omits every undefined prop so updates leave live config unchanged', () => {
        expect(buildLayerConfigPatch({})).toEqual({});
        expect(buildLayerConfigPatch({
            view: undefined,
            params: undefined,
            paint: undefined,
            transform: undefined,
            effects: undefined,
            outline: undefined,
            preAnalysis: undefined,
            visible: undefined
        })).toEqual({});
    });
    test('passes {} through as an explicit reset', () => {
        expect(buildLayerConfigPatch({
            view: {},
            params: {},
            paint: {},
            transform: {},
            effects: {}
        })).toEqual({
            view: {},
            params: {},
            paint: {},
            transform: {},
            effects: {}
        });
    });
    test('keeps defined values including falsy visible false and preAnalysis null', () => {
        const patch = buildLayerConfigPatch({
            params: { gain: 2 },
            preAnalysis: null,
            visible: false
        });
        expect(patch).toEqual({
            params: { gain: 2 },
            preAnalysis: null,
            visible: false
        });
        expect('view' in patch).toBe(false);
        expect('paint' in patch).toBe(false);
    });
    test('forwards a defined preAnalysis override', () => {
        const patch = buildLayerConfigPatch({ preAnalysis });
        expect(patch.preAnalysis).toBe(preAnalysis);
    });
    test('forwards outline true, false and object inputs while omitting undefined', () => {
        expect(buildLayerConfigPatch({})).toEqual({});
        expect(buildLayerConfigPatch({ outline: true })).toEqual({ outline: true });
        expect(buildLayerConfigPatch({ outline: false })).toEqual({ outline: false });
        const options = { style: 'dotted', thickness: 3 };
        expect(buildLayerConfigPatch({ outline: options })).toEqual({ outline: options });
        expect(buildLayerConfigPatch({ outline: {} })).toEqual({ outline: {} });
    });
    test('keeps explicit empty params/paint/view objects distinct from undefined', () => {
        const reset = buildLayerConfigPatch({ params: {}, paint: {}, view: {} });
        expect(reset.params).toEqual({});
        expect(reset.paint).toEqual({});
        expect(reset.view).toEqual({});
        const unchanged = buildLayerConfigPatch({});
        expect(unchanged.params).toBeUndefined();
        expect(unchanged.paint).toBeUndefined();
        expect(unchanged.view).toBeUndefined();
    });
});
