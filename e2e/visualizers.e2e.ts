import { expect, test, type Page } from './fixtures';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import { sampleMonotoneCubic } from '../src/lib/render/layers/curve-smoothing.js';

type Column = {
	x: number;
	bottomY: number;
	topY: number;
	centerY: number;
	maxAlpha: number;
};

type CurveHarness = {
	renderSpectrum(options: {
		style: string;
		data: number[];
		thickness?: number;
		color?: string;
		gain?: number;
		legacy?: Record<string, unknown>;
	}): string;
	renderOscilloscope(options: {
		style: string;
		data: number[];
		thickness?: number;
		color?: string;
		gain?: number;
		legacy?: Record<string, unknown>;
	}): string;
	renderPsyscope(options: {
		style: string;
		value?: number;
		thickness?: number;
		color?: string;
		legacy?: Record<string, unknown>;
	}): string;
	renderRadial(options: {
		style: string;
		data?: number[];
		left?: number[];
		right?: number[];
		thickness?: number;
		color?: string;
		gain?: number;
		radius?: number;
		mirror?: boolean;
		restingRing?: boolean;
		legacy?: Record<string, unknown>;
	}): string;
	columns(xs: number[]): Column[];
	alphaAt(points: Array<[number, number]>): number[];
	radialRay(angle: number): { innerRadius: number; outerRadius: number; maxAlpha: number };
	radialCoverage(radius: number, samples?: number): number;
};

type Rgba = [number, number, number, number];
type OrderHarness = {
	reset(layers: Array<Record<string, unknown>>): string[];
	setConfig(id: string, patch: Record<string, unknown>): void;
	snapshot(): Rgba[];
};

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
let viteServer: ViteDevServer;
let fixtureBase = '';
let cacheDir = '';

async function openCurveHarness(page: Page): Promise<void> {
	await page.goto(`${fixtureBase}/e2e/fixtures/curve-harness.html`, {
		waitUntil: 'domcontentloaded'
	});
	await page.waitForFunction(
		() => Boolean((globalThis as { __kymoCurveHarness?: unknown }).__kymoCurveHarness),
		{ timeout: 15_000 }
	);
}

function interpolationError(measured: number, expected: number, tolerance = 0.035): void {
	expect(Number.isFinite(measured)).toBe(true);
	expect(Math.abs(measured - expected)).toBeLessThanOrEqual(tolerance);
}

function linearAt(values: number[], x: number): number {
	const pos = Math.min(1, Math.max(0, x)) * (values.length - 1);
	const i0 = Math.floor(pos);
	const i1 = Math.min(values.length - 1, i0 + 1);
	const frac = pos - i0;
	return (values[i0] ?? 0) + ((values[i1] ?? 0) - (values[i0] ?? 0)) * frac;
}

const SPECTRUM_DATA = [0, 0, 0, 0, 1, 0, 0, 0, 0.25, 0, 0, 0, 0, 0.65, 0, 0, 0];
const RADIAL_DATA = [
	0.1, 0.1, 0.1, 0.1, 0.95, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.65, 0.1, 0.1, 0.1
];
const OSC_DATA = Array.from({ length: 33 }, (_, index) => {
	if (index === 8) return 0.9;
	if (index === 24) return 0.05;
	return 0.15;
});

test.describe.configure({ mode: 'serial' });

