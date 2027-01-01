import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

export const PAGES_OUT_DIR = 'build-pages';
export const PAGES_BASE = '/kymo';

/** Demo routes prerendered as `<route>/index.html` directories for static hosting. */
export const DEMO_ROUTES = [
	{ path: '/', file: 'index.html', heading: 'Kymo', canvas: false },
	{ path: '/spectrum', file: 'spectrum/index.html', canvas: true },
	{ path: '/radial', file: 'radial/index.html', heading: 'Radial spectrum', canvas: true },
	{
		path: '/oscilloscope',
		file: 'oscilloscope/index.html',
		heading: 'Oscilloscope',
		canvas: true
	},
	{ path: '/fullscreen', file: 'fullscreen/index.html', canvas: true },
	{ path: '/text', file: 'text/index.html', heading: 'Text layer', canvas: true },
	{
		path: '/image',
		file: 'image/index.html',
		heading: 'Album art with the image layer',
		canvas: true
	},
	{ path: '/waveform', file: 'waveform/index.html', canvas: true },
	{ path: '/psyscope', file: 'psyscope/index.html', canvas: true },
	{ path: '/spatial', file: 'spatial/index.html', canvas: true },
	{
		path: '/level',
		file: 'level/index.html',
		heading: 'Level and shape primitives',
		canvas: true
	},
	{
		path: '/curve',
		file: 'curve/index.html',
		heading: 'Signal curve editor',
		canvas: false
	}
] as const;

export const REQUIRED_PAGES_FILES = [
	'.nojekyll',
	'404.html',
	...DEMO_ROUTES.map((route) => route.file),
	'backdrop.mp4',
	'backdrop2.mp4',
	'pentransgram.png',
	'tracks/dont_wake_us_up.mp3',
	'tracks/lsd.mp3',
	'tracks/sem_voce.mp3',
	'tracks/worth_it.m4a'
] as const;

/** Canonical URL path for a demo route: root stays `/`, all other routes end with `/`. */
export function canonicalRoutePath(path: string): string {
	if (path === '/') return '/';
	return `${path.replace(/\/+$/, '')}/`;
}

export function listFiles(dir: string, root = dir): string[] {
	const files: string[] = [];
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const full = join(dir, entry.name);
		if (entry.isDirectory()) {
			files.push(...listFiles(full, root));
		} else if (entry.isFile()) {
			files.push(relative(root, full).split(sep).join('/'));
		}
	}
	return files;
}

/**
 * Verify that an adapter-static Pages build has the expected directory-index route layout, static
 * assets, immutable client bundle and 404 fallback. Returns every file in the artifact for further checks.
 */
export function verifyPagesArtifact(buildDir: string): string[] {
	if (!existsSync(buildDir) || !statSync(buildDir).isDirectory()) {
		throw new Error(`Missing ${buildDir}; run \`bun run build:pages\` first.`);
	}
	for (const relativePath of REQUIRED_PAGES_FILES) {
		const fullPath = resolve(buildDir, relativePath);
		if (!existsSync(fullPath) || !statSync(fullPath).isFile()) {
			throw new Error(`Missing required Pages file in ${PAGES_OUT_DIR}/: ${relativePath}`);
		}
		if (relativePath !== '.nojekyll' && statSync(fullPath).size === 0) {
			throw new Error(`Required Pages file is empty: ${relativePath}`);
		}
	}
	const immutableDir = resolve(buildDir, '_app', 'immutable');
	if (!existsSync(immutableDir) || !statSync(immutableDir).isDirectory()) {
		throw new Error(`Missing required Pages directory in ${PAGES_OUT_DIR}/: _app/immutable/`);
	}
	const files = listFiles(buildDir);
	const immutableFiles = files.filter((file) => file.startsWith('_app/immutable/'));
	if (immutableFiles.length === 0) {
		throw new Error(`No client build assets found under ${PAGES_OUT_DIR}/_app/immutable/`);
	}
	for (const route of DEMO_ROUTES) {
		if (route.path === '/') continue;
		const flatFile = `${route.path.slice(1)}.html`;
		if (files.includes(flatFile)) {
			throw new Error(
				`Unexpected flat Pages route file ${PAGES_OUT_DIR}/${flatFile}; expected ${PAGES_OUT_DIR}/${route.file}`
			);
		}
	}
	for (const forbidden of ['node_modules', 'dist']) {
		if (existsSync(resolve(buildDir, forbidden))) {
			throw new Error(`Unexpected ${forbidden}/ directory inside ${PAGES_OUT_DIR}/`);
		}
	}
	return files;
}
