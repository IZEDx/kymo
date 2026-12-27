import { expect, test } from 'bun:test';
import { buildPushEnvironment } from './deploy-pages.js';

test('GitHub HTTPS remotes use an in-memory token extra header without persisted config', () => {
	const previousGithubToken = process.env.GITHUB_TOKEN;
	const previousGhToken = process.env.GH_TOKEN;
	process.env.GITHUB_TOKEN = 'test-token';
	delete process.env.GH_TOKEN;
	try {
		const result = buildPushEnvironment('https://github.com/IZEDx/kymo.git');
		const expectedHeader = `Authorization: basic ${Buffer.from('x-access-token:test-token').toString('base64')}`;
		expect(result.authLabel).toBe('in-memory GitHub token (GITHUB_TOKEN)');
		expect(result.env.GIT_CONFIG_COUNT).toBe('2');
		expect(result.env.GIT_CONFIG_KEY_0).toBe('credential.helper');
		expect(result.env.GIT_CONFIG_VALUE_0).toBe('');
		expect(result.env.GIT_CONFIG_KEY_1).toBe('http.https://github.com/.extraHeader');
		expect(result.env.GIT_CONFIG_VALUE_1).toBe(expectedHeader);
		expect(result.env.GIT_TERMINAL_PROMPT).toBe('0');
		expect(result.secrets).toEqual(['test-token', expectedHeader]);
	} finally {
		if (previousGithubToken === undefined) delete process.env.GITHUB_TOKEN;
		else process.env.GITHUB_TOKEN = previousGithubToken;
		if (previousGhToken === undefined) delete process.env.GH_TOKEN;
		else process.env.GH_TOKEN = previousGhToken;
	}
});

test('non-GitHub and local remotes keep ambient git authentication', () => {
	for (const remote of ['/tmp/kymo-pages-remote.git', 'git@github.com:IZEDx/kymo.git']) {
		const result = buildPushEnvironment(remote);
		expect(result.authLabel).toBe('ambient git auth');
		expect(result.secrets).toEqual([]);
		expect(result.env.GIT_CONFIG_KEY_1).toBeUndefined();
	}
});
