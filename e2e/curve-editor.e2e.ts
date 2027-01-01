import { expect, test, type Page } from './fixtures';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Component } from 'svelte';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { createServer, type ViteDevServer } from 'vite';
import { getSignalCurvePreset } from '../src/lib/core/signal-curve-presets.js';
import {
	buildSignalCurveIconPath,
	type SignalCurve,
	type SignalCurveBounds
} from '../src/lib/core/signal-curve.js';
import { buildCurveEditorPath } from '../src/lib/svelte/curve-editor.js';

type HarnessApi = {
	setCurve(next: SignalCurve): void;
	setBounds(next: SignalCurveBounds): void;
	setEditableBounds(value: boolean): void;
	setDisabled(value: boolean): void;
	setShowGrid(value: boolean): void;
	curve(): SignalCurve;
	bounds(): SignalCurveBounds;
	changes(): number;
	boundsChanges(): number;
};

type SvelteServerModule = typeof import('svelte/server');
type SsrFixture = {
	default: Component<{ editable?: boolean }>;
};

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
let viteServer: ViteDevServer;
let baseUrl = '';
let cacheDir = '';

const linearCurve: SignalCurve = {
	points: [
		{ x: 0, y: 0 },
		{ x: 1, y: 1 }
	],
	segments: [{ curvature: 0 }]
};
const twoInteriorCurve: SignalCurve = {
	points: [
		{ x: 0, y: 0 },
		{ x: 0.3, y: 0.4 },
		{ x: 0.7, y: 0.6 },
		{ x: 1, y: 1 }
	],
	segments: [{ curvature: 0.1 }, { curvature: 0.2 }, { curvature: -0.1 }]
};
const maxPointsCurve: SignalCurve = {
	points: Array.from({ length: 64 }, (_, index) => ({
		x: index / 63,
		y: index / 63
	})),
	segments: Array.from({ length: 63 }, () => ({ curvature: 0 }))
};

function collectErrors(page: Page): string[] {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
	page.on('console', (message) => {
		if (message.type() === 'error') errors.push(`console: ${message.text()}`);
	});
	return errors;
}

async function openHarness(page: Page, name: 'curve-editor-harness' | 'curve-preview-harness') {
	await page.goto(`${baseUrl}/e2e/fixtures/${name}.html`, { waitUntil: 'domcontentloaded' });
	await page
		.locator('.kymo-curve-editor, .kymo-curve-preview')
		.first()
		.waitFor({ state: 'attached' });
}

async function callHarness(
	page: Page,
	method: Exclude<keyof HarnessApi, 'curve' | 'bounds' | 'changes' | 'boundsChanges'>,
	value?: unknown
): Promise<void> {
	await page.evaluate(
		({ method, value }) => {
			const harness = (globalThis as { __kymoCurveHarness?: HarnessApi }).__kymoCurveHarness;
			if (!harness) throw new Error('Curve harness is not ready.');
			(harness[method] as (argument?: unknown) => void)(value);
		},
		{ method, value }
	);
}

async function readCurve(page: Page): Promise<SignalCurve> {
	return page.evaluate(() => {
		const harness = (globalThis as { __kymoCurveHarness?: HarnessApi }).__kymoCurveHarness;
		if (!harness) throw new Error('Curve harness is not ready.');
		return harness.curve();
	});
}

async function readBounds(page: Page): Promise<SignalCurveBounds> {
	return page.evaluate(() => {
		const harness = (globalThis as { __kymoCurveHarness?: HarnessApi }).__kymoCurveHarness;
		if (!harness) throw new Error('Curve harness is not ready.');
		return harness.bounds();
	});
}

async function surfaceBox(page: Page) {
	const box = await page.locator('.kymo-curve-surface').boundingBox();
	if (!box) throw new Error('Missing curve surface box.');
	return box;
}

function pointAt(
	box: { x: number; y: number; width: number; height: number },
	x: number,
	y: number
) {
	return { x: box.x + x * box.width, y: box.y + (1 - y) * box.height };
}

