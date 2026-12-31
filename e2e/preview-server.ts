// Per-worker production preview server for demo e2e specs.
// Playwright's config `webServer` starts one server for the whole run; this worker-scoped helper starts a
// fresh `vite preview` per test worker on its own ephemeral loopback port (never reuses an existing server).
import { spawn, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { assertDemoBuildFresh } from '../scripts/demo-build.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

export interface PreviewServer {
	url: string;
	port: number;
	stop(): Promise<void>;
}

async function allocatePort(): Promise<number> {
	return new Promise((resolve, reject) => {
		const probe = createServer();
		probe.unref();
		probe.once('error', reject);
		probe.listen(0, '127.0.0.1', () => {
			const address = probe.address();
			if (!address || typeof address === 'string') {
				probe.close();
				reject(
					new Error('Could not allocate a loopback port for the demo preview server.')
				);
				return;
			}
			const port = address.port;
			probe.close((error) => {
				if (error) reject(error);
				else resolve(port);
			});
		});
	});
}

function killPreview(child: ChildProcess, signal: NodeJS.Signals): void {
	if (child.exitCode !== null || child.pid === undefined) return;
	try {
		// Spawned detached on POSIX so the whole process group (bun -> vite preview) stops together.
		if (process.platform === 'win32') child.kill(signal);
		else process.kill(-child.pid, signal);
	} catch {
		try {
			child.kill(signal);
		} catch {
			// Already gone.
		}
	}
}

async function waitForExit(child: ChildProcess, timeoutMs: number): Promise<boolean> {
	if (child.exitCode !== null) return true;
	return new Promise((resolve) => {
		const timer = setTimeout(() => {
			child.off('exit', onExit);
			resolve(false);
		}, timeoutMs);
		const onExit = () => {
			clearTimeout(timer);
			resolve(true);
		};
		child.once('exit', onExit);
	});
}

export async function startPreviewServer(root: string = ROOT): Promise<PreviewServer> {
	assertDemoBuildFresh(root);
	const port = await allocatePort();
	const url = `http://127.0.0.1:${port}`;
	const child = spawn(
		'bun',
		[
			'run',
			'preview',
			'--',
			'--host',
			'127.0.0.1',
			'--port',
			String(port),
			'--strictPort',
			'--bypass-lock'
		],
		{
			cwd: root,
			env: { ...process.env },
			detached: process.platform !== 'win32',
			stdio: ['ignore', 'pipe', 'pipe']
		}
	);
	let log = '';
	const append = (chunk: Buffer) => {
		log = `${log}${chunk.toString()}`.slice(-4000);
	};
	child.stdout?.on('data', append);
	child.stderr?.on('data', append);

	let exited = false;
	child.once('exit', () => {
		exited = true;
	});

	const stop = async () => {
		if (exited) return;
		killPreview(child, 'SIGTERM');
		if (!(await waitForExit(child, 5000))) {
			killPreview(child, 'SIGKILL');
			await waitForExit(child, 2000);
		}
	};

	const deadline = Date.now() + 30_000;
	let ready = false;
	while (Date.now() < deadline) {
		if (exited) {
			throw new Error(
				`Demo preview server exited before becoming ready on ${url}.\n${log.trim() || '(no output)'}`
			);
		}
		try {
			const response = await fetch(url, { redirect: 'manual' });
			if (response.status === 200) {
				ready = true;
				break;
			}
		} catch {
			// Server is still binding the port.
		}
		await new Promise((resolve) => setTimeout(resolve, 50));
	}
	if (!ready) {
		await stop();
		throw new Error(
			`Demo preview server did not become ready on ${url} within 30s.\n${log.trim() || '(no output)'}`
		);
	}
	return { url, port, stop };
}
