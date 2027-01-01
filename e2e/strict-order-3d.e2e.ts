import { expect, test, type Page } from './fixtures';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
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
	pixels(points: Array<[number, number]>): Rgba[];
	snapshot(): Rgba[];
	setView3D(input: boolean): void;
	view3DEnabled(): boolean;
	view3D(): Record<string, unknown>;
};

type QddPreset = {
	format: string;
	version: number;
	visuals: { version: number; layers: Array<Record<string, unknown>> };
};

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const qddPreset = JSON.parse(
	readFileSync(
		fileURLToPath(new URL('./fixtures/qdd-visual-preset-v2.json', import.meta.url)),
		'utf8'
	)
) as QddPreset;
const QDD_IDS = {
	video: '22fa2bf1-63b4-4a38-bc8c-fe6346256c43',
	radial1: '1def3acc-8906-458c-8960-99455128f67d',
	radial2: '57783973-c3c4-4fdd-b1b5-70f7b047378a',
	shape: '3f3e8b32-bf42-47a8-be8b-0faa7dae961d',
	radial3: '65a4b566-2911-41f0-a77d-324c9aa48cea'
} as const;
const QDD_DEFAULT_ORDER = [
	QDD_IDS.video,
	QDD_IDS.radial1,
	QDD_IDS.radial2,
	QDD_IDS.shape,
	QDD_IDS.radial3
];
// Interior points of the preset's center-anchored 0.5-scale shape (80x60 box centered at 160,120 in bottom-up CSS
// pixels, so interior x 124..196 and y 94..146).
const SHAPE_PROBES: Array<[number, number]> = [];
for (let x = 124; x <= 196; x += 4) {
	for (let y = 94; y <= 146; y += 4) SHAPE_PROBES.push([x, y]);
}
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

async function setLayerOrder(page: Page, orderedIds: readonly string[]): Promise<void> {
	await page.evaluate((ids) => {
		const harness = (globalThis as { __kymoOrderHarness?: OrderHarness }).__kymoOrderHarness;
		if (!harness) throw new Error('Order harness is not ready.');
		ids.forEach((id, index) => harness.setOrderId(id, index));
	}, orderedIds);
}

async function sampleShapeProbes(page: Page): Promise<Rgba[]> {
	return page.evaluate((points) => {
		const harness = (globalThis as { __kymoOrderHarness?: OrderHarness }).__kymoOrderHarness;
		if (!harness) throw new Error('Order harness is not ready.');
		return harness.pixels(points);
	}, SHAPE_PROBES);
}

function diffPixels(a: readonly Rgba[], b: readonly Rgba[]): number {
	let changed = 0;
	for (let index = 0; index < a.length; index += 1) {
		const left = a[index];
		const right = b[index];
		if (!left || !right) continue;
		if (left.some((value, channel) => value !== right[channel])) changed += 1;
	}
	return changed;
}

