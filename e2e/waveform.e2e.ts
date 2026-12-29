import { expect, test, type Page } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Component } from 'svelte';
import type { WaveformBufferedMode } from '../src/lib/svelte/types.js';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { createServer, type ViteDevServer } from 'vite';

type HarnessApi = {
	seeks(): number[];
	setPosition(value: number): void;
	setDuration(value: number): void;
	setBuffered(value: number): void;
	setPeaks(value: readonly number[] | null): void;
	setDisabled(value: boolean): void;
	setBufferedMode(value: WaveformBufferedMode | undefined): void;
	setGradientPaint(value: boolean): void;
};

type SvelteServerModule = typeof import('svelte/server');
type SsrFixture = {
	default: Component<{
		empty?: boolean;
		gradientPaint?: boolean;
		bufferedMode?: WaveformBufferedMode;
	}>;
};

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
let viteServer: ViteDevServer;
let baseUrl = '';
let cacheDir = '';

function collectErrors(page: Page): string[] {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
	page.on('console', (message) => {
		if (message.type() === 'error') errors.push(`console: ${message.text()}`);
	});
	return errors;
}

async function callHarness(
	page: Page,
	method: keyof HarnessApi,
	value?: number | boolean | readonly number[] | null | string
): Promise<void> {
	await page.evaluate(
		({ method, value }) => {
			const registry = globalThis as { __kymoWaveformHarness?: HarnessApi };
			const harness = registry.__kymoWaveformHarness;
			if (!harness) throw new Error('Waveform harness is not ready.');
			if (method === 'seeks') return;
			(harness[method] as (argument?: unknown) => void)(value);
		},
		{ method, value }
	);
}

async function readSeeks(page: Page): Promise<number[]> {
	return page.evaluate(() => {
		const registry = globalThis as { __kymoWaveformHarness?: HarnessApi };
		return registry.__kymoWaveformHarness?.seeks() ?? [];
	});
}

async function openHarness(page: Page): Promise<void> {
	await page.goto(`${baseUrl}/e2e/fixtures/waveform-harness.html`, {
		waitUntil: 'domcontentloaded'
	});
	await page.getByRole('slider', { name: 'Test waveform' }).waitFor({ state: 'visible' });
}

