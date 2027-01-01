import { expect, test } from './fixtures';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Component } from 'svelte';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { createServer, type ViteDevServer } from 'vite';

type SvelteServerModule = typeof import('svelte/server');
type SsrFixture = {
	default: Component<{
		debug?: boolean | Record<string, unknown>;
		view3d?: boolean | Record<string, unknown>;
	}>;
};

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
let viteServer: ViteDevServer;
let cacheDir = '';

test.describe('Scene debug panel and outline overlays', () => {
	test.beforeAll(async () => {
		cacheDir = mkdtempSync(join(tmpdir(), 'kymo-e2e-debug-'));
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
	});

	test.afterAll(async () => {
		await viteServer?.close();
		if (cacheDir) rmSync(cacheDir, { recursive: true, force: true });
	});

	test('debug panel rows, collapse, corners, offsets, filtering and toggling', async ({
		page
	}) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
		page.on('console', (message) => {
			if (message.type() === 'error') errors.push(`console: ${message.text()}`);
		});

		await page.goto('/level/', { waitUntil: 'domcontentloaded' });
		const scene = page.locator('.kymo-scene');
		await expect(page.locator('canvas.kymo-canvas')).toBeVisible({ timeout: 45_000 });
		const panel = page.getByTestId('kymo-debug-panel');
		await expect(panel).toBeVisible();
		await expect(panel).toHaveClass(/level-debug-panel/);
		await expect(panel.getByText('Debug', { exact: true })).toBeVisible();

		// Unprefixed backdrop-filter must survive the built CSS minifier (Chromium reports it as effective).
		const backdropFilter = await panel.evaluate(
			(element) =>
				getComputedStyle(element).getPropertyValue('backdrop-filter') ||
				getComputedStyle(element).backdropFilter
		);
		expect(backdropFilter).not.toBe('none');
		expect(backdropFilter).toContain('blur');

		// Expanded glass panel is noticeably more transparent than the old 0.62 alpha while staying tinted.
		const expandedBackground = await panel.evaluate(
			(element) => getComputedStyle(element).backgroundColor
		);
		const expandedMatch = expandedBackground.match(/^rgba?\(([^)]+)\)$/);
		expect(expandedMatch).not.toBeNull();
		const expandedChannels = expandedMatch![1].split(',').map((part) => Number(part.trim()));
		const expandedAlpha = expandedChannels.length === 4 ? expandedChannels[3] : 1;
		expect(expandedChannels.slice(0, 3)).toEqual([8, 10, 20]);
		expect(expandedAlpha).toBeGreaterThan(0);
		expect(expandedAlpha).toBeLessThan(0.62);

		// Four corner buttons with pressed state plus titlebar collapse button wrapping title + caret.
		for (const label of [
			'Top left corner',
			'Top right corner',
			'Bottom left corner',
			'Bottom right corner'
		]) {
			await expect(panel.getByRole('button', { name: label })).toBeVisible();
		}
		await expect(panel.getByRole('button', { name: 'Top right corner' })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		await expect(panel).toHaveAttribute('data-corner', 'topRight');
		const layersButton = panel.getByRole('button', { name: '3D layers view' });
		await expect(layersButton).toBeVisible();
		await expect(layersButton).toHaveAttribute('aria-pressed', 'false');
		await expect(layersButton).toHaveAttribute('title', '3D layers view');
		const collapse = panel.getByRole('button', { name: 'Collapse debug panel' });
		await expect(collapse).toHaveAttribute('aria-expanded', 'true');
		await expect(collapse).toHaveClass(/kymo-debug-toggle/);
		await expect(collapse.getByText('Debug', { exact: true })).toBeVisible();
		await expect(collapse.locator('svg.kymo-debug-caret')).toHaveCount(1);
		const expandedBox = await panel.boundingBox();
		if (!expandedBox) throw new Error('Missing expanded debug panel box.');
		const gaps = async () => {
			const sceneBox = await scene.boundingBox();
			const panelBox = await panel.boundingBox();
			if (!sceneBox || !panelBox) throw new Error('Missing scene or debug panel box.');
			return {
				top: panelBox.y - sceneBox.y,
				left: panelBox.x - sceneBox.x,
				right: sceneBox.x + sceneBox.width - (panelBox.x + panelBox.width),
				bottom: sceneBox.y + sceneBox.height - (panelBox.y + panelBox.height),
				panelCenterX: panelBox.x + panelBox.width / 2,
				panelCenterY: panelBox.y + panelBox.height / 2,
				sceneCenterX: sceneBox.x + sceneBox.width / 2,
				sceneCenterY: sceneBox.y + sceneBox.height / 2
			};
		};

		// Two-column metric grid with engine-backed values (not guesses/placeholders).
		const rows = panel.locator('.kymo-debug-rows');
		await expect(rows).toBeVisible();
		const columns = await rows.evaluate((element) =>
			getComputedStyle(element).gridTemplateColumns.trim().split(/\s+/)
		);
		expect(columns).toHaveLength(2);
		for (const key of ['fps', 'frameMs', 'renderer', 'layerCount', 'frames']) {
			await expect(panel.locator(`[data-row="${key}"]`)).toBeVisible();
		}
		await expect
			.poll(async () => panel.locator('[data-row-value="fps"]').textContent(), {
				timeout: 10_000
			})
			.toMatch(/^\d+\.\d$/);
		await expect
			.poll(async () => panel.locator('[data-row-value="layerCount"]').textContent())
			.toBe('6');
		await expect
			.poll(
				async () => (await panel.locator('[data-row-value="renderer"]').textContent()) ?? ''
			)
			.not.toBe('');

		// Collapse via the Debug title inside the titlebar button; corner controls disappear, strip is ghost-like.
		await panel.getByRole('button', { name: 'Bottom left corner' }).click();
		await expect(panel).toHaveAttribute('data-corner', 'bottomLeft');
		await panel.getByText('Debug', { exact: true }).click();
		await expect(panel).toHaveAttribute('data-collapsed', 'true');
		await expect(panel.locator('.kymo-debug-body')).toHaveCount(0);
		await expect(panel.locator('.kymo-debug-corners')).toHaveCount(0);
		await expect(panel.locator('.kymo-debug-layers')).toHaveCount(0);
		for (const label of [
			'Top left corner',
			'Top right corner',
			'Bottom left corner',
			'Bottom right corner'
		]) {
			await expect(panel.getByRole('button', { name: label })).toHaveCount(0);
		}
		await expect(panel.getByText('Debug', { exact: true })).toBeVisible();
		const expand = panel.getByRole('button', { name: 'Expand debug panel' });
		await expect(expand).toHaveAttribute('aria-expanded', 'false');
		await expect(expand).toContainText('Debug');
		await expect(expand.locator('svg.kymo-debug-caret')).toHaveCount(1);
		const collapsedStyle = await panel.evaluate((element) => {
			const style = getComputedStyle(element);
			const box = element.getBoundingClientRect();
			return {
				backgroundColor: style.backgroundColor,
				borderTopWidth: style.borderTopWidth,
				boxShadow: style.boxShadow,
				backdropFilter: style.backdropFilter,
				webkitBackdropFilter: style.getPropertyValue('-webkit-backdrop-filter'),
				minWidth: style.minWidth,
				width: box.width,
				height: box.height
			};
		});
		expect(collapsedStyle.backgroundColor).toBe('rgba(0, 0, 0, 0)');
		expect(collapsedStyle.borderTopWidth).toBe('0px');
		expect(collapsedStyle.boxShadow).toBe('none');
		expect(collapsedStyle.backdropFilter).toBe('none');
		expect(collapsedStyle.webkitBackdropFilter || 'none').toBe('none');
		expect(collapsedStyle.minWidth).toBe('0px');
		expect(collapsedStyle.width).toBeLessThan(220);
		expect(collapsedStyle.width).toBeLessThan(120);
		expect(collapsedStyle.width).toBeLessThan(expandedBox.width * 0.75);
		expect(collapsedStyle.height).toBeLessThan(expandedBox.height);
		expect(collapsedStyle.height).toBeLessThan(40);
		const collapsedGaps = await gaps();
		expect(Math.abs(collapsedGaps.left - 8)).toBeLessThanOrEqual(2);
		expect(Math.abs(collapsedGaps.bottom - 8)).toBeLessThanOrEqual(2);

		// Clicking the titlebar again (title text) expands and restores the prior corner selection.
		await panel.getByText('Debug', { exact: true }).click();
		await expect(panel).toHaveAttribute('data-collapsed', 'false');
		await expect(panel.locator('.kymo-debug-body')).toBeVisible();
		await expect(panel).toHaveAttribute('data-corner', 'bottomLeft');
		await expect(panel.getByRole('button', { name: 'Bottom left corner' })).toBeVisible();
		await expect(panel.getByRole('button', { name: 'Bottom left corner' })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		await expect(panel.getByRole('button', { name: 'Collapse debug panel' })).toHaveAttribute(
			'aria-expanded',
			'true'
		);

		// Titlebar toggle also works from the keyboard and keeps corner selection across collapse/expand.
		const keyboardToggle = panel.getByRole('button', { name: 'Collapse debug panel' });
		await keyboardToggle.focus();
		await page.keyboard.press('Enter');
		await expect(panel).toHaveAttribute('data-collapsed', 'true');
		await expect(panel.getByRole('button', { name: 'Expand debug panel' })).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(panel).toHaveAttribute('data-collapsed', 'false');
		await expect(panel).toHaveAttribute('data-corner', 'bottomLeft');

		const corners = [
			{ corner: 'topLeft', label: 'Top left corner', vertical: 'top', horizontal: 'left' },
			{ corner: 'topRight', label: 'Top right corner', vertical: 'top', horizontal: 'right' },
			{
				corner: 'bottomLeft',
				label: 'Bottom left corner',
				vertical: 'bottom',
				horizontal: 'left'
			},
			{
				corner: 'bottomRight',
				label: 'Bottom right corner',
				vertical: 'bottom',
				horizontal: 'right'
			}
		] as const;

		// Clicking each corner moves the panel, updates pressed state and keeps default 8px inset.
		for (const { corner, label, vertical, horizontal } of corners) {
			const button = panel.getByRole('button', { name: label });
			await button.click();
			await expect(panel).toHaveAttribute('data-corner', corner);
			await expect(button).toHaveAttribute('aria-pressed', 'true');
			await expect(panel.locator('[aria-pressed="true"]')).toHaveCount(1);
			const measured = await gaps();
			expect(Math.abs(measured[vertical] - 8)).toBeLessThanOrEqual(2);
			expect(Math.abs(measured[horizontal] - 8)).toBeLessThanOrEqual(2);
			expect(measured.panelCenterX < measured.sceneCenterX).toBe(horizontal === 'left');
			expect(measured.panelCenterY < measured.sceneCenterY).toBe(vertical === 'top');
		}

		// Runtime corner selection survives a reactive style change; offset applies inward in every corner.
		await panel.getByRole('button', { name: 'Bottom left corner' }).click();
		const offsetToggle = page.getByTestId('debug-offset-toggle');
		await offsetToggle.click();
		await expect(offsetToggle).toHaveAttribute('aria-pressed', 'true');
		await expect(panel).toHaveAttribute('data-corner', 'bottomLeft');
		await expect
			.poll(async () =>
				panel.evaluate((element) =>
					(element as HTMLElement).style.getPropertyValue('--kymo-debug-offset-y')
				)
			)
			.toBe('36px');
		expect(Math.abs((await gaps()).bottom - 44)).toBeLessThanOrEqual(2);

		for (const { corner, label, vertical, horizontal } of corners) {
			await panel.getByRole('button', { name: label }).click();
			await expect(panel).toHaveAttribute('data-corner', corner);
			const measured = await gaps();
			// top corners move down 8+36; bottom corners move up 8+36; horizontal stays at 8.
			expect(Math.abs(measured[vertical] - 44)).toBeLessThanOrEqual(2);
			expect(Math.abs(measured[horizontal] - 8)).toBeLessThanOrEqual(2);
		}

		// Turning the offset off preserves the runtime corner and returns to the 8px inset.
		await offsetToggle.click();
		await expect(panel).toHaveAttribute('data-corner', 'bottomRight');
		expect(Math.abs((await gaps()).bottom - 8)).toBeLessThanOrEqual(2);

		// Row filtering hides only the toggled row.
		const rowToggle = page.getByTestId('debug-row-toggle');
		await expect(panel.locator('[data-row="renderer"]')).toHaveCount(1);
		await rowToggle.click();
		await expect(panel.locator('[data-row="renderer"]')).toHaveCount(0);
		await expect(panel.locator('[data-row="fps"]')).toHaveCount(1);
		await rowToggle.click();
		await expect(panel.locator('[data-row="renderer"]')).toHaveCount(1);

		// debug false removes the panel entirely; re-enabling remounts with initial props (topRight).
		const debugToggle = page.getByTestId('debug-toggle');
		await debugToggle.click();
		await expect(panel).toHaveCount(0);
		await debugToggle.click();
		await expect(panel).toBeVisible();
		await expect(panel).toHaveAttribute('data-corner', 'topRight');
		expect(errors).toEqual([]);

		// A route that omits debug/outline renders neither panel nor overlay.
		await page.goto('/spectrum/', { waitUntil: 'domcontentloaded' });
		await expect(page.locator('canvas.kymo-canvas')).toBeVisible({ timeout: 45_000 });
		await expect(page.getByTestId('kymo-debug-panel')).toHaveCount(0);
		await expect(page.locator('.kymo-outline-overlay')).toHaveCount(0);
	});

	test('outline overlay styles, runtime updates, visibility and pointer passthrough', async ({
		page
	}) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
		page.on('console', (message) => {
			if (message.type() === 'error') errors.push(`console: ${message.text()}`);
		});

		await page.goto('/level/', { waitUntil: 'domcontentloaded' });
		await expect(page.locator('canvas.kymo-canvas')).toBeVisible({ timeout: 45_000 });
		const overlay = page.locator('svg.kymo-outline-overlay');
		await expect(overlay).toBeVisible();
		await expect(overlay).toHaveAttribute('aria-hidden', 'true');
		expect(await overlay.evaluate((element) => getComputedStyle(element).pointerEvents)).toBe(
			'none'
		);

		// Solid border on the shape layer.
		const solid = overlay.locator('[data-layer-id="outline-solid"]');
		await expect(solid).toHaveCount(1);
		await expect(solid).toHaveAttribute('data-outline-scope', 'layer');
		await expect(overlay.locator('[data-outline-scope="scene"]')).toHaveCount(0);
		await expect(solid).toHaveAttribute('data-outline-style', 'solid');
		await expect(solid).toHaveAttribute('stroke-width', '3');
		await expect(solid).not.toHaveAttribute('stroke-dasharray', /.+/);
		expect(await solid.getAttribute('d')).toMatch(/^M .* Z$/);

		// Dotted (dashed) border on the horizontal level layer.
		const dotted = overlay.locator('[data-layer-id="level-horizontal"]');
		await expect(dotted).toHaveCount(1);
		await expect(dotted).toHaveAttribute('data-outline-style', 'dotted');
		await expect(dotted).toHaveAttribute('stroke-dasharray', /\d/);
		await expect(dotted).toHaveAttribute('stroke-linecap', 'round');
		await expect(dotted).toHaveAttribute('stroke-width', '2');
		expect(await dotted.getAttribute('d')).toMatch(/^M .* Z$/);

		// Corners: four L-shaped brackets (four M subpaths, no closing border) on the vertical level layer.
		const live = overlay.locator('[data-layer-id="level-vertical"]');
		await expect(live).toHaveCount(1);
		await expect(live).toHaveAttribute('data-outline-style', 'corners');
		await expect(live).not.toHaveAttribute('stroke-dasharray', /.+/);
		await expect(live).toHaveAttribute('stroke-width', '4');
		const cornersPath = (await live.getAttribute('d')) ?? '';
		expect(cornersPath.match(/M /g)).toHaveLength(4);
		expect(cornersPath).not.toContain('Z');

		// Runtime outline toggle removes and restores the overlay path.
		const outlineToggle = page.getByTestId('outline-toggle');
		await outlineToggle.click();
		await expect(outlineToggle).toHaveAttribute('aria-pressed', 'false');
		await expect(live).toHaveCount(0);
		await expect(solid).toHaveCount(1);
		await outlineToggle.click();
		await expect(live).toHaveCount(1);

		// Runtime style update replaces the geometry/dash treatment.
		const styleSelect = page.getByTestId('outline-style');
		await styleSelect.selectOption('solid');
		await expect(live).toHaveAttribute('data-outline-style', 'solid');
		await expect(live).not.toHaveAttribute('stroke-dasharray', /.+/);
		expect(await live.getAttribute('d')).toMatch(/Z$/);
		await styleSelect.selectOption('dotted');
		await expect(live).toHaveAttribute('data-outline-style', 'dotted');
		await expect(live).toHaveAttribute('stroke-dasharray', /\d/);
		await styleSelect.selectOption('corners');
		await expect(live).toHaveAttribute('data-outline-style', 'corners');
		expect(((await live.getAttribute('d')) ?? '').match(/M /g)).toHaveLength(4);

		// Hiding a layer removes its outline; showing it restores the overlay.
		const visibilityToggle = page.getByTestId('level-visible-toggle');
		await visibilityToggle.click();
		await expect(live).toHaveCount(0);
		await expect(solid).toHaveCount(1);
		await visibilityToggle.click();
		await expect(live).toHaveCount(1);

		// The overlay never captures pointer events: points over the overlay still hit the canvas and click.
		const hit = await page.evaluate(() => {
			const canvas = document.querySelector('canvas.kymo-canvas');
			if (!(canvas instanceof HTMLCanvasElement)) throw new Error('Missing canvas.');
			const box = canvas.getBoundingClientRect();
			const target = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
			return {
				tag: target?.tagName ?? null,
				isCanvas: target === canvas,
				classes: target ? [...target.classList] : []
			};
		});
		expect(hit.isCanvas).toBe(true);
		expect(hit.tag).toBe('CANVAS');
		const canvasBox = await page.locator('canvas.kymo-canvas').boundingBox();
		if (canvasBox) {
			await page.mouse.click(
				canvasBox.x + canvasBox.width / 2,
				canvasBox.y + canvasBox.height / 2
			);
		}
		await expect(page.getByRole('alert')).toHaveCount(0);
		expect(errors).toEqual([]);
	});

	test('server rendering emits debug placeholders and no outline overlay', async () => {
		const svelteServer = (await viteServer.ssrLoadModule(
			'svelte/server'
		)) as SvelteServerModule;
		const fixture = (await viteServer.ssrLoadModule(
			'/e2e/fixtures/SceneSsr.svelte'
		)) as SsrFixture;

		const enabled = await svelteServer.render(fixture.default, {
			props: {
				debug: {
					corner: 'bottomLeft',
					collapsed: false,
					rows: { renderer: false },
					style: '--kymo-debug-offset-y: 12px'
				}
			}
		});
		const enabledMarkup = enabled.body.replace(/<!--[\s\S]*?-->/g, '');
		expect(enabledMarkup).toContain('kymo-scene');
		expect(enabledMarkup).toContain('kymo-canvas');
		expect(enabledMarkup).toContain('data-testid="kymo-debug-panel"');
		expect(enabledMarkup).toContain('data-corner="bottomLeft"');
		expect(enabledMarkup).toContain('data-row="fps"');
		expect(enabledMarkup).toContain('kymo-debug-layers');
		expect(enabledMarkup).toContain('aria-label="3D layers view"');
		expect(enabledMarkup).toContain('aria-pressed="false"');
		expect(enabledMarkup).toContain('data-debug-3d="false"');
		expect(enabledMarkup).not.toContain('data-row="renderer"');
		expect(enabledMarkup).toContain('—');
		expect(enabledMarkup).toContain('--kymo-debug-offset-y: 12px');
		expect(enabledMarkup).not.toContain('kymo-outline-overlay');
		expect(enabledMarkup).not.toContain('data-outline-scope');
		const anchors = [...enabledMarkup.matchAll(/<span\b[^>]*class="kymo-layer-anchor"[^>]*>/g)];
		expect(anchors).toHaveLength(1);
		expect(anchors[0]?.[0]).toContain('hidden');
		expect(anchors[0]?.[0]).toContain('aria-hidden="true"');

		const disabled = await svelteServer.render(fixture.default, {
			props: { debug: false }
		});
		const disabledMarkup = disabled.body.replace(/<!--[\s\S]*?-->/g, '');
		expect(disabledMarkup).not.toContain('kymo-debug-panel');
		expect(disabledMarkup).not.toContain('Debug');
		expect(disabledMarkup).toContain('data-debug-3d="false"');

		const collapsed = await svelteServer.render(fixture.default, {
			props: { debug: { collapsed: true } }
		});
		const collapsedMarkup = collapsed.body.replace(/<!--[\s\S]*?-->/g, '');
		expect(collapsedMarkup).toContain('data-collapsed="true"');
		expect(collapsedMarkup).toContain('aria-expanded="false"');
		expect(collapsedMarkup).toContain('kymo-debug-toggle');
		expect(collapsedMarkup).toContain('kymo-debug-title');
		expect(collapsedMarkup).toContain('Debug');
		expect(collapsedMarkup).toContain('data-debug-3d="false"');
		expect(collapsedMarkup).not.toContain('kymo-debug-corners');
		expect(collapsedMarkup).not.toContain('kymo-debug-layers');
		expect(collapsedMarkup).not.toContain('kymo-debug-body');

		// DebugOptions.layers3D false hides the 3D toggle button while keeping the panel.
		const noButton = await svelteServer.render(fixture.default, {
			props: { debug: { layers3D: false } }
		});
		const noButtonMarkup = noButton.body.replace(/<!--[\s\S]*?-->/g, '');
		expect(noButtonMarkup).toContain('kymo-debug-panel');
		expect(noButtonMarkup).not.toContain('kymo-debug-layers');
		expect(noButtonMarkup).not.toContain('3D layers view');
		expect(noButtonMarkup).toContain('data-debug-3d="false"');

		// Manual mode: view3d enabled drives 3D without a debug panel or stored preference.
		const manual = await svelteServer.render(fixture.default, {
			props: { debug: false, view3d: { enabled: true } }
		});
		const manualMarkup = manual.body.replace(/<!--[\s\S]*?-->/g, '');
		expect(manualMarkup).not.toContain('kymo-debug-panel');
		expect(manualMarkup).toContain('data-debug-3d="true"');

		// Manual mode with debug layers3D false: panel stays, 3D follows view3d enabled regardless of panel state.
		const manualPanel = await svelteServer.render(fixture.default, {
			props: { debug: { layers3D: false }, view3d: { enabled: true } }
		});
		const manualPanelMarkup = manualPanel.body.replace(/<!--[\s\S]*?-->/g, '');
		expect(manualPanelMarkup).toContain('kymo-debug-panel');
		expect(manualPanelMarkup).not.toContain('kymo-debug-layers');
		expect(manualPanelMarkup).toContain('data-debug-3d="true"');

		// Default debug panel without explicit view3d is flat on first render.
		const defaultView = await svelteServer.render(fixture.default, {
			props: { debug: true }
		});
		const defaultMarkup = defaultView.body.replace(/<!--[\s\S]*?-->/g, '');
		expect(defaultMarkup).toContain('data-debug-3d="false"');
		expect(defaultMarkup).toContain('aria-pressed="false"');
	});
});
