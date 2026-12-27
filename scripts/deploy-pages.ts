import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { PAGES_OUT_DIR, REQUIRED_PAGES_FILES, verifyPagesArtifact } from './pages-artifact.js';

const BUILD_DIR_NAME = PAGES_OUT_DIR;
const TARGET_REF = 'refs/heads/gh-pages';

interface SpawnResult {
	exitCode: number;
	stdout: string;
	stderr: string;
}

interface DeployOptions {
	dryRun: boolean;
	remote: string;
}

function decodeOutput(output: string | Uint8Array | undefined | null): string {
	if (output == null) return '';
	return typeof output === 'string' ? output : new TextDecoder().decode(output);
}

function runProcess(
	cmd: string[],
	options: {
		cwd: string;
		env?: Record<string, string | undefined>;
		inherit?: boolean;
	}
): SpawnResult {
	if (options.inherit) {
		try {
			const result = Bun.spawnSync({
				cmd,
				cwd: options.cwd,
				env: options.env ?? process.env,
				stdout: 'inherit',
				stderr: 'inherit'
			});
			return { exitCode: result.exitCode ?? 1, stdout: '', stderr: '' };
		} catch (error) {
			return {
				exitCode: 1,
				stdout: '',
				stderr: error instanceof Error ? error.message : String(error)
			};
		}
	}

	try {
		const result = Bun.spawnSync({
			cmd,
			cwd: options.cwd,
			env: options.env ?? process.env,
			stdout: 'pipe',
			stderr: 'pipe'
		});
		return {
			exitCode: result.exitCode ?? 1,
			stdout: decodeOutput(result.stdout),
			stderr: decodeOutput(result.stderr)
		};
	} catch (error) {
		return {
			exitCode: 1,
			stdout: '',
			stderr: error instanceof Error ? error.message : String(error)
		};
	}
}

function git(args: string[], cwd: string, env?: Record<string, string | undefined>): SpawnResult {
	return runProcess(['git', ...args], { cwd, env });
}

function gitOrThrow(args: string[], cwd: string, env?: Record<string, string | undefined>): string {
	const result = git(args, cwd, env);
	if (result.exitCode !== 0) {
		const detail = [result.stderr.trim(), result.stdout.trim()].filter(Boolean).join('\n');
		throw new Error(`git ${args.join(' ')} failed${detail ? `:\n${detail}` : ''}`);
	}
	return result.stdout.trim();
}

function parseArgs(args: string[]): DeployOptions {
	let dryRun = false;
	let remote = 'origin';

	for (let index = 0; index < args.length; index += 1) {
		const arg = args[index];
		if (arg === '--') continue;
		if (arg === '--dry-run') {
			dryRun = true;
		} else if (arg === '--remote') {
			const value = args[index + 1];
			if (!value) throw new Error('--remote requires a remote name, URL or path');
			remote = value;
			index += 1;
		} else if (arg === '--help' || arg === '-h') {
			console.log(
				'Usage: bun scripts/deploy-pages.ts [--dry-run] [--remote <name-or-url>]\n' +
					'Builds build-pages/, verifies the static Pages output, commits it as an orphan tree and force-updates refs/heads/gh-pages on the remote.'
			);
			process.exit(0);
		} else {
			throw new Error(`Unknown argument: ${arg}`);
		}
	}

	return { dryRun, remote };
}

function redact(text: string, secrets: string[]): string {
	let output = text;
	for (const secret of secrets) {
		if (!secret) continue;
		output = output.split(secret).join('[redacted]');
	}
	return output;
}

function resolveGitHubHttpsUrl(remoteUrl: string): URL | null {
	try {
		const url = new URL(remoteUrl);
		if (
			url.protocol === 'https:' &&
			(url.hostname === 'github.com' || url.hostname === 'www.github.com')
		) {
			return url;
		}
	} catch {
		// Local paths and SSH remotes use ambient git authentication.
	}
	return null;
}

export function buildPushEnvironment(remoteUrl: string): {
	env: Record<string, string | undefined>;
	authLabel: string;
	secrets: string[];
} {
	const env: Record<string, string | undefined> = { ...process.env };
	const githubUrl = resolveGitHubHttpsUrl(remoteUrl);
	if (!githubUrl) {
		return { env, authLabel: 'ambient git auth', secrets: [] };
	}

	let token = (process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN ?? '').trim();
	let source = token ? (process.env.GITHUB_TOKEN?.trim() ? 'GITHUB_TOKEN' : 'GH_TOKEN') : '';

	if (!token) {
		const gh = runProcess(['gh', 'auth', 'token'], {
			cwd: process.cwd(),
			env: { ...process.env, GH_PROMPT_DISABLED: '1' }
		});
		if (gh.exitCode === 0) {
			const candidate = gh.stdout.trim();
			if (candidate) {
				token = candidate;
				source = 'gh auth token';
			}
		}
	}

	if (!token) {
		return { env, authLabel: 'ambient git auth', secrets: [] };
	}

	const header = `Authorization: basic ${Buffer.from(`x-access-token:${token}`, 'utf8').toString('base64')}`;
	env.GIT_CONFIG_COUNT = '2';
	env.GIT_CONFIG_KEY_0 = 'credential.helper';
	env.GIT_CONFIG_VALUE_0 = '';
	env.GIT_CONFIG_KEY_1 = `http.${githubUrl.protocol}//${githubUrl.host}/.extraHeader`;
	env.GIT_CONFIG_VALUE_1 = header;
	env.GIT_TERMINAL_PROMPT = '0';

	return {
		env,
		authLabel: `in-memory GitHub token (${source})`,
		secrets: [token, header]
	};
}

