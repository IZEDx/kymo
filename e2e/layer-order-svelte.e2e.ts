import { expect, test, type Page } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Component } from 'svelte';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { createServer, type ViteDevServer } from 'vite';

type Harness = {
	calls(): string[];
	clearCalls(): void;
	ids(key?: 'main' | 'second' | 'nested' | 'video'): string[];
	pixel(
		key: 'main' | 'second' | 'nested' | 'video',
		x: number,
		y: number
	): [number, number, number, number];
	reorder(ids: string[]): void;
	setItemOrder(id: string, orderId: number | undefined): void;
	setItemFill(id: string, fill: string): void;
	addItem(id: string, fill: string, orderId?: number): void;
	removeItem(id: string): void;
	setConditional(show: boolean): void;
	setSwapType(type: 'shape' | 'level'): void;
	setOverride(orderId: number | undefined): void;
	reorderSecond(ids: string[]): void;
	reorderVideo(ids: string[]): void;
};

type SvelteServerModule = typeof import('svelte/server');
type SsrFixture = { default: Component };

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
let viteServer: ViteDevServer;
let fixtureBase = '';
let cacheDir = '';

async function waitForHarness(page: Page): Promise<void> {
	await page.waitForFunction(
		() => {
			const harness = (
				globalThis as {
					__kymoLayerOrderHarness?: { ids(key?: string): string[] };
				}
			).__kymoLayerOrderHarness;
			return Boolean(
				harness && harness.ids('main').length > 0 && harness.ids('video').length > 0
			);
		},
		{ timeout: 15_000 }
	);
}

async function idsAt(page: Page, key: 'main' | 'second' | 'nested' | 'video'): Promise<string[]> {
	return page.evaluate((sceneKey) => {
		const harness = (globalThis as { __kymoLayerOrderHarness?: Harness })
			.__kymoLayerOrderHarness;
		if (!harness) throw new Error('Layer order harness is not ready.');
		return harness.ids(sceneKey);
	}, key);
}

const MAIN_ORDER = [
	'item-a',
	'item-b',
	'item-c',
	'conditional',
	'swap',
	'override',
	'main-nested-one',
	'main-nested-two',
	'snippet'
];

function expectChannel(
	pixel: [number, number, number, number],
	expected: { r?: 'high' | 'low'; g?: 'high' | 'low'; b?: 'high' | 'low' }
): void {
	for (const [index, role] of [
		[0, expected.r],
		[1, expected.g],
		[2, expected.b]
	] as const) {
		if (role === 'high') expect(pixel[index]).toBeGreaterThan(120);
		if (role === 'low') expect(pixel[index]).toBeLessThan(90);
	}
}

test.describe.configure({ mode: 'serial' });

