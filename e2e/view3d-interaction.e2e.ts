import { expect, test, type Page } from './fixtures';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { createServer, type ViteDevServer } from 'vite';

const STORAGE_KEY = 'kymo.debug.layers3d';
const repoRoot = fileURLToPath(new URL('..', import.meta.url));

async function openLevel(page: Page): Promise<void> {
	await page.goto('/level/', { waitUntil: 'domcontentloaded' });
	await expect(page.locator('canvas.kymo-canvas')).toBeVisible({ timeout: 45_000 });
	await expect(page.locator('.kymo-scene')).toHaveAttribute('data-debug-3d', 'false');
	await expect(page.getByTestId('view3d-enabled')).toHaveText('off');
	await expect(page.getByTestId('view3d-yaw')).toHaveText('yaw -20.0');
	await expect(page.getByTestId('view3d-pitch')).toHaveText('pitch 28.0');
	await expect(page.getByTestId('view3d-zoom')).toHaveText('zoom 1.00');
}

async function enable3D(page: Page): Promise<void> {
	const button = page.getByRole('button', { name: '3D layers view' });
	await expect(button).toHaveAttribute('aria-pressed', 'false');
	await button.click();
	await expect(button).toHaveAttribute('aria-pressed', 'true');
	await expect(page.locator('.kymo-scene')).toHaveAttribute('data-debug-3d', 'true');
	await expect(page.getByTestId('view3d-enabled')).toHaveText('on');
}

