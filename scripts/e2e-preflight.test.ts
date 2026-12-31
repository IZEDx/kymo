import { describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
	DEMO_BUILD_STAMP,
	demoOutputExists,
	demoSourceFingerprint,
	writeDemoBuildStamp,
	assertDemoBuildFresh
} from './demo-build.js';
import { assertPlaywrightBrowser } from './e2e-preflight.js';

function createDemoFixture(): string {
	const root = mkdtempSync(join(tmpdir(), 'kymo-demo-build-'));
	mkdirSync(join(root, 'src'), { recursive: true });
	mkdirSync(join(root, 'static'), { recursive: true });
	mkdirSync(join(root, '.svelte-kit', 'output', 'client'), { recursive: true });
	mkdirSync(join(root, '.svelte-kit', 'output', 'server'), { recursive: true });
	writeFileSync(join(root, 'src', 'main.ts'), 'console.log(1);\n');
	writeFileSync(join(root, 'static', 'asset.txt'), 'asset\n');
	writeFileSync(join(root, 'vite.config.ts'), 'export default {};\n');
	writeFileSync(join(root, 'package.json'), '{}\n');
	writeFileSync(join(root, 'tsconfig.json'), '{}\n');
	writeFileSync(join(root, 'bun.lock'), '{}\n');
	writeFileSync(join(root, '.svelte-kit', 'output', 'server', 'manifest.js'), '');
	writeFileSync(join(root, '.svelte-kit', 'output', 'server', 'index.js'), '');
	return root;
}

describe('demo build freshness', () => {
	test('stamps a build and rejects missing, invalid and stale builds', () => {
		const root = createDemoFixture();
		try {
			expect(demoOutputExists(root)).toBe(true);
			const fingerprint = demoSourceFingerprint(root);
			expect(demoSourceFingerprint(root)).toBe(fingerprint);

			expect(() => assertDemoBuildFresh(root)).toThrow(/Missing or invalid demo build stamp/);
			const stamp = writeDemoBuildStamp(root);
			expect(stamp.fingerprint).toBe(fingerprint);
			expect(() => assertDemoBuildFresh(root)).not.toThrow();

			writeFileSync(join(root, 'src', 'main.ts'), 'console.log(2);\n');
			expect(demoSourceFingerprint(root)).not.toBe(fingerprint);
			expect(() => assertDemoBuildFresh(root)).toThrow(/is stale.*build:demo/);

			writeDemoBuildStamp(root);
			writeFileSync(join(root, 'static', 'asset.txt'), 'changed asset\n');
			expect(() => assertDemoBuildFresh(root)).toThrow(/is stale/);

			writeDemoBuildStamp(root);
			rmSync(join(root, '.svelte-kit', 'output'), { recursive: true, force: true });
			expect(() => assertDemoBuildFresh(root)).toThrow(/Missing local demo build/);
		} finally {
			rmSync(root, { recursive: true, force: true });
		}
	});

	test('rejects an unreadable stamp', () => {
		const root = createDemoFixture();
		try {
			mkdirSync(join(root, '.svelte-kit'), { recursive: true });
			writeFileSync(join(root, DEMO_BUILD_STAMP), 'not json');
			expect(() => assertDemoBuildFresh(root)).toThrow(/Missing or invalid demo build stamp/);
		} finally {
			rmSync(root, { recursive: true, force: true });
		}
	});
});

describe('Playwright browser preflight', () => {
	test('fails fast with the install command when the Chromium binary is missing', () => {
		expect(() =>
			assertPlaywrightBrowser({
				executablePath: '/tmp/definitely-missing-kymo-chromium',
				browsersPath: '/home/openchamber/.local/ms-playwright',
				version: '1.65.1'
			})
		).toThrow(
			/Playwright Chromium is not installed.*1\.65\.1.*PLAYWRIGHT_BROWSERS_PATH=\/home\/openchamber\/\.local\/ms-playwright bunx playwright install chromium/s
		);
	});

	test('accepts an existing executable path', () => {
		const root = mkdtempSync(join(tmpdir(), 'kymo-browser-'));
		try {
			const executable = join(root, 'chrome');
			writeFileSync(executable, '');
			expect(() =>
				assertPlaywrightBrowser({ executablePath: executable, version: '1.65.1' })
			).not.toThrow();
		} finally {
			rmSync(root, { recursive: true, force: true });
		}
	});
});
