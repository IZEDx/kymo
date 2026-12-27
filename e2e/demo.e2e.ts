import { expect, test, type Page } from '@playwright/test';

const demoRoutes = [
	{ route: '/spectrum', label: 'Spectrum' },
	{ route: '/fullscreen', label: 'Fullscreen' },
	{ route: '/waveform', label: 'Waveform' },
	{ route: '/psyscope', label: 'Psyscope' },
	{ route: '/spatial', label: 'Spatial' }
] as const;

function collectErrors(page: Page): string[] {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
	page.on('console', (message) => {
		if (message.type() === 'error') errors.push(`console: ${message.text()}`);
	});
	return errors;
}

async function tagAudio(page: Page) {
	await page.evaluate(() => {
		const registry = globalThis as { __kymoAudio?: HTMLAudioElement | null };
		registry.__kymoAudio = document.querySelector('audio');
	});
}

async function audioPersists(page: Page): Promise<boolean> {
	return page.evaluate(() => {
		const registry = globalThis as { __kymoAudio?: HTMLAudioElement | null };
		const audio = document.querySelector('audio');
		return audio !== null && audio === registry.__kymoAudio;
	});
}

async function hasActiveWebGLContext(page: Page): Promise<boolean> {
	return page.evaluate(() => {
		const element = document.querySelector('canvas.kymo-canvas');
		if (!(element instanceof HTMLCanvasElement)) return false;
		const gl = element.getContext('webgl2') ?? element.getContext('webgl');
		return gl !== null && !gl.isContextLost();
	});
}

async function reactionSurface(page: Page) {
	return page.evaluate(() => {
		const canvas = document.querySelector('canvas.kymo-canvas');
		const scene = canvas?.parentElement ?? null;
		const container = scene?.parentElement ?? null;
		const describe = (element: Element) => ({
			tag: element.tagName.toLowerCase(),
			classes: [...element.classList]
		});
		return {
			canvasCount: document.querySelectorAll('canvas.kymo-canvas').length,
			sceneCount: document.querySelectorAll('.kymo-scene').length,
			sceneChildren: scene ? Array.from(scene.children, describe) : [],
			container: container ? describe(container) : null,
			containerChildren: container ? Array.from(container.children, describe) : [],
			videosInSurface: container ? container.querySelectorAll('video').length : -1,
			bodyVideos: Array.from(
				document.querySelectorAll<HTMLVideoElement>('body > video'),
				(video) => ({
					src: video.getAttribute('src'),
					muted: video.muted,
					loop: video.loop,
					playsInline: video.playsInline,
					ariaHidden: video.getAttribute('aria-hidden'),
					crossOrigin: video.crossOrigin
				})
			)
		};
	});
}

test('index shows the shared sidebar and overview without a back link', async ({ page }) => {
	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'Kymo' })).toBeVisible();
	const nav = page.getByRole('navigation', { name: 'Demos' });
	await expect(nav).toBeVisible();
	const overview = nav.getByRole('link', { name: 'Overview', exact: true });
	await expect(overview).toBeVisible();
	await expect(overview).toHaveAttribute('href', '/');
	await expect(overview).toHaveAttribute('aria-current', 'page');
	for (const { route, label } of demoRoutes) {
		const link = nav.getByRole('link', { name: label, exact: true });
		await expect(link).toBeVisible();
		await expect(link).toHaveAttribute('href', route);
		await expect(page.getByRole('link', { name: label, exact: true })).toHaveCount(1);
	}
	await expect(page.getByRole('link', { name: /back to demos/i })).toHaveCount(0);
	await expect(page.getByRole('region', { name: 'Audio player' })).toBeVisible();
	await expect(page.locator('audio')).toHaveCount(1);
});