test.describe('CurveEditor and CurvePreview component harness', () => {
	test.beforeAll(async () => {
		cacheDir = mkdtempSync(join(tmpdir(), 'kymo-e2e-vite-curve-'));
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
			throw new Error('The curve harness Vite server did not expose a TCP port.');
		}
		baseUrl = `http://127.0.0.1:${address.port}`;
	});

	test.afterAll(async () => {
		await viteServer?.close();
		if (cacheDir) rmSync(cacheDir, { recursive: true, force: true });
	});

	test('renders compact plot with bottom X ruler, right Y ruler, no extra chrome and default CSS', async ({
		page
	}) => {
		const errors = collectErrors(page);
		await openHarness(page, 'curve-editor-harness');
		const root = page.locator('.kymo-curve-editor');
		await expect(root).toBeVisible();
		await expect(root).toHaveAttribute('data-disabled', 'false');
		await expect(root).toHaveAttribute('data-editable-bounds', 'false');
		const plot = page.getByRole('group', { name: 'Test curve' });
		await expect(plot).toHaveAttribute('aria-roledescription', 'curve editor');
		await expect(plot).toHaveAttribute('tabindex', '0');
		const describedBy = await plot.getAttribute('aria-describedby');
		expect(describedBy).toBeTruthy();
		await expect(page.locator(`#${describedBy}`)).toHaveText('Test curve description');

		await expect(root.locator('h1, h2, [role="heading"]')).toHaveCount(0);
		await expect(page.locator('.kymo-curve-point')).toHaveCount(2);
		await expect(page.locator('.kymo-curve-point[data-fixed="true"]')).toHaveCount(2);
		await expect(page.locator('.kymo-curve-bend')).toHaveCount(1);
		await expect(page.locator('.kymo-curve-segment')).toHaveCount(1);
		await expect(page.locator('.kymo-curve-tick')).toHaveCount(6);
		await expect(page.locator('.kymo-curve-bound')).toHaveCount(4);
		await expect(page.locator('.kymo-curve-bound-label')).toHaveCount(4);
		await expect(page.locator('.kymo-curve-bound-input')).toHaveCount(0);
		await expect(page.locator('.kymo-curve-tick-label')).toHaveCount(4);
		await expect(page.locator('.kymo-curve-grid')).toHaveCount(1);
		await expect(page.locator('.kymo-curve-path')).toHaveAttribute('d', /^M 0 100/);
		await expect(page.locator('.kymo-curve-crosshair')).toHaveCount(1);
		const live = page.locator('.kymo-curve-live');
		await expect(live).toHaveAttribute('aria-live', 'polite');
		await expect(live).toHaveCount(1);
		await expect(page.locator('.kymo-curve-ruler-x')).toBeVisible();
		await expect(page.locator('.kymo-curve-ruler-y')).toBeVisible();

		// Layout: X ruler bottom, Y ruler right, corner blank, plot top-left.
		const plotBox = await page.locator('.kymo-curve-plot').boundingBox();
		const xBox = await page.locator('.kymo-curve-ruler-x').boundingBox();
		const yBox = await page.locator('.kymo-curve-ruler-y').boundingBox();
		const cornerBox = await page.locator('.kymo-curve-corner').boundingBox();
		if (!plotBox || !xBox || !yBox || !cornerBox) throw new Error('Missing layout boxes.');
		expect(xBox.y).toBeGreaterThanOrEqual(plotBox.y + plotBox.height);
		expect(yBox.x).toBeGreaterThanOrEqual(plotBox.x + plotBox.width);
		expect(cornerBox.x).toBeGreaterThanOrEqual(xBox.x);
		expect(cornerBox.y).toBeGreaterThanOrEqual(yBox.y);
		await expect(page.locator('.kymo-curve-corner')).toHaveText('');

		const computed = await page.evaluate(() => {
			const editor = document.querySelector('.kymo-curve-editor') as HTMLElement;
			const xRuler = document.querySelector('.kymo-curve-ruler-x') as HTMLElement;
			const yRuler = document.querySelector('.kymo-curve-ruler-y') as HTMLElement;
			const plot = document.querySelector('.kymo-curve-plot') as HTMLElement;
			const path = document.querySelector('.kymo-curve-path') as SVGPathElement;
			const editorStyle = getComputedStyle(editor);
			return {
				display: editorStyle.display,
				xHeight: getComputedStyle(xRuler).height,
				yWidth: getComputedStyle(yRuler).width,
				fontSize: getComputedStyle(xRuler).fontSize,
				plotPadding: getComputedStyle(plot).paddingTop,
				plotRadius: getComputedStyle(plot).borderTopLeftRadius,
				plotBackground: getComputedStyle(plot).backgroundColor,
				pathStroke: getComputedStyle(path).strokeWidth
			};
		});
		expect(computed.display).toBe('grid');
		expect(computed.xHeight).toBe('18px');
		expect(computed.yWidth).toBe('18px');
		expect(computed.fontSize).toBe('10px');
		expect(computed.plotPadding).toBe('4px');
		expect(computed.plotRadius).toBe('8px');
		expect(computed.plotBackground).toBe('rgba(0, 0, 0, 0)');
		expect(computed.pathStroke).toBe('2px');

		await callHarness(page, 'setShowGrid', false);
		await expect(page.locator('.kymo-curve-grid')).toHaveCount(0);
		expect(errors).toEqual([]);
	});

	test('supports click/double-click add, point drag, bend drag, cursors, delete and Escape cancel', async ({
		page
	}) => {
		const errors = collectErrors(page);
		await openHarness(page, 'curve-editor-harness');
		const box = await surfaceBox(page);

		// Single click empty never adds a point and clears selection, focusing the plot.
		const emptyA = pointAt(box, 0.25, 0.75);
		await page.mouse.click(emptyA.x, emptyA.y);
		await expect.poll(async () => (await readCurve(page)).points.length).toBe(2);
		await expect(page.locator('.kymo-curve-plot')).toBeFocused();

		// Double-click empty adds a point at the pointer and focuses it.
		await page.mouse.dblclick(emptyA.x, emptyA.y);
		await expect.poll(async () => (await readCurve(page)).points.length).toBe(3);
		const addedCurve = await readCurve(page);
		expect(addedCurve.points[1].x).toBeCloseTo(0.25, 2);
		expect(addedCurve.points[1].y).toBeCloseTo(0.75, 2);
		await expect(page.locator('.kymo-curve-live')).toHaveText('Point added');
		await expect(page.locator('.kymo-curve-point[data-active="true"]')).toHaveCount(1);
		await expect
			.poll(async () =>
				page.evaluate(() => document.activeElement?.getAttribute('aria-label'))
			)
			.toBe('Point 2 of 3: input 0.25, output 0.75');

		// Drag the interior point beyond the 3 px slop; it emits live and moves.
		const fromPoint = pointAt(box, 0.25, 0.75);
		const toPoint = pointAt(box, 0.4, 0.6);
		await page.mouse.move(fromPoint.x, fromPoint.y);
		await page.mouse.down();
		await page.mouse.move(toPoint.x, toPoint.y, { steps: 6 });
		expect((await readCurve(page)).points[1].x).toBeGreaterThan(0.3);
		await page.mouse.up();
		const movedCurve = await readCurve(page);
		expect(movedCurve.points[1].x).toBeCloseTo(0.4, 2);
		expect(movedCurve.points[1].y).toBeCloseTo(0.6, 2);
		await expect(page.locator('.kymo-curve-live')).toHaveText('Point moved');

		// Hover cursors: interior point move, bend ns-resize, fixed endpoint/empty default.
		const movedPoint = pointAt(box, 0.4, 0.6);
		await page.mouse.move(movedPoint.x, movedPoint.y);
		expect(
			await page
				.locator('.kymo-curve-surface')
				.evaluate((node) => getComputedStyle(node).cursor)
		).toBe('move');
		expect(
			await page
				.locator('.kymo-curve-point:not([data-fixed])')
				.evaluate((node) => getComputedStyle(node).cursor)
		).toBe('move');
		const bend0 = pointAt(box, 0.2, 0.3);
		await page.mouse.move(bend0.x, bend0.y);
		expect(
			await page
				.locator('.kymo-curve-surface')
				.evaluate((node) => getComputedStyle(node).cursor)
		).toBe('ns-resize');
		expect(
			await page
				.locator('.kymo-curve-bend')
				.first()
				.evaluate((node) => getComputedStyle(node).cursor)
		).toBe('ns-resize');
		const fixedCorner = pointAt(box, 0, 0);
		await page.mouse.move(fixedCorner.x + 1, fixedCorner.y - 1);
		expect(
			await page
				.locator('.kymo-curve-surface')
				.evaluate((node) => getComputedStyle(node).cursor)
		).toBe('default');
		const emptyHover = pointAt(box, 0.75, 0.25);
		await page.mouse.move(emptyHover.x, emptyHover.y);
		expect(
			await page
				.locator('.kymo-curve-surface')
				.evaluate((node) => getComputedStyle(node).cursor)
		).toBe('default');

		// Bend drag changes segment curvature and highlights the segment.
		await page.mouse.move(bend0.x, bend0.y);
		await page.mouse.down();
		await page.mouse.move(bend0.x, bend0.y - 35, { steps: 5 });
		await page.mouse.up();
		const curved = await readCurve(page);
		expect(curved.segments[0].curvature).toBeGreaterThan(0.1);
		await expect(page.locator('.kymo-curve-bend[data-active="true"]')).toHaveCount(1);
		await expect(page.locator('.kymo-curve-segment[data-active="true"]')).toHaveCount(1);
		await expect(page.locator('.kymo-curve-live')).toContainText('Segment 1 curvature');

		// Double-click interior point deletes it and joins adjacent segments straight.
		const interior = await page.locator('.kymo-curve-point:not([data-fixed])').boundingBox();
		if (!interior) throw new Error('Missing interior point box.');
		await page.mouse.dblclick(
			interior.x + interior.width / 2,
			interior.y + interior.height / 2
		);
		await expect.poll(async () => (await readCurve(page)).points.length).toBe(2);
		expect((await readCurve(page)).segments).toEqual([{ curvature: 0 }]);
		await expect(page.locator('.kymo-curve-live')).toHaveText('Point deleted');
		await expect(page.locator('.kymo-curve-plot')).toBeFocused();

		// Double-click fixed endpoint is ignored and announced.
		const endpoint = pointAt(box, 0, 0);
		await page.mouse.dblclick(endpoint.x + 2, endpoint.y - 2);
		await expect(page.locator('.kymo-curve-live')).toHaveText(
			'Fixed endpoints cannot be deleted'
		);
		await expect.poll(async () => (await readCurve(page)).points.length).toBe(2);

		// 64-point cap ignores insertion and announces it.
		await callHarness(page, 'setCurve', maxPointsCurve);
		await expect(page.locator('.kymo-curve-point')).toHaveCount(64);
		const emptyCap = pointAt(box, 0.5, 0.1);
		await page.mouse.dblclick(emptyCap.x, emptyCap.y);
		await expect(page.locator('.kymo-curve-live')).toHaveText('Maximum points reached');
		await expect.poll(async () => (await readCurve(page)).points.length).toBe(64);

		// Escape during a bend drag restores the gesture-start curve.
		await callHarness(page, 'setCurve', linearCurve);
		await expect(page.locator('.kymo-curve-point')).toHaveCount(2);
		const linearBend = pointAt(box, 0.5, 0.5);
		await page.mouse.move(linearBend.x, linearBend.y);
		await page.mouse.down();
		await page.mouse.move(linearBend.x, linearBend.y - 30, { steps: 4 });
		expect((await readCurve(page)).segments[0].curvature).toBeGreaterThan(0);
		await page.keyboard.press('Escape');
		await expect.poll(async () => (await readCurve(page)).segments[0].curvature).toBe(0);
		await expect(page.locator('.kymo-curve-live')).toHaveText('Drag cancelled');
		await page.mouse.up();
		expect((await readCurve(page)).segments[0].curvature).toBe(0);
		expect(errors).toEqual([]);
	});

	test('supports keyboard crosshair add, point/segment keys, focus order, live region and disabled', async ({
		page
	}) => {
		const errors = collectErrors(page);
		await openHarness(page, 'curve-editor-harness');
		await callHarness(page, 'setCurve', twoInteriorCurve);
		await callHarness(page, 'setEditableBounds', true);
		await expect(page.locator('.kymo-curve-bound-input')).toHaveCount(4);

		// Tab order: plot -> interior points ascending x -> segment sliders -> bound controls.
		const plot = page.locator('.kymo-curve-plot');
		await plot.focus();
		const order: string[] = [];
		for (let index = 0; index < 9; index += 1) {
			await page.keyboard.press('Tab');
			order.push(
				await page.evaluate(() => {
					const element = document.activeElement as HTMLElement | null;
					if (!element) return 'none';
					return (
						element.getAttribute('aria-label') ??
						element.getAttribute('role') ??
						element.tagName.toLowerCase()
					);
				})
			);
		}
		expect(order).toEqual([
			'Point 2 of 4: input 0.3, output 0.4',
			'Point 3 of 4: input 0.7, output 0.6',
			'Segment 1 curvature',
			'Segment 2 curvature',
			'Segment 3 curvature',
			'Input low',
			'Input high',
			'Output low',
			'Output high'
		]);

		// Crosshair movement and Enter/Space insertion.
		await plot.focus();
		await page.keyboard.press('ArrowRight');
		await expect(page.locator('.kymo-curve-crosshair')).toHaveAttribute('style', /left:\s*51%/);
		await page.keyboard.press('Shift+ArrowUp');
		await expect(page.locator('.kymo-curve-crosshair')).toHaveAttribute('style', /top:\s*40%/);
		await page.keyboard.press('Enter');
		await expect.poll(async () => (await readCurve(page)).points.length).toBe(5);
		const inserted = await readCurve(page);
		expect(inserted.points.some((point) => Math.abs(point.x - 0.51) < 0.01)).toBe(true);
		await expect(page.locator('.kymo-curve-live')).toHaveText('Point added');
		await expect
			.poll(async () => page.evaluate(() => document.activeElement?.getAttribute('role')))
			.toBe('button');
		await plot.focus();
		await page.keyboard.press('ArrowLeft');
		await page.keyboard.press('Space');
		await expect.poll(async () => (await readCurve(page)).points.length).toBe(6);

		// Point keyboard move and delete with focus moving to nearest neighbour.
		await callHarness(page, 'setCurve', twoInteriorCurve);
		await expect(page.locator('.kymo-curve-point')).toHaveCount(4);
		const interiorPoint = page.locator('.kymo-curve-point:not([data-fixed])').first();
		await interiorPoint.focus();
		await page.keyboard.press('ArrowRight');
		await page.keyboard.press('ArrowUp');
		let curve = await readCurve(page);
		expect(curve.points[1].x).toBeCloseTo(0.31, 6);
		expect(curve.points[1].y).toBeCloseTo(0.41, 6);
		await page.keyboard.press('Shift+ArrowRight');
		curve = await readCurve(page);
		expect(curve.points[1].x).toBeCloseTo(0.41, 6);
		await expect(page.locator('.kymo-curve-live')).toHaveText('Point moved');
		await page.keyboard.press('Delete');
		await expect.poll(async () => (await readCurve(page)).points.length).toBe(3);
		await expect(page.locator('.kymo-curve-live')).toHaveText('Point deleted');
		await expect
			.poll(async () =>
				page.evaluate(() => document.activeElement?.getAttribute('aria-label'))
			)
			.toBe('Point 2 of 3: input 0.7, output 0.6');

		// Segment slider keyboard control and ARIA values.
		await callHarness(page, 'setCurve', twoInteriorCurve);
		const slider = page.getByRole('slider', { name: 'Segment 1 curvature' });
		await expect(slider).toHaveAttribute('aria-valuemin', '-1');
		await expect(slider).toHaveAttribute('aria-valuemax', '1');
		await expect(slider).toHaveAttribute('aria-valuenow', '0.1');
		await expect(slider).toHaveAttribute('aria-valuetext', 'curvature 0.1, bowed early');
		await slider.focus();
		await page.keyboard.press('ArrowUp');
		await expect(slider).toHaveAttribute('aria-valuenow', '0.15');
		await page.keyboard.press('Shift+ArrowUp');
		await expect(slider).toHaveAttribute('aria-valuenow', '0.4');
		await page.keyboard.press('Home');
		await expect(slider).toHaveAttribute('aria-valuenow', '-1');
		await page.keyboard.press('End');
		await expect(slider).toHaveAttribute('aria-valuenow', '1');
		await page.keyboard.press('0');
		await expect(slider).toHaveAttribute('aria-valuenow', '0');
		await expect(slider).toHaveAttribute('aria-valuetext', 'curvature 0, straight');
		expect((await readCurve(page)).segments[0].curvature).toBe(0);
		await expect(page.locator('.kymo-curve-live')).toContainText('Segment 1 curvature 0');

		// Disabled removes tab stops, ignores pointer and shows default cursors.
		await callHarness(page, 'setDisabled', true);
		await expect(page.locator('.kymo-curve-editor')).toHaveAttribute('data-disabled', 'true');
		await expect(page.locator('.kymo-curve-editor')).toHaveAttribute('aria-disabled', 'true');
		await expect(plot).toHaveAttribute('tabindex', '-1');
		await expect(page.locator('.kymo-curve-point:not([data-fixed])').first()).toHaveAttribute(
			'tabindex',
			'-1'
		);
		await expect(slider).toHaveAttribute('tabindex', '-1');
		await expect(page.locator('.kymo-curve-bound-input')).toHaveCount(0);
		await expect(page.locator('.kymo-curve-bound-label')).toHaveCount(4);
		const disabledCursor = await page.locator('.kymo-curve-surface').evaluate((node) => ({
			cursor: getComputedStyle(node).cursor,
			inline: node.getAttribute('style') ?? ''
		}));
		expect(disabledCursor.cursor).toBe('default');
		expect(disabledCursor.inline).not.toMatch(/cursor/);
		const box = await surfaceBox(page);
		const pointsBefore = (await readCurve(page)).points.length;
		const empty = pointAt(box, 0.1, 0.9);
		await page.mouse.dblclick(empty.x, empty.y);
		expect((await readCurve(page)).points.length).toBe(pointsBefore);
		await plot.focus();
		await page.keyboard.press('ArrowRight');
		await expect(page.locator('.kymo-curve-crosshair')).toHaveAttribute('style', /left:\s*50%/);
		expect(errors).toEqual([]);
	});

	test('edits bounds in rulers: typing, clamping, inverted orientation, steps, drag scrub and Escape', async ({
		page
	}) => {
		const errors = collectErrors(page);
		await openHarness(page, 'curve-editor-harness');
		await callHarness(page, 'setEditableBounds', true);
		await callHarness(page, 'setBounds', { input: [0, 10], output: [1, 2] });
		await expect(page.getByLabel('Input low')).toHaveValue('0');
		await expect(page.getByLabel('Input high')).toHaveValue('10');
		await expect(page.getByLabel('Output low')).toHaveValue('1');
		await expect(page.getByLabel('Output high')).toHaveValue('2');

		// Click-to-edit select-all and commit on Enter.
		const inputHigh = page.getByLabel('Input high');
		await inputHigh.click();
		await expect(inputHigh).toBeFocused();
		await page.keyboard.type('5');
		await page.keyboard.press('Enter');
		await expect.poll(async () => (await readBounds(page)).input).toEqual([0, 5]);
		await expect(page.locator('.kymo-curve-live')).toHaveText('Input high set to 5');

		// Blur commit.
		const outputLow = page.getByLabel('Output low');
		await outputLow.click();
		await page.keyboard.type('1.5');
		await outputLow.blur();
		await expect.poll(async () => (await readBounds(page)).output[0]).toBeCloseTo(1.5, 6);

		// Invalid text reverts and announces.
		const inputLow = page.getByLabel('Input low');
		await inputLow.click();
		await page.keyboard.type('abc');
		await page.keyboard.press('Enter');
		await expect.poll(async () => (await readBounds(page)).input[0]).toBe(0);
		await expect(page.locator('.kymo-curve-live')).toHaveText('Invalid bounds, reverted');
		await expect(inputLow).toHaveValue('0');

		// Escape cancels editing and restores the previous value.
		await inputLow.click();
		await page.keyboard.type('3');
		await page.keyboard.press('Escape');
		await expect(inputLow).toHaveValue('0');
		await expect.poll(async () => (await readBounds(page)).input[0]).toBe(0);

		// Crossing clamps while keeping ascending orientation and non-zero span.
		await inputLow.click();
		await page.keyboard.type('99');
		await page.keyboard.press('Enter');
		const clamped = await readBounds(page);
		expect(clamped.input[0]).toBeLessThan(5);
		expect(clamped.input[0]).toBeGreaterThan(4.99);
		expect(clamped.input[1]).toBe(5);
		await expect(page.locator('.kymo-curve-live')).toContainText('Input low clamped to');

		// Arrow steps: 1% and Shift 10% of current absolute span.
		await callHarness(page, 'setBounds', { input: [0, 10], output: [1, 2] });
		await page.getByLabel('Input high').click();
		await page.keyboard.press('ArrowRight');
		await expect.poll(async () => (await readBounds(page)).input[1]).toBeCloseTo(10.1, 6);
		await page.keyboard.press('Shift+ArrowLeft');
		await expect.poll(async () => (await readBounds(page)).input[1]).toBeCloseTo(9.09, 2);

		// Drag scrub maps horizontal delta to signed span and keeps opposite end fixed.
		await callHarness(page, 'setBounds', { input: [0, 10], output: [1, 2] });
		const box = await surfaceBox(page);
		const lowBox = await page.getByLabel('Input low').boundingBox();
		if (!lowBox) throw new Error('Missing bound input box.');
		await page.mouse.move(lowBox.x + lowBox.width / 2, lowBox.y + lowBox.height / 2);
		await page.mouse.down();
		await page.mouse.move(
			lowBox.x + lowBox.width / 2 + box.width * 0.25,
			lowBox.y + lowBox.height / 2,
			{
				steps: 5
			}
		);
		await page.mouse.up();
		const scrubbed = await readBounds(page);
		expect(scrubbed.input[0]).toBeCloseTo(2.5, 1);
		expect(scrubbed.input[1]).toBe(10);
		await expect(page.locator('.kymo-curve-live')).toHaveText('Input low set to 2.5');

		// Inverted incoming bounds are displayed as-is and edits preserve orientation.
		await callHarness(page, 'setBounds', { input: [10, 0], output: [2, -1] });
		await expect(page.getByLabel('Input low')).toHaveValue('10');
		await expect(page.getByLabel('Input high')).toHaveValue('0');
		await expect(page.getByLabel('Output low')).toHaveValue('2');
		await expect(page.getByLabel('Output high')).toHaveValue('-1');
		await page.getByLabel('Input low').click();
		await page.keyboard.type('-5');
		await page.keyboard.press('Enter');
		const invertedEdit = await readBounds(page);
		expect(invertedEdit.input[0]).toBeGreaterThan(invertedEdit.input[1]);
		expect(invertedEdit.input[1]).toBe(0);
		await expect(page.getByLabel('Input high')).toHaveValue('0');

		// Escape during a scrub restores gesture-start bounds.
		await callHarness(page, 'setBounds', { input: [0, 10], output: [1, 2] });
		const lowBox2 = await page.getByLabel('Input low').boundingBox();
		if (!lowBox2) throw new Error('Missing bound input box.');
		await page.mouse.move(lowBox2.x + lowBox2.width / 2, lowBox2.y + lowBox2.height / 2);
		await page.mouse.down();
		await page.mouse.move(
			lowBox2.x + lowBox2.width / 2 + box.width * 0.3,
			lowBox2.y + lowBox2.height / 2,
			{ steps: 4 }
		);
		expect((await readBounds(page)).input[0]).toBeGreaterThan(1);
		await page.keyboard.press('Escape');
		await expect.poll(async () => (await readBounds(page)).input[0]).toBe(0);
		await expect(page.locator('.kymo-curve-live')).toHaveText('Bound drag cancelled');
		await page.mouse.up();

		// editableBounds off makes rulers display-only with no bound controls in tab order.
		await callHarness(page, 'setEditableBounds', false);
		await expect(page.locator('.kymo-curve-bound-input')).toHaveCount(0);
		await expect(page.locator('.kymo-curve-bound-label')).toHaveCount(4);
		await expect(page.locator('.kymo-curve-bound[data-bound="input-low"]')).toHaveCount(1);
		expect(errors).toEqual([]);
	});

	test('CurvePreview mirrors Lucide icon props, forwards SVG attributes and renders any curve', async ({
		page
	}) => {
		const errors = collectErrors(page);
		await openHarness(page, 'curve-preview-harness');
		const expCurve = getSignalCurvePreset('exp')!.curve;
		const linearPath = getSignalCurvePreset('linear')!.iconPath;
		const expPath = buildSignalCurveIconPath(expCurve);

		const defaultSvg = page.locator('[data-testid="preview-default"] svg');
		await expect(defaultSvg).toHaveAttribute('xmlns', 'http://www.w3.org/2000/svg');
		await expect(defaultSvg).toHaveAttribute('width', '24');
		await expect(defaultSvg).toHaveAttribute('height', '24');
		await expect(defaultSvg).toHaveAttribute('viewBox', '0 0 24 24');
		await expect(defaultSvg).toHaveAttribute('fill', 'none');
		await expect(defaultSvg).toHaveAttribute('stroke', 'currentColor');
		await expect(defaultSvg).toHaveAttribute('stroke-width', '2');
		await expect(defaultSvg).toHaveAttribute('stroke-linecap', 'round');
		await expect(defaultSvg).toHaveAttribute('stroke-linejoin', 'round');
		await expect(defaultSvg).toHaveAttribute('class', 'kymo-curve-preview');
		await expect(defaultSvg).toHaveAttribute('aria-hidden', 'true');
		await expect(defaultSvg.locator('path')).toHaveAttribute('d', expPath);
		await expect(defaultSvg.locator('path')).toHaveCount(1);

		const propsSvg = page.locator('[data-testid="preview-props-svg"]');
		await expect(propsSvg).toHaveAttribute('width', '48');
		await expect(propsSvg).toHaveAttribute('height', '48');
		await expect(propsSvg).toHaveAttribute('stroke', '#ff0000');
		await expect(propsSvg).toHaveAttribute('stroke-width', '1.5');
		await expect(propsSvg).toHaveAttribute('class', /kymo-curve-preview/);
		await expect(propsSvg).toHaveAttribute('class', /custom-icon/);
		await expect(propsSvg).toHaveAttribute('style', /opacity:\s*0\.8/);
		await expect(propsSvg).toHaveAttribute('role', 'img');
		await expect(propsSvg).toHaveAttribute('aria-label', 'Exponential curve');
		expect(await propsSvg.getAttribute('aria-hidden')).toBeNull();

		const stringSvg = page.locator('[data-testid="preview-string-svg"]');
		await expect(stringSvg).toHaveAttribute('width', '36');
		await expect(stringSvg).toHaveAttribute('height', '36');
		await expect(stringSvg).toHaveAttribute('stroke-width', '2');
		await expect(stringSvg).toHaveAttribute('aria-hidden', 'true');

		const noAbsoluteSvg = page.locator('[data-testid="preview-no-absolute-svg"]');
		await expect(noAbsoluteSvg).toHaveAttribute('stroke-width', '3');

		const explicitSvg = page.locator('#linear-icon');
		await expect(explicitSvg).toHaveAttribute('aria-hidden', 'false');
		await expect(explicitSvg).toHaveAttribute('role', 'img');
		await expect(explicitSvg).toHaveAttribute('aria-label', 'Linear curve');
		await expect(explicitSvg).toHaveAttribute('data-foo', 'bar');
		await expect(explicitSvg).toHaveAttribute('tabindex', '-1');
		await expect(explicitSvg.locator('path')).toHaveAttribute('d', linearPath);

		const malformed = page.locator('[data-testid="preview-malformed"] path');
		await expect(malformed).toHaveAttribute('d', linearPath);
		expect(errors).toEqual([]);
	});

	test('server rendering emits editor and preview markup without browser globals', async () => {
		const svelteServer = (await viteServer.ssrLoadModule(
			'svelte/server'
		)) as SvelteServerModule;
		const fixture = (await viteServer.ssrLoadModule(
			'/e2e/fixtures/CurveEditorSsr.svelte'
		)) as SsrFixture;

		const editable = await svelteServer.render(fixture.default, { props: { editable: true } });
		expect(editable.body).toContain('role="group"');
		expect(editable.body).toContain('aria-label="SSR curve"');
		expect(editable.body).toContain('aria-roledescription="curve editor"');
		expect(editable.body).toContain('kymo-curve-ruler-x');
		expect(editable.body).toContain('kymo-curve-ruler-y');
		expect(editable.body).toContain('kymo-curve-bound-input');
		expect(editable.body).toContain('aria-label="Input low"');
		expect(editable.body).toContain('aria-label="Output high"');
		expect(editable.body).toContain('data-editable-bounds="true"');
		expect(editable.body).toContain('kymo-curve-point');
		expect(editable.body).toContain('data-fixed="true"');
		expect(editable.body).toContain('kymo-curve-segment');
		expect(editable.body).toContain('role="slider"');
		expect(editable.body).toContain('kymo-curve-live');
		expect(editable.body).toContain('aria-live="polite"');
		expect(editable.body).toContain('SSR description');
		expect(editable.body).not.toContain('<h1');
		expect(editable.body).not.toContain('<h2');

		const readOnly = await svelteServer.render(fixture.default, { props: { editable: false } });
		expect(readOnly.body).toContain('data-editable-bounds="false"');
		expect(readOnly.body).toContain('kymo-curve-bound-label');
		expect(readOnly.body).not.toContain('kymo-curve-bound-input');

		expect(editable.body).toContain('<svg');
		expect(editable.body).toContain('kymo-curve-preview');
		expect(editable.body).toContain('width="24"');
		expect(editable.body).toContain('height="24"');
		expect(editable.body).toContain('viewBox="0 0 24 24"');
		expect(editable.body).toContain('fill="none"');
		expect(editable.body).toContain('stroke="currentColor"');
		expect(editable.body).toContain('stroke-width="2"');
		expect(editable.body).toContain('stroke-linecap="round"');
		expect(editable.body).toContain('stroke-linejoin="round"');
		expect(editable.body).toContain('aria-hidden="true"');
		expect(editable.body).toContain('aria-label="Custom curve"');
		expect(editable.body).toContain('role="img"');
		expect(editable.body).toContain('stroke="red"');
		expect(editable.body).toContain('width="32"');
		expect(editable.body).toContain('height="32"');
		// The accessible preview omits aria-hidden; check the svg carrying the label.
		const accessible =
			editable.body.match(/<svg[^>]*aria-label="Custom curve"[^>]*>/)?.[0] ?? '';
		expect(accessible.length).toBeGreaterThan(0);
		expect(accessible).not.toContain('aria-hidden');
	});
});