test.describe('WaveformSeeker component harness', () => {
	test.beforeAll(async () => {
		cacheDir = mkdtempSync(join(tmpdir(), 'kymo-e2e-vite-'));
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
			throw new Error('The waveform harness Vite server did not expose a TCP port.');
		}
		baseUrl = `http://127.0.0.1:${address.port}`;
	});

	test.afterAll(async () => {
		await viteServer?.close();
		if (cacheDir) rmSync(cacheDir, { recursive: true, force: true });
	});

	test('renders an accessible slider with waveform, progress, default buffered waveform tier and fallback states', async ({
		page
	}) => {
		const errors = collectErrors(page);
		await openHarness(page);
		const slider = page.getByRole('slider', { name: 'Test waveform' });

		await expect(slider).toHaveAttribute('tabindex', '0');
		await expect(slider).toHaveAttribute('aria-valuemin', '0');
		await expect(slider).toHaveAttribute('aria-valuemax', '120');
		await expect(slider).toHaveAttribute('aria-valuenow', '30');
		await expect(slider).toHaveAttribute('aria-valuetext', '0:30 of 2:00');
		await expect(slider).not.toHaveAttribute('aria-disabled', 'true');
		await expect(page.locator('.kymo-waveform-muted path')).toHaveCount(1);
		await expect(page.locator('.kymo-waveform-played path')).toHaveCount(1);
		await expect(page.locator('.kymo-waveform-played clipPath rect')).toHaveAttribute(
			'width',
			'25'
		);
		// Default mode is waveform: no line/region, buffered-only waveforms between played and buffered.
		await expect(page.locator('.kymo-waveform-buffer-line')).toHaveCount(0);
		await expect(page.locator('.kymo-waveform-buffered-region')).toHaveCount(0);
		const bufferedWave = page.locator('.kymo-waveform-buffered-wave');
		await expect(bufferedWave).toHaveCount(1);
		await expect(bufferedWave.locator('path')).toHaveCount(1);
		await expect(bufferedWave.locator('clipPath rect')).toHaveAttribute('x', '25');
		await expect(bufferedWave.locator('clipPath rect')).toHaveAttribute('width', '25');
		const borderWidths = await page.locator('.kymo-waveform-seeker').evaluate((root) => {
			const track = root.querySelector('.kymo-waveform-track');
			const bufferedPath = root.querySelector('.kymo-waveform-buffered-wave path');
			return [
				getComputedStyle(root).borderBottomWidth,
				track ? getComputedStyle(track).borderBottomWidth : 'missing',
				bufferedPath ? getComputedStyle(bufferedPath).borderBottomWidth : 'missing'
			];
		});
		expect(borderWidths).toEqual(['0px', '0px', '0px']);
		await expect(page.locator('.kymo-waveform-times')).toContainText('0:30');
		await expect(page.locator('.kymo-waveform-times')).toContainText('2:00');

		await callHarness(page, 'setPosition', 90);
		await expect(slider).toHaveAttribute('aria-valuenow', '90');
		await expect(slider).toHaveAttribute('aria-valuetext', '1:30 of 2:00');
		await expect(page.locator('.kymo-waveform-played clipPath rect')).toHaveAttribute(
			'width',
			'75'
		);
		await expect(bufferedWave).toHaveCount(0);

		await callHarness(page, 'setBuffered', 30);
		await expect(bufferedWave).toHaveCount(0);
		await callHarness(page, 'setBuffered', 120);
		await expect(bufferedWave).toHaveCount(1);
		await expect(bufferedWave.locator('clipPath rect')).toHaveAttribute('x', '75');
		await expect(bufferedWave.locator('clipPath rect')).toHaveAttribute('width', '25');

		await callHarness(page, 'setPeaks', null);
		await expect(page.locator('.kymo-waveform-muted')).toHaveCount(0);
		await expect(page.locator('.kymo-waveform-bar')).toBeVisible();
		const barBuffered = page.locator('.kymo-waveform-bar-buffered');
		await expect(barBuffered).toHaveCount(1);
		await expect(barBuffered).toHaveClass(/kymo-waveform-bar-buffered-wave/);
		await expect(barBuffered).toHaveAttribute('style', /width:\s*100%/);
		await expect(page.locator('.kymo-waveform-buffer-line')).toHaveCount(0);
		await expect(page.locator('.kymo-waveform-bar-played')).toHaveAttribute(
			'style',
			/width:\s*75%/
		);

		await callHarness(page, 'setDuration', 0);
		await expect(slider).toHaveAttribute('aria-disabled', 'true');
		await expect(slider).toHaveAttribute('tabindex', '-1');
		await expect(slider).toHaveAttribute('aria-valuetext', '0:00 of 0:00');
		expect(errors).toEqual([]);
	});

	test('supports pointer click, drag, hover time and keyboard seeking', async ({ page }) => {
		const errors = collectErrors(page);
		await openHarness(page);
		const slider = page.getByRole('slider', { name: 'Test waveform' });
		const box = await slider.boundingBox();
		expect(box).not.toBeNull();
		if (!box) return;

		await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
		let seeks = await readSeeks(page);
		expect(seeks.at(-1)).toBeCloseTo(60, 1);
		await expect(slider).toHaveAttribute('aria-valuenow', '60');

		await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.5);
		await expect(page.locator('.kymo-waveform-hover-time')).toHaveText('0:30');
		await page.mouse.down();
		await page.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.5, { steps: 6 });
		await expect(page.locator('.kymo-waveform-hover-time')).toHaveText('1:30');
		await page.mouse.up();
		seeks = await readSeeks(page);
		expect(seeks.at(-1)).toBeCloseTo(90, 1);
		await expect(slider).toHaveAttribute('aria-valuenow', '90');

		await slider.focus();
		await page.keyboard.press('Home');
		expect((await readSeeks(page)).at(-1)).toBe(0);
		await expect(slider).toHaveAttribute('aria-valuenow', '0');

		await page.keyboard.press('ArrowRight');
		expect((await readSeeks(page)).at(-1)).toBe(5);
		await page.keyboard.press('End');
		expect((await readSeeks(page)).at(-1)).toBe(120);
		await expect(slider).toHaveAttribute('aria-valuenow', '120');

		await page.keyboard.press('Home');
		await page.keyboard.press('PageUp');
		expect((await readSeeks(page)).at(-1)).toBe(30);
		await page.mouse.move(box.x, box.y + box.height + 30);
		await expect(page.locator('.kymo-waveform-hover-time')).toHaveCount(0);
		expect(errors).toEqual([]);
	});

	test('renders gradient paint in SVG waveform and fallback bar regions', async ({ page }) => {
		const errors = collectErrors(page);
		await openHarness(page);
		const slider = page.getByRole('slider', { name: 'Test waveform' });
		await expect(slider).toBeVisible();
		await expect(page.locator('.kymo-waveform-muted linearGradient')).toHaveCount(0);
		await expect(page.locator('.kymo-waveform-played linearGradient')).toHaveCount(0);
		await expect(page.locator('.kymo-waveform-buffered-wave linearGradient')).toHaveCount(0);

		await callHarness(page, 'setGradientPaint', true);
		const waveGradient = page.locator('.kymo-waveform-muted linearGradient');
		const playedGradient = page.locator('.kymo-waveform-played linearGradient');
		await expect(waveGradient).toHaveCount(1);
		await expect(playedGradient).toHaveCount(1);
		expect(await waveGradient.locator('stop').count()).toBeGreaterThan(2);
		expect(await playedGradient.locator('stop').count()).toBeGreaterThan(2);
		const waveGradientId = await waveGradient.getAttribute('id');
		const playedGradientId = await playedGradient.getAttribute('id');
		expect(waveGradientId).toBeTruthy();
		expect(playedGradientId).toBeTruthy();
		expect(waveGradientId).not.toBe(playedGradientId);
		await expect(page.locator('.kymo-waveform-muted path')).toHaveAttribute(
			'style',
			new RegExp(`fill:\\s*url\\(["']?#${waveGradientId}["']?\\)`)
		);
		await expect(page.locator('.kymo-waveform-played path')).toHaveAttribute(
			'style',
			new RegExp(`fill:\\s*url\\(["']?#${playedGradientId}["']?\\)`)
		);
		await expect(waveGradient).toHaveAttribute('gradientUnits', 'userSpaceOnUse');
		await expect(waveGradient).toHaveAttribute('x2', '100');
		// The default waveform mode already renders the buffered gradient tier.
		const bufferedGradient = page.locator('.kymo-waveform-buffered-wave linearGradient');
		await expect(bufferedGradient).toHaveCount(1);
		expect(await bufferedGradient.locator('stop').count()).toBeGreaterThan(2);

		await callHarness(page, 'setBufferedMode', 'line');
		const linePaint = await page.locator('.kymo-waveform-buffer-line').evaluate((node) => {
			const style = getComputedStyle(node);
			return { image: style.backgroundImage };
		});
		expect(linePaint.image).toMatch(/^linear-gradient\(90deg,/);

		await callHarness(page, 'setBufferedMode', 'region');
		const regionPaint = await page
			.locator('.kymo-waveform-buffered-region')
			.evaluate((node) => {
				const style = getComputedStyle(node);
				return {
					image: style.backgroundImage,
					size: style.backgroundSize,
					repeat: style.backgroundRepeat
				};
			});
		expect(regionPaint.image).toMatch(/^linear-gradient\(90deg,/);
		expect(regionPaint.size).toBe('200% 100%');
		expect(regionPaint.repeat).toBe('no-repeat');

		await callHarness(page, 'setBufferedMode', 'waveform');
		await expect(page.locator('.kymo-waveform-buffered-region')).toHaveCount(0);
		await expect(bufferedGradient).toHaveCount(1);
		expect(await bufferedGradient.locator('stop').count()).toBeGreaterThan(2);
		const bufferedGradientId = await bufferedGradient.getAttribute('id');
		expect(bufferedGradientId).toBeTruthy();
		expect(bufferedGradientId).not.toBe(waveGradientId);
		await expect(page.locator('.kymo-waveform-buffered-wave path')).toHaveAttribute(
			'style',
			new RegExp(`fill:\\s*url\\(["']?#${bufferedGradientId}["']?\\)`)
		);

		await callHarness(page, 'setBufferedMode', 'region');
		await callHarness(page, 'setPeaks', null);
		const readBackground = (selector: string) =>
			page.locator(selector).evaluate((node) => {
				const style = getComputedStyle(node);
				return { image: style.backgroundImage, size: style.backgroundSize };
			});
		expect((await readBackground('.kymo-waveform-bar')).image).toMatch(
			/^linear-gradient\(90deg,/
		);
		expect(await readBackground('.kymo-waveform-bar-buffered')).toEqual({
			image: expect.stringMatching(/^linear-gradient\(90deg,/),
			size: '200% 100%'
		});
		await expect(page.locator('.kymo-waveform-buffer-line')).toHaveCount(0);
		await expect(page.locator('.kymo-waveform-bar-buffered-wave')).toHaveCount(0);
		expect(await readBackground('.kymo-waveform-bar-played')).toEqual({
			image: expect.stringMatching(/^linear-gradient\(90deg,/),
			size: '400% 100%'
		});

		await callHarness(page, 'setGradientPaint', false);
		await expect(page.locator('.kymo-waveform-bar')).not.toHaveAttribute(
			'style',
			/linear-gradient/
		);
		expect(errors).toEqual([]);
	});

	test('renders four buffered modes distinctly and waveform mode avoids a full-height band', async ({
		page
	}) => {
		const errors = collectErrors(page);
		await openHarness(page);
		const slider = page.getByRole('slider', { name: 'Test waveform' });
		const trackBox = await slider.boundingBox();
		expect(trackBox).not.toBeNull();
		if (!trackBox) return;

		// Default mode is waveform: no line/region, three SVG tiers, buffered-only clip between played and buffered.
		await expect(page.locator('.kymo-waveform-buffer-line')).toHaveCount(0);
		await expect(page.locator('.kymo-waveform-buffered-region')).toHaveCount(0);
		await expect(page.locator('.kymo-waveform-buffered-wave')).toHaveCount(1);
		await expect(page.locator('.kymo-waveform-svg')).toHaveCount(3);
		await expect(page.locator('.kymo-waveform-buffered-wave clipPath rect')).toHaveAttribute(
			'x',
			'25'
		);
		await expect(page.locator('.kymo-waveform-buffered-wave clipPath rect')).toHaveAttribute(
			'width',
			'25'
		);
		await expect(page.locator('.kymo-waveform-played clipPath rect')).toHaveAttribute(
			'width',
			'25'
		);
		// No full-height painted block/rect: only clip definitions contain rects.
		expect(
			await page.locator('.kymo-waveform-track').evaluate((track) => {
				const rects = [...track.querySelectorAll('rect')];
				return rects.filter((rect) => !rect.closest('defs')).length;
			})
		).toBe(0);
		const fills = await page.locator('.kymo-waveform-track').evaluate((track) => {
			const read = (selector: string) => {
				const path = track.querySelector(`${selector} path`);
				if (!path) return null;
				const style = getComputedStyle(path);
				return { fill: style.fill, fillOpacity: style.fillOpacity };
			};
			const sample = (fill: string, opacity: string) => {
				const canvas = document.createElement('canvas');
				canvas.width = 1;
				canvas.height = 1;
				const context = canvas.getContext('2d');
				if (!context) return null;
				context.clearRect(0, 0, 1, 1);
				context.fillStyle = fill;
				context.fillRect(0, 0, 1, 1);
				const [red = 0, green = 0, blue = 0, alpha = 0] = context.getImageData(
					0,
					0,
					1,
					1
				).data;
				const coverage = (alpha / 255) * Number(opacity);
				const blend = (channel: number, background: number) =>
					channel * coverage + background * (1 - coverage);
				return {
					luminance:
						0.2126 * blend(red, 7) +
						0.7152 * blend(green, 7) +
						0.0722 * blend(blue, 13),
					alpha
				};
			};
			const readPaint = (selector: string) => {
				const value = read(selector);
				if (!value) return null;
				return { ...value, ...sample(value.fill, value.fillOpacity) };
			};
			return {
				muted: readPaint('.kymo-waveform-muted'),
				buffered: readPaint('.kymo-waveform-buffered-wave'),
				played: readPaint('.kymo-waveform-played')
			};
		});
		expect(fills.muted?.fill).toBeTruthy();
		expect(fills.buffered?.fill).toBeTruthy();
		expect(fills.buffered?.fill).not.toBe('none');
		expect(fills.buffered?.fill).not.toBe(fills.muted?.fill);
		expect(fills.played?.fill).toBeTruthy();
		expect(fills.played?.fill).not.toBe(fills.muted?.fill);
		// Buffered stays only slightly brighter than muted, still clearly distinct and dimmer than played.
		expect(fills.buffered?.alpha ?? 0).toBeGreaterThan(fills.muted?.alpha ?? 0);
		expect(fills.buffered?.alpha ?? 255).toBeLessThan(166);
		expect(fills.buffered?.luminance ?? 0).toBeGreaterThan(fills.muted?.luminance ?? 0);
		expect(fills.buffered?.luminance ?? 255).toBeLessThan(fills.played?.luminance ?? 255);

		await callHarness(page, 'setBufferedMode', 'none');
		await expect(page.locator('.kymo-waveform-buffer-line')).toHaveCount(0);
		await expect(page.locator('.kymo-waveform-buffered-region')).toHaveCount(0);
		await expect(page.locator('.kymo-waveform-buffered-wave')).toHaveCount(0);
		await expect(page.locator('.kymo-waveform-svg')).toHaveCount(2);
		await expect(page.locator('.kymo-waveform-muted path')).toHaveCount(1);
		await expect(page.locator('.kymo-waveform-played path')).toHaveCount(1);

		await callHarness(page, 'setBufferedMode', 'region');
		const region = page.locator('.kymo-waveform-buffered-region');
		await expect(region).toHaveCount(1);
		await expect(region).toHaveAttribute('style', /width:\s*50%/);
		await expect(page.locator('.kymo-waveform-buffer-line')).toHaveCount(0);
		await expect(page.locator('.kymo-waveform-buffered-wave')).toHaveCount(0);
		const regionBox = await region.boundingBox();
		expect(regionBox).not.toBeNull();
		if (regionBox) expect(regionBox.height).toBeGreaterThan(trackBox.height * 0.75);

		await callHarness(page, 'setBufferedMode', 'waveform');
		await expect(page.locator('.kymo-waveform-buffer-line')).toHaveCount(0);
		await expect(page.locator('.kymo-waveform-buffered-region')).toHaveCount(0);
		await expect(page.locator('.kymo-waveform-buffered-wave')).toHaveCount(1);
		await expect(page.locator('.kymo-waveform-svg')).toHaveCount(3);
		await expect(page.locator('.kymo-waveform-muted path')).toHaveCount(1);
		await expect(page.locator('.kymo-waveform-buffered-wave path')).toHaveCount(1);
		await expect(page.locator('.kymo-waveform-played path')).toHaveCount(1);
		// Three brightness tiers: muted full path, buffered-only clip beyond played, played clip on top.
		await expect(page.locator('.kymo-waveform-buffered-wave clipPath rect')).toHaveAttribute(
			'x',
			'25'
		);
		await expect(page.locator('.kymo-waveform-buffered-wave clipPath rect')).toHaveAttribute(
			'width',
			'25'
		);
		await expect(page.locator('.kymo-waveform-played clipPath rect')).toHaveAttribute(
			'width',
			'25'
		);

		// Buffered behind played: no separate bright buffered tier, played still clipped on top.
		await callHarness(page, 'setPosition', 90);
		await expect(page.locator('.kymo-waveform-buffered-wave')).toHaveCount(0);
		await expect(page.locator('.kymo-waveform-buffered-region')).toHaveCount(0);
		await expect(page.locator('.kymo-waveform-played clipPath rect')).toHaveAttribute(
			'width',
			'75'
		);
		await expect(page.locator('.kymo-waveform-muted path')).toHaveCount(1);

		// Waveform mode at zero buffered hides the tier; at full buffered clips to the right edge.
		await callHarness(page, 'setPosition', 30);
		await callHarness(page, 'setBuffered', 0);
		await expect(page.locator('.kymo-waveform-buffered-wave')).toHaveCount(0);
		await callHarness(page, 'setBuffered', 120);
		await expect(page.locator('.kymo-waveform-buffered-wave clipPath rect')).toHaveAttribute(
			'x',
			'25'
		);
		await expect(page.locator('.kymo-waveform-buffered-wave clipPath rect')).toHaveAttribute(
			'width',
			'75'
		);

		// Line mode at buffered=1 sits at the right edge and hides at zero.
		await callHarness(page, 'setBufferedMode', 'line');
		const fullLine = page.locator('.kymo-waveform-buffer-line');
		await expect(fullLine).toHaveAttribute('style', /left:\s*100%/);
		const fullLineBox = await fullLine.boundingBox();
		if (fullLineBox) {
			expect(fullLineBox.x + fullLineBox.width).toBeCloseTo(trackBox.x + trackBox.width, 0);
		}
		await callHarness(page, 'setBuffered', 0);
		await expect(page.locator('.kymo-waveform-buffer-line')).toHaveCount(0);

		// Fallback bar honors all four modes too.
		await callHarness(page, 'setBuffered', 60);
		await callHarness(page, 'setPeaks', null);
		await callHarness(page, 'setBufferedMode', 'none');
		await expect(page.locator('.kymo-waveform-bar-buffered')).toHaveCount(0);
		await expect(page.locator('.kymo-waveform-buffer-line')).toHaveCount(0);
		await callHarness(page, 'setBufferedMode', 'line');
		await expect(page.locator('.kymo-waveform-bar-buffered')).toHaveCount(0);
		await expect(page.locator('.kymo-waveform-buffer-line')).toHaveCount(1);
		await callHarness(page, 'setBufferedMode', 'region');
		await expect(page.locator('.kymo-waveform-bar-buffered')).toHaveCount(1);
		await expect(page.locator('.kymo-waveform-bar-buffered-wave')).toHaveCount(0);
		const regionBarBackground = await page
			.locator('.kymo-waveform-bar-buffered')
			.evaluate((node) => getComputedStyle(node).backgroundColor);
		await callHarness(page, 'setBufferedMode', 'waveform');
		const waveformBar = page.locator('.kymo-waveform-bar-buffered');
		await expect(waveformBar).toHaveCount(1);
		await expect(waveformBar).toHaveClass(/kymo-waveform-bar-buffered-wave/);
		await expect(waveformBar).toHaveAttribute('style', /width:\s*50%/);
		const waveformBarBackground = await waveformBar.evaluate(
			(node) => getComputedStyle(node).backgroundColor
		);
		expect(waveformBarBackground).not.toBe(regionBarBackground);
		expect(errors).toEqual([]);
	});

	test('ignores seeking when disabled or without a duration', async ({ page }) => {
		const errors = collectErrors(page);
		await openHarness(page);
		const slider = page.getByRole('slider', { name: 'Test waveform' });
		const box = await slider.boundingBox();
		expect(box).not.toBeNull();
		if (!box) return;

		await callHarness(page, 'setDuration', 0);
		await clickCenter(page, box);
		await slider.focus();
		await page.keyboard.press('ArrowRight');
		expect(await readSeeks(page)).toEqual([]);
		await expect(slider).toHaveAttribute('aria-disabled', 'true');

		await callHarness(page, 'setDuration', 120);
		await callHarness(page, 'setDisabled', true);
		await clickCenter(page, box);
		await page.keyboard.press('ArrowRight');
		expect(await readSeeks(page)).toEqual([]);
		await expect(slider).toHaveAttribute('aria-disabled', 'true');
		expect(errors).toEqual([]);
	});

	test('server rendering emits the accessible slider markup and empty state', async () => {
		const svelteServer = (await viteServer.ssrLoadModule(
			'svelte/server'
		)) as SvelteServerModule;
		const fixture = (await viteServer.ssrLoadModule(
			'/e2e/fixtures/WaveformSsr.svelte'
		)) as SsrFixture;

		const rendered = await svelteServer.render(fixture.default, { props: { empty: false } });
		expect(rendered.body).toContain('role="slider"');
		expect(rendered.body).toContain('aria-label="SSR waveform"');
		expect(rendered.body).toContain('aria-valuetext="0:30 of 2:00"');
		expect(rendered.body).toContain('tabindex="0"');
		expect(rendered.body).toContain('<svg');
		expect(rendered.body).toContain('kymo-waveform-played');
		expect(rendered.body).toContain('kymo-waveform-buffered-wave');
		expect(rendered.body).toContain('x="25"');
		expect(rendered.body).toContain('width="25"');
		expect(rendered.body).not.toContain('kymo-waveform-buffered-region');
		expect(rendered.body).not.toContain('kymo-waveform-buffer-line');
		expect(rendered.body).not.toContain('<linearGradient');

		const line = await svelteServer.render(fixture.default, {
			props: { empty: false, bufferedMode: 'line' }
		});
		expect(line.body).toContain('kymo-waveform-buffer-line');
		expect(line.body).toContain('left: 50%');
		expect(line.body).not.toContain('kymo-waveform-buffered-region');
		expect(line.body).not.toContain('kymo-waveform-buffered-wave');

		const region = await svelteServer.render(fixture.default, {
			props: { empty: false, bufferedMode: 'region' }
		});
		expect(region.body).toContain('kymo-waveform-buffered-region');
		expect(region.body).toContain('width: 50%');
		expect(region.body).not.toContain('kymo-waveform-buffer-line');
		expect(region.body).not.toContain('kymo-waveform-buffered-wave');

		const waveform = await svelteServer.render(fixture.default, {
			props: { empty: false, bufferedMode: 'waveform' }
		});
		expect(waveform.body).toContain('kymo-waveform-buffered-wave');
		expect(waveform.body).toContain('x="25"');
		expect(waveform.body).toContain('width="25"');
		expect(waveform.body).not.toContain('kymo-waveform-buffered-region');
		expect(waveform.body).not.toContain('kymo-waveform-buffer-line');

		const none = await svelteServer.render(fixture.default, {
			props: { empty: false, bufferedMode: 'none' }
		});
		expect(none.body).not.toContain('kymo-waveform-buffer-line');
		expect(none.body).not.toContain('kymo-waveform-buffered-region');
		expect(none.body).not.toContain('kymo-waveform-buffered-wave');

		const gradient = await svelteServer.render(fixture.default, {
			props: { empty: false, gradientPaint: true }
		});
		expect(gradient.body).toContain('<linearGradient');
		expect(gradient.body).toContain('stop-color="#ff0000"');
		expect(gradient.body).toContain('stop-color="#0000ff"');
		expect(gradient.body).toContain('style="fill: rgba(139, 147, 181, 1.000)"');

		const empty = await svelteServer.render(fixture.default, { props: { empty: true } });
		expect(empty.body).toContain('aria-disabled="true"');
		expect(empty.body).toContain('tabindex="-1"');
		expect(empty.body).toContain('kymo-waveform-bar');
		expect(empty.body).not.toContain('<svg');
	});
});

async function clickCenter(
	page: Page,
	box: { x: number; y: number; width: number; height: number }
) {
	await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
}
