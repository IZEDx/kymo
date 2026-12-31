import { defineConfig } from '@playwright/test';

// The demo preview server is started per worker on an ephemeral port by the worker-scoped fixture in
// e2e/fixtures.ts (Playwright's config webServer is a single instance for the whole run, not per worker).
// The local demo build is produced once per head by `bun run build:demo` (part of `bun run verify`) and its
// freshness is checked by `scripts/e2e-preflight.ts` and the preview fixture before any server starts.
export default defineConfig({
	fullyParallel: true,
	workers: 2,
	projects: [{ name: 'chromium' }],
	use: {
		trace: 'retain-on-failure'
	},
	testMatch: '**/*.e2e.{ts,js}',
	timeout: 150_000
});
