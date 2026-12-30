import { expect, test, type Page } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { createServer, type ViteDevServer } from 'vite';

type Rgba = [number, number, number, number];

type OrderHarness = {
	reset(layers: Array<Record<string, unknown>>): string[];
	add(config: Record<string, unknown>): string;
	remove(id: string): void;
	setOrderId(id: string, orderId: number): void;
	layerIds(): string[];
	pixel(x: number, y: number): Rgba;
	snapshot(): Rgba[];
	setDebug3D(enabled: boolean): void;
	debug3D(): boolean;
};

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const demoBase = 'http://127.0.0.1:4173';
const STORAGE_KEY = 'kymo.debug.layers3d';
let viteServer: ViteDevServer;
let fixtureBase = '';
let cacheDir = '';

async function waitForOrderHarness(page: Page): Promise<void> {
	await page.waitForFunction(
		() => Boolean((globalThis as { __kymoOrderHarness?: unknown }).__kymoOrderHarness),
		{ timeout: 10_000 }
	);
}

async function resetLayers(page: Page, layers: Array<Record<string, unknown>>): Promise<void> {
	await page.evaluate((value) => {
		const harness = (globalThis as { __kymoOrderHarness?: OrderHarness }).__kymoOrderHarness;
		harness?.reset(value);
	}, layers);
}

async function pixelAt(page: Page, x: number, y: number): Promise<Rgba> {
	return page.evaluate(
		({ x, y }) => {
			const harness = (globalThis as { __kymoOrderHarness?: OrderHarness })
				.__kymoOrderHarness;
			if (!harness) throw new Error('Order harness is not ready.');
			return harness.pixel(x, y);
		},
		{ x, y }
	);
}

async function idsAt(page: Page): Promise<string[]> {
	return page.evaluate(() => {
		const harness = (globalThis as { __kymoOrderHarness?: OrderHarness }).__kymoOrderHarness;
		if (!harness) throw new Error('Order harness is not ready.');
		return harness.layerIds();
	});
}

async function setOrderIdAt(page: Page, id: string, orderId: number): Promise<void> {
	await page.evaluate(
		({ id, orderId }) => {
			const harness = (globalThis as { __kymoOrderHarness?: OrderHarness })
				.__kymoOrderHarness;
			if (!harness) throw new Error('Order harness is not ready.');
			harness.setOrderId(id, orderId);
		},
		{ id, orderId }
	);
}

function expectChannel(
	pixel: Rgba,
	expected: { r?: 'high' | 'low'; g?: 'high' | 'low'; b?: 'high' | 'low' }
): void {
	for (const [index, role] of [
		[0, expected.r],
		[1, expected.g],
		[2, expected.b]
	] as const) {
		if (role === 'high') expect(pixel[index]).toBeGreaterThan(150);
		if (role === 'low') expect(pixel[index]).toBeLessThan(80);
	}
}

test.describe.configure({ mode: 'serial' });

