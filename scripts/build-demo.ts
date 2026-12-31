// Builds the local demo once into `.svelte-kit/output` and writes the freshness stamp checked by e2e.
import { fileURLToPath } from 'node:url';
import { writeDemoBuildStamp } from './demo-build.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const result = Bun.spawnSync(['bunx', '--bun', '--no-install', 'vite', 'build'], {
	cwd: root,
	stdout: 'inherit',
	stderr: 'inherit'
});
if (result.exitCode !== 0) {
	process.exit(result.exitCode ?? 1);
}
const stamp = writeDemoBuildStamp(root);
console.log(`Local demo build stamped (${stamp.fingerprint.slice(0, 12)}).`);