/** Load the qdd.visual-preset v2 JSON into the scene, mirroring qdd's symbolic paint resolution and reaction mapping. */
async function resetQddPreset(page: Page): Promise<void> {
	await page.evaluate(async (rawLayers) => {
		const presetsUrl = '/src/lib/core/presets.ts';
		const presets = (await import(/* @vite-ignore */ presetsUrl)) as Record<string, unknown>;
		const curveUrl = '/src/lib/core/signal-curve.ts';
		const curveModule = (await import(/* @vite-ignore */ curveUrl)) as {
			migrateSignalMapping(input: unknown): { mapping: Record<string, unknown> };
		};
		const gradientTokens: Record<string, unknown> = {
			'brewer-spectral': presets.BrewerSpectralGradient,
			turbo: presets.TurboGradient,
			rainbow: presets.RainbowGradient,
			'neon-dusk': presets.NeonDuskGradient
		};
		const resolvePaintValue = (value: unknown): unknown => {
			if (
				typeof value === 'string' &&
				Object.prototype.hasOwnProperty.call(gradientTokens, value)
			) {
				return gradientTokens[value];
			}
			if (Array.isArray(value)) return value.map(resolvePaintValue);
			if (value && typeof value === 'object') {
				const out: Record<string, unknown> = {};
				for (const [key, item] of Object.entries(value)) {
					out[key] = resolvePaintValue(item);
				}
				return out;
			}
			return value;
		};
		const toKymoReactions = (reactions: Array<Record<string, unknown>>) =>
			reactions
				.filter((reaction) => reaction.enabled !== false)
				.map((reaction) => ({
					id: reaction.id,
					target: reaction.target,
					mode: reaction.mode,
					compose: reaction.compose,
					signals: (reaction.signals as Array<Record<string, unknown>>)
						.filter((signal) => signal.enabled !== false)
						.map((signal) => {
							const migrated = curveModule.migrateSignalMapping({
								range: signal.range,
								curve: signal.curve,
								to: signal.to,
								attack: signal.attack,
								release: signal.release
							}).mapping;
							return { signal: signal.signal, ...migrated };
						})
				}));
		const WIDTH = 320;
		const HEIGHT = 240;
		const oldPresets: Record<string, [number, number, number, number]> = {
			fill: [0, 0, 1, 1],
			topLeft: [0, 0, 0.5, 0.5],
			top: [0, 0, 1, 0.5],
			topCenter: [0.25, 0, 0.5, 0.5],
			topRight: [0.5, 0, 0.5, 0.5],
			left: [0, 0, 0.5, 1],
			leftCenter: [0, 0.25, 0.5, 0.5],
			center: [0.25, 0.25, 0.5, 0.5],
			rightCenter: [0.5, 0.25, 0.5, 0.5],
			right: [0.5, 0, 0.5, 1],
			bottomLeft: [0, 0.5, 0.5, 0.5],
			bottom: [0, 0.5, 1, 0.5],
			bottomCenter: [0.25, 0.5, 0.5, 0.5],
			bottomRight: [0.5, 0.5, 0.5, 0.5]
		};
		const pointAnchors: Record<string, { col: number; row: number }> = {
			topLeft: { col: 0, row: 0 },
			topCenter: { col: 0.5, row: 0 },
			topRight: { col: 1, row: 0 },
			leftCenter: { col: 0, row: 0.5 },
			center: { col: 0.5, row: 0.5 },
			rightCenter: { col: 1, row: 0.5 },
			bottomLeft: { col: 0, row: 1 },
			bottomCenter: { col: 0.5, row: 1 },
			bottomRight: { col: 1, row: 1 }
		};
		const oldToPoint: Record<string, string> = {
			fill: 'center',
			top: 'topCenter',
			bottom: 'bottomCenter',
			left: 'leftCenter',
			right: 'rightCenter'
		};
		const migrateTransform = (layer: Record<string, unknown>) => {
			const raw = (layer.transform ?? {}) as Record<string, unknown>;
			const oldAnchor =
				typeof raw.anchor === 'string' && oldPresets[raw.anchor] ? raw.anchor : 'fill';
			const [x0, y0, w0, h0] = oldPresets[oldAnchor];
			const rawScale = raw.scale;
			const scale =
				typeof rawScale === 'number'
					? { x: rawScale, y: rawScale }
					: {
							x:
								typeof (rawScale as Record<string, unknown> | undefined)?.x ===
								'number'
									? ((rawScale as Record<string, unknown>).x as number)
									: 1,
							y:
								typeof (rawScale as Record<string, unknown> | undefined)?.y ===
								'number'
									? ((rawScale as Record<string, unknown>).y as number)
									: 1
						};
			const rawOffset = (raw.offset ?? {}) as Record<string, unknown>;
			const ox = typeof rawOffset.x === 'number' ? rawOffset.x : 0;
			const oy = typeof rawOffset.y === 'number' ? rawOffset.y : 0;
			const wFrac = w0 * scale.x;
			const hFrac = h0 * scale.y;
			const centerX = (x0 + w0 / 2 + ox) * WIDTH;
			const centerY = (y0 + h0 / 2 - oy) * HEIGHT;
			let leftPx = centerX - (wFrac * WIDTH) / 2;
			let topPx = centerY - (hFrac * HEIGHT) / 2;
			let widthPx = wFrac * WIDTH;
			let heightPx = hFrac * HEIGHT;
			const locked = layer.type === 'radial-spectrum' || layer.type === 'goniometer';
			let sizePx: number | null = null;
			if (locked) {
				sizePx = Math.min(widthPx, heightPx);
				leftPx = centerX - sizePx / 2;
				topPx = centerY - sizePx / 2;
				widthPx = sizePx;
				heightPx = sizePx;
			}
			const anchor = oldToPoint[oldAnchor] ?? oldAnchor;
			const point = pointAnchors[anchor] ?? pointAnchors.center;
			const signX = point.col === 1 ? -1 : 1;
			const signY = point.row === 1 ? -1 : 1;
			const x = signX * (leftPx + point.col * widthPx - point.col * WIDTH);
			const y = signY * (topPx + point.row * heightPx - point.row * HEIGHT);
			const out: Record<string, unknown> = {
				anchor,
				x,
				y,
				rotation: typeof raw.rotation === 'number' ? raw.rotation : 0,
				mirror: raw.mirror ?? false,
				opacity: typeof raw.opacity === 'number' ? raw.opacity : 1,
				blend: raw.blend ?? 'normal'
			};
			if (locked) out.size = sizePx;
			else {
				out.width = widthPx;
				out.height = heightPx;
			}
			return out;
		};
		const layers = rawLayers.map((layer) => ({
			id: layer.id,
			type: layer.type,
			visible: layer.visible,
			params: layer.params ?? {},
			paint: resolvePaintValue(layer.paint ?? {}),
			view: layer.view ?? {},
			transform: migrateTransform(layer),
			effects: layer.effects ?? {},
			reactions: toKymoReactions((layer.reactions ?? []) as Array<Record<string, unknown>>)
		}));
		const harness = (globalThis as { __kymoOrderHarness?: OrderHarness }).__kymoOrderHarness;
		if (!harness) throw new Error('Order harness is not ready.');
		harness.reset(layers);
	}, qddPreset.visuals.layers);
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
			transform: {}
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
				transform: {}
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
			transform: { width: '30%', height: '30%' },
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
				transform: { width: '30%', height: '30%', blend: 'add' }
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
				transform: { width: '30%', height: '30%', blend: 'screen' }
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
				transform: { width: '30%', height: '30%', blend: 'multiply' }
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
				transform: { width: '40%', height: '40%' }
			}),
			{
				type: 'video',
				id: 'video-ripple',
				params: { ripple: 2, speed: 1, strength: 2 },
				paint: { gradient: '#00ff00', tint: '#0000ff' },
				transform: {}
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
			transform: { width: '25%', height: '25%' }
		});
		const shape = {
			type: 'shape',
			id: 'video-middle-shape',
			paint: { shape: 'rect', fill: '#0000ff' },
			transform: { width: '25%', height: '25%' }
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

	test('qdd v2 preset keeps video, shape and every radial-spectrum layer in strict flat order', async ({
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
		await resetQddPreset(page);
		expect(await idsAt(page)).toEqual(QDD_DEFAULT_ORDER);

		// Shape on top is an exact opaque detector for the centered 0.5-scale box interior.
		const others = QDD_DEFAULT_ORDER.filter((id) => id !== QDD_IDS.shape);
		const shapeTopOrder = [...others, QDD_IDS.shape];
		await setLayerOrder(page, shapeTopOrder);
		expect(await idsAt(page)).toEqual(shapeTopOrder);
		const baseline = await sampleShapeProbes(page);
		expect(baseline.length).toBeGreaterThan(100);
		expect(baseline.every((pixel) => pixel[3] === 255)).toBe(true);
		const baselineColor = baseline[0];
		expect(
			baseline.every((pixel) =>
				pixel.every((value, channel) => value === baselineColor?.[channel])
			)
		).toBe(true);

		// The reported preset order draws radial #3 (top of shape) over the shape interior.
		await setLayerOrder(page, QDD_DEFAULT_ORDER);
		expect(await idsAt(page)).toEqual(QDD_DEFAULT_ORDER);
		const presetDiff = diffPixels(await sampleShapeProbes(page), baseline);
		expect(presetDiff).toBeGreaterThan(20);

		// Every layer type, including the effect-active Video and the blur/hue/saturation radial #1, can draw above or
		// below the shape purely by orderId.
		const suspects: Array<{ name: string; id: string }> = [
			{ name: 'video', id: QDD_IDS.video },
			{ name: 'radial1', id: QDD_IDS.radial1 },
			{ name: 'radial2', id: QDD_IDS.radial2 },
			{ name: 'radial3', id: QDD_IDS.radial3 }
		];
		for (const suspect of suspects) {
			const rest = QDD_DEFAULT_ORDER.filter(
				(id) => id !== suspect.id && id !== QDD_IDS.shape
			);
			const topOrder = [...rest, QDD_IDS.shape, suspect.id];
			await setLayerOrder(page, topOrder);
			expect(await idsAt(page)).toEqual(topOrder);
			const topDiff = diffPixels(await sampleShapeProbes(page), baseline);
			expect(topDiff).toBeGreaterThan(20);

			const bottomOrder = [suspect.id, ...rest, QDD_IDS.shape];
			await setLayerOrder(page, bottomOrder);
			expect(await idsAt(page)).toEqual(bottomOrder);
			expect(diffPixels(await sampleShapeProbes(page), baseline)).toBe(0);
		}

		// Both radial layers above the shape can swap relative order and change the rendered result.
		const radialSwapA = [
			QDD_IDS.video,
			QDD_IDS.shape,
			QDD_IDS.radial1,
			QDD_IDS.radial2,
			QDD_IDS.radial3
		];
		const radialSwapB = [
			QDD_IDS.video,
			QDD_IDS.shape,
			QDD_IDS.radial2,
			QDD_IDS.radial1,
			QDD_IDS.radial3
		];
		await setLayerOrder(page, radialSwapA);
		const swapA = await sampleShapeProbes(page);
		await setLayerOrder(page, radialSwapB);
		const swapB = await sampleShapeProbes(page);
		expect(diffPixels(swapA, swapB)).toBeGreaterThan(10);

		// Debug 3D keeps the preset stack ordered and restores the exact flat pixels after toggling off.
		await setLayerOrder(page, shapeTopOrder);
		const flat = await page.evaluate(() => {
			const harness = (globalThis as { __kymoOrderHarness?: OrderHarness })
				.__kymoOrderHarness;
			if (!harness) throw new Error('Order harness is not ready.');
			return harness.snapshot();
		});
		await page.evaluate(() => {
			const harness = (globalThis as { __kymoOrderHarness?: OrderHarness })
				.__kymoOrderHarness;
			if (!harness) throw new Error('Order harness is not ready.');
			harness.setView3D(true);
		});
		const threeDShapeTop = await page.evaluate(() => {
			const harness = (globalThis as { __kymoOrderHarness?: OrderHarness })
				.__kymoOrderHarness;
			if (!harness) throw new Error('Order harness is not ready.');
			return harness.snapshot();
		});
		expect(threeDShapeTop).not.toEqual(flat);
		const shapeTop3D = await sampleShapeProbes(page);
		await setLayerOrder(page, [QDD_IDS.shape, ...others]);
		const shapeBottom3D = await sampleShapeProbes(page);
		expect(diffPixels(shapeTop3D, shapeBottom3D)).toBeGreaterThan(0);
		await setLayerOrder(page, shapeTopOrder);
		await page.evaluate(() => {
			const harness = (globalThis as { __kymoOrderHarness?: OrderHarness })
				.__kymoOrderHarness;
			if (!harness) throw new Error('Order harness is not ready.');
			harness.setView3D(false);
		});
		const restored = await page.evaluate(() => {
			const harness = (globalThis as { __kymoOrderHarness?: OrderHarness })
				.__kymoOrderHarness;
			if (!harness) throw new Error('Order harness is not ready.');
			return harness.snapshot();
		});
		expect(restored).toEqual(flat);
		expect(errors).toEqual([]);
	});

	test('debug 3D overlap keeps effect composites and direct layers in sorted order', async ({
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
		const fill = { width: '80%', height: '80%' };
		const redShape = {
			type: 'shape',
			id: 'red',
			paint: { shape: 'rect', fill: '#ff0000' },
			transform: fill
		};
		const blueEffectShape = {
			type: 'shape',
			id: 'blue-effect',
			paint: { shape: 'rect', fill: '#0000ff' },
			transform: fill,
			effects: { brightness: 0.2 }
		};
		const greenEffectVideo = {
			type: 'video',
			id: 'green-video-effect',
			params: { ripple: 0, speed: 1, strength: 0, src: '' },
			paint: { gradient: '#00ff00', tint: '#000000' },
			transform: { opacity: 1 },
			effects: { brightness: 0.2 }
		};
		const center = (): Promise<Rgba> => pixelAt(page, 160, 120);

		// Effect composite in front of a direct layer: blue must cover red even in 3D.
		await resetLayers(page, [redShape, blueEffectShape]);
		await page.evaluate(() => {
			const harness = (globalThis as { __kymoOrderHarness?: OrderHarness })
				.__kymoOrderHarness;
			if (!harness) throw new Error('Order harness is not ready.');
			harness.setView3D(true);
		});
		const blueFront = await center();
		expect(blueFront[2]).toBeGreaterThan(180);
		expect(blueFront[0]).toBeLessThan(100);

		// Direct layer in front of an effect composite: red must cover blue in 3D as well.
		await resetLayers(page, [blueEffectShape, redShape]);
		const redFront = await center();
		expect(redFront[0]).toBeGreaterThan(180);
		expect(redFront[2]).toBeLessThan(100);

		// Effect-active Video in front of a direct shape: video green must cover red in 3D.
		await resetLayers(page, [redShape, greenEffectVideo]);
		const videoFront = await center();
		expect(videoFront[1]).toBeGreaterThan(videoFront[0] + 30);

		// Direct shape in front of effect-active Video: red shape must cover video in 3D.
		await resetLayers(page, [greenEffectVideo, redShape]);
		const shapeFront = await center();
		expect(shapeFront[0]).toBeGreaterThan(180);
		expect(shapeFront[1]).toBeLessThan(100);
		expect(shapeFront[2]).toBeLessThan(100);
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
				transform: { width: '27.5%', height: '27.5%' }
			},
			{
				type: 'shape',
				id: 'effected',
				paint: { shape: 'rect', fill: '#4f8cff' },
				effects: { brightness: 0.15 },
				transform: { x: '18%', width: '27.5%', height: '27.5%' }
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
				harness.setView3D(value);
			}, enabled);
		const debug3D = () =>
			page.evaluate(() => {
				const harness = (globalThis as { __kymoOrderHarness?: OrderHarness })
					.__kymoOrderHarness;
				if (!harness) throw new Error('Order harness is not ready.');
				return harness.view3DEnabled();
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

	test('debug panel layers button persists, keeps outlines in 3D, restores on collapse/debug toggle/reload', async ({
		page
	}) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
		page.on('console', (message) => {
			if (message.type() === 'error') errors.push(`console: ${message.text()}`);
		});

		await page.goto('/level/', { waitUntil: 'domcontentloaded' });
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

		// Toggle 3D on: pressed state, storage, outlines still visible/projected, canvas visibly separated.
		await layersButton.click();
		await expect(layersButton).toHaveAttribute('aria-pressed', 'true');
		expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBe('true');
		await expect(overlay).toBeVisible();
		await expect(
			overlay.locator('[data-outline-scope="layer"][data-layer-id="outline-solid"]')
		).toHaveCount(1);
		await expect(overlay.locator('[data-outline-scope="scene"]')).toHaveCount(3);
		await expect(sceneRoot).toHaveAttribute('data-debug-3d', 'true');

		// Collapse: button hidden, flat rendering restored, stored preference kept; scene bounds hide in flat mode.
		await panel.getByText('Debug', { exact: true }).click();
		await expect(panel).toHaveAttribute('data-collapsed', 'true');
		await expect(layersButton).toHaveCount(0);
		expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBe('true');
		await expect(overlay).toBeVisible();
		await expect(overlay.locator('[data-outline-scope="scene"]')).toHaveCount(0);
		await expect(sceneRoot).toHaveAttribute('data-debug-3d', 'false');

		// Expand: stored on preference re-enables the 3D view automatically.
		await panel.getByText('Debug', { exact: true }).click();
		await expect(panel).toHaveAttribute('data-collapsed', 'false');
		await expect(layersButton).toBeVisible();
		await expect(layersButton).toHaveAttribute('aria-pressed', 'true');
		await expect(overlay).toBeVisible();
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
		await expect(overlay).toBeVisible();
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
		await expect(page.locator('svg.kymo-outline-overlay')).toBeVisible();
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
								__kymoDebugHarness?: { scene?: { view3D?: { enabled?: boolean } } };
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
								view3D: { enabled: boolean };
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
				return { enabled: harness.scene.view3D.enabled, pixels: Array.from(pixels) };
			});
			return result;
		};
		const flat = await snapshot();
		expect(flat.enabled).toBe(false);
		await expect(page.locator('svg.kymo-outline-overlay')).toBeVisible();

		await panel.getByText('Debug', { exact: true }).click();
		await expect(panel).toHaveAttribute('data-collapsed', 'false');
		const layersButton = panel.getByRole('button', { name: '3D layers view' });
		await expect(layersButton).toHaveAttribute('aria-pressed', 'true');
		const threeD = await snapshot();
		expect(threeD.enabled).toBe(true);
		await expect(page.locator('svg.kymo-outline-overlay')).toBeVisible();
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
		expect(collapsed.enabled).toBe(false);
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