for (const { route, label } of demoRoutes) {
	test(`${route} mounts inside the shared shell without errors`, async ({ page }) => {
		const errors = collectErrors(page);

		await page.goto(route, { waitUntil: 'domcontentloaded' });
		const nav = page.getByRole('navigation', { name: 'Demos' });
		await expect(nav).toBeVisible({ timeout: 30_000 });
		await expect(nav.getByRole('link', { name: label, exact: true })).toHaveAttribute(
			'aria-current',
			'page'
		);
		const audio = page.locator('audio');
		await expect(audio).toHaveCount(1, { timeout: 60_000 });
		await expect(audio).toHaveJSProperty('controls', true);
		const player = page.getByRole('region', { name: 'Audio player' });
		await expect(player).toBeVisible();
		await expect(player.locator('audio')).toHaveCount(1);

		const canvas = page.locator('canvas.kymo-canvas');
		const canvasTimeout = route === '/waveform' || route === '/psyscope' ? 60_000 : 45_000;
		await expect(canvas).toBeVisible({ timeout: canvasTimeout });
		if (route === '/waveform') {
			await expect(page.locator('p.status')).toHaveText(
				/BPM \d+ - [A-G][#b]? (major|minor) - \d+ onsets/,
				{ timeout: 60_000 }
			);
		}
		if (route === '/psyscope') {
			await expect(page.locator('p.status')).toHaveText(
				/BPM \d+ - beat-synced rolling window/,
				{ timeout: 60_000 }
			);
		}
		await expect(page.getByRole('link', { name: /back to demos/i })).toHaveCount(0);
		// Let a few frames render so shader compile/link errors surface.
		await page.waitForTimeout(800);
		await expect(canvas).toHaveAttribute('width', /\d+/);
		await expect(canvas).toHaveAttribute('height', /\d+/);
		expect(await hasActiveWebGLContext(page)).toBe(true);
		if (route === '/fullscreen' || route === '/psyscope') {
			const surface = await reactionSurface(page);
			expect(surface.canvasCount).toBe(1);
			expect(surface.sceneCount).toBe(1);
			expect(surface.sceneChildren).toHaveLength(1);
			expect(surface.sceneChildren[0]).toMatchObject({ tag: 'canvas' });
			expect(surface.sceneChildren[0]?.classes ?? []).toContain('kymo-canvas');
			expect(surface.container).toMatchObject({ tag: 'div' });
			expect(surface.container?.classes ?? []).toContain(
				route === '/fullscreen' ? 'stage' : 'panel'
			);
			expect(surface.containerChildren).toHaveLength(1);
			expect(surface.containerChildren[0]).toMatchObject({ tag: 'div' });
			expect(surface.containerChildren[0]?.classes ?? []).toContain('kymo-scene');
			expect(surface.videosInSurface).toBe(0);
			if (route === '/fullscreen') {
				expect(surface.bodyVideos).toEqual([
					{
						src: '/backdrop.mp4',
						muted: true,
						loop: true,
						playsInline: true,
						ariaHidden: 'true',
						crossOrigin: 'anonymous'
					}
				]);
			} else {
				expect(surface.bodyVideos).toEqual([]);
			}
		}
		expect(errors).toEqual([]);
	});
}

test('fullscreen backdrop video load failure reports once and keeps the scene rendering', async ({
	page
}) => {
	const pageErrors: string[] = [];
	const consoleErrors: string[] = [];
	page.on('pageerror', (error) => pageErrors.push(error.message));
	page.on('console', (message) => {
		if (message.type() === 'error') consoleErrors.push(message.text());
	});
	let aborted = 0;
	await page.route(/\/backdrop\.mp4(?:\?.*)?$/, async (route) => {
		aborted += 1;
		await route.abort('failed');
	});

	await page.goto('/fullscreen', { waitUntil: 'domcontentloaded' });
	const canvas = page.locator('canvas.kymo-canvas');
	await expect(canvas).toBeVisible({ timeout: 60_000 });
	const kymoErrors = () =>
		consoleErrors.filter((text) => text.includes('[kymo] scene frame error'));
	await expect.poll(() => kymoErrors().length, { timeout: 30_000 }).toBe(1);
	expect(kymoErrors()[0]).toContain('Backdrop video failed to load: "/backdrop.mp4"');
	expect(aborted).toBeGreaterThanOrEqual(1);
	await expect(canvas).toHaveAttribute('width', /\d+/);
	await expect(canvas).toHaveAttribute('height', /\d+/);
	const contextActive = await hasActiveWebGLContext(page);
	expect(contextActive).toBe(true);

	// A few more frames must not repeat the per-layer error report.
	await page.waitForTimeout(1200);
	expect(kymoErrors()).toHaveLength(1);
	expect(pageErrors).toEqual([]);
	const unexpected = consoleErrors.filter(
		(text) =>
			!text.includes('[kymo] scene frame error') &&
			!/Failed to load resource/.test(text) &&
			!/ERR_FAILED/.test(text) &&
			!/MEDIA_ELEMENT_ERROR/.test(text)
	);
	expect(unexpected).toEqual([]);
});

test('fullscreen canvas fills the content area between sidebar and player bar', async ({
	page
}) => {
	await page.goto('/fullscreen', { waitUntil: 'domcontentloaded' });
	const canvas = page.locator('canvas.kymo-canvas');
	await expect(canvas).toBeVisible({ timeout: 60_000 });
	await expect(page.locator('audio')).toHaveCount(1, { timeout: 60_000 });
	await expect(page.getByRole('navigation', { name: 'Demos' })).toBeVisible();
	const player = page.getByRole('region', { name: 'Audio player' });
	await expect(player).toBeVisible();
	await expect(player.locator('audio')).toHaveJSProperty('controls', true);

	const boxes = await page.evaluate(() => {
		const rect = (selector: string) => {
			const element = document.querySelector(selector);
			if (!element) return null;
			const box = element.getBoundingClientRect();
			return {
				x: box.x,
				y: box.y,
				width: box.width,
				height: box.height,
				right: box.right,
				bottom: box.bottom
			};
		};
		const stage = document.querySelector('.stage');
		return {
			sidebar: rect('aside.sidebar'),
			content: rect('main.content'),
			player: rect('[aria-label="Audio player"]'),
			canvas: rect('canvas.kymo-canvas'),
			stagePosition: stage ? getComputedStyle(stage).position : null
		};
	});

	const { sidebar, content, player: playerBox, canvas: canvasBox, stagePosition } = boxes;
	expect(sidebar).not.toBeNull();
	expect(content).not.toBeNull();
	expect(playerBox).not.toBeNull();
	expect(canvasBox).not.toBeNull();
	if (!sidebar || !content || !playerBox || !canvasBox) return;

	expect(stagePosition).not.toBe('fixed');
	// The canvas fills the content column and sits between the full-height sidebar and player bar.
	expect(canvasBox.x).toBeGreaterThanOrEqual(content.x - 1);
	expect(canvasBox.y).toBeGreaterThanOrEqual(content.y - 1);
	expect(canvasBox.right).toBeLessThanOrEqual(content.right + 1);
	expect(canvasBox.bottom).toBeLessThanOrEqual(content.bottom + 1);
	expect(Math.abs(canvasBox.width - content.width)).toBeLessThanOrEqual(2);
	expect(Math.abs(canvasBox.height - content.height)).toBeLessThanOrEqual(2);
	expect(canvasBox.x).toBeGreaterThanOrEqual(sidebar.right - 1);
	expect(canvasBox.bottom).toBeLessThanOrEqual(playerBox.y + 1);
	expect(canvasBox.width).toBeGreaterThan(200);
	expect(canvasBox.height).toBeGreaterThan(200);
});

test('sidebar navigation keeps one layout audio element and releases scenes', async ({ page }) => {
	const errors = collectErrors(page);

	await page.goto('/', { waitUntil: 'domcontentloaded' });
	const nav = page.getByRole('navigation', { name: 'Demos' });
	await expect(nav).toBeVisible();
	const audio = page.locator('audio');
	await expect(audio).toHaveCount(1);
	await tagAudio(page);
	expect(await audioPersists(page)).toBe(true);

	for (const { route, label } of [
		{ route: '/spectrum', label: 'Spectrum' },
		{ route: '/fullscreen', label: 'Fullscreen' }
	] as const) {
		await nav.getByRole('link', { name: label, exact: true }).click();
		await expect(page).toHaveURL(route);
		if (route === '/spectrum') {
			await expect(page.getByRole('heading', { name: 'Embedded spectrum' })).toBeVisible({
				timeout: 45_000
			});
		} else {
			// Async pre-analysis keeps the previous page visible until the fullscreen route resolves.
			await expect(page.locator('.stage')).toBeVisible({ timeout: 60_000 });
		}
		await expect(page.locator('canvas.kymo-canvas')).toBeVisible({ timeout: 60_000 });
		await expect(page.locator('audio')).toHaveCount(1);
		expect(await audioPersists(page)).toBe(true);
		await expect(nav.getByRole('link', { name: label, exact: true })).toHaveAttribute(
			'aria-current',
			'page'
		);
	}

	// The scene canvas from the previous route is detached when navigating on the client.
	await page.evaluate(() => {
		const registry = globalThis as { __kymoCanvas?: Element | null };
		registry.__kymoCanvas = document.querySelector('canvas.kymo-canvas');
	});
	await nav.getByRole('link', { name: 'Spatial', exact: true }).click();
	await expect(page).toHaveURL('/spatial');
	await expect(page.getByRole('heading', { name: 'Goniometer and spatial meters' })).toBeVisible({
		timeout: 45_000
	});
	await expect(page.locator('canvas.kymo-canvas')).toBeVisible({ timeout: 45_000 });
	await expect
		.poll(async () =>
			page.evaluate(() => {
				const registry = globalThis as { __kymoCanvas?: Element | null };
				const previous = registry.__kymoCanvas;
				return (
					previous != null &&
					!previous.isConnected &&
					document.querySelectorAll('canvas.kymo-canvas').length === 1
				);
			})
		)
		.toBe(true);

	await nav.getByRole('link', { name: 'Overview', exact: true }).click();
	await expect(page).toHaveURL('/');
	await expect(page.getByRole('heading', { name: 'Kymo' })).toBeVisible();
	await expect(page.locator('canvas.kymo-canvas')).toHaveCount(0);
	await expect(page.locator('audio')).toHaveCount(1);
	expect(await audioPersists(page)).toBe(true);
	expect(errors).toEqual([]);
});

test('sidebar navigation between demos releases scenes without console errors', async ({
	page
}) => {
	const errors = collectErrors(page);
	const nav = page.getByRole('navigation', { name: 'Demos' });
	await page.goto('/spectrum', { waitUntil: 'domcontentloaded' });
	await expect(page.getByRole('heading', { name: 'Embedded spectrum' })).toBeVisible({
		timeout: 45_000
	});
	await expect(page.locator('canvas.kymo-canvas')).toBeVisible({ timeout: 45_000 });
	await nav.getByRole('link', { name: 'Waveform', exact: true }).click();
	await expect(page).toHaveURL('/waveform');
	await expect(page.locator('canvas.kymo-canvas')).toBeVisible({ timeout: 60_000 });
	await expect(page.locator('p.status')).toHaveText(
		/BPM \d+ - [A-G][#b]? (major|minor) - \d+ onsets/,
		{ timeout: 60_000 }
	);
	await nav.getByRole('link', { name: 'Overview', exact: true }).click();
	await expect(page).toHaveURL('/');
	await expect(page.locator('canvas.kymo-canvas')).toHaveCount(0);
	await page.waitForTimeout(400);
	expect(errors).toEqual([]);
});

test('fullscreen reaction tree tears down and remounts across demo navigation', async ({
	page
}) => {
	const errors = collectErrors(page);
	const nav = page.getByRole('navigation', { name: 'Demos' });

	await page.goto('/fullscreen', { waitUntil: 'domcontentloaded' });
	await expect(page.locator('canvas.kymo-canvas')).toBeVisible({ timeout: 60_000 });
	await expect(page.locator('body > video')).toHaveCount(1);
	await page.waitForTimeout(800);
	expect(await hasActiveWebGLContext(page)).toBe(true);
	await expect(page.getByRole('alert')).toHaveCount(0);

	await page.evaluate(() => {
		const registry = globalThis as {
			__kymoCanvas?: Element | null;
			__kymoBackdropVideo?: HTMLVideoElement | null;
			__kymoAudio?: HTMLAudioElement | null;
		};
		registry.__kymoCanvas = document.querySelector('canvas.kymo-canvas');
		registry.__kymoBackdropVideo = document.querySelector('body > video');
		registry.__kymoAudio = document.querySelector('audio');
	});

	await nav.getByRole('link', { name: 'Psyscope', exact: true }).click();
	await expect(page).toHaveURL('/psyscope');
	await expect(page.locator('p.status')).toHaveText(/BPM \d+ - beat-synced rolling window/, {
		timeout: 60_000
	});
	await expect(page.locator('canvas.kymo-canvas')).toBeVisible({ timeout: 60_000 });
	await expect
		.poll(async () =>
			page.evaluate(() => {
				const registry = globalThis as {
					__kymoCanvas?: Element | null;
					__kymoBackdropVideo?: HTMLVideoElement | null;
					__kymoAudio?: HTMLAudioElement | null;
				};
				const currentCanvas = document.querySelector('canvas.kymo-canvas');
				const audio = document.querySelector('audio');
				return {
					oldCanvasDetached:
						registry.__kymoCanvas != null && !registry.__kymoCanvas.isConnected,
					newCanvasMounted:
						currentCanvas != null &&
						currentCanvas !== registry.__kymoCanvas &&
						currentCanvas.isConnected,
					oldVideoDetached:
						registry.__kymoBackdropVideo != null &&
						!registry.__kymoBackdropVideo.isConnected,
					backdropVideos: document.querySelectorAll('body > video').length,
					audioPersists:
						audio !== null && audio === registry.__kymoAudio && audio.isConnected,
					alerts: document.querySelectorAll('[role="alert"]').length
				};
			})
		)
		.toEqual({
			oldCanvasDetached: true,
			newCanvasMounted: true,
			oldVideoDetached: true,
			backdropVideos: 0,
			audioPersists: true,
			alerts: 0
		});
	await page.waitForTimeout(800);
	expect(await hasActiveWebGLContext(page)).toBe(true);

	await nav.getByRole('link', { name: 'Fullscreen', exact: true }).click();
	await expect(page).toHaveURL('/fullscreen');
	await expect(page.locator('canvas.kymo-canvas')).toBeVisible({ timeout: 60_000 });
	await expect(page.locator('body > video')).toHaveCount(1);
	await expect
		.poll(async () =>
			page.evaluate(() => {
				const registry = globalThis as {
					__kymoCanvas?: Element | null;
					__kymoBackdropVideo?: HTMLVideoElement | null;
				};
				const currentCanvas = document.querySelector('canvas.kymo-canvas');
				const video = document.querySelector('body > video');
				return {
					remountedCanvas:
						currentCanvas != null &&
						currentCanvas !== registry.__kymoCanvas &&
						currentCanvas.isConnected,
					remountedVideo:
						video != null &&
						video !== registry.__kymoBackdropVideo &&
						video.isConnected &&
						video.getAttribute('src') === '/backdrop.mp4'
				};
			})
		)
		.toEqual({ remountedCanvas: true, remountedVideo: true });
	await page.waitForTimeout(800);
	expect(await hasActiveWebGLContext(page)).toBe(true);
	await expect(page.getByRole('alert')).toHaveCount(0);
	expect(errors).toEqual([]);
});