test.describe('Visualizer curve smoothing, fill and radial bars', () => {
	test.beforeAll(async () => {
		cacheDir = mkdtempSync(join(tmpdir(), 'kymo-e2e-visualizers-'));
		viteServer = await createServer({
			root: repoRoot,
			configFile: false,
			cacheDir,
			logLevel: 'error',
			server: { host: '127.0.0.1', port: 0 },
			appType: 'mpa'
		});
		await viteServer.listen();
		const address = viteServer.httpServer?.address();
		if (!address || typeof address === 'string') {
			throw new Error('The visualizer harness Vite server did not expose a TCP port.');
		}
		fixtureBase = `http://127.0.0.1:${address.port}`;
	});

	test.afterAll(async () => {
		await viteServer?.close();
		if (cacheDir) rmSync(cacheDir, { recursive: true, force: true });
	});

	test('spectrum fill/ghost/line smooth every curve through knots and extrema', async ({
		page
	}) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
		page.on('console', (message) => {
			if (message.type() === 'error') errors.push(`console: ${message.text()}`);
		});
		await openCurveHarness(page);

		for (const style of ['fill', 'ghost', 'line'] as const) {
			const result = await page.evaluate(
				({ style, data, probeXs }) => {
					const harness = (globalThis as { __kymoCurveHarness?: CurveHarness })
						.__kymoCurveHarness;
					if (!harness) throw new Error('Curve harness is not ready.');
					const resolved = harness.renderSpectrum({
						style,
						data,
						thickness: 0.5
					});
					return { resolved, columns: harness.columns(probeXs) };
				},
				{ style, data: SPECTRUM_DATA, probeXs: [3.25 / 16, 4 / 16, 8 / 16, 13 / 16, 0.5] }
			);
			expect(result.resolved).toBe(style);
			for (const column of result.columns) {
				const expected = sampleMonotoneCubic(SPECTRUM_DATA, column.x);
				const measured = style === 'line' ? column.centerY : column.topY;
				interpolationError(measured, expected);
				expect(measured).toBeGreaterThanOrEqual(-0.02);
				expect(measured).toBeLessThanOrEqual(1.02);
			}
			const knot = result.columns[0];
			if (knot) {
				const expected = sampleMonotoneCubic(SPECTRUM_DATA, knot.x);
				const measured = style === 'line' ? knot.centerY : knot.topY;
				interpolationError(measured, expected, 0.03);
			}
			const smoothSample = result.columns[0];
			if (smoothSample) {
				const expected = sampleMonotoneCubic(SPECTRUM_DATA, smoothSample.x);
				const linear = linearAt(SPECTRUM_DATA, smoothSample.x);
				expect(Math.abs(expected - linear)).toBeGreaterThan(0.05);
				const measured = style === 'line' ? smoothSample.centerY : smoothSample.topY;
				expect(Math.abs(measured - linear)).toBeGreaterThan(0.03);
			}
		}

		// Genuine fill vs translucent ghost vs line-only at an interior point below the curve.
		for (const style of ['fill', 'ghost', 'line'] as const) {
			await page.evaluate(
				({ style, data }) => {
					const harness = (globalThis as { __kymoCurveHarness?: CurveHarness })
						.__kymoCurveHarness;
					harness?.renderSpectrum({ style, data, thickness: 0.5 });
				},
				{ style, data: SPECTRUM_DATA }
			);
			const [alpha] = await page.evaluate(() => {
				const harness = (globalThis as { __kymoCurveHarness?: CurveHarness })
					.__kymoCurveHarness;
				return harness?.alphaAt([[0.5, 0.1]]) ?? [0];
			});
			if (style === 'fill') expect(alpha).toBeGreaterThan(240);
			if (style === 'ghost') {
				expect(alpha).toBeGreaterThan(50);
				expect(alpha).toBeLessThan(150);
			}
			if (style === 'line') expect(alpha).toBeLessThan(10);
		}
		expect(errors).toEqual([]);
	});

	test('oscilloscope fill/ghost/line smooth the trace and fill a genuine region', async ({
		page
	}) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
		page.on('console', (message) => {
			if (message.type() === 'error') errors.push(`console: ${message.text()}`);
		});
		await openCurveHarness(page);

		for (const style of ['fill', 'ghost', 'line'] as const) {
			const result = await page.evaluate(
				({ style, data }) => {
					const harness = (globalThis as { __kymoCurveHarness?: CurveHarness })
						.__kymoCurveHarness;
					if (!harness) throw new Error('Curve harness is not ready.');
					const resolved = harness.renderOscilloscope({ style, data, thickness: 0.5 });
					return {
						resolved,
						columns: harness.columns([7.75 / 32, 8 / 32, 24 / 32, 16 / 32])
					};
				},
				{ style, data: OSC_DATA }
			);
			expect(result.resolved).toBe(style);
			for (const column of result.columns) {
				const expected = sampleMonotoneCubic(OSC_DATA, column.x);
				const measured =
					style === 'line' ? (column.centerY - 0.5) / 0.45 : (column.topY - 0.5) / 0.45;
				interpolationError(measured, expected, 0.035);
				expect(measured).toBeGreaterThanOrEqual(0);
				expect(measured).toBeLessThanOrEqual(1);
			}
			const smoothSample = result.columns[0];
			if (smoothSample) {
				const expected = sampleMonotoneCubic(OSC_DATA, smoothSample.x);
				const linear = linearAt(OSC_DATA, smoothSample.x);
				expect(Math.abs(expected - linear)).toBeGreaterThan(0.04);
				const measured =
					style === 'line'
						? (smoothSample.centerY - 0.5) / 0.45
						: (smoothSample.topY - 0.5) / 0.45;
				expect(Math.abs(measured - linear)).toBeGreaterThan(0.025);
			}
		}

		const fillGhostLine: Record<string, number> = {};
		for (const style of ['fill', 'ghost', 'line'] as const) {
			fillGhostLine[style] = await page.evaluate(
				({ style, data }) => {
					const harness = (globalThis as { __kymoCurveHarness?: CurveHarness })
						.__kymoCurveHarness;
					if (!harness) throw new Error('Curve harness is not ready.');
					harness.renderOscilloscope({ style, data, thickness: 0.5 });
					return harness.alphaAt([[0.5, 0.53]])[0] ?? 0;
				},
				{ style, data: OSC_DATA }
			);
		}
		expect(fillGhostLine.fill ?? 0).toBeGreaterThan(240);
		expect(fillGhostLine.ghost ?? 0).toBeGreaterThan(40);
		expect(fillGhostLine.ghost ?? 0).toBeLessThan(150);
		expect(fillGhostLine.line ?? 0).toBeLessThan(10);

		// Negative traces fill between the centre and the curve too.
		const negative = await page.evaluate(() => {
			const harness = (globalThis as { __kymoCurveHarness?: CurveHarness })
				.__kymoCurveHarness;
			if (!harness) throw new Error('Curve harness is not ready.');
			const data = new Array<number>(33).fill(-0.6);
			harness.renderOscilloscope({ style: 'fill', data, thickness: 0.5 });
			return harness.alphaAt([[0.5, 0.35]])[0] ?? 0;
		});
		expect(negative).toBeGreaterThan(240);
		expect(errors).toEqual([]);
	});

	test('psyscope fill/smooth are genuine solid fills distinct from ghost and line', async ({
		page
	}) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
		page.on('console', (message) => {
			if (message.type() === 'error') errors.push(`console: ${message.text()}`);
		});
		await openCurveHarness(page);
		const alphas: Record<string, number> = {};
		for (const style of ['fill', 'smooth', 'ghost', 'line'] as const) {
			alphas[style] = await page.evaluate(
				({ style }) => {
					const harness = (globalThis as { __kymoCurveHarness?: CurveHarness })
						.__kymoCurveHarness;
					if (!harness) throw new Error('Curve harness is not ready.');
					harness.renderPsyscope({ style, value: 0.6, thickness: 0.5 });
					return harness.alphaAt([[0.5, 0.65]])[0] ?? 0;
				},
				{ style }
			);
		}
		expect(alphas.fill ?? 0).toBeGreaterThan(240);
		expect(alphas.smooth ?? 0).toBeGreaterThan(240);
		expect(alphas.ghost ?? 0).toBeGreaterThan(30);
		expect(alphas.ghost ?? 0).toBeLessThan(150);
		expect(alphas.line ?? 0).toBeLessThan(10);
		expect(errors).toEqual([]);
	});

	test('radial-spectrum curves smooth through the circle with preserved extrema and fill/ghost split', async ({
		page
	}) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
		page.on('console', (message) => {
			if (message.type() === 'error') errors.push(`console: ${message.text()}`);
		});
		await openCurveHarness(page);

		const base = 0.2;
		const maxReach = 0.3;
		const angleForT = (t: number): number => {
			const u = (t - 0.025) / 0.975;
			return -Math.PI / 2 + u * Math.PI;
		};
		const sampleT = 3.25 / 16;
		const tValues = [4 / 16, 8 / 16, 13 / 16, sampleT, 0.5];
		const angles = tValues.map(angleForT);

		for (const style of ['fill', 'ghost', 'line'] as const) {
			const result = await page.evaluate(
				({ style, data, angles }) => {
					const harness = (globalThis as { __kymoCurveHarness?: CurveHarness })
						.__kymoCurveHarness;
					if (!harness) throw new Error('Curve harness is not ready.');
					const resolved = harness.renderRadial({
						style,
						data,
						thickness: 0.5,
						radius: 0.2,
						mirror: false,
						restingRing: false
					});
					return { resolved, rays: angles.map((angle) => harness.radialRay(angle)) };
				},
				{ style, data: RADIAL_DATA, angles }
			);
			expect(result.resolved).toBe(style);
			for (const [index, ray] of result.rays.entries()) {
				expect(ray.maxAlpha).toBeGreaterThan(0);
				const radius =
					style === 'line' ? (ray.innerRadius + ray.outerRadius) / 2 : ray.outerRadius;
				const measured = (radius - base) / maxReach;
				const expected = sampleMonotoneCubic(RADIAL_DATA, tValues[index] ?? 0);
				interpolationError(measured, expected, 0.04);
				expect(measured).toBeGreaterThanOrEqual(-0.03);
				expect(measured).toBeLessThanOrEqual(1.03);
			}
			const ray = result.rays[3];
			if (ray) {
				const radius =
					style === 'line' ? (ray.innerRadius + ray.outerRadius) / 2 : ray.outerRadius;
				const measured = (radius - base) / maxReach;
				const linear = linearAt(RADIAL_DATA, sampleT);
				expect(Math.abs(measured - linear)).toBeGreaterThan(0.03);
			}
		}

		const fillGhostLine: Record<string, number> = {};
		for (const style of ['fill', 'ghost', 'line'] as const) {
			fillGhostLine[style] = await page.evaluate(
				({ style, data }) => {
					const harness = (globalThis as { __kymoCurveHarness?: CurveHarness })
						.__kymoCurveHarness;
					if (!harness) throw new Error('Curve harness is not ready.');
					harness.renderRadial({
						style,
						data,
						thickness: 0.5,
						radius: 0.2,
						mirror: false,
						restingRing: false
					});
					return harness.alphaAt([[0.715, 0.5]])[0] ?? 0;
				},
				{ style, data: RADIAL_DATA }
			);
		}
		expect(fillGhostLine.fill ?? 0).toBeGreaterThan(240);
		expect(fillGhostLine.ghost ?? 0).toBeGreaterThan(40);
		expect(fillGhostLine.ghost ?? 0).toBeLessThan(150);
		expect(fillGhostLine.line ?? 0).toBeLessThan(10);
		expect(errors).toEqual([]);
	});

	test('radial bars keep 18% gaps and follow thickness without overlapping', async ({ page }) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
		page.on('console', (message) => {
			if (message.type() === 'error') errors.push(`console: ${message.text()}`);
		});
		await openCurveHarness(page);

		const bands = 16;
		const data = new Array<number>(bands).fill(0.8);
		const base = 0.2;
		const maxReach = 0.3;
		const probeRadius = base + 0.8 * maxReach * 0.45;
		const bandCenterAngle = (band: number): number => {
			const t = (band + 0.5) / bands;
			const u = (t - 0.025) / 0.975;
			return -Math.PI / 2 + u * Math.PI;
		};
		const gapAngle = (band: number): number => {
			const t = band / bands;
			const u = (t - 0.025) / 0.975;
			return -Math.PI / 2 + u * Math.PI;
		};

		const coverageByThickness: Record<number, number> = {};
		for (const thickness of [4, 16, 64]) {
			const result = await page.evaluate(
				({ thickness, data, probeRadius, centerAngle, gapAngle }) => {
					const harness = (globalThis as { __kymoCurveHarness?: CurveHarness })
						.__kymoCurveHarness;
					if (!harness) throw new Error('Curve harness is not ready.');
					const resolved = harness.renderRadial({
						style: 'bars',
						data,
						thickness,
						radius: 0.2,
						mirror: false,
						restingRing: true
					});
					return {
						resolved,
						coverage: harness.radialCoverage(probeRadius, 1440),
						centerAlpha: harness.radialRay(centerAngle).maxAlpha,
						gapAlpha: harness.radialRay(gapAngle).maxAlpha
					};
				},
				{
					thickness,
					data,
					probeRadius,
					centerAngle: bandCenterAngle(4),
					gapAngle: gapAngle(4)
				}
			);
			expect(result.resolved).toBe('bars');
			expect(result.centerAlpha).toBeGreaterThan(200);
			expect(result.gapAlpha).toBe(0);
			expect(result.coverage).toBeGreaterThan(0.02);
			expect(result.coverage).toBeLessThan(0.94);
			coverageByThickness[thickness] = result.coverage;
		}
		expect(coverageByThickness[16] ?? 0).toBeGreaterThan((coverageByThickness[4] ?? 0) * 2.5);
		expect(coverageByThickness[64] ?? 0).toBeGreaterThan(coverageByThickness[16] ?? 0);
		// Even an oversized thickness stays capped to leave the 18% angular slot gap.
		expect(coverageByThickness[64] ?? 0).toBeLessThan(0.94);
		expect(errors).toEqual([]);
	});

	test('legacy persisted smooth/arrangement configs load, update and render through Scene', async ({
		page
	}) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
		page.on('console', (message) => {
			if (message.type() === 'error') errors.push(`console: ${message.text()}`);
		});
		await page.goto(`${fixtureBase}/e2e/fixtures/order-harness.html`, {
			waitUntil: 'domcontentloaded'
		});
		await page.waitForFunction(
			() => Boolean((globalThis as { __kymoOrderHarness?: unknown }).__kymoOrderHarness),
			{ timeout: 15_000 }
		);
		const hasVisiblePixels = (pixels: Rgba[]): boolean =>
			pixels.some(([, , , alpha]) => alpha > 20);
		const layers = [
			{
				id: 'legacy-spectrum',
				type: 'spectrum',
				paint: {
					style: 'smooth',
					thickness: 2,
					foreground: '#ff0000',
					peaks: { show: false },
					grid: { show: false }
				}
			},
			{
				id: 'legacy-radial',
				type: 'radial-spectrum',
				params: { radius: 0.2, gain: 1, mirror: false },
				paint: {
					style: 'smooth',
					arrangement: 'gapped',
					thickness: 6,
					foreground: '#00ff00',
					restingRing: { show: false }
				}
			},
			{
				id: 'legacy-oscilloscope',
				type: 'oscilloscope',
				paint: { style: 'smooth', color: '#0000ff', zeroLine: { show: false } }
			}
		];
		const first = await page.evaluate((layers) => {
			const harness = (globalThis as { __kymoOrderHarness?: OrderHarness })
				.__kymoOrderHarness;
			if (!harness) throw new Error('Order harness is not ready.');
			harness.reset(layers);
			return harness.snapshot();
		}, layers);
		expect(hasVisiblePixels(first)).toBe(true);

		const updated = await page.evaluate(() => {
			const harness = (globalThis as { __kymoOrderHarness?: OrderHarness })
				.__kymoOrderHarness;
			if (!harness) throw new Error('Order harness is not ready.');
			const legacyRadial = {
				style: 'smooth',
				arrangement: 'gapped',
				thickness: 8,
				foreground: '#00ff00',
				restingRing: { show: false }
			};
			harness.setConfig('legacy-spectrum', {
				paint: {
					style: 'smooth',
					foreground: '#ff00ff',
					peaks: { show: false },
					grid: { show: false }
				}
			});
			harness.setConfig('legacy-radial', { paint: legacyRadial });
			harness.setConfig('legacy-oscilloscope', {
				paint: { style: 'smooth', color: '#00ffff', zeroLine: { show: false } }
			});
			return harness.snapshot();
		});
		expect(hasVisiblePixels(updated)).toBe(true);
		expect(errors).toEqual([]);
	});

	test('demo controls reflect removed options and expose every affected visualizer mode', async ({
		page
	}) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
		page.on('console', (message) => {
			if (message.type() === 'error') errors.push(`console: ${message.text()}`);
		});

		await page.goto('/spectrum/', { waitUntil: 'domcontentloaded' });
		await expect(page.locator('canvas.kymo-canvas')).toBeVisible({ timeout: 45_000 });
		const spectrumSelect = page.getByRole('combobox', { name: 'Spectrum style' });
		await expect(spectrumSelect.locator('option')).toHaveText([
			'Fill',
			'Ghost',
			'Line',
			'Bars'
		]);
		await expect(spectrumSelect.locator('option')).not.toContainText(['Smooth']);
		await spectrumSelect.selectOption('ghost');
		await spectrumSelect.selectOption('bars');
		await spectrumSelect.selectOption('line');
		await page.getByRole('slider', { name: 'Spectrum thickness' }).fill('12');
		await expect(page.getByTestId('spectrum-controls').locator('output')).toHaveText('12px');

		await page.goto('/radial/', { waitUntil: 'domcontentloaded' });
		await expect(page.locator('canvas.kymo-canvas')).toBeVisible({ timeout: 45_000 });
		const radialSelect = page.getByRole('combobox', { name: 'Radial spectrum style' });
		await expect(radialSelect.locator('option')).toHaveText(['Fill', 'Ghost', 'Line', 'Bars']);
		await expect(page.getByRole('combobox', { name: /arrangement/i })).toHaveCount(0);
		await expect(page.getByTestId('radial-controls')).not.toContainText('Arrangement');
		await radialSelect.selectOption('bars');
		await page.getByRole('slider', { name: 'Radial spectrum thickness' }).fill('18');
		await page.getByRole('combobox', { name: 'Radial spectrum bands' }).selectOption('16');
		await expect(page.getByTestId('radial-controls').locator('output')).toHaveText('18px');

		await page.goto('/oscilloscope/', { waitUntil: 'domcontentloaded' });
		await expect(page.locator('canvas.kymo-canvas')).toBeVisible({ timeout: 45_000 });
		const scopeSelect = page.getByRole('combobox', { name: 'Oscilloscope style' });
		await expect(scopeSelect.locator('option')).toHaveText(['Fill', 'Ghost', 'Line']);
		await expect(scopeSelect.locator('option')).not.toContainText(['Smooth']);
		await scopeSelect.selectOption('line');
		await scopeSelect.selectOption('ghost');
		await scopeSelect.selectOption('fill');
		await page.getByRole('slider', { name: 'Oscilloscope thickness' }).fill('8');
		await page.getByRole('combobox', { name: 'Oscilloscope channel' }).selectOption('left');
		await page.getByRole('combobox', { name: 'Oscilloscope points' }).selectOption('32');
		await expect(page.getByTestId('oscilloscope-controls').locator('output')).toHaveText('8px');
		expect(errors).toEqual([]);
	});
});
