import prettier from 'eslint-config-prettier';
import path from 'node:path';
import js from '@eslint/js';
import svelte from 'eslint-plugin-svelte';
import { defineConfig, includeIgnoreFile } from 'eslint/config';
import globals from 'globals';
import ts from 'typescript-eslint';

const gitignorePath = path.resolve(import.meta.dirname, '.gitignore');

const DETECTION_LIBRARIES = [
	'essentia.js',
	'meyda',
	'aubiojs',
	'web-audio-beat-detector',
	'realtime-bpm-analyzer',
	'music-tempo',
	'bpm-detective',
	'@audio/*',
	'tonal'
];

const BROWSER_GLOBALS = [
	'window',
	'document',
	'navigator',
	'HTMLCanvasElement',
	'HTMLVideoElement',
	'AudioContext',
	'OfflineAudioContext',
	'AudioWorkletNode',
	'ResizeObserver',
	'requestAnimationFrame',
	'cancelAnimationFrame'
];

/**
 * @typedef {string | string[]} Restriction
 */

/**
 * @param {Restriction[]} patterns
 * @param {string[]} [globalsList]
 * @returns {import('eslint').Linter.RulesRecord}
 */
const restricted = (patterns, globalsList = []) => ({
	'no-restricted-imports': [
		'error',
		{
			patterns: patterns.map((group) => ({
				group: Array.isArray(group) ? group : [group],
				message:
					'This import crosses a Kymo package boundary; see docs/conventions/svelte-library.md.'
			}))
		}
	],
	'no-restricted-globals': [
		'error',
		...globalsList.map((name) => ({
			name,
			message:
				'This global is unavailable on a Node-safe or framework-agnostic Kymo boundary.'
		}))
	]
});

export default defineConfig(
	includeIgnoreFile(gitignorePath),
	{
		// dist/ is tracked on main for GitHub installs but is generated package output; keep it out of lint.
		ignores: ['scripts/check-docs.ts', '.agents', 'skills-lock.json', 'docs/templates', 'dist']
	},
	js.configs.recommended,
	ts.configs.recommendedTypeChecked,
	svelte.configs.recommended,
	prettier,
	svelte.configs.prettier,
	{
		languageOptions: {
			parserOptions: { projectService: true },
			globals: { ...globals.browser, ...globals.node }
		},
		rules: {
			// typescript-eslint strongly recommend that you do not use the no-undef lint rule on TypeScript projects.
			// see: https://typescript-eslint.io/troubleshooting/faqs/eslint/#i-get-errors-from-the-no-undef-rule-about-global-variables-not-being-defined-even-though-there-are-no-typescript-errors
			'no-undef': 'off'
		}
	},
	{
		files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
		languageOptions: {
			parserOptions: {
				projectService: true,
				extraFileExtensions: ['.svelte'],
				parser: ts.parser
			}
		}
	},
	{
		files: ['src/lib/analysis/**/*.{ts,js}'],
		rules: restricted(
			[
				['three', 'three/*'],
				['svelte', 'svelte/*'],
				'@threlte/*',
				'$app/*',
				'$env/*',
				[
					'#lib/core',
					'#lib/core/*',
					'#lib/render',
					'#lib/render/*',
					'#lib/svelte',
					'#lib/svelte/*'
				]
			],
			BROWSER_GLOBALS
		)
	},
	{
		files: ['src/lib/core/**/*.{ts,js}'],
		rules: restricted(
			[
				['three', 'three/*'],
				['svelte', 'svelte/*'],
				'@threlte/*',
				'$app/*',
				'$env/*',
				['#lib/render', '#lib/render/*', '#lib/svelte', '#lib/svelte/*'],
				DETECTION_LIBRARIES
			],
			BROWSER_GLOBALS
		)
	},
	{
		files: ['src/lib/render/**/*.{ts,js}'],
		rules: restricted([
			['svelte', 'svelte/*'],
			'@threlte/*',
			'$app/*',
			'$env/*',
			['#lib/svelte', '#lib/svelte/*'],
			DETECTION_LIBRARIES
		])
	},
	{
		files: ['src/lib/svelte/**/*.{ts,js,svelte}'],
		rules: restricted([
			'@threlte/*',
			'$app/server',
			'$env/*',
			'#lib/server/*',
			DETECTION_LIBRARIES
		])
	},
	{
		files: ['src/lib/index.ts'],
		rules: restricted([DETECTION_LIBRARIES, 'svelte', 'svelte/*', '@threlte/*'])
	},
	{
		files: ['**/*.test.ts'],
		rules: {
			'@typescript-eslint/await-thenable': 'off'
		}
	}
);