test.describe('Curve editor demo route', () => {
	test('shows compact editor, insert-only preset previews and live mapping readout', async ({
		page
	}) => {
		const errors = collectErrors(page);
		await page.goto('/curve/', { waitUntil: 'domcontentloaded' });
		await expect(page.getByRole('heading', { name: 'Signal curve editor' })).toBeVisible({
			timeout: 30_000
		});
		await expect(
			page.getByRole('navigation', { name: 'Demos' }).getByRole('link', { name: 'Curve' })
		).toHaveAttribute('aria-current', 'page');
		const editor = page.locator('.kymo-curve-editor');
		await expect(editor).toBeVisible();
		await expect(editor).toHaveAttribute('data-editable-bounds', 'true');
		await expect(page.locator('.kymo-curve-bound-input')).toHaveCount(4);
		await expect(page.locator('.preset')).toHaveCount(8);
		await expect(page.locator('.preset .kymo-curve-preview')).toHaveCount(8);

		// Preset buttons insert curves without active/selected highlighting.
		const beforePath = await page.locator('.kymo-curve-path').getAttribute('d');
		await page.getByTestId('preset-exp').click();
		await expect(page.getByTestId('point-count')).toHaveText('2');
		const expPath = await page.locator('.kymo-curve-path').getAttribute('d');
		expect(expPath).not.toBe(beforePath);
		expect(expPath).toBe(buildCurveEditorPath(getSignalCurvePreset('exp')!.curve));
		for (const button of await page.locator('.preset').all()) {
			expect(await button.getAttribute('aria-pressed')).toBeNull();
			await expect(button).not.toHaveAttribute('data-active');
		}
		await expect(page.getByTestId('curve-output')).toHaveText('0.25');
		await expect(page.getByTestId('mapped-output')).toHaveText('0.25');

		// Live mapping updates with sample and bounds.
		await page.getByTestId('sample-input').evaluate((element) => {
			const input = element as HTMLInputElement;
			input.value = '0.8';
			input.dispatchEvent(new Event('input', { bubbles: true }));
		});
		await expect(page.getByTestId('normalized-output')).toHaveText('0.8');
		await expect(page.getByTestId('curve-output')).toHaveText('0.64');
		await expect(page.getByTestId('mapped-output')).toHaveText('0.64');

		// Editable bounds toggle switches to display-only labels.
		await page.getByTestId('editable-bounds').uncheck();
		await expect(page.locator('.kymo-curve-bound-input')).toHaveCount(0);
		await expect(page.locator('.kymo-curve-bound-label')).toHaveCount(4);

		// Pointer add inside the demo editor updates readout, and disabled removes interaction.
		const box = await page.locator('.kymo-curve-surface').boundingBox();
		if (!box) throw new Error('Missing demo curve box.');
		await page.mouse.dblclick(box.x + box.width * 0.3, box.y + box.height * 0.3);
		await expect(page.getByTestId('point-count')).toHaveText('3');
		await page.getByTestId('disabled-toggle').check();
		await expect(editor).toHaveAttribute('data-disabled', 'true');
		expect(errors).toEqual([]);
	});
});
