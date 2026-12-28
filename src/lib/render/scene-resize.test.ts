import * as actualThree from 'three';
import { afterAll, beforeAll, describe, expect, mock, test } from 'bun:test';
import type { Analyzer } from '../core/analyzer.js';
import type { LayerRegistry } from '../core/layer.js';

type RecordedCall = { method: string; args: unknown[] };

const createdRenderers: FakeWebGLRenderer[] = [];

class FakeWebGLRenderer {
	readonly canvas: HTMLCanvasElement;
	readonly calls: RecordedCall[] = [];
	autoClear = true;
	toneMapping: unknown = null;
	outputColorSpace: unknown = null;
	/** Whether the drawing buffer currently holds a rendered frame (three.js clears it on every resize). */
	hasVisibleFrame = false;
	#width = 300;
	#height = 150;
	#pixelRatio = 1;

	constructor(options: { canvas: HTMLCanvasElement }) {
		this.canvas = options.canvas;
		createdRenderers.push(this);
	}

	#record(method: string, args: unknown[]): void {
		this.calls.push({ method, args });
	}

	setClearColor(...args: unknown[]): void {
		this.#record('setClearColor', args);
	}

	setPixelRatio(value: number): void {
		this.#record('setPixelRatio', [value]);
		this.#pixelRatio = value;
		// Match three.js: setPixelRatio re-applies the current logical size with the new ratio.
		this.setSize(this.#width, this.#height, false);
	}

	setSize(width: number, height: number, updateStyle = true): void {
		this.#record('setSize', [width, height, updateStyle]);
		this.#width = width;
		this.#height = height;
		this.canvas.width = Math.floor(width * this.#pixelRatio);
		this.canvas.height = Math.floor(height * this.#pixelRatio);
		// Reallocating the canvas drawing buffer discards the visible frame until the next render.
		this.hasVisibleFrame = false;
	}

	getDrawingBufferSize(target: { set(x: number, y: number): unknown }): unknown {
		return target.set(this.#width * this.#pixelRatio, this.#height * this.#pixelRatio);
	}

	setRenderTarget(...args: unknown[]): void {
		this.#record('setRenderTarget', args);
	}

	clear(...args: unknown[]): void {
		this.#record('clear', args);
		// Clearing paints a blank buffer until the frame is drawn.
		this.hasVisibleFrame = false;
	}

	render(...args: unknown[]): void {
		this.#record('render', args);
		this.hasVisibleFrame = true;
	}

	dispose(): void {
		this.#record('dispose', []);
	}

	forceContextLoss(): void {
		this.#record('forceContextLoss', []);
	}
}

class FakeResizeObserver {
	static instances: FakeResizeObserver[] = [];
	readonly callback: ResizeObserverCallback;
	readonly observed: Element[] = [];
	disconnected = false;

	constructor(callback: ResizeObserverCallback) {
		this.callback = callback;
		FakeResizeObserver.instances.push(this);
	}

	observe(target: Element): void {
		this.observed.push(target);
	}

	unobserve(): void {}

	disconnect(): void {
		this.disconnected = true;
	}
}

function makeCanvas(width = 320, height = 180) {
	const listeners = new Map<string, Set<EventListener>>();
	const canvas = {
		clientWidth: width,
		clientHeight: height,
		width: 300,
		height: 150,
		style: {},
		addEventListener(type: string, listener: EventListener) {
			const set = listeners.get(type) ?? new Set();
			set.add(listener);
			listeners.set(type, set);
		},
		removeEventListener(type: string, listener: EventListener) {
			listeners.get(type)?.delete(listener);
		}
	};
	return canvas as unknown as HTMLCanvasElement & { clientWidth: number; clientHeight: number };
}

function makeAnalyzer(): { analyzer: Analyzer; pulls: number[] } {
	const pulls: number[] = [];
	const analyzer = {
		pull(now: number) {
			pulls.push(now);
		}
	};
	return { analyzer: analyzer as unknown as Analyzer, pulls };
}

function makeRegistry(): LayerRegistry {
	return { get: () => undefined } as unknown as LayerRegistry;
}

const originalWindowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
const originalResizeObserverDescriptor = Object.getOwnPropertyDescriptor(
	globalThis,
	'ResizeObserver'
);

await mock.module('three', () => ({
	...actualThree,
	WebGLRenderer: FakeWebGLRenderer
}));

const { Scene } = await import('./scene.js');

function methods(renderer: FakeWebGLRenderer): string[] {
	return renderer.calls.map((call) => call.method);
}

beforeAll(() => {
	Object.defineProperty(globalThis, 'ResizeObserver', {
		configurable: true,
		writable: true,
		value: FakeResizeObserver
	});
	Object.defineProperty(globalThis, 'window', {
		configurable: true,
		writable: true,
		value: { devicePixelRatio: 1 }
	});
});

afterAll(() => {
	if (originalWindowDescriptor) {
		Object.defineProperty(globalThis, 'window', originalWindowDescriptor);
	} else {
		delete (globalThis as { window?: unknown }).window;
	}
	if (originalResizeObserverDescriptor) {
		Object.defineProperty(globalThis, 'ResizeObserver', originalResizeObserverDescriptor);
	} else {
		delete (globalThis as { ResizeObserver?: unknown }).ResizeObserver;
	}
	mock.restore();
});

describe('Scene resize lifecycle', () => {
	test('ResizeObserver notification keeps a visible frame and reuses the renderer/canvas', () => {
		(globalThis.window as unknown as { devicePixelRatio: number }).devicePixelRatio = 1;
		createdRenderers.length = 0;
		FakeResizeObserver.instances.length = 0;
		const canvas = makeCanvas(320, 180);
		const { analyzer, pulls } = makeAnalyzer();
		const scene = new Scene({
			canvas,
			analyzer,
			registry: makeRegistry(),
			autoStart: false
		});
		expect(createdRenderers).toHaveLength(1);
		const renderer = createdRenderers[0];
		const observer = FakeResizeObserver.instances[0];
		expect(observer.observed).toEqual([canvas]);
		expect(scene.canvas).toBe(canvas);
		expect(canvas.width).toBe(320);
		expect(canvas.height).toBe(180);

		// Resizing before any frame has rendered only updates sizing; there is no frame to preserve.
		renderer.calls.length = 0;
		canvas.clientWidth = 400;
		canvas.clientHeight = 200;
		scene.resize();
		expect(methods(renderer)).toEqual(['setSize']);
		expect(renderer.calls[0]?.args).toEqual([400, 200, false]);
		expect(canvas.width).toBe(400);
		expect(canvas.height).toBe(200);

		// Establish a rendered frame, then let ResizeObserver report a layout change (for example an animating
		// sidebar). The same renderer/canvas is kept and a complete frame is drawn before resize() returns, so the
		// resized buffer is never presented blank.
		scene.frame(10);
		expect(renderer.hasVisibleFrame).toBe(true);
		renderer.calls.length = 0;
		canvas.clientWidth = 640;
		canvas.clientHeight = 300;
		observer.callback([], observer);
		expect(createdRenderers).toHaveLength(1);
		expect(scene.canvas).toBe(canvas);
		expect(canvas.width).toBe(640);
		expect(canvas.height).toBe(300);
		expect(renderer.hasVisibleFrame).toBe(true);
		expect(methods(renderer)).toEqual([
			'setSize',
			'setRenderTarget',
			'setClearColor',
			'clear',
			'render'
		]);
		expect(renderer.calls[0]?.args).toEqual([640, 300, false]);
		expect(scene.frameStats.frames).toBe(2);
		// The synchronous redraw uses the last frame timestamp, so scene time/playhead does not jump.
		expect(pulls).toEqual([10, 10]);
		scene.dispose();
		expect(observer.disconnected).toBe(true);
	});

	test('does not touch the drawing buffer for unchanged or redundant resize notifications', () => {
		createdRenderers.length = 0;
		const canvas = makeCanvas(320, 180);
		const scene = new Scene({
			canvas,
			analyzer: makeAnalyzer().analyzer,
			registry: makeRegistry(),
			autoStart: false
		});
		const renderer = createdRenderers[0];
		scene.frame(10);
		renderer.calls.length = 0;

		scene.resize();
		expect(renderer.calls).toEqual([]);

		// Subpixel layout changes can notify ResizeObserver without changing the rounded CSS size.
		canvas.clientWidth = 320;
		canvas.clientHeight = 180;
		scene.resize();
		expect(renderer.calls).toEqual([]);
		expect(scene.frameStats.frames).toBe(1);
		scene.dispose();
	});

	test('recomputes device pixel ratio on resize and redraws once with the last frame', () => {
		(globalThis.window as unknown as { devicePixelRatio: number }).devicePixelRatio = 1;
		createdRenderers.length = 0;
		const canvas = makeCanvas(320, 180);
		const scene = new Scene({
			canvas,
			analyzer: makeAnalyzer().analyzer,
			registry: makeRegistry(),
			autoStart: false
		});
		const renderer = createdRenderers[0];
		scene.frame(10);
		renderer.calls.length = 0;

		(globalThis.window as unknown as { devicePixelRatio: number }).devicePixelRatio = 2;
		scene.resize();
		expect(canvas.width).toBe(640);
		expect(canvas.height).toBe(360);
		expect(methods(renderer)).toEqual([
			'setPixelRatio',
			'setSize',
			'setRenderTarget',
			'setClearColor',
			'clear',
			'render'
		]);
		expect(renderer.calls[0]?.args).toEqual([2]);
		expect(renderer.calls[1]?.args).toEqual([320, 180, false]);
		scene.dispose();
	});

	test('redraws stopped scenes on resize to preserve their visible frame', () => {
		(globalThis.window as unknown as { devicePixelRatio: number }).devicePixelRatio = 1;
		createdRenderers.length = 0;
		const canvas = makeCanvas(320, 180);
		const scene = new Scene({
			canvas,
			analyzer: makeAnalyzer().analyzer,
			registry: makeRegistry(),
			autoStart: false
		});
		const renderer = createdRenderers[0];
		scene.frame(10);
		scene.stop();
		renderer.calls.length = 0;

		canvas.clientWidth = 500;
		scene.resize();
		expect(methods(renderer)).toEqual([
			'setSize',
			'setRenderTarget',
			'setClearColor',
			'clear',
			'render'
		]);
		scene.dispose();
	});

	test('ignores resize after disposal and does not recreate the renderer', () => {
		createdRenderers.length = 0;
		const canvas = makeCanvas(320, 180);
		const scene = new Scene({
			canvas,
			analyzer: makeAnalyzer().analyzer,
			registry: makeRegistry(),
			autoStart: false
		});
		const renderer = createdRenderers[0];
		scene.frame(10);
		scene.dispose();
		renderer.calls.length = 0;
		canvas.clientWidth = 500;
		scene.resize();
		expect(renderer.calls).toEqual([]);
		expect(createdRenderers).toHaveLength(1);
	});
});