test.describe('Strict render order and debug 3D layers', () => {
	test.beforeAll(async () => {
		cacheDir = mkdtempSync(join(tmpdir(), 'kymo-e2e-order-'));
		viteServer = await createServer({
			root: repoRoot,
			configFile: false,
			cacheDir,
			logLevel: 'error',
			plugins: [svelte({ compilerOptions: { runes: true } })],
			ssr: { noExternal: ['svelte'] },
			server: { host: '127.0.0.1', port: 0 },
			appType: 'mpa'
		});
		await viteServer.listen();
		const address = viteServer.httpServer?.address();
		if (!address || typeof address === 'string') {
			throw new Error('The order harness Vite server did not expose a TCP port.');
		}
		fixtureBase = `http://127.0.0.1:${address.port}`;
	});

	test.afterAll(async () => {
		await viteServer?.close();
		if (cacheDir) rmSync(cacheDir, { recursive: true, force: true });
	});

	test('two radial-spectrum layers follow orderId across setConfig and remove/re-add', async ({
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
		await waitForOrderHarness(page);
		const radial = (id: string, foreground: string) => ({
			type: 'radial-spectrum',
			id,
			view: { minHz: 20, maxHz: 1500, bands: 64 },
			params: { radius: 0.2, gain: 1, mirror: false },
			paint: {
				style: 'fill',
				foreground,
				restingRing: { show: false }
			},
			transform: { anchor: 'fill' }
		});
		await resetLayers(page, [radial('radial-a', '#ff0000'), radial('radial-b', '#0000ff')]);
		// Momentarily frame once so the renderer has rendered before exercising reorders.
		const initial = await pixelAt(page, 240, 120);
		expectChannel(initial, { r: 'low', b: 'high' });

		await setOrderIdAt(page, 'radial-a', 1);
		await setOrderIdAt(page, 'radial-b', 0);
		expect(await idsAt(page)).toEqual(['radial-b', 'radial-a']);
		expectChannel(await pixelAt(page, 240, 120), { r: 'high', b: 'low' });

		await setOrderIdAt(page, 'radial-a', 0);
		await setOrderIdAt(page, 'radial-b', 1);
		expectChannel(await pixelAt(page, 240, 120), { r: 'low', b: 'high' });

		// Remove/re-add appends to the end of the list, flipping the visible top layer.
		await page.evaluate(() => {
			const harness = (globalThis as { __kymoOrderHarness?: OrderHarness })
				.__kymoOrderHarness;
			if (!harness) throw new Error('Order harness is not ready.');
			harness.remove('radial-a');
			harness.add({
				type: 'radial-spectrum',
				id: 'radial-a',
				view: { minHz: 20, maxHz: 1500, bands: 64 },
				params: { radius: 0.2, gain: 1, mirror: false },
				paint: { style: 'fill', foreground: '#ff0000', restingRing: { show: false } },
				transform: { anchor: 'fill' }
			});
		});
		expect(await idsAt(page)).toEqual(['radial-b', 'radial-a']);
		expectChannel(await pixelAt(page, 240, 120), { r: 'high', b: 'low' });
		expect(errors).toEqual([]);
	});

	test('overlapping shapes, multiply blend, effect composite and video ripple follow list order', async ({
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
		await waitForOrderHarness(page);
		const shape = (id: string, fill: string, extra: Record<string, unknown> = {}) => ({
			type: 'shape',
			id,
			paint: { shape: 'rect', fill },
			transform: { anchor: 'center', scale: 0.6 },
			...extra
		});

		await resetLayers(page, [shape('shape-red', '#ff0000'), shape('shape-green', '#00ff00')]);
		expectChannel(await pixelAt(page, 160, 120), { r: 'low', g: 'high', b: 'low' });
		await setOrderIdAt(page, 'shape-red', 1);
		await setOrderIdAt(page, 'shape-green', 0);
		expectChannel(await pixelAt(page, 160, 120), { r: 'high', g: 'low', b: 'low' });
		await setOrderIdAt(page, 'shape-red', 0);
		await setOrderIdAt(page, 'shape-green', 1);
		expectChannel(await pixelAt(page, 160, 120), { r: 'low', g: 'high', b: 'low' });

		// Additive blend sums light from both layers; the later layer's blend still applies over the earlier one.
		await resetLayers(page, [
			shape('blend-base', '#808080'),
			{
				...shape('blend-add', '#808080'),
				transform: { anchor: 'center', scale: 0.6, blend: 'add' }
			}
		]);
		const added = await pixelAt(page, 160, 120);
		expect(added[0]).toBeGreaterThan(230);
		expect(added[1]).toBeGreaterThan(230);
		expect(added[2]).toBeGreaterThan(230);

		// Screen blend of two mid-grays lightens to ~75% while normal would stay ~50%.
		await resetLayers(page, [
			shape('blend-base', '#808080'),
			{
				...shape('blend-screen', '#808080'),
				transform: { anchor: 'center', scale: 0.6, blend: 'screen' }
			}
		]);
		const screened = await pixelAt(page, 160, 120);
		for (const channel of [0, 1, 2]) {
			expect(screened[channel]).toBeGreaterThan(170);
			expect(screened[channel]).toBeLessThan(215);
		}

		// Multiply blend darkens both channels; the later multiply layer darkens the earlier orange layer and
		// reversing the list order flips the visible top result.
		await resetLayers(page, [
			shape('blend-base', '#ff8000'),
			{
				...shape('blend-mult', '#808080'),
				transform: { anchor: 'center', scale: 0.6, blend: 'multiply' }
			}
		]);
		const multiplied = await pixelAt(page, 160, 120);
		expect(multiplied[0]).toBeGreaterThan(70);
		expect(multiplied[0]).toBeLessThan(190);
		expect(multiplied[1]).toBeGreaterThan(30);
		expect(multiplied[1]).toBeLessThan(110);
		expect(multiplied[2]).toBeLessThan(30);
		await setOrderIdAt(page, 'blend-mult', -1);
		const unmultiplied = await pixelAt(page, 160, 120);
		expect(unmultiplied[0]).toBeGreaterThan(200);
		expect(unmultiplied[1]).toBeGreaterThan(90);
		expect(unmultiplied[1]).toBeLessThan(170);
		expect(unmultiplied[2]).toBeLessThan(30);

		// Effect-active layer goes through the offscreen composite and still obeys strict list order.
		await resetLayers(page, [
			shape('effect-base', '#ff0000'),
			shape('effect-top', '#00ff00', { effects: { hue: 180 } })
		]);
		const hueShifted = await pixelAt(page, 160, 120);
		expect(hueShifted[1]).toBeLessThan(120);
		expect(hueShifted[0] + hueShifted[2]).toBeGreaterThan(120);
		await setOrderIdAt(page, 'effect-top', -1);
		expectChannel(await pixelAt(page, 160, 120), { r: 'high', g: 'low', b: 'low' });
		await setOrderIdAt(page, 'effect-top', 1);
		expect((await pixelAt(page, 160, 120))[1]).toBeLessThan(120);

		// Video is an ordinary ordered layer: added last it covers the shape.
		await resetLayers(page, [
			shape('video-under', '#ff0000', {
				transform: { anchor: 'center', scale: 0.8 }
			}),
			{
				type: 'video',
				id: 'video-ripple',
				params: { ripple: 2, speed: 1, strength: 2 },
				paint: { gradient: '#00ff00', tint: '#0000ff' },
				transform: { anchor: 'fill' }
			}
		]);
		const videoTop = await pixelAt(page, 160, 120);
		expect(videoTop[0]).toBeLessThan(150);
		expect(videoTop[1] + videoTop[2]).toBeGreaterThan(40);
		await setOrderIdAt(page, 'video-ripple', -1);
		expectChannel(await pixelAt(page, 160, 120), { r: 'high', g: 'low', b: 'low' });
		expect(errors).toEqual([]);
	});

	test('multiple Video layers coexist, ignore legacy role and reorder by orderId', async ({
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
		await waitForOrderHarness(page);
		const video = (id: string, gradient: string) => ({
			type: 'video',
			id,
			role: 'backdrop',
			params: { ripple: 0, speed: 1, strength: 0, src: '' },
			paint: { gradient, tint: '#000000' },
			transform: { anchor: 'center', scale: 0.5 }
		});
		const shape = {
			type: 'shape',
			id: 'video-middle-shape',
			paint: { shape: 'rect', fill: '#0000ff' },
			transform: { anchor: 'center', scale: 0.5 }
		};
		await resetLayers(page, [video('video-a', '#ff0000'), shape, video('video-b', '#00ff00')]);
		// No implicit backdrop replacement: both role-tagged Videos remain alongside the shape.
		expect(await idsAt(page)).toEqual(['video-a', 'video-middle-shape', 'video-b']);
		expectChannel(await pixelAt(page, 160, 120), { r: 'low', g: 'high', b: 'low' });

		// Video moves above or below by orderId exactly like any other layer.
		await setOrderIdAt(page, 'video-b', -2);
		await setOrderIdAt(page, 'video-middle-shape', -1);
		expect(await idsAt(page)).toEqual(['video-b', 'video-middle-shape', 'video-a']);
		expectChannel(await pixelAt(page, 160, 120), { r: 'high', g: 'low', b: 'low' });
		await setOrderIdAt(page, 'video-a', -3);
		expect(await idsAt(page)).toEqual(['video-a', 'video-b', 'video-middle-shape']);
		expectChannel(await pixelAt(page, 160, 120), { r: 'low', g: 'low', b: 'high' });
		expect(errors).toEqual([]);
	});

	test('debug 3D toggling changes canvas output and restores flat pixels exactly', async ({
		page
	}) => {
		await page.goto(`${fixtureBase}/e2e/fixtures/order-harness.html`, {
			waitUntil: 'domcontentloaded'
		});
		await waitForOrderHarness(page);
		await resetLayers(page, [
			{
				type: 'shape',
				id: 'plain',
				paint: { shape: 'rect', fill: '#ff5d73' },
				transform: { anchor: 'center', scale: 0.55 }
			},
			{
				type: 'shape',
				id: 'effected',
				paint: { shape: 'rect', fill: '#4f8cff' },
				effects: { brightness: 0.15 },
				transform: { anchor: 'center', offset: { x: 0.18, y: 0 }, scale: 0.55 }
			}
		]);
		const snapshot = () =>
			page.evaluate(() => {
				const harness = (globalThis as { __kymoOrderHarness?: OrderHarness })
					.__kymoOrderHarness;
				if (!harness) throw new Error('Order harness is not ready.');
				return harness.snapshot();
			});
		const toggle3D = (enabled: boolean) =>
			page.evaluate((value) => {
				const harness = (globalThis as { __kymoOrderHarness?: OrderHarness })
					.__kymoOrderHarness;
				if (!harness) throw new Error('Order harness is not ready.');
				harness.setDebug3D(value);
			}, enabled);
		const debug3D = () =>
			page.evaluate(() => {
				const harness = (globalThis as { __kymoOrderHarness?: OrderHarness })
					.__kymoOrderHarness;
				if (!harness) throw new Error('Order harness is not ready.');
				return harness.debug3D();
			});
		const flat = await snapshot();
		expect(await debug3D()).toBe(false);
		await toggle3D(true);
		expect(await debug3D()).toBe(true);
		const threeD = await snapshot();
		expect(threeD).not.toEqual(flat);
		// 3D shifts/tilts the layers so a noticeable number of pixels change, not just a single edge.
		let changed = 0;
		for (let i = 0; i < flat.length; i += 1) {
			const a = flat[i] ?? [];
			const b = threeD[i] ?? [];
			if (a.some((value, channel) => value !== b[channel])) changed += 1;
		}
		expect(changed).toBeGreaterThan(500);
		await toggle3D(false);
		const restored = await snapshot();
		expect(restored).toEqual(flat);
	});

	test('debug panel layers button persists, hides outlines, restores on collapse/debug toggle/reload', async ({
		page
	}) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
		page.on('console', (message) => {
			if (message.type() === 'error') errors.push(`console: ${message.text()}`);
		});

		await page.goto(`${demoBase}/level/`, { waitUntil: 'domcontentloaded' });
		await expect(page.locator('canvas.kymo-canvas')).toBeVisible({ timeout: 45_000 });
		await page.evaluate((key) => localStorage.removeItem(key), STORAGE_KEY);
		await page.reload({ waitUntil: 'domcontentloaded' });
		await expect(page.locator('canvas.kymo-canvas')).toBeVisible({ timeout: 45_000 });
		const panel = page.getByTestId('kymo-debug-panel');
		await expect(panel).toBeVisible();
		const layersButton = panel.getByRole('button', { name: '3D layers view' });
		await expect(layersButton).toBeVisible();
		await expect(layersButton).toHaveClass(/kymo-debug-layers/);
		await expect(layersButton).toHaveAttribute('title', '3D layers view');
		await expect(layersButton).toHaveAttribute('aria-pressed', 'false');
		const overlay = page.locator('svg.kymo-outline-overlay');
		await expect(overlay).toBeVisible();
		await expect
			.poll(async () => panel.locator('[data-row-value="layerCount"]').textContent())
			.toBe('6');
		const sceneRoot = page.locator('.kymo-scene');
		await expect(sceneRoot).toHaveAttribute('data-debug-3d', 'false');

		// Toggle 3D on: pressed state, storage, outline hidden, canvas visibly separated.
		await layersButton.click();
		await expect(layersButton).toHaveAttribute('aria-pressed', 'true');
		expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBe('true');
		await expect(overlay).toHaveCount(0);
		await expect(sceneRoot).toHaveAttribute('data-debug-3d', 'true');

		// Collapse: button hidden, flat rendering restored, stored preference kept.
		await panel.getByText('Debug', { exact: true }).click();
		await expect(panel).toHaveAttribute('data-collapsed', 'true');
		await expect(layersButton).toHaveCount(0);
		expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBe('true');
		await expect(overlay).toBeVisible();
		await expect(sceneRoot).toHaveAttribute('data-debug-3d', 'false');

		// Expand: stored on preference re-enables the 3D view automatically.
		await panel.getByText('Debug', { exact: true }).click();
		await expect(panel).toHaveAttribute('data-collapsed', 'false');
		await expect(layersButton).toBeVisible();
		await expect(layersButton).toHaveAttribute('aria-pressed', 'true');
		await expect(overlay).toHaveCount(0);
		await expect(sceneRoot).toHaveAttribute('data-debug-3d', 'true');

		// Debug off unmounts the panel and disables 3D while keeping storage; re-enabling restores it.
		const debugToggle = page.getByTestId('debug-toggle');
		await debugToggle.click();
		await expect(panel).toHaveCount(0);
		await expect(overlay).toBeVisible();
		expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBe('true');
		await expect(sceneRoot).toHaveAttribute('data-debug-3d', 'false');
		await debugToggle.click();
		await expect(panel).toBeVisible();
		await expect(panel.getByRole('button', { name: '3D layers view' })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		await expect(overlay).toHaveCount(0);
		await expect(sceneRoot).toHaveAttribute('data-debug-3d', 'true');

		// Toggling off persists and restores flat pixels.
		await panel.getByRole('button', { name: '3D layers view' }).click();
		await expect(panel.getByRole('button', { name: '3D layers view' })).toHaveAttribute(
			'aria-pressed',
			'false'
		);
		expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBe('false');
		await expect(overlay).toBeVisible();
		await expect(sceneRoot).toHaveAttribute('data-debug-3d', 'false');

		// Reload keeps off; turning on then reloading restores on.
		await page.reload({ waitUntil: 'domcontentloaded' });
		await expect(page.locator('canvas.kymo-canvas')).toBeVisible({ timeout: 45_000 });
		const reloadedPanel = page.getByTestId('kymo-debug-panel');
		await expect(reloadedPanel).toBeVisible();
		const reloadedButton = reloadedPanel.getByRole('button', { name: '3D layers view' });
		await expect(reloadedButton).toHaveAttribute('aria-pressed', 'false');
		await expect(page.locator('svg.kymo-outline-overlay')).toBeVisible();
		await expect(page.locator('.kymo-scene')).toHaveAttribute('data-debug-3d', 'false');
		await reloadedButton.click();
		await expect(reloadedButton).toHaveAttribute('aria-pressed', 'true');
		expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBe('true');
		await page.reload({ waitUntil: 'domcontentloaded' });
		await expect(page.locator('canvas.kymo-canvas')).toBeVisible({ timeout: 45_000 });
		const restoredPanel = page.getByTestId('kymo-debug-panel');
		await expect(restoredPanel.getByRole('button', { name: '3D layers view' })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		await expect(page.locator('svg.kymo-outline-overlay')).toHaveCount(0);
		await expect(page.locator('.kymo-scene')).toHaveAttribute('data-debug-3d', 'true');

		// Demo order button reorders keyed shape components and stays error-free.
		const orderToggle = page.getByTestId('order-toggle');
		await expect(orderToggle).toBeVisible();
		const beforeLabel = await orderToggle.textContent();
		await orderToggle.click();
		await expect(orderToggle).not.toHaveText(beforeLabel ?? '');
		await expect(page.getByRole('alert')).toHaveCount(0);
		expect(errors).toEqual([]);
	});

	test('collapsed debug panel with stored 3D on stays flat until expanded', async ({ page }) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
		page.on('console', (message) => {
			if (message.type() === 'error') errors.push(`console: ${message.text()}`);
		});
		await page.goto(`${fixtureBase}/e2e/fixtures/debug-harness.html`, {
			waitUntil: 'domcontentloaded'
		});
		const waitHarness = () =>
			page.waitForFunction(
				() =>
					Boolean(
						(
							globalThis as {
								__kymoDebugHarness?: { scene?: { debug3D?: boolean } };
							}
						).__kymoDebugHarness?.scene
					),
				{ timeout: 10_000 }
			);
		await waitHarness();
		await page.evaluate((key) => localStorage.setItem(key, 'true'), STORAGE_KEY);
		await page.reload({ waitUntil: 'domcontentloaded' });
		await waitHarness();
		const panel = page.getByTestId('kymo-debug-panel');
		await expect(panel).toHaveAttribute('data-collapsed', 'true');
		await expect(panel.getByRole('button', { name: '3D layers view' })).toHaveCount(0);
		const snapshot = async () => {
			const result = await page.evaluate(() => {
				const harness = (
					globalThis as {
						__kymoDebugHarness?: {
							scene: {
								debug3D: boolean;
								stop(): void;
								frame(now?: number): void;
							};
						};
					}
				).__kymoDebugHarness;
				if (!harness) throw new Error('Debug harness is not ready.');
				harness.scene.stop();
				harness.scene.frame(1);
				const canvas = document.querySelector('canvas.kymo-canvas');
				if (!(canvas instanceof HTMLCanvasElement)) throw new Error('Missing canvas.');
				const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
				if (!gl) throw new Error('Missing WebGL context.');
				const pixels = new Uint8Array(canvas.width * canvas.height * 4);
				gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
				return { debug3D: harness.scene.debug3D, pixels: Array.from(pixels) };
			});
			return result;
		};
		const flat = await snapshot();
		expect(flat.debug3D).toBe(false);
		await expect(page.locator('svg.kymo-outline-overlay')).toBeVisible();

		await panel.getByText('Debug', { exact: true }).click();
		await expect(panel).toHaveAttribute('data-collapsed', 'false');
		const layersButton = panel.getByRole('button', { name: '3D layers view' });
		await expect(layersButton).toHaveAttribute('aria-pressed', 'true');
		const threeD = await snapshot();
		expect(threeD.debug3D).toBe(true);
		await expect(page.locator('svg.kymo-outline-overlay')).toHaveCount(0);
		let changed = 0;
		for (let i = 0; i < flat.pixels.length; i += 4) {
			if (
				flat.pixels[i] !== threeD.pixels[i] ||
				flat.pixels[i + 1] !== threeD.pixels[i + 1] ||
				flat.pixels[i + 2] !== threeD.pixels[i + 2]
			) {
				changed += 1;
			}
		}
		expect(changed).toBeGreaterThan(500);

		await panel.getByText('Debug', { exact: true }).click();
		await expect(panel).toHaveAttribute('data-collapsed', 'true');
		const collapsed = await snapshot();
		expect(collapsed.debug3D).toBe(false);
		expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBe('true');
		await expect(page.locator('svg.kymo-outline-overlay')).toBeVisible();
		expect(collapsed.pixels).toEqual(flat.pixels);
		expect(errors).toEqual([]);
	});

	test('Layer descriptor recompute updates config in place without re-registering or reordering', async ({
		page
	}) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
		page.on('console', (message) => {
			if (message.type() === 'error') errors.push(`console: ${message.text()}`);
		});
		await page.goto(`${fixtureBase}/e2e/fixtures/layer-lifecycle-harness.html`, {
			waitUntil: 'domcontentloaded'
		});
		await page.waitForFunction(
			() =>
				Boolean(
					(globalThis as { __kymoLayerHarness?: { scene?: unknown } }).__kymoLayerHarness
						?.scene
				),
			{ timeout: 10_000 }
		);
		const readState = () =>
			page.evaluate(() => {
				const harness = (
					globalThis as {
						__kymoLayerHarness?: {
							scene: {
								layerIds: string[];
								getOutlines(): Array<{
									layerId: string;
									thickness: number;
									color: string;
								}>;
							};
							calls: string[];
						};
					}
				).__kymoLayerHarness;
				if (!harness) throw new Error('Layer lifecycle harness is not ready.');
				return {
					ids: harness.scene.layerIds,
					calls: [...harness.calls],
					outlines: harness.scene.getOutlines()
				};
			});
		const initial = await readState();
		expect(initial.ids).toEqual(['layer-a', 'layer-b', 'layer-c']);
		const initialOutline = initial.outlines.find((entry) => entry.layerId === 'layer-a');
		expect(initialOutline).toMatchObject({ thickness: 2 });

		await page.getByTestId('update-layer-a').click();
		await expect
			.poll(async () =>
				(await readState()).outlines.find((entry) => entry.layerId === 'layer-a')
			)
			.toMatchObject({ thickness: 6, color: 'rgba(255, 0, 0, 1.000)' });
		let state = await readState();
		expect(state.ids).toEqual(['layer-a', 'layer-b', 'layer-c']);
		expect(state.calls).toEqual(initial.calls);

		await page.getByTestId('update-layer-b').click();
		await page.getByTestId('update-layer-c').click();
		state = await readState();
		expect(state.ids).toEqual(['layer-a', 'layer-b', 'layer-c']);
		expect(state.calls).toEqual(initial.calls);
		expect(errors).toEqual([]);
	});
});