async function canvasCenter(page: Page): Promise<{ x: number; y: number }> {
	const box = await page.locator('canvas.kymo-canvas').boundingBox();
	if (!box) throw new Error('Missing canvas box.');
	return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function canvasStyle(page: Page): Promise<{ cursor: string; touchAction: string }> {
	return page.locator('canvas.kymo-canvas').evaluate((canvas) => {
		const style = getComputedStyle(canvas);
		const inline = canvas.style;
		return {
			cursor: inline.cursor || style.cursor,
			touchAction: inline.touchAction
		};
	});
}

function parseOutlinePath(d: string): Array<{ x: number; y: number }> {
	const numbers = [...d.matchAll(/-?\d+(?:\.\d+)?/g)].map((match) => Number(match[0]));
	const points: Array<{ x: number; y: number }> = [];
	for (let index = 0; index + 1 < numbers.length; index += 2) {
		points.push({ x: numbers[index], y: numbers[index + 1] });
	}
	return points;
}

async function outlineCenter(page: Page, layerId: string): Promise<{ x: number; y: number }> {
	const selector = `svg.kymo-outline-overlay [data-outline-scope="layer"][data-layer-id="${layerId}"]`;
	const d = await page.locator(selector).getAttribute('d');
	if (!d) throw new Error(`Missing outline path for ${layerId}.`);
	const points = parseOutlinePath(d);
	const center = points.reduce(
		(sum, point) => ({
			x: sum.x + point.x / points.length,
			y: sum.y + point.y / points.length
		}),
		{ x: 0, y: 0 }
	);
	const box = await page.locator('canvas.kymo-canvas').boundingBox();
	if (!box) throw new Error('Missing canvas box.');
	return { x: box.x + center.x, y: box.y + center.y };
}

test.describe('3D view and pointer interactions on /level', () => {
	test('debug 3D button, outlines in 3D, config controls, collapse/debug-off and persistence', async ({
		page
	}) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
		page.on('console', (message) => {
			if (message.type() === 'error') errors.push(`console: ${message.text()}`);
		});
		await openLevel(page);
		const scene = page.locator('.kymo-scene');
		const overlay = page.locator('svg.kymo-outline-overlay');
		const solid = overlay.locator(
			'[data-outline-scope="layer"][data-layer-id="outline-solid"]'
		);
		await expect(overlay).toBeVisible();
		await expect(solid).toHaveCount(1);
		await expect(overlay.locator('[data-outline-scope="scene"]')).toHaveCount(0);
		expect(await overlay.evaluate((element) => getComputedStyle(element).pointerEvents)).toBe(
			'none'
		);
		const flatPath = await solid.getAttribute('d');
		const flatBox = await page.locator('canvas.kymo-canvas').boundingBox();
		if (!flatBox) throw new Error('Missing canvas box.');

		// Default engine 3D is off: default cursor and no touch-action interception.
		expect(await canvasStyle(page)).toEqual({ cursor: 'default', touchAction: '' });

		await enable3D(page);
		// Outlines stay visible and project with the layers; muted scene bounds are added per outlined layer.
		await expect(overlay).toBeVisible();
		await expect(solid).toHaveCount(1);
		await expect.poll(async () => solid.getAttribute('d')).not.toBe(flatPath);
		const layerPaths = await overlay
			.locator('path[data-outline-scope="layer"]')
			.evaluateAll((nodes) =>
				nodes.map((node) => ({
					id: node.getAttribute('data-layer-id'),
					style: node.getAttribute('data-outline-style'),
					thickness: node.getAttribute('stroke-width'),
					color: node.getAttribute('stroke'),
					d: node.getAttribute('d')
				}))
			);
		expect(layerPaths.map((entry) => entry.id).sort()).toEqual([
			'level-horizontal',
			'level-vertical',
			'outline-solid'
		]);
		for (const entry of layerPaths) {
			expect(entry.d).not.toBeNull();
			expect(parseOutlinePath(entry.d ?? '').length).toBeGreaterThanOrEqual(4);
		}
		const scenePaths = await overlay
			.locator('path[data-outline-scope="scene"]')
			.evaluateAll((nodes) =>
				nodes.map((node) => ({
					id: node.getAttribute('data-layer-id'),
					style: node.getAttribute('data-outline-style'),
					thickness: node.getAttribute('stroke-width'),
					color: node.getAttribute('stroke')
				}))
			);
		expect(scenePaths.map((entry) => entry.id).sort()).toEqual([
			'level-horizontal',
			'level-vertical',
			'outline-solid'
		]);
		for (const sceneEntry of scenePaths) {
			const layerEntry = layerPaths.find((entry) => entry.id === sceneEntry.id);
			expect(sceneEntry.style).toBe(layerEntry?.style);
			expect(sceneEntry.thickness).toBe(layerEntry?.thickness);
			expect(sceneEntry.color).toMatch(/0\.400\)$/);
			expect(sceneEntry.color).not.toBe(layerEntry?.color);
		}
		const sceneSolid = overlay.locator(
			'[data-outline-scope="scene"][data-layer-id="outline-solid"]'
		);
		const sceneSolidPoints = parseOutlinePath((await sceneSolid.getAttribute('d')) ?? '');
		expect(sceneSolidPoints.length).toBe(4);
		expect(sceneSolidPoints[0]).toEqual({ x: 0, y: 0 });
		expect(sceneSolidPoints[1]?.x).toBeCloseTo(flatBox.width, 0);
		expect(sceneSolidPoints[1]?.y).toBe(0);
		expect(sceneSolidPoints[2]?.x).toBeCloseTo(flatBox.width, 0);
		expect(sceneSolidPoints[2]?.y).toBeCloseTo(flatBox.height, 0);
		expect(sceneSolidPoints[3]?.x).toBe(0);
		expect(sceneSolidPoints[3]?.y).toBeCloseTo(flatBox.height, 0);
		// Projected corners are absolute path coordinates without a transform attribute.
		await expect(solid).not.toHaveAttribute('transform', /.+/);
		expect(await canvasStyle(page)).toEqual({ cursor: 'grab', touchAction: 'none' });

		// Config toggles drive cursor and readout.
		const rotateToggle = page.getByTestId('rotate-toggle');
		const zoomToggle = page.getByTestId('zoom-toggle');
		await rotateToggle.click();
		await expect(rotateToggle).toHaveAttribute('aria-pressed', 'false');
		await expect(page.getByTestId('view3d-rotate')).toHaveText('rotate off');
		expect((await canvasStyle(page)).cursor).toBe('zoom-in');
		await zoomToggle.click();
		await expect(zoomToggle).toHaveAttribute('aria-pressed', 'false');
		await expect(page.getByTestId('view3d-zoom-control')).toHaveText('zoomControl off');
		expect(await canvasStyle(page)).toEqual({ cursor: 'default', touchAction: '' });
		await rotateToggle.click();
		await expect(page.getByTestId('view3d-rotate')).toHaveText('rotate on');
		await zoomToggle.click();
		await expect(zoomToggle).toHaveAttribute('aria-pressed', 'true');
		// Engine-applied config drives the cursor/touch-action immediately (readout is polled).
		expect(await canvasStyle(page)).toEqual({ cursor: 'grab', touchAction: 'none' });

		const rotateButtonSelect = page.getByTestId('rotate-button');
		await rotateButtonSelect.selectOption('middle');
		await expect(page.getByTestId('view3d-button')).toHaveText('middle');
		await rotateButtonSelect.selectOption('left');
		await expect(page.getByTestId('view3d-button')).toHaveText('left');

		// Toggling debug off unmounts the panel and disables 3D in button mode; outlines remain visible and scene
		// bounds disappear in flat mode.
		const debugToggle = page.getByTestId('debug-toggle');
		await debugToggle.click();
		await expect(page.getByTestId('kymo-debug-panel')).toHaveCount(0);
		await expect(scene).toHaveAttribute('data-debug-3d', 'false');
		await expect(page.getByTestId('view3d-enabled')).toHaveText('off');
		await expect(overlay).toBeVisible();
		await expect(overlay.locator('[data-outline-scope="scene"]')).toHaveCount(0);
		await debugToggle.click();
		await expect(page.getByTestId('kymo-debug-panel')).toBeVisible();
		await expect(scene).toHaveAttribute('data-debug-3d', 'true');
		await expect(page.getByTestId('view3d-enabled')).toHaveText('on');
		await expect(overlay).toBeVisible();
		await expect(overlay.locator('[data-outline-scope="scene"]')).toHaveCount(3);

		// Collapsing disables 3D in button mode while keeping the persisted preference; expanding restores it.
		const panel = page.getByTestId('kymo-debug-panel');
		await panel.getByText('Debug', { exact: true }).click();
		await expect(panel).toHaveAttribute('data-collapsed', 'true');
		await expect(scene).toHaveAttribute('data-debug-3d', 'false');
		await expect(overlay).toBeVisible();
		await expect(overlay.locator('[data-outline-scope="scene"]')).toHaveCount(0);
		await expect
			.poll(async () => page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY))
			.toBe('true');
		await panel.getByText('Debug', { exact: true }).click();
		await expect(scene).toHaveAttribute('data-debug-3d', 'true');
		await expect(overlay).toBeVisible();
		await expect(overlay.locator('[data-outline-scope="scene"]')).toHaveCount(3);

		// Persisted on preference survives reload; toggling off persists false.
		await page.reload({ waitUntil: 'domcontentloaded' });
		await expect(page.locator('canvas.kymo-canvas')).toBeVisible({ timeout: 45_000 });
		await expect(page.locator('.kymo-scene')).toHaveAttribute('data-debug-3d', 'true');
		await expect(page.getByRole('button', { name: '3D layers view' })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		await expect(page.locator('svg.kymo-outline-overlay')).toBeVisible();
		await page.getByRole('button', { name: '3D layers view' }).click();
		await expect(page.locator('.kymo-scene')).toHaveAttribute('data-debug-3d', 'false');
		expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBe('false');
		await expect(page.locator('svg.kymo-outline-overlay')).toBeVisible();
		expect(errors).toEqual([]);
	});

	test('drag orbit, wheel zoom, control toggles, rotate button and reset view', async ({
		page
	}) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
		page.on('console', (message) => {
			if (message.type() === 'error') errors.push(`console: ${message.text()}`);
		});
		await openLevel(page);
		await enable3D(page);
		const center = await canvasCenter(page);
		const solid = page.locator(
			'svg.kymo-outline-overlay [data-outline-scope="layer"][data-layer-id="outline-solid"]'
		);
		const flatPath = await solid.getAttribute('d');
		const beforeShot = await page.locator('canvas.kymo-canvas').screenshot();
		await expect(page.getByTestId('view3d-enabled')).toHaveText('on');

		// Drag with primary button rotates, sets grabbing cursor and updates outlines/canvas.
		await page.mouse.move(center.x, center.y);
		await page.mouse.down({ button: 'left' });
		await expect.poll(async () => (await canvasStyle(page)).cursor).toBe('grabbing');
		await page.mouse.move(center.x + 60, center.y + 20, { steps: 6 });
		await expect
			.poll(async () => page.getByTestId('view3d-yaw').textContent())
			.not.toBe('yaw -20.0');
		await page.mouse.up({ button: 'left' });
		expect((await canvasStyle(page)).cursor).toBe('grab');
		const yawAfterDrag = Number(
			((await page.getByTestId('view3d-yaw').textContent()) ?? '').replace('yaw ', '')
		);
		const pitchAfterDrag = Number(
			((await page.getByTestId('view3d-pitch').textContent()) ?? '').replace('pitch ', '')
		);
		expect(yawAfterDrag).toBeGreaterThan(-15);
		expect(pitchAfterDrag).toBeGreaterThan(30);
		await expect.poll(async () => solid.getAttribute('d')).not.toBe(flatPath);
		const afterDragShot = await page.locator('canvas.kymo-canvas').screenshot();
		expect(Buffer.compare(beforeShot, afterDragShot)).not.toBe(0);

		// Wheel zooms (and changes projected outlines) and clamps to 4 / 0.25.
		await page.mouse.move(center.x, center.y);
		await page.mouse.wheel(0, -200);
		await expect
			.poll(async () => page.getByTestId('view3d-zoom').textContent())
			.not.toBe('zoom 1.00');
		const zoomed = Number(
			((await page.getByTestId('view3d-zoom').textContent()) ?? '').replace('zoom ', '')
		);
		expect(zoomed).toBeGreaterThan(1.2);
		for (let index = 0; index < 8; index += 1) await page.mouse.wheel(0, -1000);
		await expect(page.getByTestId('view3d-zoom')).toHaveText('zoom 4.00');
		for (let index = 0; index < 12; index += 1) await page.mouse.wheel(0, 1000);
		await expect(page.getByTestId('view3d-zoom')).toHaveText('zoom 0.25');

		// Reset view restores default yaw/pitch/zoom.
		await page.getByTestId('reset-view').click();
		await expect(page.getByTestId('view3d-yaw')).toHaveText('yaw -20.0');
		await expect(page.getByTestId('view3d-pitch')).toHaveText('pitch 28.0');
		await expect(page.getByTestId('view3d-zoom')).toHaveText('zoom 1.00');
		const resetYaw = await page.getByTestId('view3d-yaw').textContent();

		// rotate off: zoom-in cursor, drag does nothing, wheel still zooms.
		await page.getByTestId('rotate-toggle').click();
		expect((await canvasStyle(page)).cursor).toBe('zoom-in');
		await page.mouse.move(center.x, center.y);
		await page.mouse.down({ button: 'left' });
		await page.mouse.move(center.x + 50, center.y + 10, { steps: 3 });
		await page.mouse.up({ button: 'left' });
		await expect(page.getByTestId('view3d-yaw')).toHaveText(resetYaw ?? '');
		await page.mouse.wheel(0, -100);
		await expect
			.poll(async () => page.getByTestId('view3d-zoom').textContent())
			.not.toBe('zoom 1.00');
		await page.getByTestId('reset-view').click();

		// rotate back on, zoomControl off: grab cursor, wheel does not zoom.
		await page.getByTestId('rotate-toggle').click();
		await page.getByTestId('zoom-toggle').click();
		expect((await canvasStyle(page)).cursor).toBe('grab');
		await page.mouse.wheel(0, -1000);
		await page.waitForTimeout(150);
		await expect(page.getByTestId('view3d-zoom')).toHaveText('zoom 1.00');

		// rotateButton middle: primary drag does not rotate, middle drag does.
		await page.getByTestId('zoom-toggle').click();
		await page.getByTestId('rotate-button').selectOption('middle');
		await page.mouse.move(center.x, center.y);
		await page.mouse.down({ button: 'left' });
		await page.mouse.move(center.x + 50, center.y + 10, { steps: 3 });
		await page.mouse.up({ button: 'left' });
		await expect(page.getByTestId('view3d-yaw')).toHaveText(resetYaw ?? '');
		await page.mouse.move(center.x, center.y);
		await page.mouse.down({ button: 'middle' });
		await page.mouse.move(center.x + 40, center.y, { steps: 4 });
		await page.mouse.up({ button: 'middle' });
		await expect
			.poll(async () => page.getByTestId('view3d-yaw').textContent())
			.not.toBe(resetYaw);
		await page.getByTestId('reset-view').click();
		await expect(page.getByTestId('view3d-yaw')).toHaveText('yaw -20.0');
		expect(errors).toEqual([]);
	});

	test('pointer hit stacks, misses, enter/leave, coordinates and 2D/3D callbacks', async ({
		page
	}) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
		page.on('console', (message) => {
			if (message.type() === 'error') errors.push(`console: ${message.text()}`);
		});
		await openLevel(page);
		const box = await page.locator('canvas.kymo-canvas').boundingBox();
		if (!box) throw new Error('Missing canvas box.');
		const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
		// Left-middle is inside the canvas/panel rounded box but outside the 3% inset backdrop layer.
		const miss = { x: box.x + Math.max(2, box.width * 0.01), y: box.y + box.height * 0.5 };
		const layer = page.getByTestId('pointer-layer');
		const hits = page.getByTestId('pointer-hits');
		const type = page.getByTestId('pointer-type');
		const log = page.getByTestId('pointer-log');

		// Background miss in flat mode (3D off): layer none, hits none, pointer coordinates mapped.
		await page.mouse.move(miss.x, miss.y);
		await expect(type).toHaveText('pointermove');
		await expect(layer).toHaveText('none');
		await expect(hits).toHaveText('none');
		const xy = await page.getByTestId('pointer-xy').textContent();
		expect(xy).not.toBe('—');
		expect(await page.getByTestId('pointer-uv').textContent()).toBe('—');

		// Over the center: enter fires, topmost stack is
		// outline-solid above level-backdrop (and coordinates/u-v are populated).
		await page.mouse.move(center.x, center.y);
		await expect(type).toHaveText('pointermove');
		await expect(layer).toHaveText('outline-solid');
		await expect(hits).toHaveText('outline-solid,level-backdrop');
		await expect
			.poll(async () => (await log.textContent()) ?? '')
			.toContain('pointerenter:outline-solid');
		const uv = await page.getByTestId('pointer-uv').textContent();
		expect(uv).not.toBe('—');
		const [u, v] = (uv ?? '').split(',').map((value) => Number(value));
		expect(u).toBeGreaterThan(0.4);
		expect(u).toBeLessThan(0.6);
		expect(v).toBeGreaterThan(0.4);
		expect(v).toBeLessThan(0.6);

		// Overlapping shapes: hit stack topmost first changes with component order.
		const overlap = { x: box.x + box.width * 0.23, y: box.y + box.height * 0.26 };
		await page.mouse.move(overlap.x, overlap.y);
		await expect(layer).toHaveText('order-b');
		await expect(hits).toHaveText('order-b,order-a,level-backdrop');
		await expect
			.poll(async () => (await log.textContent()) ?? '')
			.toContain('pointerleave:order-b pointerenter:order-b');
		// Both leave and enter payloads reflect the current topmost stack (order-b first) per current-state semantics.
		await expect(layer).toHaveText('order-b');
		await page.getByTestId('order-toggle').click();
		await page.mouse.move(overlap.x + 1, overlap.y);
		await expect(layer).toHaveText('order-a');
		await expect(hits).toHaveText('order-a,order-b,level-backdrop');

		// Leave to background emits pointerleave with current miss state (null/[]).
		await page.mouse.move(miss.x, miss.y);
		await expect(layer).toHaveText('none');
		await expect(hits).toHaveText('none');
		await expect
			.poll(async () => (await log.textContent()) ?? '')
			.toContain('pointerleave:none');

		// Pointer down/up on a layer emit callbacks with the stack.
		await page.mouse.move(center.x, center.y);
		await page.mouse.down();
		await expect(type).toHaveText('pointerdown');
		await expect(hits).toHaveText('outline-solid,level-backdrop');
		await page.mouse.up();
		await expect(type).toHaveText('pointerup');
		await expect(hits).toHaveText('outline-solid,level-backdrop');

		// Canvas leave clears hover and emits pointerleave once.
		await page.mouse.move(box.x + box.width / 2, box.y - 30);
		await expect(type).toHaveText('pointerleave');
		await expect(layer).toHaveText('none');
		await expect(hits).toHaveText('none');

		// Turn 3D on: pointer events still fire and hit projected boxes. Use the projected outline center.
		await enable3D(page);
		const projectedCenter = await outlineCenter(page, 'outline-solid');
		await page.mouse.move(projectedCenter.x, projectedCenter.y);
		await expect(type).toHaveText('pointermove');
		await expect(layer).toHaveText('outline-solid');
		await expect(hits).toHaveText('outline-solid,level-backdrop');
		const uv3d = await page.getByTestId('pointer-uv').textContent();
		const [u3d, v3d] = (uv3d ?? '').split(',').map((value) => Number(value));
		expect(u3d).toBeGreaterThan(0.35);
		expect(u3d).toBeLessThan(0.65);
		expect(v3d).toBeGreaterThan(0.35);
		expect(v3d).toBeLessThan(0.65);

		// Rotate in 3D: projected outline moves and pointer hit follows the new projected center.
		await page.mouse.move(projectedCenter.x, projectedCenter.y);
		await page.mouse.down();
		await page.mouse.move(projectedCenter.x + 50, projectedCenter.y + 10, { steps: 4 });
		await page.mouse.up();
		await expect
			.poll(async () => page.getByTestId('view3d-yaw').textContent())
			.not.toBe('yaw -20.0');
		await page.mouse.move(miss.x, miss.y);
		await expect(layer).toHaveText('none');
		const movedCenter = await outlineCenter(page, 'outline-solid');
		await page.mouse.move(movedCenter.x, movedCenter.y);
		await expect(layer).toHaveText('outline-solid');
		await expect(hits).toHaveText('outline-solid,level-backdrop');

		// Turn 3D off via collapse; pointer callbacks continue in flat mode.
		const panel = page.getByTestId('kymo-debug-panel');
		await panel.getByText('Debug', { exact: true }).click();
		await expect(page.locator('.kymo-scene')).toHaveAttribute('data-debug-3d', 'false');
		await page.mouse.move(center.x, center.y);
		await expect(type).toHaveText('pointermove');
		await expect(layer).toHaveText('outline-solid');
		await expect(hits).toHaveText('outline-solid,level-backdrop');
		expect(errors).toEqual([]);
	});
});

