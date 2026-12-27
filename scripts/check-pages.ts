import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { chromium, request, type Page } from '@playwright/test';
import {
	DEMO_ROUTES,
	PAGES_BASE,
	PAGES_OUT_DIR,
	canonicalRoutePath,
	verifyPagesArtifact
} from './pages-artifact.js';
import { startPagesPreview } from './preview-pages.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PAGES_ROOT = resolve(ROOT, PAGES_OUT_DIR);
const BASE = PAGES_BASE;

function fail(message: string): never {
	throw new Error(message);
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
	options: { allowDocument404?: boolean; allowedRedirects?: readonly string[] } = {}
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
		if (
			options.allowDocument404 &&
			response.status === 404 &&
			response.url === responses[0]?.url
		)
			continue;
		if (response.status === 301 && options.allowedRedirects?.includes(response.url)) continue;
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

async function waitForApp(page: Page, route: (typeof DEMO_ROUTES)[number]) {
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

function trackPage(page: Page) {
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
	return { requests, responses, failed };
}

const preview = startPagesPreview({ port: 0 });
const origin = `http://127.0.0.1:${preview.port}`;
const browser = await chromium.launch();
const api = await request.newContext();
let checkedRoutes = 0;
let checkedFiles = 0;

try {
	const files = verifyPagesArtifact(PAGES_ROOT);

	for (const route of DEMO_ROUTES) {
		const canonicalPath = `${BASE}${canonicalRoutePath(route.path)}`;
		const canonicalUrl = `${origin}${canonicalPath}`;
		const directPath = route.path === '/' ? BASE : `${BASE}${route.path}`;
		const directUrl = `${origin}${directPath}`;

		const directResponse = await api.get(directUrl, { maxRedirects: 0 });
		if (directResponse.status() !== 301) {
			fail(
				`${directUrl}: expected 301 trailing-slash redirect to ${canonicalPath}, got ${directResponse.status()}`
			);
		}
		const location = directResponse.headers()['location'];
		if (!location) fail(`${directUrl}: redirect is missing a Location header`);
		const redirectUrl = new URL(location, origin);
		if (redirectUrl.origin !== origin || redirectUrl.pathname !== canonicalPath) {
			fail(`${directUrl}: expected redirect to ${canonicalPath}, got ${location}`);
		}
		await directResponse.dispose();

		const canonicalResponse = await api.get(canonicalUrl);
		if (canonicalResponse.status() !== 200) {
			fail(`${canonicalUrl}: expected HTTP 200, got ${canonicalResponse.status()}`);
		}
		const contentType = canonicalResponse.headers()['content-type'] ?? '';
		if (!contentType.includes('text/html')) {
			fail(`${canonicalUrl}: expected HTML content-type, got ${contentType || 'none'}`);
		}
		await canonicalResponse.dispose();

		const page = await browser.newPage();
		const errors = collectErrors(page);
		const { requests, responses, failed } = trackPage(page);

		// Start from the non-trailing-slash URL users share directly; the static host redirects to the
		// canonical directory route and the app must hydrate and mount cleanly on that fresh load.
		const response = await page.goto(directUrl, { waitUntil: 'domcontentloaded' });
		if (!response || response.status() !== 200) {
			fail(
				`${directUrl}: expected HTTP 200 after redirect, got ${response?.status() ?? 'no response'}`
			);
		}
		if (new URL(page.url()).pathname !== canonicalPath) {
			fail(`${directUrl}: expected final path ${canonicalPath}, got ${page.url()}`);
		}
		await waitForApp(page, route);

		if (route.path === '/spectrum') {
			await page.reload({ waitUntil: 'domcontentloaded' });
			await waitForApp(page, route);
		}

		if (errors.length > 0) fail(`${route.path}: page errors:\n${errors.join('\n')}`);
		assertAllowedRequests(requests, responses, failed, origin, {
			allowedRedirects: [directUrl]
		});
		await page.close();
		checkedRoutes += 1;
		console.log(`  ok ${directUrl} -> ${canonicalPath}`);
	}

	// Unknown deep links resolve through the generated 404.html fallback.
	{
		const page = await browser.newPage();
		const errors = collectErrors(page);
		const { requests, responses, failed } = trackPage(page);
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
		assertAllowedRequests(requests, responses, failed, origin, { allowDocument404: true });
		await page.close();
		console.log(`  ok ${fallbackUrl} (404.html fallback)`);
	}

	// Clicking navigation from the index must stay under the base path and use the canonical slashes.
	{
		const page = await browser.newPage();
		const errors = collectErrors(page);
		const { requests, responses, failed } = trackPage(page);
		await page.goto(`${origin}${BASE}/`, { waitUntil: 'domcontentloaded' });
		await page.getByRole('navigation', { name: 'Demos' }).waitFor({ state: 'visible' });
		await page
			.getByRole('navigation', { name: 'Demos' })
			.getByRole('link', { name: 'Spectrum', exact: true })
			.click();
		await page.waitForURL(`**${BASE}/spectrum/`, { timeout: 30_000 });
		await page.locator('canvas.kymo-canvas').waitFor({ state: 'visible', timeout: 60_000 });
		if (errors.length > 0) fail(`navigation: page errors:\n${errors.join('\n')}`);
		assertAllowedRequests(requests, responses, failed, origin);
		await page.close();
	}

	// Every file in the build output must fetch 200 under the base path.
	for (const file of files) {
		const url = `${origin}${BASE}/${file}`;
		const response = await api.get(url);
		if (response.status() !== 200) fail(`${url}: expected HTTP 200, got ${response.status()}`);
		const type = response.headers()['content-type'] ?? '';
		if (!type) fail(`${url}: missing content-type`);
		await response.dispose();
		checkedFiles += 1;
	}

	console.log(
		`pages check: OK (${checkedRoutes} direct deep links, ${checkedFiles} files under ${BASE}/, trailing-slash redirects, fallback + navigation verified)`
	);
} catch (error) {
	process.exitCode = 1;
	console.error(error instanceof Error ? error.message : error);
} finally {
	await api.dispose();
	await browser.close();
	await preview.close();
}
