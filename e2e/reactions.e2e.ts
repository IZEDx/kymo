import { expect, test, type Page } from './fixtures';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Component } from 'svelte';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { createServer, type ViteDevServer } from 'vite';

type LoggedSignal = {
	signal: string | { name: string; params?: Record<string, number> };
	input?: [number, number];
	output?: [number, number];
	release?: number;
	curve?: unknown;
};

type LoggedReaction = {
	id: string;
	layer: string;
	target: unknown;
	mode?: string;
	compose?: string;
	signals: LoggedSignal[];
};

type HarnessLogEntry =
	| { type: 'add'; id: string; layerId: string; reaction: LoggedReaction }
	| { type: 'remove'; id: string };

type HarnessSnapshot = {
	log: HarnessLogEntry[];
	hostChildren: number;
};

type SvelteServerModule = typeof import('svelte/server');
type SsrFixture = {
	default: Component<{ invalid?: boolean }>;
};

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
let viteServer: ViteDevServer;
let baseUrl = '';
let cacheDir = '';

function collectErrors(page: Page): string[] {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
	page.on('console', (message) => {
		if (message.type() === 'error') errors.push(`console: ${message.text()}`);
	});
	return errors;
}

async function readHarness(page: Page): Promise<HarnessSnapshot> {
	return page.evaluate(() => {
		const registry = globalThis as { __kymoReactionLog?: HarnessLogEntry[] };
		return {
			log: structuredClone(registry.__kymoReactionLog ?? []),
			hostChildren: document.getElementById('reaction-host')?.children.length ?? -1
		};
	});
}

async function callHarness(
	page: Page,
	method: string,
	value?: number | [number, number]
): Promise<void> {
	await page.evaluate(
		({ method, value }) => {
			const registry = globalThis as {
				__kymoHarness?: Record<string, (argument?: unknown) => void>;
			};
			const action = registry.__kymoHarness?.[method];
			if (!action) throw new Error(`Unknown harness action: ${method}`);
			action(value);
		},
		{ method, value }
	);
}

async function openHarness(page: Page): Promise<HarnessSnapshot> {
	await page.goto(`${baseUrl}/e2e/fixtures/reaction-harness.html`, {
		waitUntil: 'domcontentloaded'
	});
	await expect
		.poll(async () => (await readHarness(page)).log.length, { timeout: 30_000 })
		.toBe(4);
	const snapshot = await readHarness(page);
	expect(snapshot.hostChildren).toBe(0);
	return snapshot;
}

async function performChange(
	page: Page,
	method: string,
	value?: number | [number, number]
): Promise<HarnessLogEntry[]> {
	await callHarness(page, 'clearLog');
	await callHarness(page, method, value);
	await expect
		.poll(async () => (await readHarness(page)).log.length, { timeout: 10_000 })
		.toBe(2);
	const snapshot = await readHarness(page);
	expect(snapshot.hostChildren).toBe(0);
	return snapshot.log;
}

function activeReactions(log: HarnessLogEntry[]): Map<string, LoggedReaction> {
	const active = new Map<string, LoggedReaction>();
	for (const entry of log) {
		if (entry.type === 'add') active.set(entry.id, entry.reaction);
		else active.delete(entry.id);
	}
	return active;
}

function expectReregistered(log: HarnessLogEntry[], id: string): LoggedReaction {
	expect(log).toHaveLength(2);
	expect(log[0]).toEqual({ type: 'remove', id });
	const added = log[1];
	if (!added || added.type !== 'add')
		throw new Error(`Expected reaction "${id}" to be re-added.`);
	expect(added.id).toBe(id);
	expect(added.layerId).toBe('layer-test');
	return added.reaction;
}

