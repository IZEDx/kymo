import { describe, expect, test } from 'bun:test';
import { BLEND_MODES, resolveTransform, type BlendMode } from './transform.js';

const canvas = { width: 1000, height: 500 };

describe('transform', () => {
	test('anchor presets resolve to boxes', () => {
		const fill = resolveTransform(undefined, canvas);
		expect(fill.x).toBe(0);
		expect(fill.y).toBe(0);
		expect(fill.width).toBe(1000);
		expect(fill.height).toBe(500);
		const center = resolveTransform({ anchor: 'center' }, canvas);
		expect(center.width).toBe(500);
		expect(center.height).toBe(250);
		expect(center.centerX).toBe(500);
		expect(center.centerY).toBe(250);
		const bottom = resolveTransform({ anchor: 'bottom' }, canvas);
		expect(bottom.centerY).toBe(375);
	});

	test('offset moves up for positive y and right for positive x', () => {
		const moved = resolveTransform({ anchor: 'center', offset: { x: 0.1, y: 0.2 } }, canvas);
		expect(moved.centerX).toBeCloseTo(600, 5);
		// Canvas y counts down; positive API y moves up.
		expect(moved.centerY).toBeCloseTo(150, 5);
	});

	test('scale, mirror, rotation, opacity and z are returned', () => {
		const t = resolveTransform(
			{
				anchor: 'fill',
				scale: { x: 0.5, y: 2 },
				mirror: { x: true, y: false },
				rotation: 30,
				opacity: 0.4,
				z: -2,
				blend: 'add'
			},
			canvas
		);
		expect(t.width).toBe(500);
		expect(t.height).toBe(1000);
		expect(t.scaleX).toBe(-0.5);
		expect(t.scaleY).toBe(2);
		expect(t.rotation).toBe(30);
		expect(t.opacity).toBe(0.4);
		expect(t.z).toBe(-2);
		expect(t.blend).toBe('add');
	});

	test('overlay is removed from blend modes and unsupported values fall back to normal', () => {
		expect(BLEND_MODES).toEqual(['normal', 'add', 'screen', 'multiply']);
		expect(BLEND_MODES).not.toContain('overlay');
		// @ts-expect-error -- overlay was removed from the public BlendMode union.
		const overlay: BlendMode = 'overlay';
		expect(resolveTransform({ blend: overlay }, canvas).blend).toBe('normal');
		expect(resolveTransform({ blend: 'unsupported' as never }, canvas).blend).toBe('normal');
		expect(resolveTransform(undefined, canvas).blend).toBe('normal');
	});

	test('clamps invalid and extreme values', () => {
		const t = resolveTransform(
			{
				anchor: 'unknown' as never,
				offset: { x: 99, y: -99 },
				scale: 100,
				opacity: 3,
				rotation: Number.NaN,
				z: Number.POSITIVE_INFINITY
			},
			{ width: 0, height: Number.NaN }
		);
		expect(t.anchor).toBe('fill');
		expect(t.width).toBeGreaterThanOrEqual(1);
		expect(t.height).toBeGreaterThanOrEqual(1);
		expect(t.opacity).toBe(1);
		expect(t.rotation).toBe(0);
		expect(Number.isFinite(t.z)).toBe(true);
	});
});
