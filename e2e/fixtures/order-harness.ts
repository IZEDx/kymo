import { Analyzer, type AnalyzerTap, type SpectrumFrame } from '../../src/lib/core/analyzer.js';
import { createDefaultRegistry } from '../../src/lib/render/registry.js';
import { Scene } from '../../src/lib/render/scene.js';
import type { LayerHandle, OrderId } from '../../src/lib/core/layer.js';

const WIDTH = 320;
const HEIGHT = 240;
const FFT_SIZE = 256;
const bins = FFT_SIZE / 2;
const spectrumDb = new Float32Array(bins).fill(-9);
const leftDb = new Float32Array(bins).fill(-9);
const rightDb = new Float32Array(bins).fill(-12);
const wave = new Float32Array(FFT_SIZE);
for (let i = 0; i < FFT_SIZE; i += 1) wave[i] = Math.sin((i / FFT_SIZE) * Math.PI * 8) * 0.25;

const frame: SpectrumFrame = {
	sampleRate: 48000,
	fftSize: FFT_SIZE,
	mixDb: spectrumDb,
	leftDb,
	rightDb,
	mixWave: wave,
	leftWave: wave,
	rightWave: wave
};

const tap: AnalyzerTap = {
	sampleRate: 48000,
	fftSize: FFT_SIZE,
	read: () => frame
};

const canvasNode = document.getElementById('canvas');
if (!(canvasNode instanceof HTMLCanvasElement)) throw new Error('Missing order harness canvas');
const canvas: HTMLCanvasElement = canvasNode;
const analyzer = new Analyzer(tap, { fftSize: FFT_SIZE });
const scene = new Scene({
	canvas,
	analyzer,
	registry: createDefaultRegistry(),
	autoStart: false,
	pixelRatio: 1
});
// Fixed reusable frame timestamp at least one second after construction so the first manual frame always gets a
// positive clamped dt (reaction attack/release envelopes initialize deterministically) while later calls keep dt 0.
const frameNow = performance.now() / 1000 + 1;

type LayerConfig = Record<string, unknown> & { type: string; id?: string; orderId?: OrderId };
const handles = new Map<string, LayerHandle>();

function readPixel(x: number, y: number): [number, number, number, number] {
	scene.frame(frameNow);
	const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
	if (!gl) throw new Error('Missing WebGL context');
	const ratioX = canvas.width / WIDTH;
	const ratioY = canvas.height / HEIGHT;
	const px = Math.max(0, Math.min(canvas.width - 1, Math.round(x * ratioX)));
	const py = Math.max(0, Math.min(canvas.height - 1, Math.round((HEIGHT - 1 - y) * ratioY)));
	const out = new Uint8Array(4);
	gl.readPixels(px, py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, out);
	return [out[0] ?? 0, out[1] ?? 0, out[2] ?? 0, out[3] ?? 0];
}

const harness = {
	scene,
	analyzer,
	reset(layers: LayerConfig[]): string[] {
		for (const id of scene.layerIds) scene.removeLayer(id);
		handles.clear();
		return layers.map((config) => {
			const handle = scene.addLayer(config);
			handles.set(handle.id, handle);
			return handle.id;
		});
	},
	add(config: LayerConfig): string {
		const handle = scene.addLayer(config);
		handles.set(handle.id, handle);
		return handle.id;
	},
	remove(id: string): void {
		scene.removeLayer(id);
		handles.delete(id);
	},
	setOrderId(id: string, orderId: OrderId): void {
		handles.get(id)?.setConfig({ orderId });
	},
	setConfig(id: string, patch: Record<string, unknown>): void {
		handles.get(id)?.setConfig(patch);
	},
	layerIds(): string[] {
		return scene.layerIds;
	},
	pixel(x: number, y: number): [number, number, number, number] {
		return readPixel(x, y);
	},
	pixels(points: Array<[number, number]>): Array<[number, number, number, number]> {
		scene.frame(frameNow);
		const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
		if (!gl) throw new Error('Missing WebGL context');
		const out = new Uint8Array(canvas.width * canvas.height * 4);
		gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, out);
		const ratioX = canvas.width / WIDTH;
		const ratioY = canvas.height / HEIGHT;
		return points.map(([x, y]) => {
			const px = Math.max(0, Math.min(canvas.width - 1, Math.round(x * ratioX)));
			const py = Math.max(
				0,
				Math.min(canvas.height - 1, Math.round((HEIGHT - 1 - y) * ratioY))
			);
			const offset = (py * canvas.width + px) * 4;
			return [
				out[offset] ?? 0,
				out[offset + 1] ?? 0,
				out[offset + 2] ?? 0,
				out[offset + 3] ?? 0
			];
		});
	},
	snapshot(): [number, number, number, number][] {
		scene.frame(frameNow);
		const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
		if (!gl) throw new Error('Missing WebGL context');
		const out = new Uint8Array(canvas.width * canvas.height * 4);
		gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, out);
		const pixels: [number, number, number, number][] = [];
		for (let i = 0; i < out.length; i += 4) {
			pixels.push([out[i] ?? 0, out[i + 1] ?? 0, out[i + 2] ?? 0, out[i + 3] ?? 0]);
		}
		return pixels;
	},
	setView3D(input: boolean): void {
		scene.setView3D(input);
	},
	view3DEnabled(): boolean {
		return scene.view3D.enabled;
	},
	view3D(): Record<string, unknown> {
		return { ...scene.view3D, angle: { ...scene.view3D.angle } };
	},
	dispose(): void {
		scene.dispose();
		analyzer.dispose();
	}
};

(globalThis as { __kymoOrderHarness?: typeof harness }).__kymoOrderHarness = harness;