test.describe('Reaction and Signal component harness', () => {
	test.beforeAll(async () => {
		cacheDir = mkdtempSync(join(tmpdir(), 'kymo-e2e-vite-'));
		viteServer = await createServer({
			root: repoRoot,
			configFile: false,
			cacheDir,
			logLevel: 'error',
			plugins: [svelte({ compilerOptions: { runes: true } })],
			ssr: { noExternal: ['svelte'] },
			server: { host: '127.0.0.1', port: 0 },
			appType: 'mpa'
		});
		await viteServer.listen();
		const address = viteServer.httpServer?.address();
		if (!address || typeof address === 'string') {
			throw new Error('The reaction harness Vite server did not expose a TCP port.');
		}
		baseUrl = `http://127.0.0.1:${address.port}`;
	});

	test.afterAll(async () => {
		await viteServer?.close();
		if (cacheDir) rmSync(cacheDir, { recursive: true, force: true });
	});

	test('registers array-only, child-only, mixed and empty reactions in order without DOM', async ({
		page
	}) => {
		const errors = collectErrors(page);
		const snapshot = await openHarness(page);

		expect(snapshot.log.every((entry) => entry.type === 'add')).toBe(true);
		const active = activeReactions(snapshot.log);
		expect(active.size).toBe(4);

		const mixed = active.get('mixed');
		expect(mixed).toMatchObject({
			id: 'mixed',
			layer: 'layer-test',
			target: 'transform:scale',
			mode: 'multiply',
			compose: 'multiply'
		});
		expect(mixed?.signals).toEqual([
			{ signal: 'energy', output: [0, 2] },
			{ signal: 'onset', release: 2 }
		]);
		expect(active.get('array-only')?.signals).toEqual([{ signal: 'energy', output: [0.5, 1] }]);
		expect(active.get('child-only')?.signals).toEqual([
			{ signal: 'energy', input: [0, 1] },
			{ signal: 'beat', output: [1, 1.2] }
		]);
		expect(active.get('empty')?.signals).toEqual([]);
		expect(errors).toEqual([]);
	});

	test('Signal prop, mount and prop-array changes re-register the parent reaction', async ({
		page
	}) => {
		const errors = collectErrors(page);
		await openHarness(page);

		let log = await performChange(page, 'setRelease', 3.5);
		let reaction = expectReregistered(log, 'mixed');
		expect(reaction).toMatchObject({ mode: 'multiply', compose: 'multiply' });
		expect(reaction.signals).toEqual([
			{ signal: 'energy', output: [0, 2] },
			{ signal: 'onset', release: 3.5 }
		]);

		log = await performChange(page, 'setPropTo', [1, 3]);
		reaction = expectReregistered(log, 'mixed');
		expect(reaction.signals).toEqual([
			{ signal: 'energy', output: [1, 3] },
			{ signal: 'onset', release: 3.5 }
		]);

		log = await performChange(page, 'toggleSecondChild');
		reaction = expectReregistered(log, 'mixed');
		expect(reaction.signals).toEqual([
			{ signal: 'energy', output: [1, 3] },
			{ signal: 'onset', release: 3.5 },
			{ signal: 'beat', output: [1, 1.2] }
		]);

		// Unmounting and remounting a child appends its fresh registration token after staying children.
		log = await performChange(page, 'toggleFirstChild');
		reaction = expectReregistered(log, 'mixed');
		expect(reaction.signals).toEqual([
			{ signal: 'energy', output: [1, 3] },
			{ signal: 'beat', output: [1, 1.2] }
		]);

		log = await performChange(page, 'toggleFirstChild');
		reaction = expectReregistered(log, 'mixed');
		expect(reaction.signals).toEqual([
			{ signal: 'energy', output: [1, 3] },
			{ signal: 'beat', output: [1, 1.2] },
			{ signal: 'onset', release: 3.5 }
		]);

		log = await performChange(page, 'clearPropSignals');
		reaction = expectReregistered(log, 'mixed');
		expect(reaction.signals).toEqual([
			{ signal: 'beat', output: [1, 1.2] },
			{ signal: 'onset', release: 3.5 }
		]);

		log = await performChange(page, 'toggleSecondChild');
		reaction = expectReregistered(log, 'mixed');
		expect(reaction.signals).toEqual([{ signal: 'onset', release: 3.5 }]);

		// Removing the last signal leaves an inert empty-signal reaction registered with no error or DOM.
		log = await performChange(page, 'toggleFirstChild');
		reaction = expectReregistered(log, 'mixed');
		expect(reaction.signals).toEqual([]);
		const snapshot = await readHarness(page);
		expect(snapshot.hostChildren).toBe(0);
		expect(activeReactions(snapshot.log).has('mixed')).toBe(true);
		expect(errors).toEqual([]);
	});

	test('tears the reaction tree down and remounts it cleanly', async ({ page }) => {
		const errors = collectErrors(page);
		await openHarness(page);

		await callHarness(page, 'clearLog');
		await callHarness(page, 'toggleReactions');
		await expect
			.poll(async () => (await readHarness(page)).log.length, { timeout: 10_000 })
			.toBe(4);
		const unmounted = await readHarness(page);
		expect(unmounted.hostChildren).toBe(0);
		expect(unmounted.log.every((entry) => entry.type === 'remove')).toBe(true);
		expect(unmounted.log.map((entry) => entry.id).sort()).toEqual([
			'array-only',
			'child-only',
			'empty',
			'mixed'
		]);
		expect(activeReactions(unmounted.log).size).toBe(0);
		await page.waitForTimeout(100);
		expect((await readHarness(page)).log).toHaveLength(4);

		await callHarness(page, 'clearLog');
		await callHarness(page, 'toggleReactions');
		await expect
			.poll(async () => (await readHarness(page)).log.length, { timeout: 10_000 })
			.toBe(4);
		const remounted = await readHarness(page);
		expect(remounted.hostChildren).toBe(0);
		expect(remounted.log.every((entry) => entry.type === 'add')).toBe(true);
		const active = activeReactions(remounted.log);
		expect(active.size).toBe(4);
		expect(active.get('mixed')?.signals).toEqual([
			{ signal: 'energy', output: [0, 2] },
			{ signal: 'onset', release: 2 }
		]);
		expect(active.get('child-only')?.signals).toEqual([
			{ signal: 'energy', input: [0, 1] },
			{ signal: 'beat', output: [1, 1.2] }
		]);
		expect(active.get('empty')?.signals).toEqual([]);
		await page.waitForTimeout(100);
		expect((await readHarness(page)).log).toHaveLength(4);
		expect(errors).toEqual([]);
	});

	test('server rendering emits no reaction DOM and rejects standalone Signal', async () => {
		const svelteServer = (await viteServer.ssrLoadModule(
			'svelte/server'
		)) as SvelteServerModule;
		const fixture = (await viteServer.ssrLoadModule(
			'/e2e/fixtures/ReactionSsrTree.svelte'
		)) as SsrFixture;

		const result = await svelteServer.render(fixture.default, { props: { invalid: false } });
		const markup = result.body.replace(/<!--[\s\S]*?-->/g, '');
		const openTags = [...markup.matchAll(/<([a-z][a-z0-9-]*)\b/g)].map((match) => match[1]);
		const closeTags = [...markup.matchAll(/<\/([a-z][a-z0-9-]*)\s*>/g)].map(
			(match) => match[1]
		);
		expect(openTags).toEqual(['div', 'canvas']);
		expect(closeTags).toEqual(['canvas', 'div']);
		expect(result.head).toBe('');

		await expect(
			(async () => svelteServer.render(fixture.default, { props: { invalid: true } }))()
		).rejects.toThrow('<Signal> must be used inside <Reaction>.');
	});
});
