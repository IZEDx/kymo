import { describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { REQUIRED_PAGES_FILES, canonicalRoutePath, verifyPagesArtifact } from './pages-artifact.js';
import { startPagesPreview } from './preview-pages.js';

function createPagesFixture(): string {
	const dir = mkdtempSync(join(tmpdir(), 'kymo-pages-'));
	for (const file of REQUIRED_PAGES_FILES) {
		const full = join(dir, file);
		mkdirSync(dirname(full), { recursive: true });
		writeFileSync(full, file === '.nojekyll' ? '' : `content:${file}`);
	}
	mkdirSync(join(dir, '_app', 'immutable'), { recursive: true });
	writeFileSync(join(dir, '_app', 'immutable', 'entry.js'), 'console.log(1)');
	return dir;
}

describe('Pages artifact verification', () => {
	test('accepts the route-directory layout and returns all files', () => {
		const dir = createPagesFixture();
		try {
			const files = verifyPagesArtifact(dir);
			expect(files).toContain('fullscreen/index.html');
			expect(files).toContain('404.html');
			expect(files).toContain('_app/immutable/entry.js');
			expect(files).not.toContain('fullscreen.html');
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});

	test('rejects flat route HTML, missing route files and missing immutable assets', () => {
		const flatDir = createPagesFixture();
		try {
			writeFileSync(join(flatDir, 'fullscreen.html'), 'stale flat route');
			expect(() => verifyPagesArtifact(flatDir)).toThrow(/Unexpected flat Pages route file/);
		} finally {
			rmSync(flatDir, { recursive: true, force: true });
		}

		const missingRouteDir = createPagesFixture();
		try {
			rmSync(join(missingRouteDir, 'spectrum', 'index.html'));
			expect(() => verifyPagesArtifact(missingRouteDir)).toThrow(
				/Missing required Pages file.*spectrum\/index\.html/
			);
		} finally {
			rmSync(missingRouteDir, { recursive: true, force: true });
		}

		const missingAssetsDir = createPagesFixture();
		try {
			rmSync(join(missingAssetsDir, '_app', 'immutable'), { recursive: true, force: true });
			expect(() => verifyPagesArtifact(missingAssetsDir)).toThrow(/_app\/immutable\//);
		} finally {
			rmSync(missingAssetsDir, { recursive: true, force: true });
		}
	});
});

describe('Pages preview server semantics', () => {
	test('redirects directory routes to trailing slashes, serves exact files and uses 404 fallback', async () => {
		const dir = createPagesFixture();
		const preview = startPagesPreview({ root: dir, port: 0, hostname: '127.0.0.1' });
		const origin = `http://127.0.0.1:${preview.port}`;
		try {
			const rootSlash = await fetch(`${origin}/kymo/`);
			expect(rootSlash.status).toBe(200);
			expect(await rootSlash.text()).toBe('content:index.html');

			const rootRedirect = await fetch(`${origin}/kymo`, { redirect: 'manual' });
			expect(rootRedirect.status).toBe(301);
			expect(rootRedirect.headers.get('location')).toBe(`${origin}/kymo/`);

			const routeRedirect = await fetch(`${origin}/kymo/fullscreen`, {
				redirect: 'manual'
			});
			expect(routeRedirect.status).toBe(301);
			expect(routeRedirect.headers.get('location')).toBe(`${origin}/kymo/fullscreen/`);

			const route = await fetch(`${origin}/kymo/fullscreen/`);
			expect(route.status).toBe(200);
			expect(await route.text()).toBe('content:fullscreen/index.html');

			const routeFile = await fetch(`${origin}/kymo/fullscreen/index.html`);
			expect(routeFile.status).toBe(200);
			expect(await routeFile.text()).toBe('content:fullscreen/index.html');

			const missing = await fetch(`${origin}/kymo/does-not-exist`);
			expect(missing.status).toBe(404);
			expect(await missing.text()).toBe('content:404.html');

			const flatRoute = await fetch(`${origin}/kymo/fullscreen.html`);
			expect(flatRoute.status).toBe(404);
			expect(await flatRoute.text()).toBe('content:404.html');
		} finally {
			await preview.close();
			rmSync(dir, { recursive: true, force: true });
		}
	});
});

describe('canonicalRoutePath', () => {
	test('keeps root slash and adds trailing slash to routes', () => {
		expect(canonicalRoutePath('/')).toBe('/');
		expect(canonicalRoutePath('/spectrum')).toBe('/spectrum/');
		expect(canonicalRoutePath('/spectrum/')).toBe('/spectrum/');
	});
});
