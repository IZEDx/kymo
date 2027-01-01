import { expect, test, type Page } from './fixtures';

test.use({ viewport: { width: 1280, height: 1200 } });

type Point = { x: number; y: number };

function parsePoints(d: string): Point[] {
	const numbers = [...d.matchAll(/-?\d+(?:\.\d+)?/g)].map((match) => Number(match[0]));
	const points: Point[] = [];
	for (let index = 0; index + 1 < numbers.length; index += 2) {
		points.push({ x: numbers[index], y: numbers[index + 1] });
	}
	return points;
}

async function canvasBox(page: Page) {
	const box = await page.locator('canvas.kymo-canvas').boundingBox();
	if (!box) throw new Error('Missing canvas box.');
	return box;
}

async function outlinePoints(page: Page, layerId: string): Promise<Point[]> {
	const d = await page
		.locator(
			`svg.kymo-outline-overlay [data-outline-scope="layer"][data-layer-id="${layerId}"]`
		)
		.getAttribute('d');
	if (!d) throw new Error(`Missing outline path for ${layerId}.`);
	return parsePoints(d);
}

async function outlineMidpoint(
	page: Page,
	layerId: string,
	edge: 'center' | 'left' | 'right' | 'top' | 'bottom'
): Promise<Point> {
	const points = await outlinePoints(page, layerId);
	const tl = points[0];
	const tr = points[1];
	const br = points[2];
	const bl = points[3];
	let scenePoint: Point;
	if (edge === 'center') {
		scenePoint = {
			x: (tl.x + tr.x + br.x + bl.x) / 4,
			y: (tl.y + tr.y + br.y + bl.y) / 4
		};
	} else if (edge === 'left') {
		scenePoint = { x: (tl.x + bl.x) / 2, y: (tl.y + bl.y) / 2 };
	} else if (edge === 'right') {
		scenePoint = { x: (tr.x + br.x) / 2, y: (tr.y + br.y) / 2 };
	} else if (edge === 'top') {
		scenePoint = { x: (tl.x + tr.x) / 2, y: (tl.y + tr.y) / 2 };
	} else {
		scenePoint = { x: (bl.x + br.x) / 2, y: (bl.y + br.y) / 2 };
	}
	const box = await canvasBox(page);
	return { x: box.x + scenePoint.x, y: box.y + scenePoint.y };
}

async function cursor(page: Page): Promise<string> {
	return page
		.locator('canvas.kymo-canvas')
		.evaluate((canvas) => canvas.style.cursor || getComputedStyle(canvas).cursor);
}

