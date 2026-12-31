// Demo build freshness helpers shared by `build:demo` and the e2e preflight.
// The local demo is built once per head into `.svelte-kit/output` and served by `vite preview`.
// E2E never builds inside its server lifecycle, so it verifies the build stamp against the current sources first.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEMO_OUTPUT_DIR = '.svelte-kit/output';
export const DEMO_BUILD_STAMP = '.svelte-kit/kymo-demo-build.json';
export const BUILD_INPUTS = [
	'src',
	'static',
	'vite.config.ts',
	'package.json',
	'tsconfig.json',
	'bun.lock'
] as const;

export interface DemoBuildStamp {
	version: 1;
	fingerprint: string;
	builtAt: string;
}

export interface BuildInputFile {
	path: string;
	content: Buffer;
}

function walk(root: string, relativePath: string, out: BuildInputFile[]): void {
	const fullPath = resolve(root, relativePath);
	if (!existsSync(fullPath)) return;
	const stats = statSync(fullPath);
	if (stats.isDirectory()) {
		const entries = readdirSync(fullPath).sort();
		for (const entry of entries) {
			walk(root, join(relativePath, entry), out);
		}
		return;
	}
	if (stats.isFile()) {
		// Test files under src/ are never part of the demo build bundle.
		if (/\.(?:test|spec|e2e)\.(?:ts|js)$/.test(relativePath)) return;
		out.push({
			path: relativePath.split(sep).join('/'),
			content: readFileSync(fullPath)
		});
	}
}

/** Fingerprints every input that can change the local demo build. */
export function demoSourceFingerprint(
	root: string = fileURLToPath(new URL('..', import.meta.url))
): string {
	const files: BuildInputFile[] = [];
	for (const input of BUILD_INPUTS) walk(root, input, files);
	files.sort((left, right) => left.path.localeCompare(right.path));
	const hash = createHash('sha256');
	for (const file of files) {
		hash.update(file.path);
		hash.update('\0');
		hash.update(file.content);
		hash.update('\0');
	}
	return hash.digest('hex');
}

function readStamp(root: string): DemoBuildStamp | null {
	const path = resolve(root, DEMO_BUILD_STAMP);
	if (!existsSync(path)) return null;
	try {
		const parsed = JSON.parse(readFileSync(path, 'utf8')) as Partial<DemoBuildStamp>;
		if (parsed.version !== 1 || typeof parsed.fingerprint !== 'string') return null;
		return {
			version: 1,
			fingerprint: parsed.fingerprint,
			builtAt: typeof parsed.builtAt === 'string' ? parsed.builtAt : ''
		};
	} catch {
		return null;
	}
}

export function demoOutputExists(
	root: string = fileURLToPath(new URL('..', import.meta.url))
): boolean {
	const output = resolve(root, DEMO_OUTPUT_DIR);
	return (
		existsSync(resolve(output, 'client')) &&
		existsSync(resolve(output, 'server', 'manifest.js')) &&
		existsSync(resolve(output, 'server', 'index.js'))
	);
}

/** Records the current source fingerprint after a successful `build:demo`. */
export function writeDemoBuildStamp(
	root: string = fileURLToPath(new URL('..', import.meta.url))
): DemoBuildStamp {
	if (!demoOutputExists(root)) {
		throw new Error(
			`Demo build output is missing in ${resolve(root, DEMO_OUTPUT_DIR)}; refusing to stamp an incomplete build.`
		);
	}
	const stamp: DemoBuildStamp = {
		version: 1,
		fingerprint: demoSourceFingerprint(root),
		builtAt: new Date().toISOString()
	};
	const path = resolve(root, DEMO_BUILD_STAMP);
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, `${JSON.stringify(stamp, null, 2)}\n`);
	return stamp;
}

/** Throws a clear, actionable error when the demo build is missing or stale. */
export function assertDemoBuildFresh(
	root: string = fileURLToPath(new URL('..', import.meta.url))
): void {
	const installHint =
		'Run `bun run build:demo` (or `bun run verify`, which includes it) before `bun run test:e2e`.';
	if (!demoOutputExists(root)) {
		throw new Error(`Missing local demo build in ${DEMO_OUTPUT_DIR}. ${installHint}`);
	}
	const stamp = readStamp(root);
	if (!stamp) {
		throw new Error(
			`Missing or invalid demo build stamp at ${DEMO_BUILD_STAMP}. ${installHint}`
		);
	}
	const current = demoSourceFingerprint(root);
	if (stamp.fingerprint !== current) {
		const built = stamp.builtAt ? ` from ${stamp.builtAt}` : '';
		throw new Error(
			`The local demo build in ${DEMO_OUTPUT_DIR}${built} is stale: sources changed after it was built. ${installHint}`
		);
	}
}
