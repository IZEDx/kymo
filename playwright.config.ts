import { defineConfig } from '@playwright/test';

export default defineConfig({
	webServer: {
		command: 'bun run build:demo && bun run preview -- --host 127.0.0.1',
		port: 4173,
		timeout: 240_000,
		reuseExistingServer: false
	},
	use: {
		trace: 'retain-on-failure'
	},
	testMatch: '**/*.e2e.{ts,js}',
	timeout: 90_000
});
