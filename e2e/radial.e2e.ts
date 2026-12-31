import { expect, test, type Page } from './fixtures';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';

type ProbeOptions = {
	style: 'fill' | 'line' | 'ghost' | 'bars';
	mirror?: boolean;
	thickness?: number;
};

type Rgb = [number, number, number];

type Probe = {
	topGap: number | null;
	bottomGap: number | null;
	leftRadius: number;
	rightRadius: number;
	seamColorLeft: Rgb | null;
	seamColorRight: Rgb | null;
};

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
let viteServer: ViteDevServer;
let baseUrl = '';
let cacheDir = '';

async function waitForHarness(page: Page): Promise<void> {
	await page.waitForFunction(
		() => {
			const registry = globalThis as { __kymoRadialHarness?: unknown };
			return Boolean(registry.__kymoRadialHarness);
		},
		{ timeout: 10_000 }
	);
}

async function probe(page: Page, options: ProbeOptions): Promise<Probe> {
	return (await page.evaluate((opts) => {
		const registry = globalThis as {
			__kymoRadialHarness?: { probe(value: typeof opts): unknown };
		};
		const harness = registry.__kymoRadialHarness;
		if (!harness) throw new Error('Radial harness is not ready.');
		return harness.probe(opts);
	}, options)) as Probe;
}

test.describe('Radial spectrum seam', () => {
	test.beforeAll(async () => {
		cacheDir = mkdtempSync(join(tmpdir(), 'kymo-e2e-radial-'));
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
			throw new Error('The radial harness Vite server did not expose a TCP port.');
		}
		baseUrl = `http://127.0.0.1:${address.port}`;
	});

	test.afterAll(async () => {
		await viteServer?.close();
		if (cacheDir) rmSync(cacheDir, { recursive: true, force: true });
	});

	test('curve styles stay continuous across both stereo joins', async ({ page }) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
		page.on('console', (message) => {
			if (message.type() === 'error') errors.push(`console: ${message.text()}`);
		});

		await page.goto(`${baseUrl}/e2e/fixtures/radial-harness.html`, {
			waitUntil: 'domcontentloaded'
		});
		await waitForHarness(page);

		for (const style of ['fill', 'line', 'ghost'] as const) {
			const result = await probe(page, { style, mirror: true });
			expect(result.topGap).not.toBeNull();
			expect(result.bottomGap).not.toBeNull();
			expect(result.topGap ?? Infinity).toBeLessThanOrEqual(4);
			expect(result.bottomGap ?? Infinity).toBeLessThanOrEqual(4);
			// Stereo separation stays visible away from the vertical joins.
			expect(result.rightRadius - result.leftRadius).toBeGreaterThan(30);
			for (const color of [result.seamColorLeft, result.seamColorRight]) {
				expect(color).not.toBeNull();
				const [r, g, b] = color ?? [0, 0, 0];
				expect(r).toBeGreaterThan(40);
				expect(g).toBeGreaterThan(40);
				expect(b).toBeLessThan(40);
			}
		}
		expect(errors).toEqual([]);
	});

	test('bars blend seam heights with gapped spacing without flattening channels', async ({
		page
	}) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
		page.on('console', (message) => {
			if (message.type() === 'error') errors.push(`console: ${message.text()}`);
		});

		await page.goto(`${baseUrl}/e2e/fixtures/radial-harness.html`, {
			waitUntil: 'domcontentloaded'
		});
		await waitForHarness(page);

		for (const options of [
			{ style: 'bars', mirror: true, thickness: 6 },
			{ style: 'bars', mirror: true, thickness: 18 }
		] as const) {
			const result = await probe(page, options);
			expect(result.bottomGap).not.toBeNull();
			expect(result.bottomGap ?? Infinity).toBeLessThanOrEqual(4);
			if (result.topGap !== null) {
				expect(result.topGap).toBeLessThanOrEqual(4);
			}
			expect(result.rightRadius - result.leftRadius).toBeGreaterThan(30);
		}
		expect(errors).toEqual([]);
	});
});
