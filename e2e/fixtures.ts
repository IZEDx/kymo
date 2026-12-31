import { test as base, expect as baseExpect } from '@playwright/test';
import { startPreviewServer, type PreviewServer } from './preview-server.js';

// Do not starve auto-retrying assertions under two-worker software-WebGL contention; heavy WebGL waits still pass
// their own 120s timeouts.
export const expect = baseExpect.configure({ timeout: 30_000 });
export type { Page } from '@playwright/test';

/**
 * Every spec imports `test` from here so each worker gets its own fresh production demo preview server and a
 * matching `baseURL`. `reuseExistingServer` is intentionally absent: each worker always spawns a new server on a
 * new ephemeral port and stops it on worker teardown.
 */
export const test = base.extend<{ baseURL: string }, { previewServer: PreviewServer }>({
	previewServer: [
		// Playwright requires the fixture's first parameter to be an object destructuring pattern.
		// eslint-disable-next-line no-empty-pattern
		async ({}, use) => {
			const server = await startPreviewServer();
			try {
				await use(server);
			} finally {
				await server.stop();
			}
		},
		{ scope: 'worker' }
	],
	baseURL: async ({ previewServer }, use) => {
		await use(previewServer.url);
	}
});
