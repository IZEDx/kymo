import { expect, test } from 'bun:test';
import {
	copyFileSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

type ExportTarget = Record<string, string>;
type PackageJson = {
	exports?: Record<string, string | ExportTarget>;
};

const ROOT = resolve(import.meta.dir, '..');
const pkg = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')) as PackageJson;

test('package exports declare types-first entries whose dist targets exist', () => {
	for (const [subpath, target] of Object.entries(pkg.exports ?? {})) {
		if (typeof target === 'string') {
			throw new Error(`${subpath} should be a conditions object`);
		}
		expect(Object.keys(target)[0], `${subpath} types-first`).toBe('types');
		for (const [condition, file] of Object.entries(target)) {
			expect(file.startsWith('./dist/'), `${subpath} ${condition}`).toBe(true);
			expect(existsSync(resolve(ROOT, file)), `${subpath} ${condition} exists`).toBe(true);
		}
	}
});

test('kymo/presets is a Node-safe preset subpath', () => {
	const entry = pkg.exports?.['./presets'];
	expect(entry).toEqual({
		types: './dist/core/presets.d.ts',
		default: './dist/core/presets.js'
	});
	expect(existsSync(resolve(ROOT, 'dist/core/paint.js'))).toBe(true);
	expect(existsSync(resolve(ROOT, 'dist/core/signal-curve.js'))).toBe(true);
	expect(existsSync(resolve(ROOT, 'dist/core/signal-curve-presets.js'))).toBe(true);

	const temp = mkdtempSync(join(tmpdir(), 'kymo-presets-node-'));
	try {
		mkdirSync(join(temp, 'dist/core'), { recursive: true });
		for (const file of [
			'presets.js',
			'paint.js',
			'signal-curve.js',
			'signal-curve-presets.js'
		]) {
			copyFileSync(resolve(ROOT, 'dist/core', file), join(temp, 'dist/core', file));
		}
		writeFileSync(
			join(temp, 'package.json'),
			JSON.stringify({ name: 'kymo', type: 'module', exports: { './presets': entry } })
		);
		const script = `
			delete globalThis.window;
			delete globalThis.document;
			const mod = await import('kymo/presets');
			if (!Array.isArray([...mod.listGradientPresets()])) throw new Error('gradients');
			if (!Array.isArray([...mod.listPalettePresets()])) throw new Error('palettes');
			if (!mod.getGradientPreset('viridis')?.gradient) throw new Error('getGradientPreset');
			if (!mod.getPalettePreset('default')?.palette) throw new Error('getPalettePreset');
			if (!mod.resolveGradientPreset('viridis')?.stops?.length) throw new Error('resolveGradientPreset');
			if (!mod.resolvePalettePreset('default')) throw new Error('resolvePalettePreset');
			if (!mod.GRADIENT_PRESETS?.length) throw new Error('GRADIENT_PRESETS');
			if (!mod.PALETTE_PRESETS?.length) throw new Error('PALETTE_PRESETS');
			if (!mod.PresetRegistry) throw new Error('PresetRegistry');
			if (!mod.createDefaultPresetRegistry().hasPalette('default')) throw new Error('registry');
			if (!mod.SIGNAL_CURVE_PRESETS?.length) throw new Error('SIGNAL_CURVE_PRESETS');
			if (!mod.listSignalCurvePresets().length) throw new Error('listSignalCurvePresets');
			if (mod.getSignalCurvePreset('ease')?.curve?.points?.length !== 5) throw new Error('getSignalCurvePreset');
			if (!mod.buildSignalCurveIconPath(mod.getSignalCurvePreset('linear').curve).startsWith('M3 21')) throw new Error('buildSignalCurveIconPath');
			if (mod.SIGNAL_CURVE_ICON_VIEWBOX !== '0 0 24 24') throw new Error('SIGNAL_CURVE_ICON_VIEWBOX');
			console.log(JSON.stringify({ gradients: mod.GRADIENT_PRESETS.length, palettes: mod.PALETTE_PRESETS.length, curves: mod.SIGNAL_CURVE_PRESETS.length }));
		`;
		const result = spawnSync('node', ['--input-type=module', '-e', script], {
			cwd: temp,
			encoding: 'utf8',
			env: { PATH: process.env.PATH ?? '' }
		});
		expect(result.stderr).toBe('');
		expect(result.status).toBe(0);
		expect(result.stdout.trim()).toMatch(/^\{"gradients":\d+,"palettes":\d+,"curves":\d+\}$/);
	} finally {
		rmSync(temp, { recursive: true, force: true });
	}
});
