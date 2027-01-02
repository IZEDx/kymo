import { expect, test, type Page } from './fixtures';

const demoRoutes = [
	{ route: '/spectrum', label: 'Spectrum' },
	{ route: '/radial', label: 'Radial' },
	{ route: '/oscilloscope', label: 'Oscilloscope' },
	{ route: '/fullscreen', label: 'Fullscreen' },
	{ route: '/text', label: 'Text' },
	{ route: '/image', label: 'Image' },
	{ route: '/waveform', label: 'Waveform' },
	{ route: '/psyscope', label: 'Psyscope' },
	{ route: '/spatial', label: 'Spatial' },
	{ route: '/level', label: 'Level' },
	{ route: '/manipulation', label: 'Manipulation' },
	{ route: '/curve', label: 'Curve' }
] as const;

function canonicalRoute(route: string): string {
	return route === '/' ? '/' : `${route}/`;
}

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
		await expect(link).toHaveAttribute('href', canonicalRoute(route));
		await expect(page.getByRole('link', { name: label, exact: true })).toHaveCount(1);
	}
	await expect(page.getByRole('link', { name: /back to demos/i })).toHaveCount(0);
	const player = page.getByRole('region', { name: 'Audio player' });
	await expect(player).toBeVisible();
	await expect(page.locator('audio')).toHaveCount(1);
	await expect(page.locator('audio')).not.toHaveAttribute('controls', '');
	await expect(player.getByRole('combobox', { name: 'Track' })).toBeVisible();
	await expect(player.getByRole('combobox', { name: 'Buffered display' })).toHaveCount(0);
	await expect(player.getByRole('slider', { name: 'Playback position' })).toBeVisible();
	await expect(player.locator('.track-info, .track-title, .track-artist')).toHaveCount(0);
	for (const name of ['Previous track', 'Play', 'Next track', 'Mute']) {
		await expect(player.getByRole('button', { name, exact: true })).toBeVisible();
	}
	await expect(page.getByText('Now playing')).toHaveCount(0);
	await expect(page.locator('div.player')).toHaveCount(0);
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
		await expect(audio).toHaveCount(1, { timeout: 120_000 });
		await expect(audio).toHaveJSProperty('controls', false);
		await expect(audio).toBeHidden();
		const player = page.getByRole('region', { name: 'Audio player' });
		await expect(player).toBeVisible();
		await expect(player.locator('audio')).toHaveCount(1);
		await expect(player.getByRole('combobox', { name: 'Track' })).toBeVisible();
		await expect(player.getByRole('slider', { name: 'Playback position' })).toBeVisible();
		await expect(player.getByRole('button', { name: 'Previous track' })).toBeVisible();
		await expect(player.getByRole('button', { name: 'Play' })).toBeVisible();
		await expect(player.getByRole('button', { name: 'Next track' })).toBeVisible();
		await expect(player.getByRole('button', { name: 'Mute' })).toBeVisible();

		await expect(page.getByRole('link', { name: /back to demos/i })).toHaveCount(0);
		if (route === '/curve') {
			await expect(page.locator('.kymo-curve-editor')).toBeVisible();
			await expect(page.locator('.kymo-curve-surface')).toBeVisible();
			await page.waitForTimeout(200);
			expect(errors).toEqual([]);
			return;
		}
		const canvas = page.locator('canvas.kymo-canvas');
		const canvasTimeout = route === '/waveform' || route === '/psyscope' ? 120_000 : 45_000;
		await expect(canvas).toBeVisible({ timeout: canvasTimeout });
		if (route === '/waveform') {
			await expect(page.locator('p.status')).toHaveText(
				/BPM \d+ - [A-G][#b]? (major|minor) - \d+ onsets/,
				{ timeout: 120_000 }
			);
		}
		if (route === '/psyscope') {
			await expect(page.locator('p.status')).toHaveText(
				/BPM \d+ - beat-synced rolling window/,
				{ timeout: 120_000 }
			);
		}
		// Let a few frames render so shader compile/link errors surface.
		await page.waitForTimeout(800);
		await expect(canvas).toHaveAttribute('width', /\d+/);
		await expect(canvas).toHaveAttribute('height', /\d+/);
		expect(await hasActiveWebGLContext(page)).toBe(true);
		if (route === '/fullscreen' || route === '/psyscope') {
			const surface = await reactionSurface(page);
			expect(surface.canvasCount).toBe(1);
			expect(surface.sceneCount).toBe(1);
			expect(surface.sceneChildren[0]).toMatchObject({ tag: 'canvas' });
			expect(surface.sceneChildren[0]?.classes ?? []).toContain('kymo-canvas');
			const extraChildren = surface.sceneChildren.slice(1);
			expect(extraChildren.length).toBeGreaterThan(0);
			for (const child of extraChildren) {
				expect(child).toMatchObject({ tag: 'span' });
				expect(child.classes).toContain('kymo-layer-anchor');
			}
			expect(surface.container).toMatchObject({ tag: 'div' });
			expect(surface.container?.classes ?? []).toContain(
				route === '/fullscreen' ? 'stage' : 'panel'
			);
			expect(surface.containerChildren).toHaveLength(route === '/fullscreen' ? 2 : 1);
			expect(surface.containerChildren[0]).toMatchObject({ tag: 'div' });
			expect(surface.containerChildren[0]?.classes ?? []).toContain('kymo-scene');
			expect(surface.videosInSurface).toBe(0);
			if (route === '/fullscreen') {
				expect(surface.containerChildren[1]).toMatchObject({ tag: 'label' });
				expect(surface.containerChildren[1]?.classes ?? []).toContain('lfo-control');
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

test('fullscreen video layer load failure reports once and keeps the scene rendering', async ({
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
	await expect(canvas).toBeVisible({ timeout: 120_000 });
	const kymoErrors = () =>
		consoleErrors.filter((text) => text.includes('[kymo] scene frame error'));
	await expect.poll(() => kymoErrors().length, { timeout: 30_000 }).toBe(1);
	expect(kymoErrors()[0]).toContain('Video failed to load: "/backdrop.mp4"');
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

test('fullscreen LFO-driven brightness and saturation effects render after pre-analysis loads', async ({
	page
}) => {
	const errors = collectErrors(page);
	await page.goto('/fullscreen', { waitUntil: 'domcontentloaded' });
	const canvas = page.locator('canvas.kymo-canvas');
	await expect(canvas).toBeVisible({ timeout: 120_000 });
	const player = page.getByRole('region', { name: 'Audio player' });
	await expect(player.getByRole('progressbar', { name: 'Pre-analysis progress' })).toHaveCount(
		0,
		{
			timeout: 120_000
		}
	);
	// The demo renders the ordered LFO note-length labels from the core option table and updates live.
	const lfoSelect = page.getByLabel('LFO note length');
	await expect(lfoSelect).toHaveValue('1/2');
	expect(await lfoSelect.locator('option').allTextContents()).toEqual([
		'1/128',
		'1/64',
		'1/32',
		'1/16',
		'1/8',
		'1/4',
		'1/2',
		'1',
		'2',
		'4',
		'8'
	]);
	await lfoSelect.selectOption('32');
	await expect(lfoSelect).toHaveValue('32');
	await page.waitForTimeout(1200);
	expect(await hasActiveWebGLContext(page)).toBe(true);
	await expect(page.locator('body > video')).toHaveCount(1);
	await expect(page.getByRole('alert')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('fullscreen canvas fills the content area beside the sidebar player', async ({ page }) => {
	await page.goto('/fullscreen', { waitUntil: 'domcontentloaded' });
	const canvas = page.locator('canvas.kymo-canvas');
	await expect(canvas).toBeVisible({ timeout: 120_000 });
	await expect(page.locator('audio')).toHaveCount(1, { timeout: 120_000 });
	await expect(page.getByRole('navigation', { name: 'Demos' })).toBeVisible();
	const player = page.getByRole('region', { name: 'Audio player' });
	await expect(player).toBeVisible();
	await expect(player.locator('audio')).toHaveJSProperty('controls', false);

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
	// The player sits at the bottom of the sidebar; the canvas fills the full content column beside it.
	expect(playerBox.x).toBeGreaterThanOrEqual(sidebar.x - 1);
	expect(playerBox.right).toBeLessThanOrEqual(sidebar.right + 1);
	expect(playerBox.bottom).toBeLessThanOrEqual(sidebar.bottom + 1);
	expect(playerBox.right).toBeLessThanOrEqual(content.x + 1);
	expect(canvasBox.x).toBeGreaterThanOrEqual(content.x - 1);
	expect(canvasBox.y).toBeGreaterThanOrEqual(content.y - 1);
	expect(canvasBox.right).toBeLessThanOrEqual(content.right + 1);
	expect(canvasBox.bottom).toBeLessThanOrEqual(content.bottom + 1);
	expect(Math.abs(canvasBox.width - content.width)).toBeLessThanOrEqual(2);
	expect(Math.abs(canvasBox.height - content.height)).toBeLessThanOrEqual(2);
	expect(canvasBox.x).toBeGreaterThanOrEqual(sidebar.right - 1);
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
		await expect(page).toHaveURL(canonicalRoute(route));
		if (route === '/spectrum') {
			await expect(page.getByRole('heading', { name: 'Embedded spectrum' })).toBeVisible({
				timeout: 45_000
			});
		} else {
			await expect(page.locator('.stage')).toBeVisible({ timeout: 120_000 });
		}
		await expect(page.locator('canvas.kymo-canvas')).toBeVisible({ timeout: 120_000 });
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
	await expect(page).toHaveURL('/spatial/');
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
	await expect(page).toHaveURL('/waveform/');
	await expect(page.locator('canvas.kymo-canvas')).toBeVisible({ timeout: 120_000 });
	await expect(page.locator('p.status')).toHaveText(
		/BPM \d+ - [A-G][#b]? (major|minor) - \d+ onsets/,
		{ timeout: 120_000 }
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
	await expect(page.locator('canvas.kymo-canvas')).toBeVisible({ timeout: 120_000 });
	await expect(page.locator('body > video')).toHaveCount(1);
	await page.waitForTimeout(800);
	expect(await hasActiveWebGLContext(page)).toBe(true);
	await expect(page.getByRole('alert')).toHaveCount(0);

	await page.evaluate(() => {
		const registry = globalThis as {
			__kymoCanvas?: Element | null;
			__kymoVideoElement?: HTMLVideoElement | null;
			__kymoAudio?: HTMLAudioElement | null;
		};
		registry.__kymoCanvas = document.querySelector('canvas.kymo-canvas');
		registry.__kymoVideoElement = document.querySelector('body > video');
		registry.__kymoAudio = document.querySelector('audio');
	});

	await nav.getByRole('link', { name: 'Psyscope', exact: true }).click();
	await expect(page).toHaveURL('/psyscope/');
	await expect(page.locator('p.status')).toHaveText(/BPM \d+ - beat-synced rolling window/, {
		timeout: 120_000
	});
	await expect(page.locator('canvas.kymo-canvas')).toBeVisible({ timeout: 120_000 });
	await expect
		.poll(async () =>
			page.evaluate(() => {
				const registry = globalThis as {
					__kymoCanvas?: Element | null;
					__kymoVideoElement?: HTMLVideoElement | null;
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
						registry.__kymoVideoElement != null &&
						!registry.__kymoVideoElement.isConnected,
					videoElements: document.querySelectorAll('body > video').length,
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
			videoElements: 0,
			audioPersists: true,
			alerts: 0
		});
	await page.waitForTimeout(800);
	expect(await hasActiveWebGLContext(page)).toBe(true);

	await nav.getByRole('link', { name: 'Fullscreen', exact: true }).click();
	await expect(page).toHaveURL('/fullscreen/');
	await expect(page.locator('canvas.kymo-canvas')).toBeVisible({ timeout: 120_000 });
	await expect(page.locator('body > video')).toHaveCount(1);
	await expect
		.poll(async () =>
			page.evaluate(() => {
				const registry = globalThis as {
					__kymoCanvas?: Element | null;
					__kymoVideoElement?: HTMLVideoElement | null;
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
						video !== registry.__kymoVideoElement &&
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

test('sidebar player switches all tracks and keeps one shared audio element', async ({ page }) => {
	const errors = collectErrors(page);

	await page.goto('/', { waitUntil: 'domcontentloaded' });
	const player = page.getByRole('region', { name: 'Audio player' });
	await expect(player).toBeVisible();
	const select = player.getByRole('combobox', { name: 'Track' });
	await expect(select).toBeVisible();

	const options = await select.locator('option').evaluateAll((elements) =>
		elements.map((element) => ({
			value: (element as HTMLOptionElement).value,
			label: element.textContent?.trim()
		}))
	);
	expect(options).toEqual([
		{ value: 'dont-wake-us-up', label: "Don't Wake Us Up — ized" },
		{ value: 'lsd', label: 'LSD — ized' },
		{ value: 'sem-voce', label: 'Sem Voce — ized' },
		{ value: 'worth-it', label: 'Worth It — NAVEISDEAD' },
		{ value: '__local__', label: 'Open local file…' }
	]);

	await expect(select).toHaveValue('lsd');
	await expect(select.locator('option:checked')).toHaveText('LSD — ized');
	const audio = page.locator('audio');
	await expect(audio).toHaveCount(1);
	await expect(audio).toHaveAttribute('src', '/tracks/lsd.mp3');
	await tagAudio(page);

	await select.selectOption('worth-it');
	await expect(select).toHaveValue('worth-it');
	await expect(select.locator('option:checked')).toHaveText('Worth It — NAVEISDEAD');
	await expect(audio).toHaveAttribute('src', '/tracks/worth_it.m4a');
	expect(await audioPersists(page)).toBe(true);

	await player.getByRole('button', { name: 'Next track' }).click();
	await expect(select).toHaveValue('dont-wake-us-up');
	await expect(select.locator('option:checked')).toHaveText("Don't Wake Us Up — ized");
	await expect(audio).toHaveAttribute('src', '/tracks/dont_wake_us_up.mp3');

	await player.getByRole('button', { name: 'Previous track' }).click();
	await expect(select).toHaveValue('worth-it');
	await expect(audio).toHaveAttribute('src', '/tracks/worth_it.m4a');
	expect(await audioPersists(page)).toBe(true);
	await expect(page.locator('audio')).toHaveCount(1);
	expect(errors).toEqual([]);
});

test('waveform seeker seeks by pointer and keyboard and reflects playback position', async ({
	page
}) => {
	const errors = collectErrors(page);

	await page.goto('/spectrum', { waitUntil: 'domcontentloaded' });
	const player = page.getByRole('region', { name: 'Audio player' });
	const audio = page.locator('audio');
	await expect(audio).toHaveCount(1, { timeout: 120_000 });
	await page.waitForFunction(
		() => {
			const element = document.querySelector('audio');
			return (
				element instanceof HTMLAudioElement &&
				element.readyState >= 1 &&
				Number.isFinite(element.duration) &&
				element.duration > 10
			);
		},
		undefined,
		{ timeout: 120_000 }
	);
	const duration = await audio.evaluate((element) => (element as HTMLAudioElement).duration);
	const slider = player.getByRole('slider', { name: 'Playback position' });
	await expect(slider).toBeVisible();
	await expect(slider).not.toHaveAttribute('aria-disabled', 'true', { timeout: 30_000 });
	const box = await slider.boundingBox();
	expect(box).not.toBeNull();
	if (!box) return;

	await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
	await expect
		.poll(
			async () =>
				Math.abs(
					(await audio.evaluate((element) => (element as HTMLAudioElement).currentTime)) -
						duration * 0.5
				),
			{ timeout: 30_000 }
		)
		.toBeLessThan(Math.max(2, duration * 0.03));
	await expect
		.poll(
			async () => {
				const now = Number(await slider.getAttribute('aria-valuenow'));
				return Math.abs(now - duration * 0.5);
			},
			{ timeout: 30_000 }
		)
		.toBeLessThan(Math.max(2, duration * 0.03));
	await expect
		.poll(() => audio.evaluate((element) => !(element as HTMLAudioElement).seeking), {
			timeout: 30_000
		})
		.toBe(true);

	await slider.focus();
	await page.keyboard.press('Home');
	await expect
		.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).currentTime), {
			timeout: 30_000
		})
		.toBeLessThan(0.5);
	await page.keyboard.press('ArrowRight');
	await expect
		.poll(
			async () =>
				Math.abs(
					(await audio.evaluate((element) => (element as HTMLAudioElement).currentTime)) -
						Math.min(5, duration)
				),
			{ timeout: 30_000 }
		)
		.toBeLessThan(0.75);
	await page.keyboard.press('PageUp');
	await expect
		.poll(
			async () =>
				Math.abs(
					(await audio.evaluate((element) => (element as HTMLAudioElement).currentTime)) -
						Math.min(35, duration)
				),
			{ timeout: 30_000 }
		)
		.toBeLessThan(0.75);
	await page.keyboard.press('End');
	await expect
		.poll(
			async () =>
				Math.abs(
					(await audio.evaluate((element) => (element as HTMLAudioElement).currentTime)) -
						duration
				),
			{ timeout: 30_000 }
		)
		.toBeLessThan(0.75);
	expect(errors).toEqual([]);
});

test('renders the default waveform buffered tier in the player and shows all four modes in the waveform showcase', async ({
	page
}) => {
	const errors = collectErrors(page);
	await page.goto('/waveform', { waitUntil: 'domcontentloaded' });
	const player = page.getByRole('region', { name: 'Audio player' });
	await expect(player.getByRole('combobox', { name: 'Buffered display' })).toHaveCount(0);
	await expect(player.getByRole('slider', { name: 'Playback position' })).toBeVisible();
	await expect(player.locator('.kymo-waveform-muted path')).toHaveCount(1, { timeout: 120_000 });
	await expect(player.locator('.kymo-waveform-buffered-region')).toHaveCount(0);
	await expect(player.locator('.kymo-waveform-buffer-line')).toHaveCount(0);

	// Force a deterministic buffered range beyond the playhead and notify the player's audio listener.
	await page.evaluate(() => {
		const audio = document.querySelector('audio');
		if (!(audio instanceof HTMLAudioElement)) throw new Error('Missing shared audio element.');
		const end = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 120;
		Object.defineProperty(audio, 'buffered', {
			configurable: true,
			value: { length: 1, start: () => 0, end: () => end }
		});
		audio.dispatchEvent(new Event('progress'));
	});
	await expect(player.locator('.kymo-waveform-buffered-wave')).toHaveCount(1);
	await expect(player.locator('.kymo-waveform-buffered-wave path')).toHaveCount(1);
	await expect(player.locator('.kymo-waveform-buffered-region')).toHaveCount(0);
	await expect(player.locator('.kymo-waveform-buffer-line')).toHaveCount(0);

	const showcaseItem = (label: string) =>
		page.locator('.showcase-item').filter({ hasText: label });
	const lineItem = showcaseItem('Line');
	await expect(lineItem.locator('.kymo-waveform-buffer-line')).toHaveCount(1);
	await expect(lineItem.locator('.kymo-waveform-buffered-region')).toHaveCount(0);
	await expect(lineItem.locator('.kymo-waveform-buffered-wave')).toHaveCount(0);

	const regionItem = showcaseItem('Region');
	await expect(regionItem.locator('.kymo-waveform-buffered-region')).toHaveCount(1);
	await expect(regionItem.locator('.kymo-waveform-buffer-line')).toHaveCount(0);
	await expect(regionItem.locator('.kymo-waveform-buffered-wave')).toHaveCount(0);

	const waveformItem = showcaseItem('Waveform (default)');
	await expect(waveformItem.locator('.kymo-waveform-buffered-wave')).toHaveCount(1);
	await expect(waveformItem.locator('.kymo-waveform-buffered-region')).toHaveCount(0);
	await expect(waveformItem.locator('.kymo-waveform-buffer-line')).toHaveCount(0);
	await expect(waveformItem.locator('.kymo-waveform-played path')).toHaveCount(1);

	const noneItem = showcaseItem('None');
	await expect(noneItem.locator('.kymo-waveform-buffer-line')).toHaveCount(0);
	await expect(noneItem.locator('.kymo-waveform-buffered-region')).toHaveCount(0);
	await expect(noneItem.locator('.kymo-waveform-buffered-wave')).toHaveCount(0);

	const showcase = page.getByRole('region', { name: 'Buffered display modes' });
	await expect(showcase.getByRole('slider')).toHaveCount(4);
	expect(errors).toEqual([]);
});

test('play/pause and transport controls update playback state and continue across tracks', async ({
	page
}) => {
	const errors = collectErrors(page);

	await page.goto('/spectrum', { waitUntil: 'domcontentloaded' });
	const player = page.getByRole('region', { name: 'Audio player' });
	await expect(player).toBeVisible();
	// Keep the test independent of real audio output while exercising the actual control wiring and media events.
	await page.evaluate(() => {
		const audio = document.querySelector('audio');
		if (!(audio instanceof HTMLAudioElement)) throw new Error('Missing shared audio element.');
		let paused = true;
		Object.defineProperty(audio, 'paused', { configurable: true, get: () => paused });
		audio.play = () => {
			paused = false;
			audio.dispatchEvent(new Event('play'));
			return Promise.resolve();
		};
		audio.pause = () => {
			paused = true;
			audio.dispatchEvent(new Event('pause'));
		};
	});

	const playButton = player.getByRole('button', { name: 'Play' });
	await expect(playButton).toBeVisible();
	await playButton.click();
	await expect(player.getByRole('button', { name: 'Pause' })).toBeVisible();
	expect(
		await page.locator('audio').evaluate((element) => (element as HTMLAudioElement).paused)
	).toBe(false);

	await player.getByRole('button', { name: 'Next track' }).click();
	await expect(
		player.getByRole('combobox', { name: 'Track' }).locator('option:checked')
	).toHaveText('Sem Voce — ized');
	await expect(page.locator('audio')).toHaveAttribute('src', '/tracks/sem_voce.mp3');
	await expect(player.getByRole('button', { name: 'Pause' })).toBeVisible();
	expect(
		await page.locator('audio').evaluate((element) => (element as HTMLAudioElement).paused)
	).toBe(false);

	await player.getByRole('button', { name: 'Pause' }).click();
	await expect(player.getByRole('button', { name: 'Play' })).toBeVisible();
	expect(
		await page.locator('audio').evaluate((element) => (element as HTMLAudioElement).paused)
	).toBe(true);
	expect(errors).toEqual([]);
});

test('volume slider expands on hover and keyboard focus, syncs audio volume and mute preserves it', async ({
	page
}) => {
	const errors = collectErrors(page);

	await page.goto('/', { waitUntil: 'domcontentloaded' });
	const player = page.getByRole('region', { name: 'Audio player' });
	const audio = page.locator('audio');
	const muteButton = player.getByRole('button', { name: 'Mute' });
	const slider = player.getByRole('slider', { name: 'Volume' });
	await expect(muteButton).toBeVisible();
	await expect(slider).toHaveCount(1);

	expect(await slider.evaluate((element) => element.getBoundingClientRect().width)).toBe(0);
	await muteButton.hover();
	await expect
		.poll(() => slider.evaluate((element) => element.getBoundingClientRect().width))
		.toBeGreaterThan(30);

	await page.mouse.move(0, 0);
	await expect
		.poll(() => slider.evaluate((element) => element.getBoundingClientRect().width))
		.toBe(0);

	await player.getByRole('button', { name: 'Next track' }).focus();
	await page.keyboard.press('Tab');
	await expect(slider).toBeFocused();
	await expect
		.poll(() => slider.evaluate((element) => element.getBoundingClientRect().width))
		.toBeGreaterThan(30);

	await slider.evaluate((element) => {
		if (!(element instanceof HTMLInputElement)) throw new Error('Volume slider missing.');
		element.value = '0.35';
		element.dispatchEvent(new Event('input', { bubbles: true }));
	});
	await expect
		.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).volume))
		.toBeCloseTo(0.35, 2);
	await expect(slider).toHaveAttribute('aria-valuetext', '35%');

	await muteButton.click();
	await expect(player.getByRole('button', { name: 'Unmute' })).toBeVisible();
	expect(await audio.evaluate((element) => (element as HTMLAudioElement).muted)).toBe(true);
	expect(await audio.evaluate((element) => (element as HTMLAudioElement).volume)).toBeCloseTo(
		0.35,
		2
	);

	await player.getByRole('button', { name: 'Unmute' }).click();
	await expect(player.getByRole('button', { name: 'Mute' })).toBeVisible();
	expect(await audio.evaluate((element) => (element as HTMLAudioElement).muted)).toBe(false);
	expect(await audio.evaluate((element) => (element as HTMLAudioElement).volume)).toBeCloseTo(
		0.35,
		2
	);
	expect(errors).toEqual([]);
});

test('switching tracks refreshes pre-analysis and waveform on a visualization page', async ({
	page
}) => {
	const errors = collectErrors(page);

	await page.goto('/waveform', { waitUntil: 'domcontentloaded' });
	const player = page.getByRole('region', { name: 'Audio player' });
	await expect(page.locator('p.status')).toHaveText(
		/BPM \d+ - [A-G][#b]? (major|minor) - \d+ onsets/,
		{ timeout: 120_000 }
	);
	await expect(player.locator('.kymo-waveform-muted path')).toHaveCount(1, { timeout: 120_000 });
	const initialPath = await player.locator('.kymo-waveform-muted path').getAttribute('d');
	expect(initialPath?.length).toBeGreaterThan(0);

	await player.getByRole('combobox', { name: 'Track' }).selectOption('worth-it');
	await expect(
		player.getByRole('combobox', { name: 'Track' }).locator('option:checked')
	).toHaveText('Worth It — NAVEISDEAD');
	await expect(page.locator('audio')).toHaveAttribute('src', '/tracks/worth_it.m4a');
	await expect(page.locator('p.status')).toHaveText(
		/BPM \d+ - [A-G][#b]? (major|minor) - \d+ onsets/,
		{ timeout: 120_000 }
	);
	await expect
		.poll(
			async () => {
				const path = await player.locator('.kymo-waveform-muted path').getAttribute('d');
				return path !== null && path.length > 0 && path !== initialPath;
			},
			{ timeout: 120_000 }
		)
		.toBe(true);
	await expect(page.locator('canvas.kymo-canvas')).toBeVisible();
	await expect(page.getByRole('alert')).toHaveCount(0);
	expect(errors).toEqual([]);
});

type EnvelopeGeometry = {
	count: number;
	firstStep: number;
	lastStep: number;
	amplitudes: number[];
};

/** Parse the demo player's rendered WaveformSeeker SVG path back into sample amplitudes. */
function parseEnvelopePath(d: string): EnvelopeGeometry {
	const tokens = d
		.replace(/^M\s+/, '')
		.replace(/\s+Z$/, '')
		.split(/\s+L\s+/);
	const points = tokens.map((token) => token.trim().split(/\s+/).map(Number));
	const count = points.length / 2;
	const top = points.slice(0, count);
	const amplitudes = top.map(([, y]) => {
		const half = 50 - y;
		return half <= 0.601 ? 0 : half / 48;
	});
	return {
		count,
		firstStep: top.length > 1 ? top[1][0] - top[0][0] : 0,
		lastStep: top.length > 1 ? top[top.length - 1][0] - top[top.length - 2][0] : 0,
		amplitudes
	};
}

test('demo player waveform uses preAnalysis.waveform with a dynamic non-saturated 256-sample envelope', async ({
	page
}) => {
	const errors = collectErrors(page);
	const tracks = [
		{ id: 'lsd', title: 'LSD' },
		{ id: 'dont-wake-us-up', title: "Don't Wake Us Up" }
	];

	await page.goto('/waveform', { waitUntil: 'domcontentloaded' });
	const player = page.getByRole('region', { name: 'Audio player' });
	const select = player.getByRole('combobox', { name: 'Track' });
	const status = page.locator('p.status');
	const pathLocator = player.locator('.kymo-waveform-muted path');
	await expect(pathLocator).toHaveCount(1, { timeout: 120_000 });
	let previousPath = await pathLocator.getAttribute('d');

	for (const track of tracks) {
		if (track.id !== 'lsd') {
			const before = previousPath;
			await select.selectOption(track.id);
			await expect(select.locator('option:checked')).toContainText(track.title);
			await expect
				.poll(
					async () => {
						const current = await pathLocator.getAttribute('d');
						const statusText = await status.textContent();
						return (
							current !== null &&
							current !== before &&
							/BPM \d+ - [A-G][#b]? (major|minor) - \d+ onsets/.test(statusText ?? '')
						);
					},
					{ timeout: 120_000 }
				)
				.toBe(true);
			previousPath = await pathLocator.getAttribute('d');
		}
		await expect(status).toHaveText(/BPM \d+ - [A-G][#b]? (major|minor) - \d+ onsets/, {
			timeout: 120_000
		});
		const d = await pathLocator.getAttribute('d');
		expect(d).not.toBeNull();
		if (!d) continue;
		const geometry = parseEnvelopePath(d);
		// 256 fixed buckets from preAnalysis.waveform (not WaveformSeeker's 400-sample loudest-of-N downsampling).
		expect(geometry.count).toBe(256);
		expect(geometry.firstStep).toBeGreaterThan(0.38);
		expect(geometry.firstStep).toBeLessThan(0.4);
		expect(geometry.lastStep).toBeGreaterThan(0.38);
		expect(geometry.lastStep).toBeLessThan(0.4);
		const amplitudes = geometry.amplitudes;
		expect(amplitudes.every((value) => Number.isFinite(value) && value >= 0)).toBe(true);
		const max = Math.max(...amplitudes);
		expect(max).toBeGreaterThan(0.88);
		expect(max).toBeLessThanOrEqual(0.901);
		const saturated = amplitudes.filter((value) => value >= 0.9).length / amplitudes.length;
		expect(saturated).toBeLessThanOrEqual(0.02);
		// Quiet sections stay well below the loud body: real dynamics, not a flat saturated block.
		const sorted = [...amplitudes].sort((a, b) => a - b);
		const p10 = sorted[Math.floor(sorted.length * 0.1)];
		const belowSixtyPercent = amplitudes.filter((value) => value < 0.6).length;
		expect(max - p10).toBeGreaterThan(0.2);
		expect(belowSixtyPercent).toBeGreaterThanOrEqual(20);
	}
	expect(errors).toEqual([]);
});

test('demo stays responsive while pre-analysis runs and renders the waveform', async ({ page }) => {
	const errors = collectErrors(page);
	await page.addInitScript(() => {
		const hb = {
			frames: 0,
			ticks: 0,
			maxFrameGap: 0,
			maxTickGap: 0,
			longTasks: [] as number[]
		};
		(window as unknown as { __kymoHeartbeat: typeof hb }).__kymoHeartbeat = hb;
		let lastFrame = 0;
		let lastTick = 0;
		const frame = (time: number) => {
			if (lastFrame > 0) hb.maxFrameGap = Math.max(hb.maxFrameGap, time - lastFrame);
			lastFrame = time;
			hb.frames += 1;
			requestAnimationFrame(frame);
		};
		requestAnimationFrame(frame);
		setInterval(() => {
			const now = performance.now();
			if (lastTick > 0) hb.maxTickGap = Math.max(hb.maxTickGap, now - lastTick);
			lastTick = now;
			hb.ticks += 1;
		}, 10);
		new PerformanceObserver((list) => {
			for (const entry of list.getEntries()) hb.longTasks.push(entry.duration);
		}).observe({ entryTypes: ['longtask'] });
	});

	await page.goto('/waveform', { waitUntil: 'domcontentloaded' });
	await expect(page.getByRole('navigation', { name: 'Demos' })).toBeVisible({ timeout: 30_000 });
	const status = page.locator('p.status');
	await expect(status).toHaveText(/Analyzing .+\.\.\. \d+%/, { timeout: 30_000 });
	const player = page.getByRole('region', { name: 'Audio player' });
	const loadingStatus = player.getByRole('status');
	await expect(loadingStatus).toContainText(/Analyzing .+ \d+%/);
	await expect(player.getByRole('progressbar', { name: 'Pre-analysis progress' })).toBeVisible();

	// The shell and loading state are interactive while analysis slices run.
	const heartbeatBefore = await page.evaluate(() => {
		const hb = (window as unknown as { __kymoHeartbeat: { frames: number; ticks: number } })
			.__kymoHeartbeat;
		return { frames: hb.frames, ticks: hb.ticks };
	});
	const mute = player.getByRole('button', { name: 'Mute' });
	const clickStarted = Date.now();
	await mute.click({ timeout: 2000 });
	await expect(player.getByRole('button', { name: 'Unmute' })).toBeVisible({ timeout: 2000 });
	expect(Date.now() - clickStarted).toBeLessThan(1500);
	await player.getByRole('button', { name: 'Unmute' }).click();
	const heartbeatAfter = await page.evaluate(() => {
		const hb = (window as unknown as { __kymoHeartbeat: { frames: number; ticks: number } })
			.__kymoHeartbeat;
		return { frames: hb.frames, ticks: hb.ticks };
	});
	expect(heartbeatAfter.frames).toBeGreaterThan(heartbeatBefore.frames + 1);
	expect(heartbeatAfter.ticks).toBeGreaterThan(heartbeatBefore.ticks + 1);
	const waitBefore = heartbeatAfter;
	await page.waitForTimeout(300);
	const waitAfter = await page.evaluate(() => {
		const hb = (window as unknown as { __kymoHeartbeat: { frames: number; ticks: number } })
			.__kymoHeartbeat;
		return { frames: hb.frames, ticks: hb.ticks };
	});
	expect(waitAfter.frames).toBeGreaterThan(waitBefore.frames + 3);
	expect(waitAfter.ticks).toBeGreaterThan(waitBefore.ticks + 5);

	await expect(status).toHaveText(/BPM \d+ - [A-G][#b]? (major|minor) - \d+ onsets/, {
		timeout: 120_000
	});
	await expect(page.locator('canvas.kymo-canvas')).toBeVisible({ timeout: 30_000 });
	await expect(player.locator('.kymo-waveform-muted path')).toHaveCount(1, { timeout: 30_000 });
	const finalMetrics = await page.evaluate(() => {
		const hb = (
			window as unknown as {
				__kymoHeartbeat: {
					frames: number;
					ticks: number;
					maxFrameGap: number;
					maxTickGap: number;
					longTasks: number[];
				};
			}
		).__kymoHeartbeat;
		return { ...hb, longestTask: Math.max(0, ...hb.longTasks) };
	});
	expect(finalMetrics.frames).toBeGreaterThan(20);
	expect(finalMetrics.ticks).toBeGreaterThan(20);
	// Old synchronous analysis blocked in one ~6 s task; cooperative slices keep long tasks far below that.
	expect(finalMetrics.longestTask).toBeLessThan(1500);
	expect(errors).toEqual([]);
});

test('narrow mobile layout keeps the sidebar player controls usable without horizontal overflow', async ({
	page
}) => {
	const errors = collectErrors(page);
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/', { waitUntil: 'domcontentloaded' });
	const player = page.getByRole('region', { name: 'Audio player' });
	await expect(player).toBeVisible();
	const select = player.getByRole('combobox', { name: 'Track' });
	await expect(select).toBeVisible();
	await expect(player.getByRole('slider', { name: 'Playback position' })).toBeVisible();
	for (const name of ['Previous track', 'Play', 'Next track', 'Mute']) {
		await expect(player.getByRole('button', { name, exact: true })).toBeVisible();
	}
	await expect(page.getByRole('heading', { name: 'Kymo' })).toBeVisible();
	const overflow = await page.evaluate(() => ({
		scrollWidth: document.documentElement.scrollWidth,
		innerWidth: window.innerWidth
	}));
	expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth + 1);
	const boxes = await page.evaluate(() => {
		const rect = (selector: string) => {
			const element = document.querySelector(selector);
			if (!element) return null;
			const box = element.getBoundingClientRect();
			return { left: box.left, right: box.right, top: box.top, bottom: box.bottom };
		};
		return {
			player: rect('[aria-label="Audio player"]'),
			select: rect('select[aria-label="Track"]'),
			content: rect('main.content')
		};
	});
	expect(boxes.player).not.toBeNull();
	expect(boxes.select).not.toBeNull();
	expect(boxes.content).not.toBeNull();
	if (!boxes.player || !boxes.select || !boxes.content) return;
	expect(boxes.player.left).toBeGreaterThanOrEqual(-1);
	expect(boxes.player.right).toBeLessThanOrEqual(391);
	expect(boxes.select.left).toBeGreaterThanOrEqual(-1);
	expect(boxes.select.right).toBeLessThanOrEqual(391);

	await select.selectOption('sem-voce');
	await expect(select).toHaveValue('sem-voce');
	await expect(select.locator('option:checked')).toHaveText('Sem Voce — ized');
	await expect(page.locator('audio')).toHaveAttribute('src', '/tracks/sem_voce.mp3');
	expect(errors).toEqual([]);
});

function makeWavBuffer(seconds = 1, sampleRate = 8000): Buffer {
	const samples = Math.floor(seconds * sampleRate);
	const dataSize = samples * 2;
	const buffer = Buffer.alloc(44 + dataSize);
	buffer.write('RIFF', 0);
	buffer.writeUInt32LE(36 + dataSize, 4);
	buffer.write('WAVE', 8);
	buffer.write('fmt ', 12);
	buffer.writeUInt32LE(16, 16);
	buffer.writeUInt16LE(1, 20);
	buffer.writeUInt16LE(1, 22);
	buffer.writeUInt32LE(sampleRate, 24);
	buffer.writeUInt32LE(sampleRate * 2, 28);
	buffer.writeUInt16LE(2, 32);
	buffer.writeUInt16LE(16, 34);
	buffer.write('data', 36);
	buffer.writeUInt32LE(dataSize, 40);
	for (let index = 0; index < samples; index += 1) {
		const sample = Math.round(
			Math.sin((2 * Math.PI * 440 * index) / sampleRate) * 0.25 * 32767
		);
		buffer.writeInt16LE(sample, 44 + index * 2);
	}
	return buffer;
}

test('local file selection plays through the shared player, seeks and revokes its object URL', async ({
	page
}) => {
	const errors = collectErrors(page);
	await page.addInitScript(() => {
		const created: string[] = [];
		const revoked: string[] = [];
		const create = URL.createObjectURL.bind(URL);
		const revoke = URL.revokeObjectURL.bind(URL);
		URL.createObjectURL = (value: Blob | MediaSource) => {
			const url = create(value);
			created.push(url);
			return url;
		};
		URL.revokeObjectURL = (url: string) => {
			revoked.push(url);
			revoke(url);
		};
		const registry = globalThis as {
			__kymoObjectUrls?: { created: string[]; revoked: string[] };
		};
		registry.__kymoObjectUrls = { created, revoked };
	});

	await page.goto('/spectrum', { waitUntil: 'domcontentloaded' });
	const player = page.getByRole('region', { name: 'Audio player' });
	const select = player.getByRole('combobox', { name: 'Track' });
	await expect(select).toBeVisible();
	const audio = page.locator('audio');
	await expect(audio).toHaveAttribute('src', '/tracks/lsd.mp3');
	await tagAudio(page);

	const chooserPromise = page.waitForEvent('filechooser');
	await select.selectOption('__local__');
	const chooser = await chooserPromise;
	await chooser.setFiles({
		name: 'local-tone.wav',
		mimeType: 'audio/wav',
		buffer: makeWavBuffer()
	});

	await expect(select).toHaveValue('local-file');
	await expect(select.locator('option:checked')).toHaveText('local-tone.wav — Local file');
	const blobUrl = await audio.getAttribute('src');
	expect(blobUrl?.startsWith('blob:')).toBe(true);
	expect(await audioPersists(page)).toBe(true);
	await expect(page.locator('audio')).toHaveCount(1);
	await page.waitForFunction(
		() => {
			const element = document.querySelector('audio');
			return (
				element instanceof HTMLAudioElement &&
				element.readyState >= 2 &&
				element.seekable.length > 0 &&
				Number.isFinite(element.duration) &&
				element.duration > 0.5
			);
		},
		undefined,
		{ timeout: 30_000 }
	);

	const slider = player.getByRole('slider', { name: 'Playback position' });
	await expect(slider).not.toHaveAttribute('aria-disabled', 'true', { timeout: 30_000 });
	const box = await slider.boundingBox();
	expect(box).not.toBeNull();
	if (!box) return;
	await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
	await expect
		.poll(async () =>
			Math.abs(
				(await audio.evaluate((element) => (element as HTMLAudioElement).currentTime)) - 0.5
			)
		)
		.toBeLessThan(0.25);

	const objectUrls = () =>
		page.evaluate(() => {
			const registry = globalThis as {
				__kymoObjectUrls?: { created: string[]; revoked: string[] };
			};
			return registry.__kymoObjectUrls ?? { created: [], revoked: [] };
		});
	expect((await objectUrls()).created).toContain(blobUrl);
	expect((await objectUrls()).revoked).not.toContain(blobUrl);

	// Local playback state, pre-analysis and the selected filename persist across client-side navigation.
	await page
		.getByRole('navigation', { name: 'Demos' })
		.getByRole('link', { name: 'Waveform', exact: true })
		.click();
	await expect(page).toHaveURL('/waveform/');
	await expect(page.locator('canvas.kymo-canvas')).toBeVisible({ timeout: 120_000 });
	await expect(page.locator('p.status')).toHaveText(
		/BPM \d+ - [A-G][#b]? (major|minor) - \d+ onsets/,
		{ timeout: 120_000 }
	);
	await expect(
		player.getByRole('combobox', { name: 'Track' }).locator('option:checked')
	).toHaveText('local-tone.wav — Local file');
	expect(await audio.getAttribute('src')).toBe(blobUrl);
	expect(await audioPersists(page)).toBe(true);
	await expect(page.locator('audio')).toHaveCount(1);

	// Replacing the local track with a bundled track revokes its object URL cleanly.
	await select.selectOption('lsd');
	await expect(select.locator('option:checked')).toHaveText('LSD — ized');
	await expect(audio).toHaveAttribute('src', '/tracks/lsd.mp3');
	await expect.poll(async () => (await objectUrls()).revoked.includes(blobUrl ?? '')).toBe(true);
	expect(errors).toEqual([]);
});
