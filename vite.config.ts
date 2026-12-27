import adapterStatic from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => {
	const pages = mode === 'pages';
	const outDir = pages ? 'build-pages' : 'build';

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
				paths: { base: pages ? '/kymo' : '', relative: false },
				adapter: adapterStatic({
					pages: outDir,
					assets: outDir,
					fallback: '404.html'
				})
			})
		]
	};
});
