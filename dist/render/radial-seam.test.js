import { describe, expect, test } from 'bun:test';
import { resolveLayerPaint, resolveLayerParams } from '../core/layer.js';
import { resolveTransform } from '../core/transform.js';
import { radialDefinition } from './layers/radial.js';
import { RADIAL_BAR_GAP, RADIAL_SEAM_WIDTH, RADIAL_T_INSET, radialBandCoordinate, radialBarAngleOffset, radialBarDistance, radialBarHalfWidth, radialBarMask, radialBarSample, radialBarSlotHalfAngle, radialBlend, radialHalfCoordinate, radialSeamWeight, radialSideMix } from './layers/radial-helpers.js';
const HALF_PI = Math.PI / 2;
function seamValue(angle, rightHalf, left, right, mirror = false) {
    const u = radialHalfCoordinate(angle, rightHalf);
    const sideMix = radialSideMix(u, rightHalf);
    const t = radialBandCoordinate(u, mirror);
    return radialBlend(left(t), right(t), sideMix);
}
describe('radial angular mapping', () => {
    test('maps cardinal angles on both halves to shared seam endpoints', () => {
        expect(radialHalfCoordinate(-HALF_PI, true)).toBeCloseTo(0, 12);
        expect(radialHalfCoordinate(-HALF_PI, false)).toBeCloseTo(0, 12);
        expect(radialHalfCoordinate(HALF_PI, true)).toBeCloseTo(1, 12);
        expect(radialHalfCoordinate(HALF_PI, false)).toBeCloseTo(1, 12);
        expect(radialHalfCoordinate(0, true)).toBeCloseTo(0.5, 12);
        expect(radialHalfCoordinate(Math.PI, false)).toBeCloseTo(0.5, 12);
        expect(radialHalfCoordinate(-Math.PI, false)).toBeCloseTo(0.5, 12);
    });
    test('left half is continuous across the ±π branch cut', () => {
        const eps = 1e-4;
        const above = radialHalfCoordinate(Math.PI - eps, false);
        const below = radialHalfCoordinate(-Math.PI + eps, false);
        expect(above).toBeCloseTo(0.5, 3);
        expect(below).toBeCloseTo(0.5, 3);
        expect(Math.abs(above - below)).toBeLessThan(1e-3);
    });
    test('clamps beyond the half-circle and handles non-finite input deterministically', () => {
        expect(radialHalfCoordinate(-Math.PI, true)).toBe(0);
        expect(radialHalfCoordinate(Math.PI, true)).toBe(1);
        expect(radialHalfCoordinate(Number.NaN, true)).toBe(0);
        expect(radialHalfCoordinate(Number.POSITIVE_INFINITY, false)).toBe(0);
        for (const angle of [-Math.PI, -HALF_PI, 0, HALF_PI, Math.PI]) {
            for (const right of [false, true]) {
                const u = radialHalfCoordinate(angle, right);
                expect(Number.isFinite(u)).toBe(true);
                expect(u).toBeGreaterThanOrEqual(0);
                expect(u).toBeLessThanOrEqual(1);
                const sideMix = radialSideMix(u, right);
                expect(Number.isFinite(sideMix)).toBe(true);
                expect(sideMix).toBeGreaterThanOrEqual(0);
                expect(sideMix).toBeLessThanOrEqual(1);
            }
        }
    });
});
describe('radial seam blending', () => {
    test('top and bottom joins share one seam value from both halves', () => {
        const left = 0.1;
        const right = 0.9;
        const avg = 0.5;
        for (const seam of [HALF_PI, -HALF_PI]) {
            const rightHalf = seamValue(seam, true, () => left, () => right);
            const leftHalf = seamValue(seam, false, () => left, () => right);
            expect(rightHalf).toBeCloseTo(avg, 12);
            expect(leftHalf).toBeCloseTo(avg, 12);
            expect(rightHalf).toBe(leftHalf);
        }
    });
    test('approaching either join from both sides converges continuously', () => {
        const left = (t) => 0.1 + 0.4 * t;
        const right = (t) => 0.9 - 0.2 * t;
        for (const mirror of [false, true]) {
            const topAtSeam = seamValue(HALF_PI, true, left, right, mirror);
            const topOther = seamValue(HALF_PI, false, left, right, mirror);
            expect(topAtSeam).toBeCloseTo(topOther, 12);
            const bottomAtSeam = seamValue(-HALF_PI, true, left, right, mirror);
            const bottomOther = seamValue(-HALF_PI, false, left, right, mirror);
            expect(bottomAtSeam).toBeCloseTo(bottomOther, 12);
            let previousTop = Infinity;
            let previousBottom = Infinity;
            for (const delta of [0.05, 0.01, 0.002, 0.0005]) {
                const topRight = seamValue(HALF_PI - delta, true, left, right, mirror);
                const topLeft = seamValue(HALF_PI + delta, false, left, right, mirror);
                const topDiff = Math.abs(topRight - topLeft);
                expect(topDiff).toBeLessThan(previousTop);
                previousTop = topDiff;
                const bottomRight = seamValue(-HALF_PI + delta, true, left, right, mirror);
                const bottomLeft = seamValue(-HALF_PI - delta, false, left, right, mirror);
                const bottomDiff = Math.abs(bottomRight - bottomLeft);
                expect(bottomDiff).toBeLessThan(previousBottom);
                previousBottom = bottomDiff;
            }
            expect(previousTop).toBeLessThan(0.001);
            expect(previousBottom).toBeLessThan(0.001);
        }
    });
    test('keeps stereo separation away from the seam', () => {
        expect(radialSeamWeight(0.5)).toBe(1);
        expect(radialSeamWeight(0.1)).toBe(1);
        expect(radialSeamWeight(0.9)).toBe(1);
        expect(radialSideMix(0.5, true)).toBe(1);
        expect(radialSideMix(0.5, false)).toBe(0);
        expect(radialBlend(0.2, 0.8, radialSideMix(0.5, true))).toBeCloseTo(0.8, 12);
        expect(radialBlend(0.2, 0.8, radialSideMix(0.5, false))).toBeCloseTo(0.2, 12);
        expect(radialSideMix(0.25, true)).toBe(1);
        expect(radialSideMix(0.75, false)).toBe(0);
    });
    test('seam weight hits 0/1 boundaries and blends symmetrically inside the band', () => {
        expect(radialSeamWeight(0)).toBe(0);
        expect(radialSeamWeight(1)).toBe(0);
        expect(radialSeamWeight(RADIAL_SEAM_WIDTH)).toBe(1);
        expect(radialSeamWeight(1 - RADIAL_SEAM_WIDTH)).toBe(1);
        expect(radialSeamWeight(RADIAL_SEAM_WIDTH / 2)).toBeCloseTo(0.5, 12);
        expect(radialSeamWeight(1 - RADIAL_SEAM_WIDTH / 2)).toBeCloseTo(0.5, 12);
        expect(radialSideMix(0, true)).toBe(0.5);
        expect(radialSideMix(1, true)).toBe(0.5);
        expect(radialSideMix(0, false)).toBe(0.5);
        expect(radialSideMix(1, false)).toBe(0.5);
        for (const u of [0, 0.01, 0.025, 0.5, 0.975, 1]) {
            expect(radialSideMix(u, true) + radialSideMix(u, false)).toBeCloseTo(1, 12);
        }
    });
    test('handles degenerate widths and non-finite values without NaNs', () => {
        for (const width of [0, -0.1, Number.NaN]) {
            expect(radialSeamWeight(0, width)).toBe(0);
            expect(radialSeamWeight(1, width)).toBe(0);
            expect(radialSeamWeight(0.5, width)).toBe(1);
            expect(radialSeamWeight(1e-6, width)).toBe(1);
        }
        expect(radialSeamWeight(Number.NaN)).toBe(0);
        expect(radialSideMix(Number.NaN, true)).toBe(0.5);
        expect(radialBlend(0.2, 0.8, Number.NaN)).toBeCloseTo(0.5, 12);
        expect(radialBlend(Number.NaN, 0.8, 1)).toBeCloseTo(0.8, 12);
        expect(radialBlend(0.2, Number.NaN, 0)).toBeCloseTo(0.2, 12);
        expect(Number.isFinite(radialBlend(Number.NaN, Number.NaN, Number.NaN))).toBe(true);
    });
});
describe('radial band coordinate and bars', () => {
    test('applies the 2.5% inset and optional mirror', () => {
        expect(RADIAL_T_INSET).toBe(0.025);
        expect(radialBandCoordinate(0, false)).toBeCloseTo(0.025, 12);
        expect(radialBandCoordinate(1, false)).toBeCloseTo(1, 12);
        expect(radialBandCoordinate(0, true)).toBeCloseTo(0.975, 12);
        expect(radialBandCoordinate(1, true)).toBeCloseTo(0, 12);
        expect(radialBandCoordinate(0.5, false)).toBeCloseTo(0.5125, 12);
        expect(radialBandCoordinate(0.5, true)).toBeCloseTo(0.4875, 12);
        expect(radialBandCoordinate(-1, false)).toBeCloseTo(0.025, 12);
        expect(radialBandCoordinate(2, true)).toBeCloseTo(0, 12);
        expect(radialBandCoordinate(Number.NaN, false)).toBeCloseTo(0.025, 12);
        expect(radialBandCoordinate(Number.NaN, true)).toBeCloseTo(0.975, 12);
    });
    test('bar sample resolves band centre, fractional local and final-edge clamp', () => {
        expect(radialBarSample(0, 4)).toEqual({ index: 0, local: 0, center: 0.125 });
        expect(radialBarSample(0.3, 4).index).toBe(1);
        expect(radialBarSample(0.3, 4).local).toBeCloseTo(0.2, 12);
        expect(radialBarSample(0.3, 4).center).toBeCloseTo(0.375, 12);
        const last = radialBarSample(1, 4);
        expect(last.index).toBe(3);
        expect(last.local).toBe(0);
        expect(last.center).toBeCloseTo(0.875, 12);
        expect(radialBarSample(0.5, 0)).toEqual({ index: 0, local: 0.5, center: 0.5 });
        expect(radialBarSample(0.5, -3)).toEqual({ index: 0, local: 0.5, center: 0.5 });
        expect(radialBarSample(0.5, Number.NaN)).toEqual({ index: 0, local: 0.5, center: 0.5 });
        expect(radialBarSample(Number.NaN, 4)).toEqual({ index: 0, local: 0, center: 0.125 });
    });
    test('bar mask keeps the intentional 18% angular gap', () => {
        expect(RADIAL_BAR_GAP).toBe(0.18);
        expect(radialBarMask(0)).toBe(0);
        expect(radialBarMask(0.05)).toBe(0);
        expect(radialBarMask(0.5)).toBe(1);
        expect(radialBarMask(0.95)).toBe(0);
        expect(radialBarMask(0.1)).toBe(1);
        expect(radialBarMask(0.9)).toBe(1);
        expect(radialBarMask(Number.NaN)).toBe(0);
        expect(radialBarMask(0.5, Number.NaN)).toBe(1);
    });
    test('bars blend heights across the seam without closing gaps', () => {
        const bands = 64;
        const left = 0.1;
        const right = 0.9;
        const probe = (angle, rightHalf) => {
            const u = radialHalfCoordinate(angle, rightHalf);
            const sideMix = radialSideMix(u, rightHalf);
            const t = radialBandCoordinate(u, true);
            const sample = radialBarSample(t, bands);
            const level = radialBlend(left, right, sideMix);
            return { sample, level };
        };
        // Mirror maps the top seam to t = 0 (the first band's angular gap) and the bottom seam to t = 0.975.
        const topRight = probe(HALF_PI, true);
        const topLeft = probe(HALF_PI, false);
        expect(topRight.sample).toEqual(topLeft.sample);
        expect(topRight.sample.local).toBe(0);
        expect(radialBarMask(topRight.sample.local)).toBe(0);
        expect(topRight.level).toBeCloseTo(0.5, 12);
        expect(topLeft.level).toBeCloseTo(0.5, 12);
        const bottomRight = probe(-HALF_PI, true);
        const bottomLeft = probe(-HALF_PI, false);
        expect(bottomRight.sample).toEqual(bottomLeft.sample);
        expect(bottomRight.sample.local).toBeCloseTo(0.4, 12);
        expect(radialBarMask(bottomRight.sample.local)).toBe(1);
        expect(bottomRight.level).toBeCloseTo(0.5, 12);
        expect(bottomLeft.level).toBeCloseTo(0.5, 12);
        const nearRight = probe(-HALF_PI + 0.002, true);
        const nearLeft = probe(-HALF_PI - 0.002, false);
        expect(Math.abs(nearRight.level - nearLeft.level)).toBeLessThan(0.01);
    });
    test('bars keep stereo separation away from the seam', () => {
        const bands = 64;
        const sample = radialBarSample(radialBandCoordinate(0.5, true), bands);
        const leftLevel = radialBlend(0.1, 0.9, radialSideMix(0.5, false));
        const rightLevel = radialBlend(0.1, 0.9, radialSideMix(0.5, true));
        expect(leftLevel).toBeCloseTo(0.1, 12);
        expect(rightLevel).toBeCloseTo(0.9, 12);
        expect(sample.index).toBeGreaterThanOrEqual(0);
        expect(sample.index).toBeLessThan(bands);
    });
});
describe('radial layer seam integration', () => {
    function makeFrame(options = {}) {
        const bandCount = 32;
        const arrays = () => new Float32Array(bandCount);
        const bands = arrays();
        const left = arrays();
        const right = arrays();
        const side = arrays();
        const peaks = arrays();
        bands.fill(0.5);
        left.fill(0.1);
        right.fill(0.9);
        side.fill(0.4);
        peaks.fill(0.5);
        const spectrum = {
            bands,
            mix: bands,
            left,
            right,
            side,
            peaks,
            history: new Float32Array(32 * bandCount),
            lookahead: new Float32Array(8 * bandCount),
            bandCount,
            minHz: 20,
            maxHz: 1500,
            energy: 0.5
        };
        return {
            spectrum,
            view: {},
            params: resolveLayerParams(radialDefinition, {
                mirror: options.mirror ?? true,
                radius: 0.25,
                gain: 1.5
            }),
            paint: resolveLayerPaint(radialDefinition.paint, {
                style: options.style ?? 'line',
                thickness: 5,
                left: options.left ?? '#00ff00',
                right: options.right ?? '#ff0000'
            }),
            transform: resolveTransform({}, { width: 200, height: 200 }),
            effects: { blur: 0, hue: 0, brightness: 0, saturation: 1 },
            width: 200,
            height: 200,
            aspect: 1,
            time: 0,
            dt: 0.016,
            frame: 0,
            layerId: 'radial',
            preAnalysis: null,
            playhead: 0,
            playing: true,
            bpm: 0,
            signal: () => 0,
            waveformSnapshot: () => {
                throw new Error('radial does not use waveformSnapshot');
            },
            waveformRaw: () => {
                throw new Error('radial does not use waveformRaw');
            },
            waveformWindow: () => {
                throw new Error('radial does not use waveformWindow');
            }
        };
    }
    test('fragment shader uses the shared seam helpers and constants', () => {
        const instance = radialDefinition.create({
            canvas: null,
            renderer: null,
            scene: null,
            width: 200,
            height: 200
        });
        try {
            const group = instance.object;
            const mesh = group.children.find((child) => {
                const material = child.material;
                return material && 'uShowRing' in material.uniforms;
            });
            const material = mesh.material;
            const shader = material.fragmentShader;
            expect(shader).toContain('radialHalfCoordinate');
            expect(shader).toContain('radialSeamWeight');
            expect(shader).toContain('radialSideMix');
            expect(shader).toContain('mix(v.g, v.b, sideMix)');
            expect(shader).toContain('mix(leftColor, rightColor, sideMix)');
            expect(shader).toContain('mix(bandSample.g, bandSample.b, sideMix)');
            expect(shader).toContain('monotoneCubic');
            expect(shader).not.toContain('uArrangement');
            expect(shader).toContain(`RADIAL_T_INSET = ${RADIAL_T_INSET.toFixed(4)}`);
            expect(shader).toContain(`RADIAL_SEAM_WIDTH = ${RADIAL_SEAM_WIDTH.toFixed(4)}`);
            expect(shader).toContain(`RADIAL_BAR_GAP = ${RADIAL_BAR_GAP.toFixed(4)}`);
            expect(shader).not.toContain('halfSide > 0.5 ? v.b : v.g');
            instance.update(makeFrame({ mirror: false }));
            const uniforms = material.uniforms;
            expect(uniforms.uMirror.value).toBe(0);
            expect(uniforms.uGain.value).toBe(1.5);
            expect(uniforms.uThickness.value).toBe(5);
            expect(uniforms.uDataWidth.value).toBe(32);
            expect(uniforms.uLeft.value).not.toBe(uniforms.uRight.value);
            expect(uniforms.uLeft.value).not.toBeNull();
            expect(uniforms.uRight.value).not.toBeNull();
        }
        finally {
            instance.dispose();
        }
    });
});
describe('radial bar thickness and gap geometry', () => {
    test('angular offset and slot half angle match the band sweep', () => {
        expect(radialBarAngleOffset(0.5, 8)).toBe(0);
        expect(radialBarAngleOffset(0, 8)).toBeCloseTo((0.5 / (8 * (1 - RADIAL_T_INSET))) * Math.PI, 12);
        expect(radialBarSlotHalfAngle(8)).toBeCloseTo(((0.5 * (1 - RADIAL_BAR_GAP)) / (8 * (1 - RADIAL_T_INSET))) * Math.PI, 12);
        // The gap-ready slot half angle is strictly smaller than the bare band half angle.
        expect(radialBarSlotHalfAngle(8)).toBeLessThan(radialBarAngleOffset(0, 8));
        expect(radialBarAngleOffset(Number.NaN, 8)).toBeCloseTo(radialBarAngleOffset(0, 8), 12);
    });
    test('bar half width follows thickness and caps at the 18% slot gap', () => {
        const r = 0.32;
        const minDim = 320;
        const thin = radialBarHalfWidth(r, 4, minDim, 8);
        const thick = radialBarHalfWidth(r, 12, minDim, 8);
        const huge = radialBarHalfWidth(r, 64, minDim, 8);
        expect(thin).toBeCloseTo(2 / minDim, 12);
        expect(thick).toBeCloseTo(6 / minDim, 12);
        expect(thick).toBeGreaterThan(thin);
        const cap = r * Math.sin(radialBarSlotHalfAngle(8));
        expect(huge).toBeCloseTo(cap, 12);
        expect(huge).toBeLessThanOrEqual(cap);
        // At a gap position the perpendicular distance exceeds the capped half width, so a gap remains.
        expect(radialBarDistance(r, 0, 8)).toBeGreaterThan(huge);
        // Minimum half width stays at 0.75px for tiny thicknesses.
        expect(radialBarHalfWidth(r, 0.5, minDim, 8)).toBeCloseTo(0.75 / minDim, 12);
    });
    test('bar geometry handles degenerate inputs finitely', () => {
        expect(Number.isFinite(radialBarAngleOffset(Number.NaN, 0))).toBe(true);
        expect(Number.isFinite(radialBarSlotHalfAngle(-3, Number.NaN))).toBe(true);
        expect(Number.isFinite(radialBarDistance(Number.NaN, 0.5, 8))).toBe(true);
        expect(Number.isFinite(radialBarHalfWidth(Number.NaN, 4, 320, 8))).toBe(true);
        expect(radialBarHalfWidth(0.32, 4, Number.NaN, 8)).toBeGreaterThan(0);
    });
});