test.describe('Svelte component-position layer ordering', () => {
	test.beforeAll(async () => {
		cacheDir = mkdtempSync(join(tmpdir(), 'kymo-e2e-layer-order-'));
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
			throw new Error('The layer order harness Vite server did not expose a TCP port.');
		}
		fixtureBase = `http://127.0.0.1:${address.port}`;
	});

	test.afterAll(async () => {
		await viteServer?.close();
		if (cacheDir) rmSync(cacheDir, { recursive: true, force: true });
	});

	test('derives order from hidden inert anchors, isolates multiple/nested scenes and renders Video by position', async ({
		page
	}) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
		page.on('console', (message) => {
			if (message.type() === 'error') errors.push(`console: ${message.text()}`);
		});
		await page.goto(`${fixtureBase}/e2e/fixtures/layer-order-harness.html`, {
			waitUntil: 'domcontentloaded'
		});
		await waitForHarness(page);
		await expect.poll(() => idsAt(page, 'main')).toEqual(MAIN_ORDER);
		expect(await idsAt(page, 'second')).toEqual(['second-a', 'second-b']);
		expect(await idsAt(page, 'nested')).toEqual(['nested-a', 'nested-b']);
		expect(await idsAt(page, 'video')).toEqual(['video-one', 'video-shape', 'video-two']);

		// Anchors are one hidden, aria-hidden span per mounted Layer with no layout/pointer/a11y footprint.
		const anchorSurface = await page.evaluate(() => {
			const anchors = [...document.querySelectorAll<HTMLElement>('.kymo-layer-anchor')];
			const mainRoot = document.querySelector('.kymo-scene');
			const centerTarget =
				mainRoot instanceof HTMLElement
					? (() => {
							const rect = mainRoot.getBoundingClientRect();
							const target = document.elementFromPoint(
								rect.left + rect.width / 2,
								rect.top + rect.height / 2
							);
							return target?.tagName ?? null;
						})()
					: null;
			return {
				count: anchors.length,
				allHidden: anchors.every((anchor) => anchor.hidden),
				allAriaHidden: anchors.every(
					(anchor) => anchor.getAttribute('aria-hidden') === 'true'
				),
				allZeroSize: anchors.every((anchor) => {
					const rect = anchor.getBoundingClientRect();
					return rect.width === 0 && rect.height === 0;
				}),
				allDisplayNone: anchors.every(
					(anchor) => getComputedStyle(anchor).display === 'none'
				),
				allSpan: anchors.every((anchor) => anchor.tagName === 'SPAN'),
				allClass: anchors.every((anchor) => anchor.classList.contains('kymo-layer-anchor')),
				centerTarget
			};
		});
		expect(anchorSurface).toEqual({
			count: 9 + 2 + 2 + 3,
			allHidden: true,
			allAriaHidden: true,
			allZeroSize: true,
			allDisplayNone: true,
			allSpan: true,
			allClass: true,
			centerTarget: 'CANVAS'
		});

		// Component order drives rendered pixels: the last overlapping item (blue) is on top in main, second-b on top
		// in the second scene, and the last Video (green) is on top in the video scene with both Videos still present.
		const readPixel = (key: 'main' | 'second' | 'video') =>
			page.evaluate((sceneKey) => {
				const harness = (globalThis as { __kymoLayerOrderHarness?: Harness })
					.__kymoLayerOrderHarness;
				if (!harness) throw new Error('Layer order harness is not ready.');
				return harness.pixel(sceneKey, 160, 120);
			}, key);
		expectChannel(await readPixel('main'), { r: 'low', g: 'low', b: 'high' });
		expectChannel(await readPixel('second'), { r: 'high', g: 'low', b: 'high' });
		expectChannel(await readPixel('video'), { r: 'low', g: 'high', b: 'low' });
		expect(errors).toEqual([]);
	});

	test('keyed reorder, conditional/add/remove, same-id type swap and orderId overrides avoid remounts', async ({
		page
	}) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
		page.on('console', (message) => {
			if (message.type() === 'error') errors.push(`console: ${message.text()}`);
		});
		await page.goto(`${fixtureBase}/e2e/fixtures/layer-order-harness.html`, {
			waitUntil: 'domcontentloaded'
		});
		await waitForHarness(page);
		await expect.poll(() => idsAt(page, 'main')).toEqual(MAIN_ORDER);
		await page.evaluate(() => {
			(
				globalThis as { __kymoLayerOrderHarness?: Harness }
			).__kymoLayerOrderHarness?.clearCalls();
		});

		// Keyed reorder moves anchors in the DOM; no add/remove or remount occurs.
		await page.evaluate(() => {
			const harness = (globalThis as { __kymoLayerOrderHarness?: Harness })
				.__kymoLayerOrderHarness;
			harness?.reorder(['item-c', 'item-a', 'item-b']);
		});
		await expect
			.poll(() => idsAt(page, 'main'))
			.toEqual([
				'item-c',
				'item-a',
				'item-b',
				'conditional',
				'swap',
				'override',
				'main-nested-one',
				'main-nested-two',
				'snippet'
			]);
		expect(
			await page.evaluate(() =>
				(
					globalThis as { __kymoLayerOrderHarness?: Harness }
				).__kymoLayerOrderHarness?.calls()
			)
		).toEqual([]);
		expectChannel(
			await page.evaluate(
				() =>
					(
						globalThis as { __kymoLayerOrderHarness?: Harness }
					).__kymoLayerOrderHarness?.pixel('main', 160, 120) as [
						number,
						number,
						number,
						number
					]
			),
			{ r: 'low', g: 'high', b: 'low' }
		);

		// Config updates after reorder stay in place (no re-registration).
		await page.evaluate(() => {
			(
				globalThis as { __kymoLayerOrderHarness?: Harness }
			).__kymoLayerOrderHarness?.setItemFill('item-b', '#ffff00');
		});
		await expect
			.poll(() =>
				page.evaluate(() => {
					const pixel = (
						globalThis as { __kymoLayerOrderHarness?: Harness }
					).__kymoLayerOrderHarness?.pixel('main', 160, 120);
					return pixel ? [pixel[0] > 120, pixel[1] > 120, pixel[2] < 90] : [];
				})
			)
			.toEqual([true, true, true]);
		expect(
			await page.evaluate(() =>
				(
					globalThis as { __kymoLayerOrderHarness?: Harness }
				).__kymoLayerOrderHarness?.calls()
			)
		).toEqual([]);

		// orderId prop overrides position reactively and restores position when removed.
		await page.evaluate(() => {
			(
				globalThis as { __kymoLayerOrderHarness?: Harness }
			).__kymoLayerOrderHarness?.setOverride(-5);
		});
		await expect
			.poll(() => idsAt(page, 'main'))
			.toEqual([
				'override',
				'item-c',
				'item-a',
				'item-b',
				'conditional',
				'swap',
				'main-nested-one',
				'main-nested-two',
				'snippet'
			]);
		await page.evaluate(() => {
			(
				globalThis as { __kymoLayerOrderHarness?: Harness }
			).__kymoLayerOrderHarness?.setOverride(undefined);
		});
		await expect
			.poll(() => idsAt(page, 'main'))
			.toEqual([
				'item-c',
				'item-a',
				'item-b',
				'conditional',
				'swap',
				'override',
				'main-nested-one',
				'main-nested-two',
				'snippet'
			]);
		// Per-item orderId prop overrides the position-derived index; mixed ownership sorts by effective orderId.
		await page.evaluate(() => {
			const harness = (globalThis as { __kymoLayerOrderHarness?: Harness })
				.__kymoLayerOrderHarness;
			harness?.setItemOrder('item-b', -10);
			harness?.setOverride(-5);
		});
		await expect
			.poll(() => idsAt(page, 'main'))
			.toEqual([
				'item-b',
				'override',
				'item-c',
				'item-a',
				'conditional',
				'swap',
				'main-nested-one',
				'main-nested-two',
				'snippet'
			]);
		await page.evaluate(() => {
			const harness = (globalThis as { __kymoLayerOrderHarness?: Harness })
				.__kymoLayerOrderHarness;
			harness?.setItemOrder('item-b', undefined);
			harness?.setOverride(undefined);
		});
		await expect
			.poll(() => idsAt(page, 'main'))
			.toEqual([
				'item-c',
				'item-a',
				'item-b',
				'conditional',
				'swap',
				'override',
				'main-nested-one',
				'main-nested-two',
				'snippet'
			]);
		expect(
			await page.evaluate(() =>
				(
					globalThis as { __kymoLayerOrderHarness?: Harness }
				).__kymoLayerOrderHarness?.calls()
			)
		).toEqual([]);

		// Conditional/unmount removes only that layer and shifts remaining position indices contiguously.
		await page.evaluate(() => {
			(
				globalThis as { __kymoLayerOrderHarness?: Harness }
			).__kymoLayerOrderHarness?.setConditional(false);
		});
		await expect
			.poll(() => idsAt(page, 'main'))
			.toEqual([
				'item-c',
				'item-a',
				'item-b',
				'swap',
				'override',
				'main-nested-one',
				'main-nested-two',
				'snippet'
			]);
		expect(
			await page.evaluate(() =>
				(
					globalThis as { __kymoLayerOrderHarness?: Harness }
				).__kymoLayerOrderHarness?.calls()
			)
		).toEqual(['main:remove:conditional']);
		await page.evaluate(() => {
			(
				globalThis as { __kymoLayerOrderHarness?: Harness }
			).__kymoLayerOrderHarness?.clearCalls();
			(
				globalThis as { __kymoLayerOrderHarness?: Harness }
			).__kymoLayerOrderHarness?.setConditional(true);
		});
		await expect
			.poll(() => idsAt(page, 'main'))
			.toEqual([
				'item-c',
				'item-a',
				'item-b',
				'conditional',
				'swap',
				'override',
				'main-nested-one',
				'main-nested-two',
				'snippet'
			]);

		// Add/remove of a keyed list entry inserts/removes only that layer.
		await page.evaluate(() => {
			const harness = (globalThis as { __kymoLayerOrderHarness?: Harness })
				.__kymoLayerOrderHarness;
			harness?.clearCalls();
			harness?.addItem('item-d', '#00ffff');
		});
		await expect
			.poll(() => idsAt(page, 'main'))
			.toEqual([
				'item-c',
				'item-a',
				'item-b',
				'item-d',
				'conditional',
				'swap',
				'override',
				'main-nested-one',
				'main-nested-two',
				'snippet'
			]);
		await page.evaluate(() => {
			const harness = (globalThis as { __kymoLayerOrderHarness?: Harness })
				.__kymoLayerOrderHarness;
			harness?.clearCalls();
			harness?.removeItem('item-d');
		});
		await expect
			.poll(() => idsAt(page, 'main'))
			.toEqual([
				'item-c',
				'item-a',
				'item-b',
				'conditional',
				'swap',
				'override',
				'main-nested-one',
				'main-nested-two',
				'snippet'
			]);

		// Same-id type swap tears down/re-adds only the swapped layer, preserving its document position/orderId.
		await page.evaluate(() => {
			const harness = (globalThis as { __kymoLayerOrderHarness?: Harness })
				.__kymoLayerOrderHarness;
			harness?.clearCalls();
			harness?.setSwapType('level');
		});
		await expect
			.poll(() => idsAt(page, 'main'))
			.toEqual([
				'item-c',
				'item-a',
				'item-b',
				'conditional',
				'swap',
				'override',
				'main-nested-one',
				'main-nested-two',
				'snippet'
			]);
		await expect
			.poll(() =>
				page.evaluate(() =>
					(
						globalThis as { __kymoLayerOrderHarness?: Harness }
					).__kymoLayerOrderHarness?.calls()
				)
			)
			.toEqual(['main:remove:swap', 'main:add:swap:4']);
		expect(
			await page.evaluate(() => document.querySelectorAll('.kymo-layer-anchor').length)
		).toBe(16);
		expect(errors).toEqual([]);
	});

	test('second scene and Video layers reorder independently by component position', async ({
		page
	}) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
		page.on('console', (message) => {
			if (message.type() === 'error') errors.push(`console: ${message.text()}`);
		});
		await page.goto(`${fixtureBase}/e2e/fixtures/layer-order-harness.html`, {
			waitUntil: 'domcontentloaded'
		});
		await waitForHarness(page);
		await expect.poll(() => idsAt(page, 'second')).toEqual(['second-a', 'second-b']);
		await expect
			.poll(() => idsAt(page, 'video'))
			.toEqual(['video-one', 'video-shape', 'video-two']);
		await page.evaluate(() => {
			(
				globalThis as { __kymoLayerOrderHarness?: Harness }
			).__kymoLayerOrderHarness?.clearCalls();
			(
				globalThis as { __kymoLayerOrderHarness?: Harness }
			).__kymoLayerOrderHarness?.reorderSecond(['second-b', 'second-a']);
		});
		await expect.poll(() => idsAt(page, 'second')).toEqual(['second-b', 'second-a']);
		// Main scene order is isolated from the second scene's reorder.
		await expect.poll(() => idsAt(page, 'main')).toEqual(MAIN_ORDER);

		// Video can move anywhere in component order; multiple Videos coexist (no implicit removal).
		for (const order of [
			['video-one', 'video-two', 'video-shape'],
			['video-shape', 'video-two', 'video-one'],
			['video-two', 'video-shape', 'video-one']
		]) {
			await page.evaluate((next) => {
				(
					globalThis as { __kymoLayerOrderHarness?: Harness }
				).__kymoLayerOrderHarness?.reorderVideo(next);
			}, order);
			await expect.poll(() => idsAt(page, 'video')).toEqual(order);
		}
		// Top is video-one (red) after the last reorder; shape and video-two still exist.
		expectChannel(
			await page.evaluate(
				() =>
					(
						globalThis as { __kymoLayerOrderHarness?: Harness }
					).__kymoLayerOrderHarness?.pixel('video', 160, 120) as [
						number,
						number,
						number,
						number
					]
			),
			{ r: 'high', g: 'low', b: 'low' }
		);
		const videoReorderCalls = await page.evaluate(() =>
			(globalThis as { __kymoLayerOrderHarness?: Harness }).__kymoLayerOrderHarness?.calls()
		);
		expect(videoReorderCalls?.filter((call) => call.startsWith('video:'))).toEqual([]);
		expect(errors).toEqual([]);
	});

	test('server rendering emits inert hidden anchors for layers', async () => {
		const svelteServer = (await viteServer.ssrLoadModule(
			'svelte/server'
		)) as SvelteServerModule;
		const fixture = (await viteServer.ssrLoadModule(
			'/e2e/fixtures/LayerOrderSsr.svelte'
		)) as SsrFixture;
		const result = await svelteServer.render(fixture.default);
		const markup = result.body.replace(/<!--[\s\S]*?-->/g, '');
		const anchors = [...markup.matchAll(/<span\b[^>]*class="kymo-layer-anchor"[^>]*>/g)].map(
			(match) => match[0]
		);
		expect(anchors).toHaveLength(2);
		for (const anchor of anchors) {
			expect(anchor).toContain('hidden');
			expect(anchor).toContain('aria-hidden="true"');
		}
		expect(markup).not.toContain('kymo-outline-overlay');
		expect(result.head).toBe('');
	});
});
