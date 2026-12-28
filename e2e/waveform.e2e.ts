import { expect, test, type Page } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Component } from 'svelte';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { createServer, type ViteDevServer } from 'vite';

type HarnessApi = {
	seeks(): number[];
	setPosition(value: number): void;
	setDuration(value: number): void;
	setBuffered(value: number): void;
	setPeaks(value: readonly number[] | null): void;
	setDisabled(value: boolean): void;
	setGradientPaint(value: boolean): void;
};

type SvelteServerModule = typeof import('svelte/server');
type SsrFixture = {
	default: Component<{ empty?: boolean; gradientPaint?: boolean }>;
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
	value?: number | boolean | readonly number[] | null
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

	test('renders an accessible slider with waveform, progress, buffered track and fallback states', async ({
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
		await expect(page.locator('.kymo-waveform-buffer-line')).toHaveCount(0);
		await expect(page.locator('.kymo-waveform-buffered-region')).toHaveAttribute(
			'style',
			/width:\s*50%/
		);
		const trackBox = await slider.boundingBox();
		const bufferedBox = await page.locator('.kymo-waveform-buffered-region').boundingBox();
		expect(trackBox).not.toBeNull();
		expect(bufferedBox).not.toBeNull();
		if (trackBox && bufferedBox) {
			expect(bufferedBox.height).toBeGreaterThan(trackBox.height * 0.75);
		}
		const borderWidths = await page.locator('.kymo-waveform-seeker').evaluate((root) => {
			const track = root.querySelector('.kymo-waveform-track');
			const region = root.querySelector('.kymo-waveform-buffered-region');
			return [
				getComputedStyle(root).borderBottomWidth,
				track ? getComputedStyle(track).borderBottomWidth : 'missing',
				region ? getComputedStyle(region).borderBottomWidth : 'missing'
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

		await callHarness(page, 'setBuffered', 30);
		await expect(page.locator('.kymo-waveform-buffered-region')).toHaveAttribute(
			'style',
			/width:\s*25%/
		);

		await callHarness(page, 'setPeaks', null);
		await expect(page.locator('.kymo-waveform-muted')).toHaveCount(0);
		await expect(page.locator('.kymo-waveform-bar')).toBeVisible();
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
		expect(rendered.body).not.toContain('<linearGradient');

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
