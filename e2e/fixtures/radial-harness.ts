import * as THREE from 'three';
import type { ViewReadings } from '../../src/lib/core/analyzer.js';
import { resolveLayerPaint, resolveLayerParams } from '../../src/lib/core/layer.js';
import { resolveTransform } from '../../src/lib/core/transform.js';
import {
	radialDefinition,
	type RadialArrangement,
	type RadialStyle
} from '../../src/lib/render/layers/radial.js';

const SIZE = 256;
const CENTER = SIZE / 2;
const ALPHA_THRESHOLD = 24;
const BASE_RADIUS = 0.2;
const LEFT_LEVEL = 0.1;
const RIGHT_LEVEL = 0.9;

type ProbeOptions = {
	style: RadialStyle;
	arrangement: RadialArrangement;
	mirror?: boolean;
};

type Rgb = [number, number, number];

type Probe = {
	topGap: number | null;
	bottomGap: number | null;
	leftRadius: number;
	rightRadius: number;
	seamColorLeft: Rgb | null;
	seamColorRight: Rgb | null;
};

type RadialFrame = Parameters<ReturnType<typeof radialDefinition.create>['update']>[0];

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

const instance = radialDefinition.create({
	canvas,
	renderer,
	scene,
	width: SIZE,
	height: SIZE
});
const object = instance.object as THREE.Object3D;
scene.add(object);

const bandCount = 64;
const bands = new Float32Array(bandCount).fill((LEFT_LEVEL + RIGHT_LEVEL) / 2);
const leftBands = new Float32Array(bandCount).fill(LEFT_LEVEL);
const rightBands = new Float32Array(bandCount).fill(RIGHT_LEVEL);
const sideBands = new Float32Array(bandCount).fill((RIGHT_LEVEL - LEFT_LEVEL) / 2);
const peaks = new Float32Array(bandCount).fill((LEFT_LEVEL + RIGHT_LEVEL) / 2);
const spectrum: ViewReadings = {
	bands,
	mix: bands,
	left: leftBands,
	right: rightBands,
	side: sideBands,
	peaks,
	history: new Float32Array(32 * bandCount),
	lookahead: new Float32Array(8 * bandCount),
	bandCount,
	minHz: 20,
	maxHz: 1500,
	energy: 0.5
};

function makeFrame(options: ProbeOptions): RadialFrame {
	return {
		spectrum,
		view: {},
		params: resolveLayerParams(radialDefinition, {
			radius: BASE_RADIUS,
			gain: 1,
			mirror: options.mirror ?? true
		}),
		paint: resolveLayerPaint(radialDefinition.paint, {
			style: options.style,
			arrangement: options.arrangement,
			thickness: 6,
			left: '#00ff00',
			right: '#ff0000',
			restingRing: { show: false, color: '#000000' }
		}),
		transform: resolveTransform({}, { width: SIZE, height: SIZE }),
		effects: { blur: 0, hue: 0, brightness: 0, saturation: 1 },
		width: SIZE,
		height: SIZE,
		aspect: 1,
		time: 0,
		dt: 0,
		frame: 0,
		layerId: 'radial-harness',
		preAnalysis: null,
		playhead: 0,
		playing: false,
		bpm: 0,
		signal: () => 0,
		waveformSnapshot: () => {
			throw new Error('radial harness does not use waveformSnapshot');
		},
		waveformRaw: () => {
			throw new Error('radial harness does not use waveformRaw');
		},
		waveformWindow: () => {
			throw new Error('radial harness does not use waveformWindow');
		}
	};
}

function alphaAt(pixels: Uint8Array, x: number, y: number): number {
	return pixels[(y * SIZE + x) * 4 + 3] ?? 0;
}

function topRow(pixels: Uint8Array, x: number): number {
	for (let y = SIZE - 1; y >= CENTER; y -= 1) {
		if (alphaAt(pixels, x, y) > ALPHA_THRESHOLD) return y;
	}
	return -1;
}

function bottomRow(pixels: Uint8Array, x: number): number {
	for (let y = 0; y < CENTER; y += 1) {
		if (alphaAt(pixels, x, y) > ALPHA_THRESHOLD) return y;
	}
	return -1;
}

function seamGap(pixels: Uint8Array, seam: 'top' | 'bottom'): number | null {
	const leftX = CENTER - 1;
	const rightX = CENTER;
	const leftRow = seam === 'top' ? topRow(pixels, leftX) : bottomRow(pixels, leftX);
	const rightRow = seam === 'top' ? topRow(pixels, rightX) : bottomRow(pixels, rightX);
	if (leftRow < 0 || rightRow < 0) return null;
	return Math.abs(leftRow - rightRow);
}

function horizontalExtents(pixels: Uint8Array): { leftRadius: number; rightRadius: number } {
	let minLeft = -1;
	let maxRight = -1;
	for (const y of [CENTER - 1, CENTER]) {
		for (let x = 0; x < CENTER; x += 1) {
			if (alphaAt(pixels, x, y) > ALPHA_THRESHOLD) {
				minLeft = minLeft < 0 ? x : Math.min(minLeft, x);
				break;
			}
		}
		for (let x = SIZE - 1; x >= CENTER; x -= 1) {
			if (alphaAt(pixels, x, y) > ALPHA_THRESHOLD) {
				maxRight = maxRight < 0 ? x : Math.max(maxRight, x);
				break;
			}
		}
	}
	return {
		leftRadius: minLeft >= 0 ? CENTER - (minLeft + 0.5) : 0,
		rightRadius: maxRight >= 0 ? maxRight + 0.5 - CENTER : 0
	};
}

function columnColor(pixels: Uint8Array, x: number): Rgb | null {
	let sumR = 0;
	let sumG = 0;
	let sumB = 0;
	let sumA = 0;
	for (let y = CENTER; y < SIZE; y += 1) {
		const index = (y * SIZE + x) * 4;
		const alpha = pixels[index + 3] ?? 0;
		if (alpha <= ALPHA_THRESHOLD) continue;
		sumR += pixels[index] ?? 0;
		sumG += pixels[index + 1] ?? 0;
		sumB += pixels[index + 2] ?? 0;
		sumA += alpha;
	}
	if (sumA === 0) return null;
	return [
		Math.round((sumR / sumA) * 255),
		Math.round((sumG / sumA) * 255),
		Math.round((sumB / sumA) * 255)
	];
}

function probe(options: ProbeOptions): Probe {
	instance.update(makeFrame(options));
	renderer.setRenderTarget(null);
	renderer.clear();
	renderer.render(scene, camera);
	const gl = renderer.getContext();
	const pixels = new Uint8Array(SIZE * SIZE * 4);
	gl.readPixels(0, 0, SIZE, SIZE, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
	const extents = horizontalExtents(pixels);
	return {
		topGap: seamGap(pixels, 'top'),
		bottomGap: seamGap(pixels, 'bottom'),
		...extents,
		seamColorLeft: columnColor(pixels, CENTER - 1),
		seamColorRight: columnColor(pixels, CENTER)
	};
}

const registry = globalThis as {
	__kymoRadialHarness?: {
		probe(options: ProbeOptions): Probe;
	};
};
registry.__kymoRadialHarness = { probe };