test.describe('Layer manipulation and positioning demo', () => {
	test('moves/resizes selected free layer, snaps, switches anchors and handles locked radial', async ({
		page
	}) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
		page.on('console', (message) => {
			if (message.type() === 'error') errors.push(`console: ${message.text()}`);
		});
		await page.goto('/manipulation/', { waitUntil: 'domcontentloaded' });
		await expect(page.locator('canvas.kymo-canvas')).toBeVisible({ timeout: 45_000 });
		await expect(page.locator('svg.kymo-outline-overlay')).toBeVisible();
		await expect(page.getByTestId('selected-layer')).toHaveText('manip-block');
		await expect(page.getByTestId('block-anchor')).toHaveText('center');
		await expect(page.getByTestId('block-width')).toHaveText('w 28%');
		await expect(page.getByTestId('radial-size')).toHaveText('size 40%');
		await expect(page.getByTestId('rotate-buttons')).toHaveText('middle+shift_left');
		// Selection outline is dotted; unselected layer uses corners.
		await expect(
			page.locator(
				'svg.kymo-outline-overlay [data-outline-scope="layer"][data-layer-id="manip-block"]'
			)
		).toHaveAttribute('data-outline-style', 'dotted');
		await expect(
			page.locator(
				'svg.kymo-outline-overlay [data-outline-scope="layer"][data-layer-id="manip-radial"]'
			)
		).toHaveAttribute('data-outline-style', 'corners');
		// Flat mode never renders scene-bounds outlines.
		await expect(
			page.locator('svg.kymo-outline-overlay [data-outline-scope="scene"]')
		).toHaveCount(0);

		// Hover body has no resize cursor in flat mode; edge shows resize cursor.
		const bodyCenter = await outlineMidpoint(page, 'manip-block', 'center');
		await page.mouse.move(bodyCenter.x, bodyCenter.y);
		expect(await cursor(page)).toBe('default');
		const rightEdge = await outlineMidpoint(page, 'manip-block', 'right');
		await page.mouse.move(rightEdge.x - 1, rightEdge.y);
		expect(await cursor(page)).toBe('ew-resize');

		// Body drag moves the layer and updates readouts/event.
		const xBefore = await page.getByTestId('block-x').textContent();
		await page.mouse.move(bodyCenter.x, bodyCenter.y);
		await page.mouse.down();
		await page.mouse.move(bodyCenter.x + 35, bodyCenter.y + 18, { steps: 6 });
		await page.mouse.up();
		await expect(page.getByTestId('event-kind')).toHaveText('move');
		await expect(page.getByTestId('event-phase')).toHaveText('end');
		await expect(page.getByTestId('event-region')).toHaveText('body');
		await expect(page.getByTestId('event-locked')).toHaveText('false');
		expect(await page.getByTestId('block-x').textContent()).not.toBe(xBefore);
		// Click within slop does not emit an event or mutate transforms.
		const afterMoveX = await page.getByTestId('block-x').textContent();
		const afterMoveY = await page.getByTestId('block-y').textContent();
		await page.getByTestId('manip-reset').click();
		await page.mouse.move(bodyCenter.x, bodyCenter.y);
		await page.mouse.down();
		await page.mouse.move(bodyCenter.x + 2, bodyCenter.y + 2);
		await page.mouse.up();
		await expect(page.getByTestId('block-x')).toHaveText('x -20%');
		await expect(page.getByTestId('event-kind')).toHaveText('none');
		void afterMoveX;
		void afterMoveY;

		// Resize right edge outward with the centre anchor: unit preserved (%), centre pivot fixed and symmetric
		// growth (both edges move, x/y offsets stay unchanged).
		const leftBefore = await outlineMidpoint(page, 'manip-block', 'left');
		const centerBefore = await outlineMidpoint(page, 'manip-block', 'center');
		const currentRight = await outlineMidpoint(page, 'manip-block', 'right');
		const widthBefore = await page.getByTestId('block-width').textContent();
		await page.mouse.move(currentRight.x - 1, currentRight.y);
		await page.mouse.down();
		await page.mouse.move(currentRight.x + 30, currentRight.y, { steps: 5 });
		await page.mouse.up();
		await expect(page.getByTestId('event-kind')).toHaveText('resize');
		await expect(page.getByTestId('event-region')).toHaveText('e');
		await expect(page.getByTestId('event-phase')).toHaveText('end');
		await expect(page.getByTestId('block-x')).toHaveText('x -20%');
		await expect(page.getByTestId('block-y')).toHaveText('y 0');
		expect(await page.getByTestId('block-width').textContent()).not.toBe(widthBefore);
		expect(await page.getByTestId('block-width').textContent()).toMatch(/^w [\d.]+%$/);
		const leftAfter = await outlineMidpoint(page, 'manip-block', 'left');
		const centerAfter = await outlineMidpoint(page, 'manip-block', 'center');
		expect(Math.abs(centerAfter.x - centerBefore.x)).toBeLessThan(1.5);
		expect(leftAfter.x).toBeLessThan(leftBefore.x - 10);

		// Anchor switching keeps size and resets x/y to zero, snapping to the scene anchor point.
		const widthBeforeAnchor = await page.getByTestId('block-width').textContent();
		const heightBeforeAnchor = await page.getByTestId('block-height').textContent();
		await page.getByTestId('manip-anchor').selectOption('bottomRight');
		await expect(page.getByTestId('block-anchor')).toHaveText('bottomRight');
		await expect(page.getByTestId('block-x')).toHaveText('x 0');
		await expect(page.getByTestId('block-y')).toHaveText('y 0');
		await expect(page.getByTestId('block-width')).toHaveText(widthBeforeAnchor ?? '');
		await expect(page.getByTestId('block-height')).toHaveText(heightBeforeAnchor ?? '');
		const anchoredRight = await outlineMidpoint(page, 'manip-block', 'right');
		const anchoredBottom = await outlineMidpoint(page, 'manip-block', 'bottom');
		const box = await canvasBox(page);
		expect(Math.abs(anchoredRight.x - (box.x + box.width))).toBeLessThan(2);
		expect(Math.abs(anchoredBottom.y - (box.y + box.height))).toBeLessThan(2);

		// Snap: drag the bottomRight-anchored block so its left edge lands just inside the scene left edge; the
		// active snapped guide line and event.guides readout appear while dragging and clear on release.
		const beforeSnapLeft = await outlineMidpoint(page, 'manip-block', 'left');
		const beforeSnapCenter = await outlineMidpoint(page, 'manip-block', 'center');
		const targetLeftX = box.x + 4;
		const dx = targetLeftX - beforeSnapLeft.x;
		await page.mouse.move(beforeSnapCenter.x, beforeSnapCenter.y);
		await page.mouse.down();
		await page.mouse.move(beforeSnapCenter.x + dx, beforeSnapCenter.y, { steps: 8 });
		await expect(
			page.locator(
				'[data-testid="snap-guide-x"][data-snap-target="edgeStart"][data-snap-source="start"]'
			)
		).toHaveCount(1);
		await expect(page.getByTestId('event-guides')).toContainText('x:edgeStart/start');
		await page.mouse.up();
		await expect(page.getByTestId('event-phase')).toHaveText('end');
		await expect(
			page.locator('[data-testid="snap-guide-x"], [data-testid="snap-guide-y"]')
		).toHaveCount(0);
		const snappedLeft = await outlineMidpoint(page, 'manip-block', 'left');
		expect(Math.abs(snappedLeft.x - box.x)).toBeLessThan(1.5);

		// Select locked radial layer by clicking its projected box center.
		const radialCenter = await outlineMidpoint(page, 'manip-radial', 'center');
		await page.mouse.click(radialCenter.x, radialCenter.y);
		await expect(page.getByTestId('selected-layer')).toHaveText('manip-radial');
		await expect(
			page.locator(
				'svg.kymo-outline-overlay [data-outline-scope="layer"][data-layer-id="manip-radial"]'
			)
		).toHaveAttribute('data-outline-style', 'dotted');

		// Locked radial edge resize with the centre anchor keeps square size around the fixed centre pivot
		// (both edges move symmetrically) and leaves x/y unchanged.
		const radialLeftBefore = await outlineMidpoint(page, 'manip-radial', 'left');
		const radialCenterBefore = await outlineMidpoint(page, 'manip-radial', 'center');
		const radialRight = await outlineMidpoint(page, 'manip-radial', 'right');
		await page.mouse.move(radialRight.x - 1, radialRight.y);
		expect(await cursor(page)).toBe('ew-resize');
		await page.mouse.down();
		await page.mouse.move(radialRight.x + 28, radialRight.y, { steps: 5 });
		await page.mouse.up();
		await expect(page.getByTestId('event-kind')).toHaveText('resize');
		await expect(page.getByTestId('event-layer')).toHaveText('manip-radial');
		await expect(page.getByTestId('event-locked')).toHaveText('true');
		await expect(page.getByTestId('event-box')).toContainText('"size"');
		await expect(page.getByTestId('event-box')).not.toContainText('"width"');
		await expect(page.getByTestId('radial-x')).toHaveText('x 12%');
		await expect(page.getByTestId('radial-y')).toHaveText('y 0');
		expect(await page.getByTestId('radial-size').textContent()).not.toBe('size 40%');
		const radialLeftAfter = await outlineMidpoint(page, 'manip-radial', 'left');
		const radialCenterAfter = await outlineMidpoint(page, 'manip-radial', 'center');
		expect(Math.abs(radialCenterAfter.x - radialCenterBefore.x)).toBeLessThan(1.5);
		expect(radialLeftAfter.x).toBeLessThan(radialLeftBefore.x - 10);

		// Locked anchor switch preserves size and resets offsets.
		const sizeBeforeAnchor = await page.getByTestId('radial-size').textContent();
		await page.getByTestId('manip-anchor').selectOption('topLeft');
		await expect(page.getByTestId('radial-anchor')).toHaveText('topLeft');
		await expect(page.getByTestId('radial-x')).toHaveText('x 0');
		await expect(page.getByTestId('radial-y')).toHaveText('y 0');
		await expect(page.getByTestId('radial-size')).toHaveText(sizeBeforeAnchor ?? '');

		expect(errors).toEqual([]);
	});

	test('3D move/resize, orbit combo claim, modifier cursor and Escape cancel', async ({
		page
	}) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
		page.on('console', (message) => {
			if (message.type() === 'error') errors.push(`console: ${message.text()}`);
		});
		await page.goto('/manipulation/', { waitUntil: 'domcontentloaded' });
		await expect(page.locator('canvas.kymo-canvas')).toBeVisible({ timeout: 45_000 });
		await page.getByTestId('manip-3d-toggle').click();
		await expect(page.getByTestId('manip-3d-toggle')).toHaveAttribute('aria-pressed', 'true');
		await expect(page.locator('.kymo-scene')).toBeVisible();
		const box = await canvasBox(page);
		const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
		// 3D shows one muted scene-bounds outline per visible outlined layer, matching each layer's outline style
		// and thickness while the layer's own projected outline stays present.
		await expect(
			page.locator('svg.kymo-outline-overlay [data-outline-scope="scene"]')
		).toHaveCount(2);
		const sceneBlock = page.locator(
			'svg.kymo-outline-overlay [data-outline-scope="scene"][data-layer-id="manip-block"]'
		);
		await expect(sceneBlock).toHaveAttribute('data-outline-style', 'dotted');
		await expect(sceneBlock).toHaveAttribute('stroke-width', '4');
		expect(await sceneBlock.getAttribute('stroke')).toMatch(/0\.400\)$/);
		const sceneBlockPoints = parsePoints((await sceneBlock.getAttribute('d')) ?? '');
		expect(sceneBlockPoints.length).toBe(4);
		expect(sceneBlockPoints[0]?.x).toBeCloseTo(0, 1);
		expect(sceneBlockPoints[0]?.y).toBeCloseTo(0, 1);
		expect(sceneBlockPoints[2]?.x).toBeCloseTo(box.width, 0);
		expect(sceneBlockPoints[2]?.y).toBeCloseTo(box.height, 0);
		const sceneRadial = page.locator(
			'svg.kymo-outline-overlay [data-outline-scope="scene"][data-layer-id="manip-radial"]'
		);
		await expect(sceneRadial).toHaveAttribute('data-outline-style', 'corners');
		await expect(sceneRadial).toHaveAttribute('stroke-width', '2');
		expect(await sceneRadial.getAttribute('stroke')).toMatch(/0\.400\)$/);
		await expect(
			page.locator('svg.kymo-outline-overlay [data-outline-scope="layer"]')
		).toHaveCount(2);
		// No unmodified left combo configured: base cursor zoom-in (3D zoomControl on).
		await page.mouse.move(center.x, center.y);
		expect(await cursor(page)).toBe('zoom-in');
		// Holding Shift matches shift_left -> grab cursor.
		await page.keyboard.down('Shift');
		await expect.poll(() => cursor(page)).toBe('grab');
		await page.keyboard.up('Shift');
		await expect.poll(() => cursor(page)).toBe('zoom-in');

		// Middle-drag and Shift+left-drag orbit the camera without moving the layer.
		const pathBefore = await outlinePoints(page, 'manip-block');
		const blockXBefore = await page.getByTestId('block-x').textContent();
		await page.mouse.move(center.x, center.y);
		await page.mouse.down({ button: 'middle' });
		await page.mouse.move(center.x + 45, center.y + 12, { steps: 4 });
		await page.mouse.up({ button: 'middle' });
		await expect
			.poll(async () => JSON.stringify(await outlinePoints(page, 'manip-block')))
			.not.toBe(JSON.stringify(pathBefore));
		await expect(page.getByTestId('event-kind')).toHaveText('none');
		await expect(page.getByTestId('block-x')).toHaveText(blockXBefore ?? '');
		const afterMiddle = await outlinePoints(page, 'manip-block');
		await page.mouse.move(center.x, center.y);
		await page.keyboard.down('Shift');
		await page.mouse.down({ button: 'left' });
		await page.mouse.move(center.x - 30, center.y - 10, { steps: 4 });
		await page.mouse.up({ button: 'left' });
		await page.keyboard.up('Shift');
		await expect
			.poll(async () => JSON.stringify(await outlinePoints(page, 'manip-block')))
			.not.toBe(JSON.stringify(afterMiddle));
		await expect(page.getByTestId('event-kind')).toHaveText('none');
		await expect(page.getByTestId('block-x')).toHaveText(blockXBefore ?? '');
		await page.getByTestId('manip-reset').click();

		// Reset does not turn 3D off; switch to flat for deterministic Escape cancel test and check scene bounds
		// disappear in flat mode.
		await page.getByTestId('manip-3d-toggle').click();
		await expect(page.getByTestId('manip-3d-toggle')).toHaveAttribute('aria-pressed', 'false');
		await expect(
			page.locator('svg.kymo-outline-overlay [data-outline-scope="scene"]')
		).toHaveCount(0);
		const bodyCenter = await outlineMidpoint(page, 'manip-block', 'center');
		const xBeforeCancel = await page.getByTestId('block-x').textContent();
		await page.mouse.move(bodyCenter.x, bodyCenter.y);
		await page.mouse.down();
		await page.mouse.move(bodyCenter.x + 30, bodyCenter.y + 10, { steps: 4 });
		expect(await page.getByTestId('block-x').textContent()).not.toBe(xBeforeCancel);
		await page.keyboard.press('Escape');
		await page.mouse.up();
		await expect(page.getByTestId('block-x')).toHaveText(xBeforeCancel ?? '');
		await expect(page.getByTestId('event-phase')).toHaveText('cancel');

		// Plain left drag in 3D moves the layer (does not orbit) with the configured combo.
		await page.getByTestId('manip-3d-toggle').click();
		const projectedCenter = await outlineMidpoint(page, 'manip-block', 'center');
		const xBefore3dMove = await page.getByTestId('block-x').textContent();
		await page.mouse.move(projectedCenter.x, projectedCenter.y);
		await page.mouse.down({ button: 'left' });
		await page.mouse.move(projectedCenter.x + 24, projectedCenter.y + 12, { steps: 4 });
		await page.mouse.up({ button: 'left' });
		await expect(page.getByTestId('event-kind')).toHaveText('move');
		await expect(page.getByTestId('event-phase')).toHaveText('end');
		expect(await page.getByTestId('block-x').textContent()).not.toBe(xBefore3dMove);
		expect(errors).toEqual([]);
	});
});
