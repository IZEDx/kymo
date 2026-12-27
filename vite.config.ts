import adapterStatic from '@sveltejs/adapter-static';
import type { Adapter } from '@sveltejs/kit';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

const PAGES_BASE = '/kymo';
const PAGES_OUT_DIR = 'build-pages';

// Local demo builds are served directly from `.svelte-kit/output` by `vite preview` (and Playwright e2e),
// so they do not need a static site copy. Only Pages mode uses adapter-static to emit a deployable site.
const localDemoAdapter: Adapter = {
	name: 'kymo-local-demo',
	adapt() {}
};

export default defineConfig(({ mode }) => {
	const pages = mode === 'pages';

	return {
		plugins: [
			sveltekit({
				compilerOptions: {
					// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
					runes: ({ filename }) =>
						filename.split(/[/\\]/).includes('node_modules') ? undefined : true,
					// Allow top-level await in demo route components. Can be removed in svelte 6.
					experimental: { async: true }
				},
				paths: { base: pages ? PAGES_BASE : '', relative: false },
				adapter: pages
					? adapterStatic({
							pages: PAGES_OUT_DIR,
							assets: PAGES_OUT_DIR,
							fallback: '404.html'
						})
					: localDemoAdapter
			})
		]
	};
});
