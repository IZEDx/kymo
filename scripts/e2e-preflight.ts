// Fast e2e preflight: fail before Playwright starts when the expected Chromium revision is missing
// or the local demo build is missing/stale. Never installs browsers or builds anything.
import { existsSync, readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { assertDemoBuildFresh } from './demo-build.js';

export interface BrowserCheckOptions {
	executablePath?: string;
	browsersPath?: string;
	version?: string;
}

function installedPlaywrightVersion(): string {
	try {
		const path = fileURLToPath(
			new URL('../node_modules/playwright-core/package.json', import.meta.url)
		);
		const parsed = JSON.parse(readFileSync(path, 'utf8')) as { version?: unknown };
		return typeof parsed.version === 'string' ? parsed.version : 'unknown';
	} catch {
		return 'unknown';
	}
}

function browserInstallHint(browsersPath?: string): string {
	const path = browsersPath ?? process.env.PLAYWRIGHT_BROWSERS_PATH;
	const prefix = path ? `PLAYWRIGHT_BROWSERS_PATH=${path} ` : '';
	return `Install the matching browser into the persisted cache with:\n  ${prefix}bunx playwright install chromium`;
}

/** Checks that the Chromium binary expected by the installed Playwright package exists on disk. */
export function assertPlaywrightBrowser(options: BrowserCheckOptions = {}): void {
	const version = options.version ?? installedPlaywrightVersion();
	const executablePath = options.executablePath ?? chromium.executablePath();
	if (executablePath && existsSync(executablePath)) return;
	const location = executablePath ?? '(no executable path reported)';
	throw new Error(
		`Playwright Chromium is not installed (expected executable: ${location}, @playwright/test ${version}).\n${browserInstallHint(options.browsersPath)}`
	);
}

/** Runs all e2e preflight checks. Throws an actionable Error on the first failure. */
export function preflightE2e(
	root: string = fileURLToPath(new URL('..', import.meta.url)),
	options: BrowserCheckOptions = {}
): void {
	assertPlaywrightBrowser(options);
	assertDemoBuildFresh(root);
}

if (import.meta.main) {
	try {
		preflightE2e();
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		console.error(`E2E preflight failed:\n${message}`);
		process.exit(1);
	}
}
