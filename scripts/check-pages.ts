import { existsSync, readdirSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, request, type Page } from '@playwright/test';
import { startPagesPreview } from './preview-pages.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PAGES_DIR = resolve(ROOT, 'build-pages');
const BASE = '/kymo';

const routes = [
	{ path: '/', heading: 'Kymo', canvas: false },
	{ path: '/spectrum', canvas: true },
	{ path: '/fullscreen', canvas: true },
	{ path: '/waveform', canvas: true },
	{ path: '/psyscope', canvas: true },
	{ path: '/spatial', canvas: true }
] as const;

const requiredFiles = [
	'.nojekyll',
	'404.html',
	'index.html',
	'backdrop.mp4',
	'backdrop2.mp4',
	'pentransgram.png',
	'tracks/dont_wake_us_up.mp3',
	'tracks/lsd.mp3',
	'tracks/sem_voce.mp3',
	'tracks/worth_it.m4a'
];

function fail(message: string): never {
	throw new Error(message);
}

function listFiles(dir: string, root = dir): string[] {
	const files: string[] = [];
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const full = join(dir, entry.name);
		if (entry.isDirectory()) {
			files.push(...listFiles(full, root));
		} else if (entry.isFile()) {
			files.push(relative(root, full).split(sep).join('/'));
		}
	}
	return files;
}

function collectErrors(page: Page): string[] {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
	page.on('console', (message) => {
		if (message.type() === 'error') errors.push(`console: ${message.text()}`);
	});
	return errors;
}

function assertAllowedRequests(
	requests: string[],
	responses: { url: string; status: number }[],
	failed: string[],
	origin: string,
	allowDocument404 = false
) {
	for (const requestUrl of requests) {
		if (requestUrl.startsWith('data:') || requestUrl.startsWith('blob:')) continue;
		if (requestUrl === `${origin}${BASE}`) continue;
		if (!requestUrl.startsWith(`${origin}${BASE}/`)) {
			fail(`Request escaped ${BASE}: ${requestUrl}`);
		}
	}
	for (const response of responses) {
		if (response.status === 200 || response.status === 206 || response.status === 304) continue;
		if (allowDocument404 && response.status === 404 && response.url === responses[0]?.url)
			continue;
		fail(`Unexpected ${response.status} response: ${response.url}`);
	}
	const realFailures = failed.filter(
		(entry) => !(entry.includes(' media ') && entry.endsWith('net::ERR_ABORTED'))
	);
	if (realFailures.length > 0) fail(`Failed requests:\n${realFailures.join('\n')}`);
}

async function assertBaseAttributes(page: Page) {
	const bad = await page.evaluate((base) => {
		const offenders: string[] = [];
		for (const element of document.querySelectorAll('*')) {
			for (const attribute of ['href', 'src', 'poster']) {
				const value = element.getAttribute(attribute);
				if (!value || !value.startsWith('/') || value.startsWith('//')) continue;
				if (value !== base && !value.startsWith(`${base}/`)) {
					offenders.push(`${element.tagName.toLowerCase()}[${attribute}="${value}"]`);
				}
			}
		}
		return offenders;
	}, BASE);
	if (bad.length > 0) fail(`Root-relative attributes escaped ${BASE}: ${bad.join(', ')}`);
}

async function waitForApp(page: Page, route: (typeof routes)[number]) {
	await page
		.getByRole('navigation', { name: 'Demos' })
		.waitFor({ state: 'visible', timeout: 30_000 });
	if ((await page.locator('audio').count()) !== 1)
		fail(`${route.path}: expected one audio element`);
	await page.waitForFunction(
		() => {
			const audio = document.querySelector('audio');
			return audio instanceof HTMLAudioElement && audio.readyState >= 4;
		},
		undefined,
		{ timeout: 60_000 }
	);
	if ('heading' in route) {
		await page
			.getByRole('heading', { name: route.heading })
			.waitFor({ state: 'visible', timeout: 30_000 });
	}
	if (route.canvas) {
		const canvas = page.locator('canvas.kymo-canvas');
		await canvas.waitFor({ state: 'visible', timeout: 60_000 });
		await page.waitForFunction(
			() => {
				const element = document.querySelector('canvas.kymo-canvas');
				return (
					element instanceof HTMLCanvasElement && element.width > 0 && element.height > 0
				);
			},
			undefined,
			{ timeout: 60_000 }
		);
	}
	if (route.path === '/fullscreen') {
		const video = page.locator('body > video');
		await video.waitFor({ state: 'attached', timeout: 60_000 });
		const src = await video.getAttribute('src');
		if (src !== `${BASE}/backdrop.mp4`) fail(`Fullscreen backdrop src: ${src}`);
	}
	await assertBaseAttributes(page);
}

const preview = startPagesPreview({ port: 0 });
const origin = `http://127.0.0.1:${preview.port}`;
const browser = await chromium.launch();
let checkedRoutes = 0;
let checkedFiles = 0;