function main(): void {
	const options = parseArgs(process.argv.slice(2));
	const root = gitOrThrow(['rev-parse', '--show-toplevel'], process.cwd());
	const gitDir = gitOrThrow(['rev-parse', '--absolute-git-dir'], root);
	const sourceCommit = gitOrThrow(['rev-parse', 'HEAD'], root);
	const shortSource = gitOrThrow(['rev-parse', '--short', 'HEAD'], root);
	const buildDir = resolve(root, BUILD_DIR_NAME);

	console.log(`Building static Pages output with \`bun run build:pages\`...`);
	rmSync(buildDir, { recursive: true, force: true });
	const build = runProcess([process.execPath, 'run', 'build:pages'], {
		cwd: root,
		inherit: true
	});
	if (build.exitCode !== 0) {
		throw new Error(`\`bun run build:pages\` failed with exit code ${build.exitCode}`);
	}

	const buildFiles = verifyPagesArtifact(buildDir);
	console.log(`Verified ${buildFiles.length} files in ${BUILD_DIR_NAME}/.`);

	const tempDir = mkdtempSync(join(tmpdir(), 'kymo-pages-'));
	const indexPath = join(tempDir, 'index');
	const indexEnv: Record<string, string | undefined> = {
		...process.env,
		GIT_INDEX_FILE: indexPath
	};
	const gitDirArgs = ['--git-dir', gitDir];
	let commit: string;
	let treeFiles: string[];

	try {
		gitOrThrow([...gitDirArgs, 'read-tree', '--empty'], root, indexEnv);
		gitOrThrow(
			[...gitDirArgs, '--work-tree', buildDir, 'add', '-A', '-f', '.'],
			buildDir,
			indexEnv
		);
		const tree = gitOrThrow([...gitDirArgs, 'write-tree'], root, indexEnv);
		treeFiles = gitOrThrow(
			[...gitDirArgs, 'ls-tree', '-r', '--name-only', tree],
			root,
			indexEnv
		)
			.split('\n')
			.map((line) => line.trim())
			.filter(Boolean);
		if (!treeFiles.includes('.nojekyll')) {
			throw new Error('Prepared tree is missing .nojekyll');
		}
		for (const required of REQUIRED_PAGES_FILES) {
			if (!treeFiles.includes(required)) {
				throw new Error(`Prepared tree is missing required file: ${required}`);
			}
		}

		const timestamp = new Date().toISOString();
		const subject = `deploy(pages): publish static demo from ${shortSource} at ${timestamp}`;
		const body = `Source commit: ${sourceCommit}\nBuilt: ${timestamp}\nFiles: ${treeFiles.length}`;
		commit = gitOrThrow([...gitDirArgs, 'commit-tree', tree, '-m', subject, '-m', body], root, {
			...process.env,
			GIT_AUTHOR_DATE: timestamp,
			GIT_COMMITTER_DATE: timestamp
		});
	} finally {
		rmSync(tempDir, { recursive: true, force: true });
	}

	console.log(
		`Prepared ${TARGET_REF} commit ${commit} (${treeFiles.length} files, orphan commit).`
	);

	if (options.dryRun) {
		console.log(`Dry run: skipping push to ${options.remote} (${TARGET_REF} was not updated).`);
		return;
	}

	const remoteLookup = git(['remote', 'get-url', options.remote], root);
	const remoteUrl = remoteLookup.exitCode === 0 ? remoteLookup.stdout.trim() : options.remote;
	const pushAuth = buildPushEnvironment(remoteUrl);
	const pushArgs = [
		'-C',
		root,
		'push',
		'--force',
		'--porcelain',
		options.remote,
		`${commit}:${TARGET_REF}`
	];
	console.log(
		`Pushing ${commit} to ${options.remote} (${TARGET_REF}) using ${pushAuth.authLabel}...`
	);
	const push = git(pushArgs, root, pushAuth.env);
	const pushOutput = redact(
		[push.stderr.trim(), push.stdout.trim()].filter(Boolean).join('\n'),
		pushAuth.secrets
	);
	if (push.exitCode !== 0) {
		if (pushOutput) console.error(pushOutput);
		throw new Error(`git push to ${options.remote} failed with exit code ${push.exitCode}`);
	}
	if (pushOutput) console.log(pushOutput);
	console.log(`Deployed ${commit} to ${options.remote} ${TARGET_REF}.`);
}

if (import.meta.main) {
	try {
		main();
	} catch (error) {
		console.error(error instanceof Error ? error.message : error);
		process.exit(1);
	}
}
