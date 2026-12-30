import { expect, test } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Component } from 'svelte';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { createServer, type ViteDevServer } from 'vite';

type VideoCall =
	| { method: 'addLayer'; config: Record<string, unknown> }
	| { method: 'setConfig'; id: string; patch: Record<string, unknown> }
	| { method: 'remove'; id: string };

type HarnessApi = {
	calls(): VideoCall[];
	clear(): void;
	setSrc(value: string | undefined): void;
	setParams(value: Record<string, unknown> | undefined): void;
	setPaint(value: Record<string, unknown> | undefined): void;
	setTransform(value: Record<string, unknown> | undefined): void;
};

type SvelteServerModule = typeof import('svelte/server');
type SsrFixture = {
	default: Component<{ src?: string; params?: Record<string, unknown> }>;
};

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
let viteServer: ViteDevServer;
let baseUrl = '';
let cacheDir = '';

async function readCalls(page: import('@playwright/test').Page): Promise<VideoCall[]> {
	return page.evaluate(() => {
		const registry = globalThis as { __kymoVideoHarness?: HarnessApi };
		return registry.__kymoVideoHarness?.calls() ?? [];
	});
}

async function callHarness(
	page: import('@playwright/test').Page,
	method: 'setSrc' | 'setParams' | 'setPaint' | 'setTransform',
	value: string | Record<string, unknown> | undefined
): Promise<void> {
	await page.evaluate(
		({ method, value }) => {
			const registry = globalThis as { __kymoVideoHarness?: HarnessApi };
			const harness = registry.__kymoVideoHarness;
			if (!harness) throw new Error('Video harness is not ready.');
			(harness[method] as (argument: unknown) => void)(value);
		},
		{ method, value }
	);
}

async function waitForCall(
	page: import('@playwright/test').Page,
	method: VideoCall['method']
): Promise<VideoCall> {
	await expect
		.poll(async () => (await readCalls(page)).some((entry) => entry.method === method), {
			timeout: 10_000
		})
		.toBe(true);
	const calls = await readCalls(page);
	const call = [...calls].reverse().find((entry) => entry.method === method);
	if (!call) throw new Error(`Missing ${method} call.`);
	return call;
}

test.describe('Video Svelte wrapper harness', () => {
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
			throw new Error('The video harness Vite server did not expose a TCP port.');
		}
		baseUrl = `http://127.0.0.1:${address.port}`;
	});

	test.afterAll(async () => {
		await viteServer?.close();
		if (cacheDir) rmSync(cacheDir, { recursive: true, force: true });
	});

	test('registers type video and merges wrapper src over params with reactive updates', async ({
		page
	}) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
		page.on('console', (message) => {
			if (message.type() === 'error') errors.push(`console: ${message.text()}`);
		});

		await page.goto(`${baseUrl}/e2e/fixtures/video-harness.html`, {
			waitUntil: 'domcontentloaded'
		});
		const add = await waitForCall(page, 'addLayer');
		expect(add).toMatchObject({
			method: 'addLayer',
			config: {
				type: 'video',
				id: 'video-test',
				params: { src: '/prop.mp4', ripple: 0.5 },
				paint: { tint: '#0d121f' },
				transform: { opacity: 0.4 }
			}
		});
		await expect(page.locator('#video-host')).toBeEmpty();

		// Omitting src leaves params.src intact.
		await page.evaluate(() => {
			(globalThis as { __kymoVideoHarness?: HarnessApi }).__kymoVideoHarness?.clear();
		});
		await callHarness(page, 'setSrc', undefined);
		const update = await waitForCall(page, 'setConfig');
		expect(update).toMatchObject({
			method: 'setConfig',
			id: 'video-test',
			patch: { params: { src: '/params.mp4', ripple: 0.5 } }
		});

		// An explicit empty src clears params.src to request the procedural fallback.
		await callHarness(page, 'setSrc', '');
		await expect
			.poll(async () => {
				const calls = await readCalls(page);
				const latest = [...calls].reverse().find((entry) => entry.method === 'setConfig');
				return latest && 'patch' in latest && latest.patch.params;
			})
			.toEqual({ src: '', ripple: 0.5 });

		// Undefined paint/params/src are omitted from updates instead of resetting the live layer.
		await page.evaluate(() => {
			(globalThis as { __kymoVideoHarness?: HarnessApi }).__kymoVideoHarness?.clear();
		});
		await callHarness(page, 'setParams', undefined);
		await callHarness(page, 'setPaint', undefined);
		await callHarness(page, 'setSrc', undefined);
		await expect
			.poll(async () => {
				const latest = [...(await readCalls(page))]
					.reverse()
					.find((entry) => entry.method === 'setConfig');
				return latest && 'patch' in latest ? latest.patch : null;
			})
			.toEqual({ transform: { opacity: 0.4 } });
		await expect(page.locator('#video-host')).toBeEmpty();
		expect(errors).toEqual([]);
	});

	test('server rendering emits only the inert layer anchor and no video element', async () => {
		const svelteServer = (await viteServer.ssrLoadModule(
			'svelte/server'
		)) as SvelteServerModule;
		const fixture = (await viteServer.ssrLoadModule(
			'/e2e/fixtures/VideoSsr.svelte'
		)) as SsrFixture;

		const result = await svelteServer.render(fixture.default, {
			props: { src: '/ssr.mp4', params: { ripple: 0.25, speed: 2 } }
		});
		const markup = result.body.replace(/<!--[\s\S]*?-->/g, '');
		const openTags = [...markup.matchAll(/<([a-z][a-z0-9-]*)\b/g)].map((match) => match[1]);
		const closeTags = [...markup.matchAll(/<\/([a-z][a-z0-9-]*)\s*>/g)].map(
			(match) => match[1]
		);
		expect(openTags).toEqual(['div', 'canvas', 'span']);
		expect(closeTags).toEqual(['canvas', 'span', 'div']);
		expect(result.body).not.toContain('<video');
		const anchors = [...markup.matchAll(/<span\b[^>]*class="kymo-layer-anchor"[^>]*>/g)].map(
			(match) => match[0]
		);
		expect(anchors).toHaveLength(1);
		expect(anchors[0]).toContain('hidden');
		expect(anchors[0]).toContain('aria-hidden="true"');
		expect(result.head).toBe('');
	});
});