test.describe('3D modes on the modes harness', () => {
	let viteServer: ViteDevServer;
	let fixtureBase = '';
	let cacheDir = '';

	test.beforeAll(async () => {
		cacheDir = mkdtempSync(join(tmpdir(), 'kymo-e2e-view3d-'));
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
			throw new Error('The view3d modes harness Vite server did not expose a TCP port.');
		}
		fixtureBase = `http://127.0.0.1:${address.port}`;
	});

	test.afterAll(async () => {
		await viteServer?.close();
		if (cacheDir) rmSync(cacheDir, { recursive: true, force: true });
	});

	async function openMode(page: Page, mode: string): Promise<void> {
		await page.goto(`${fixtureBase}/e2e/fixtures/view3d-modes-harness.html?mode=${mode}`, {
			waitUntil: 'domcontentloaded'
		});
		await page.waitForFunction(
			() =>
				Boolean(
					(globalThis as { __kymoModesHarness?: { scene?: unknown } }).__kymoModesHarness
						?.scene
				),
			{ timeout: 15_000 }
		);
	}

	async function state(
		page: Page
	): Promise<{ enabled: boolean; yaw: number; pitch: number; zoom: number }> {
		return page.evaluate(() => {
			const scene = (
				globalThis as {
					__kymoModesHarness?: {
						scene: {
							view3D: {
								enabled: boolean;
								angle: { yaw: number; pitch: number };
								zoom: number;
							};
						};
					};
				}
			).__kymoModesHarness?.scene;
			if (!scene) throw new Error('Modes harness is not ready.');
			return {
				enabled: scene.view3D.enabled,
				yaw: scene.view3D.angle.yaw,
				pitch: scene.view3D.angle.pitch,
				zoom: scene.view3D.zoom
			};
		});
	}

	test('manual mode: view3d enabled drives 3D without debug panel or storage and reacts to prop changes', async ({
		page
	}) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
		page.on('console', (message) => {
			if (message.type() === 'error') errors.push(`console: ${message.text()}`);
		});
		await openMode(page, 'manual');
		const root = page.locator('.kymo-scene');
		await expect(root).toHaveAttribute('data-debug-3d', 'true');
		await expect(page.getByTestId('kymo-debug-panel')).toHaveCount(0);
		await expect(page.locator('svg.kymo-outline-overlay')).toBeVisible();
		expect((await state(page)).enabled).toBe(true);
		expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBeNull();

		// Drag rotates in manual mode.
		const box = await page.locator('canvas.kymo-canvas').boundingBox();
		if (!box) throw new Error('Missing canvas box.');
		const yawBefore = (await state(page)).yaw;
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
		await page.mouse.down();
		await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2, { steps: 3 });
		await page.mouse.up();
		expect((await state(page)).yaw).not.toBe(yawBefore);

		// Reactive view3d prop toggle drives 3D directly; no storage writes.
		await page.getByTestId('prop-enabled-toggle').click();
		await expect(root).toHaveAttribute('data-debug-3d', 'false');
		expect((await state(page)).enabled).toBe(false);
		await page.getByTestId('prop-enabled-toggle').click();
		await expect(root).toHaveAttribute('data-debug-3d', 'true');
		expect((await state(page)).enabled).toBe(true);
		await page.getByTestId('rotate-prop-toggle').click();
		expect((await state(page)).enabled).toBe(true);
		expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBeNull();
		expect(errors).toEqual([]);
	});

	test('layers3D false hides the toggle button and manual view3d stays independent of collapse/debug', async ({
		page
	}) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
		page.on('console', (message) => {
			if (message.type() === 'error') errors.push(`console: ${message.text()}`);
		});
		await openMode(page, 'manual-debug');
		const root = page.locator('.kymo-scene');
		const panel = page.getByTestId('kymo-debug-panel');
		await expect(panel).toBeVisible();
		await expect(panel.locator('.kymo-debug-layers')).toHaveCount(0);
		await expect(panel.getByRole('button', { name: '3D layers view' })).toHaveCount(0);
		await expect(panel.locator('.kymo-debug-corners')).toBeVisible();
		await expect(root).toHaveAttribute('data-debug-3d', 'true');
		expect((await state(page)).enabled).toBe(true);

		// Collapsing the panel does not disable manual 3D.
		await panel.getByText('Debug', { exact: true }).click();
		await expect(panel).toHaveAttribute('data-collapsed', 'true');
		await expect(root).toHaveAttribute('data-debug-3d', 'true');
		expect((await state(page)).enabled).toBe(true);
		await panel.getByText('Debug', { exact: true }).click();
		await expect(panel).toHaveAttribute('data-collapsed', 'false');

		// Unmounting debug (debug false) keeps manual 3D on; remounting still has no 3D button.
		await page.getByTestId('modes-debug-toggle').click();
		await expect(panel).toHaveCount(0);
		await expect(root).toHaveAttribute('data-debug-3d', 'true');
		expect((await state(page)).enabled).toBe(true);
		await page.getByTestId('modes-debug-toggle').click();
		await expect(panel).toBeVisible();
		await expect(panel.locator('.kymo-debug-layers')).toHaveCount(0);
		await expect(root).toHaveAttribute('data-debug-3d', 'true');

		// Prop disabled turns manual 3D flat regardless of panel state; storage never involved.
		await page.getByTestId('prop-enabled-toggle').click();
		await expect(root).toHaveAttribute('data-debug-3d', 'false');
		expect((await state(page)).enabled).toBe(false);
		await panel.getByText('Debug', { exact: true }).click();
		await expect(root).toHaveAttribute('data-debug-3d', 'false');
		await panel.getByText('Debug', { exact: true }).click();
		await expect(root).toHaveAttribute('data-debug-3d', 'false');
		expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBeNull();
		expect(errors).toEqual([]);
	});

	test('seed mode: explicit prop seeds button over storage and unrelated rerenders preserve orbit/zoom', async ({
		page
	}) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
		page.on('console', (message) => {
			if (message.type() === 'error') errors.push(`console: ${message.text()}`);
		});
		await page.addInitScript((key) => localStorage.setItem(key, 'true'), STORAGE_KEY);
		await openMode(page, 'seed');
		const root = page.locator('.kymo-scene');
		const panel = page.getByTestId('kymo-debug-panel');
		const button = panel.getByRole('button', { name: '3D layers view' });
		// Explicit view3d enabled:false seeds button off even though storage says true.
		await expect(button).toHaveAttribute('aria-pressed', 'false');
		await expect(root).toHaveAttribute('data-debug-3d', 'false');
		expect((await state(page)).enabled).toBe(false);

		// Button toggles live 3D and persists true.
		await button.click();
		await expect(button).toHaveAttribute('aria-pressed', 'true');
		await expect(root).toHaveAttribute('data-debug-3d', 'true');
		expect((await state(page)).enabled).toBe(true);
		expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBe('true');

		// Orbit + zoom, then an unrelated rerender (new prop object with same normalized values) keeps runtime view.
		const box = await page.locator('canvas.kymo-canvas').boundingBox();
		if (!box) throw new Error('Missing canvas box.');
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
		await page.mouse.down();
		await page.mouse.move(box.x + box.width / 2 + 45, box.y + box.height / 2 + 10, {
			steps: 4
		});
		await page.mouse.up();
		await page.mouse.wheel(0, -150);
		await expect.poll(async () => (await state(page)).zoom).toBeGreaterThan(1);
		const afterOrbit = await state(page);
		await page.getByTestId('rerender').click();
		await page.getByTestId('rerender').click();
		const afterRerender = await state(page);
		expect(afterRerender.yaw).toBeCloseTo(afterOrbit.yaw, 6);
		expect(afterRerender.pitch).toBeCloseTo(afterOrbit.pitch, 6);
		expect(afterRerender.zoom).toBeCloseTo(afterOrbit.zoom, 6);
		await expect(root).toHaveAttribute('data-debug-3d', 'true');

		// Changing the explicit prop enabled value updates the button state and effective 3D. The prop started
		// false, so toggling true leaves the runtime-on state; toggling back false turns the button/3D off.
		await page.getByTestId('prop-enabled-toggle').click();
		await expect(button).toHaveAttribute('aria-pressed', 'true');
		await expect(root).toHaveAttribute('data-debug-3d', 'true');
		await page.getByTestId('prop-enabled-toggle').click();
		await expect(button).toHaveAttribute('aria-pressed', 'false');
		await expect(root).toHaveAttribute('data-debug-3d', 'false');
		expect((await state(page)).enabled).toBe(false);
		const afterDisable = await state(page);
		expect(afterDisable.yaw).toBeCloseTo(afterOrbit.yaw, 6);
		expect(afterDisable.zoom).toBeCloseTo(afterOrbit.zoom, 6);
		await page.getByTestId('rerender').click();
		await page.getByTestId('rotate-prop-toggle').click();
		expect((await state(page)).enabled).toBe(false);
		await page.getByTestId('prop-enabled-toggle').click();
		await expect(root).toHaveAttribute('data-debug-3d', 'true');
		expect((await state(page)).yaw).toBeCloseTo(afterOrbit.yaw, 6);
		expect((await state(page)).zoom).toBeCloseTo(afterOrbit.zoom, 6);

		// Collapse disables 3D in debug-button mode but keeps storage/button state for expand.
		await panel.getByText('Debug', { exact: true }).click();
		await expect(root).toHaveAttribute('data-debug-3d', 'false');
		await panel.getByText('Debug', { exact: true }).click();
		await expect(root).toHaveAttribute('data-debug-3d', 'true');
		expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBe('true');

		// Toggling debug off switches to manual mode: with view3d.enabled true 3D stays on, and remounting the
		// debug panel restores the debug-button mode with its pressed state intact.
		await page.getByTestId('modes-debug-toggle').click();
		await expect(panel).toHaveCount(0);
		await expect(root).toHaveAttribute('data-debug-3d', 'true');
		expect((await state(page)).enabled).toBe(true);
		await page.getByTestId('modes-debug-toggle').click();
		await expect(root).toHaveAttribute('data-debug-3d', 'true');
		await expect(page.getByRole('button', { name: '3D layers view' })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		// Explicit prop false now turns the button/3D off in debug-button mode.
		await page.getByTestId('prop-enabled-toggle').click();
		await expect(root).toHaveAttribute('data-debug-3d', 'false');
		await expect(page.getByRole('button', { name: '3D layers view' })).toHaveAttribute(
			'aria-pressed',
			'false'
		);
		expect(errors).toEqual([]);
	});

	test('default mode is flat on first open', async ({ page }) => {
		await openMode(page, 'default');
		await expect(page.locator('.kymo-scene')).toHaveAttribute('data-debug-3d', 'false');
		await expect(page.getByRole('button', { name: '3D layers view' })).toHaveAttribute(
			'aria-pressed',
			'false'
		);
		expect((await state(page)).enabled).toBe(false);
	});
});