try {
	if (!existsSync(PAGES_DIR)) fail(`Missing ${PAGES_DIR}; run \`bun run build:pages\` first.`);
	const files = listFiles(PAGES_DIR);
	for (const required of requiredFiles) {
		if (!files.includes(required)) fail(`Missing required Pages build file: ${required}`);
	}

	const context = await browser.newContext();
	for (const route of routes) {
		const page = await context.newPage();
		const errors = collectErrors(page);
		const requests: string[] = [];
		const responses: { url: string; status: number }[] = [];
		const failed: string[] = [];
		page.on('request', (request) => requests.push(request.url()));
		page.on('response', (response) =>
			responses.push({ url: response.url(), status: response.status() })
		);
		page.on('requestfailed', (request) =>
			failed.push(
				`${request.method()} ${request.resourceType()} ${request.url()} ${request.failure()?.errorText ?? ''}`
			)
		);

		const url = `${origin}${BASE}${route.path === '/' ? '/' : route.path}`;
		const response = await page.goto(url, { waitUntil: 'domcontentloaded' });
		if (!response || response.status() !== 200) {
			fail(`${url}: expected HTTP 200, got ${response?.status() ?? 'no response'}`);
		}
		await waitForApp(page, route);

		if (route.path === '/spectrum') {
			await page.reload({ waitUntil: 'domcontentloaded' });
			await waitForApp(page, route);
		}

		if (errors.length > 0) fail(`${route.path}: page errors:\n${errors.join('\n')}`);
		assertAllowedRequests(requests, responses, failed, origin);
		await page.close();
		checkedRoutes += 1;
		console.log(`  ok ${url}`);
	}

	// Unknown deep links resolve through the generated 404.html fallback.
	{
		const page = await context.newPage();
		const errors = collectErrors(page);
		const requests: string[] = [];
		const responses: { url: string; status: number }[] = [];
		const failed: string[] = [];
		page.on('request', (request) => requests.push(request.url()));
		page.on('response', (response) =>
			responses.push({ url: response.url(), status: response.status() })
		);
		page.on('requestfailed', (request) =>
			failed.push(
				`${request.method()} ${request.resourceType()} ${request.url()} ${request.failure()?.errorText ?? ''}`
			)
		);
		const fallbackUrl = `${origin}${BASE}/does-not-exist/deep-link`;
		const response = await page.goto(fallbackUrl, { waitUntil: 'domcontentloaded' });
		if (response?.status() !== 404) {
			fail(
				`${fallbackUrl}: expected HTTP 404 fallback, got ${response?.status() ?? 'no response'}`
			);
		}
		await page
			.getByRole('heading', { name: '404' })
			.waitFor({ state: 'visible', timeout: 30_000 });
		const unexpectedErrors = errors.filter(
			(error) => !error.includes('status of 404 (Not Found)')
		);
		if (unexpectedErrors.length > 0) {
			fail(`fallback: page errors:\n${unexpectedErrors.join('\n')}`);
		}
		assertAllowedRequests(requests, responses, failed, origin, true);
		await page.close();
		console.log(`  ok ${fallbackUrl} (404.html fallback)`);
	}

	// Clicking navigation from the index must stay under the base path.
	{
		const page = await context.newPage();
		const errors = collectErrors(page);
		const requests: string[] = [];
		const responses: { url: string; status: number }[] = [];
		const failed: string[] = [];
		page.on('request', (request) => requests.push(request.url()));
		page.on('response', (response) =>
			responses.push({ url: response.url(), status: response.status() })
		);
		page.on('requestfailed', (request) =>
			failed.push(
				`${request.method()} ${request.resourceType()} ${request.url()} ${request.failure()?.errorText ?? ''}`
			)
		);
		await page.goto(`${origin}${BASE}/`, { waitUntil: 'domcontentloaded' });
		await page.getByRole('navigation', { name: 'Demos' }).waitFor({ state: 'visible' });
		await page
			.getByRole('navigation', { name: 'Demos' })
			.getByRole('link', { name: 'Spectrum', exact: true })
			.click();
		await page.waitForURL(`**${BASE}/spectrum`, { timeout: 30_000 });
		await page.locator('canvas.kymo-canvas').waitFor({ state: 'visible', timeout: 60_000 });
		if (errors.length > 0) fail(`navigation: page errors:\n${errors.join('\n')}`);
		assertAllowedRequests(requests, responses, failed, origin);
		await page.close();
	}
	await context.close();

	// Every file in the build output must fetch 200 under the base path.
	const api = await request.newContext();
	for (const file of files) {
		const url = `${origin}${BASE}/${file}`;
		const response = await api.get(url);
		if (response.status() !== 200) fail(`${url}: expected HTTP 200, got ${response.status()}`);
		const type = response.headers()['content-type'] ?? '';
		if (!type) fail(`${url}: missing content-type`);
		await response.dispose();
		checkedFiles += 1;
	}
	await api.dispose();

	console.log(
		`pages check: OK (${checkedRoutes} routes, ${checkedFiles} files under ${BASE}/, fallback + navigation verified)`
	);
} catch (error) {
	process.exitCode = 1;
	console.error(error instanceof Error ? error.message : error);
} finally {
	await browser.close();
	await preview.close();
}
