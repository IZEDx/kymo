import * as THREE from 'three';
import type { ViewReadings } from '../../src/lib/core/analyzer.js';
import {
	resolveLayerPaint,
	resolveLayerParams,
	resolveLayerView
} from '../../src/lib/core/layer.js';
import { resolveTransform } from '../../src/lib/core/transform.js';
import { oscilloscopeDefinition } from '../../src/lib/render/layers/oscilloscope.js';
import { psyscopeDefinition } from '../../src/lib/render/layers/psyscope.js';
import { radialDefinition } from '../../src/lib/render/layers/radial.js';
import { spectrumDefinition } from '../../src/lib/render/layers/spectrum.js';

const SIZE = 512;
const ALPHA_THRESHOLD = 20;

const canvas = document.createElement('canvas');
canvas.width = SIZE;
canvas.height = SIZE;
document.body.appendChild(canvas);

const renderer = new THREE.WebGLRenderer({
	canvas,
	antialias: false,
	alpha: true,
	preserveDrawingBuffer: true
});
renderer.setPixelRatio(1);
renderer.setSize(SIZE, SIZE, false);
renderer.setClearColor(0x000000, 0);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0.1, 10);
camera.position.z = 1;

const context = { canvas, renderer, scene, width: SIZE, height: SIZE };
const spectrumInstance = spectrumDefinition.create(context);
const radialInstance = radialDefinition.create(context);
const oscilloscopeInstance = oscilloscopeDefinition.create(context);
const psyscopeInstance = psyscopeDefinition.create(context);
const spectrumObject = spectrumInstance.object as THREE.Object3D;
const radialObject = radialInstance.object as THREE.Object3D;
const oscilloscopeObject = oscilloscopeInstance.object as THREE.Object3D;
const psyscopeObject = psyscopeInstance.object as THREE.Object3D;
scene.add(oscilloscopeObject, psyscopeObject, spectrumObject, radialObject);
oscilloscopeObject.visible = false;
psyscopeObject.visible = false;
spectrumObject.visible = false;
radialObject.visible = false;

let pixels = new Uint8Array(SIZE * SIZE * 4);

type SpectrumFrame = Parameters<typeof spectrumInstance.update>[0];
type RadialFrame = Parameters<typeof radialInstance.update>[0];
type OscilloscopeFrame = Parameters<typeof oscilloscopeInstance.update>[0];
type PsyscopeFrame = Parameters<typeof psyscopeInstance.update>[0];

type BaseFrameFields = {
	view: object;
	params: object;
	paint: object;
	transform: ReturnType<typeof resolveTransform>;
	effects: { blur: number; hue: number; brightness: number; saturation: number };
	width: number;
	height: number;
	aspect: number;
	time: number;
	dt: number;
	frame: number;
	layerId: string;
	preAnalysis: null;
	playhead: number;
	playing: boolean;
	bpm: number;
	signal: () => number;
};

function baseFrame(id: string): BaseFrameFields {
	return {
		view: {},
		params: {},
		paint: {},
		transform: resolveTransform({}, { width: SIZE, height: SIZE }),
		effects: { blur: 0, hue: 0, brightness: 0, saturation: 1 },
		width: SIZE,
		height: SIZE,
		aspect: 1,
		time: 0,
		dt: 0,
		frame: 0,
		layerId: id,
		preAnalysis: null,
		playhead: 0,
		playing: false,
		bpm: 0,
		signal: () => 0
	};
}

function readings(bands: number[], left?: number[], right?: number[]): ViewReadings {
	const bandCount = Math.max(1, bands.length);
	const fill = (source: number[] | undefined, fallback: number[]): Float32Array => {
		const out = new Float32Array(bandCount);
		for (let i = 0; i < bandCount; i += 1) {
			out[i] = source?.[i] ?? fallback[i] ?? 0;
		}
		return out;
	};
	const mix = fill(bands, bands);
	const leftBands = fill(left, bands);
	const rightBands = fill(right, bands);
	const side = new Float32Array(bandCount);
	const peaks = new Float32Array(bandCount);
	for (let i = 0; i < bandCount; i += 1) {
		side[i] = ((rightBands[i] ?? 0) - (leftBands[i] ?? 0)) / 2;
		peaks[i] = ((rightBands[i] ?? 0) + (leftBands[i] ?? 0)) / 2;
	}
	return {
		bands: mix,
		mix,
		left: leftBands,
		right: rightBands,
		side,
		peaks,
		history: new Float32Array(32 * bandCount),
		lookahead: new Float32Array(8 * bandCount),
		bandCount,
		minHz: 20,
		maxHz: 1500,
		energy: 0.5
	};
}

type SpectrumOptions = {
	style: string;
	data: number[];
	thickness?: number;
	color?: string;
	gain?: number;
	legacy?: Record<string, unknown>;
};

type RadialOptions = {
	style: string;
	data?: number[];
	left?: number[];
	right?: number[];
	thickness?: number;
	color?: string;
	gain?: number;
	radius?: number;
	mirror?: boolean;
	restingRing?: boolean;
	legacy?: Record<string, unknown>;
};

type OscilloscopeOptions = {
	style: string;
	data: number[];
	thickness?: number;
	color?: string;
	gain?: number;
	legacy?: Record<string, unknown>;
};

type PsyscopeOptions = {
	style: string;
	value?: number;
	thickness?: number;
	color?: string;
	legacy?: Record<string, unknown>;
};

let lastStyle = '';

function render(kind: 'spectrum' | 'radial' | 'oscilloscope' | 'psyscope'): void {
	spectrumObject.visible = kind === 'spectrum';
	radialObject.visible = kind === 'radial';
	oscilloscopeObject.visible = kind === 'oscilloscope';
	psyscopeObject.visible = kind === 'psyscope';
	renderer.setRenderTarget(null);
	renderer.clear();
	renderer.render(scene, camera);
	const gl = renderer.getContext();
	pixels = new Uint8Array(SIZE * SIZE * 4);
	gl.readPixels(0, 0, SIZE, SIZE, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
}

const harness = {
	renderSpectrum(options: SpectrumOptions): string {
		const paintInput = {
			style: options.style,
			thickness: options.thickness ?? 0.5,
			foreground: options.color ?? '#ffffff',
			peaks: { show: false },
			grid: { show: false },
			...(options.legacy ?? {})
		};
		const paint = resolveLayerPaint(spectrumDefinition.paint, paintInput);
		const params = resolveLayerParams(spectrumDefinition, { gain: options.gain ?? 1 });
		const frame = {
			...baseFrame('curve-spectrum'),
			spectrum: readings(options.data),
			view: resolveLayerView(spectrumDefinition.view, { bands: options.data.length }),
			params,
			paint
		} as unknown as SpectrumFrame;
		spectrumInstance.update(frame);
		lastStyle = paint.style;
		render('spectrum');
		return lastStyle;
	},
	renderOscilloscope(options: OscilloscopeOptions): string {
		const paintInput = {
			style: options.style,
			thickness: options.thickness ?? 0.5,
			color: options.color ?? '#ffffff',
			zeroLine: { show: false },
			...(options.legacy ?? {})
		};
		const paint = resolveLayerPaint(oscilloscopeDefinition.paint, paintInput);
		const params = resolveLayerParams(oscilloscopeDefinition, {
			gain: options.gain ?? 1,
			trigger: { direction: 'off' }
		});
		const points = Math.max(32, options.data.length);
		const data = new Float32Array(points);
		for (let i = 0; i < points; i += 1) {
			data[i] = options.data[i] ?? 0;
		}
		const view = resolveLayerView(oscilloscopeDefinition.view, {
			channel: 'mix',
			points
		});
		const frame = {
			...baseFrame('curve-oscilloscope'),
			spectrum: null,
			view,
			params,
			paint,
			waveformSnapshot: () => ({
				samples: data,
				sampleRate: 1000,
				channel: 'mix' as const,
				points
			}),
			waveformRaw: () => ({
				samples: data,
				sampleRate: 1000,
				channel: 'mix' as const,
				seconds: points / 1000
			}),
			waveformWindow: () => {
				throw new Error('oscilloscope harness does not use waveformWindow');
			}
		} as unknown as OscilloscopeFrame;
		oscilloscopeInstance.update(frame);
		lastStyle = paint.style;
		render('oscilloscope');
		return lastStyle;
	},
	renderRadial(options: RadialOptions): string {
		const bands = options.data ?? options.right ?? options.left ?? [];
		const left = options.left ?? bands;
		const right = options.right ?? bands;
		const paintInput = {
			style: options.style,
			thickness: options.thickness ?? 0.5,
			left: options.color ?? '#ffffff',
			right: options.color ?? '#ffffff',
			foreground: options.color ?? '#ffffff',
			restingRing: { show: options.restingRing ?? false },
			...(options.legacy ?? {})
		};
		const paint = resolveLayerPaint(radialDefinition.paint, paintInput);
		const params = resolveLayerParams(radialDefinition, {
			radius: options.radius ?? 0.2,
			gain: options.gain ?? 1,
			mirror: options.mirror ?? false
		});
		const frame = {
			...baseFrame('curve-radial'),
			spectrum: readings(bands, left, right),
			view: resolveLayerView(radialDefinition.view, { bands: Math.max(1, bands.length) }),
			params,
			paint
		} as unknown as RadialFrame;
		radialInstance.update(frame);
		lastStyle = paint.style;
		render('radial');
		return lastStyle;
	},
	renderPsyscope(options: PsyscopeOptions): string {
		const paint = resolveLayerPaint(psyscopeDefinition.paint, {
			style: options.style,
			thickness: options.thickness ?? 0.5,
			mix: options.color ?? '#ffffff',
			grid: { show: false },
			centerLine: { show: false },
			...(options.legacy ?? {})
		});
		const params = resolveLayerParams(psyscopeDefinition, { gain: 1 });
		const view = resolveLayerView(psyscopeDefinition.view, {
			channels: ['mix'],
			beats: 1,
			seconds: 0.5,
			subdivision: 'off',
			persist: false
		});
		const points = 2048;
		const samples = new Float32Array(points).fill(options.value ?? 0.6);
		const frame = {
			...baseFrame('curve-psyscope'),
			spectrum: null,
			view,
			params,
			paint,
			playing: true,
			waveformSnapshot: () => ({
				samples,
				sampleRate: 1000,
				channel: 'mix' as const,
				points
			}),
			waveformRaw: () => ({
				samples,
				sampleRate: 1000,
				channel: 'mix' as const,
				seconds: 2
			}),
			waveformWindow: () => ({
				samples,
				sampleRate: 1000,
				seconds: 0.5,
				startTime: -0.5,
				endTime: 0,
				beatAligned: false,
				playhead: 0,
				historySeconds: 2.5
			})
		} as unknown as PsyscopeFrame;
		psyscopeInstance.update(frame);
		lastStyle = paint.style;
		render('psyscope');
		return lastStyle;
	},
	columns(xs: number[]): Array<{
		x: number;
		bottomY: number;
		topY: number;
		centerY: number;
		maxAlpha: number;
	}> {
		return xs.map((x) => {
			const col = Math.min(SIZE - 1, Math.max(0, Math.floor(x * SIZE)));
			let bottom = -1;
			let top = -1;
			let maxAlpha = 0;
			for (let row = 0; row < SIZE; row += 1) {
				const alpha = pixels[(row * SIZE + col) * 4 + 3] ?? 0;
				if (alpha > ALPHA_THRESHOLD) {
					if (bottom < 0) bottom = row;
					top = row;
					if (alpha > maxAlpha) maxAlpha = alpha;
				}
			}
			return {
				x: (col + 0.5) / SIZE,
				bottomY: bottom < 0 ? -1 : (bottom + 0.5) / SIZE,
				topY: top < 0 ? -1 : (top + 0.5) / SIZE,
				centerY: bottom < 0 ? -1 : (bottom + top + 1) / (2 * SIZE),
				maxAlpha
			};
		});
	},
	alphaAt(points: Array<[number, number]>): number[] {
		return points.map(([x, y]) => {
			const col = Math.min(SIZE - 1, Math.max(0, Math.floor(x * SIZE)));
			const row = Math.min(SIZE - 1, Math.max(0, Math.floor(y * SIZE)));
			return pixels[(row * SIZE + col) * 4 + 3] ?? 0;
		});
	},
	radialRay(angle: number): { innerRadius: number; outerRadius: number; maxAlpha: number } {
		let inner = -1;
		let outer = -1;
		let maxAlpha = 0;
		for (let step = 0; step <= SIZE / 2; step += 0.25) {
			const radius = step / SIZE;
			const x = 0.5 + Math.cos(angle) * radius;
			const y = 0.5 + Math.sin(angle) * radius;
			if (x < 0 || x >= 1 || y < 0 || y >= 1) continue;
			const col = Math.floor(x * SIZE);
			const row = Math.floor(y * SIZE);
			const alpha = pixels[(row * SIZE + col) * 4 + 3] ?? 0;
			if (alpha > ALPHA_THRESHOLD) {
				if (inner < 0) inner = radius;
				outer = radius;
				if (alpha > maxAlpha) maxAlpha = alpha;
			}
		}
		return {
			innerRadius: inner < 0 ? -1 : inner,
			outerRadius: outer < 0 ? -1 : outer,
			maxAlpha
		};
	},
	radialCoverage(radius: number, samples = 720): number {
		let lit = 0;
		for (let i = 0; i < samples; i += 1) {
			const angle = (i / samples) * Math.PI * 2;
			const x = 0.5 + Math.cos(angle) * radius;
			const y = 0.5 + Math.sin(angle) * radius;
			const col = Math.min(SIZE - 1, Math.max(0, Math.floor(x * SIZE)));
			const row = Math.min(SIZE - 1, Math.max(0, Math.floor(y * SIZE)));
			const alpha = pixels[(row * SIZE + col) * 4 + 3] ?? 0;
			if (alpha > ALPHA_THRESHOLD) lit += 1;
		}
		return lit / samples;
	}
};

(globalThis as { __kymoCurveHarness?: typeof harness }).__kymoCurveHarness = harness;
