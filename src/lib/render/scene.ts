// The three.js Scene engine: one renderer, one frame loop per scene, shared analyzer data, generic layer transform
// rigs, reactions resolved per layer, lazy per-layer effect targets and strict orderId-ordered compositing.

import * as THREE from 'three';
import { Analyzer } from '../core/analyzer.js';
import type {
	Effects,
	LayerConfig,
	LayerConfigPatch,
	LayerCreateContext,
	LayerDefinition,
	LayerFrame,
	LayerHandle,
	LayerInstance,
	LayerRegistry,
	OrderId,
	SpectrumViewBinding
} from '../core/layer.js';
import {
	cloneLayerConfig,
	createSpectrumViewBinding,
	resolveLayerPaint,
	resolveLayerParams,
	resolveLayerView,
	syncSpectrumView
} from '../core/layer.js';
import { refreshResolvedColors } from '../core/paint.js';
import {
	muteOutlineColor,
	normalizeOutline,
	outlineSceneCorners,
	type LayerOutlineGeometry,
	type ResolvedOutline
} from '../core/outline.js';
import {
	applyReactionMode,
	createReactionSignalState,
	parseReactionTarget,
	readNumericPath,
	resolveReaction,
	writeNumericPath,
	type ParsedTarget,
	type Reaction,
	type ReactionSignal,
	type ReactionSignalState
} from '../core/reactions.js';
import {
	formatLength,
	normalizeTransform,
	parseLength,
	resolveTransform,
	type Length,
	type ResolvedTransform,
	type Transform
} from '../core/transform.js';
import {
	boxFromTransform,
	classifyHitRegion,
	hitRegionCursor,
	proposeMoveWithGuides,
	proposeResizeWithGuides,
	LAYER_INTERACTION_SLOP,
	type HitRegion,
	type LayerInteractionKind,
	type LayerInteractionPhase,
	type ProposedBox,
	type ProposalGeometry,
	type SnapGuide,
	type SnapProposalResult
} from '../core/manipulation.js';
import { applyBlendMode, applyMaterialState } from './gfx.js';
import { smoothDrawMs, startFrameTimer } from './frame-timing.js';
import { applyLayerRenderOrder, LAYER_RENDER_ORDER_STRIDE } from './render-order.js';
import {
	clampHitFraction,
	clampView3DPitch,
	clampView3DZoom,
	normalizeView3DOptions,
	normalizeView3DYaw,
	pointInConvexQuad,
	quadLocalCoordinates,
	rotateButtonListsEqual,
	rotateModifiersActive,
	view3DCameraDirection,
	view3DMatchesRotateButton,
	type LayerHit,
	type LayerInteractionEvent,
	type LayerPoint,
	type LayerPointerEvent,
	type LayerPointerEventType,
	type ResolvedView3D,
	type View3DOptions
} from './view3d.js';
export { LAYER_LOCAL_ORDER_MAX, LAYER_RENDER_ORDER_STRIDE } from './render-order.js';

/**
 * Construction options for a {@link Scene}. The scene owns one three.js `WebGLRenderer` on `canvas`, one
 * orthographic camera in CSS-pixel coordinates (tilted for the optional 3D view), one animation loop and per-layer GPU
 * effect targets; it shares the supplied analyzer's CPU-side readings.
 */
export type SceneOptions = {
	/**
	 * Canvas element the scene's single WebGL renderer draws into; observed with `ResizeObserver`. Give it a CSS
	 * layout box (the Svelte wrapper sets `width: 100%; height: 100%`); resizing reuses the same renderer and canvas
	 * and redraws synchronously to preserve the last frame.
	 */
	canvas: HTMLCanvasElement;
	/** Shared analyzer pulled once per rendered frame; scenes never construct or dispose it. */
	analyzer: Analyzer;
	/**
	 * Layer definitions registry; use `createDefaultRegistry()` for the built-ins. Required by the type and enforced
	 * at runtime: the constructor throws when it is omitted.
	 */
	registry: LayerRegistry;
	/** Start the internal `requestAnimationFrame` loop immediately; defaults to `true`. Set `false` to drive {@link Scene.frame} yourself. */
	autoStart?: boolean;
	/**
	 * Device pixel ratio override. When omitted, `window.devicePixelRatio` is clamped to `1..2` (and recomputed on
	 * resize); an explicit value is used as-is.
	 */
	pixelRatio?: number;
	/**
	 * Frame draw-time budget in milliseconds used only for {@link FrameStats.overBudget}; defaults to `1000 / 60`
	 * (about 16.7 ms). The scene does not throttle to this budget.
	 */
	budgetMs?: number;
	/**
	 * Error callback for frame/layer/effect failures and asynchronous layer errors reported through the create
	 * context. When omitted, errors are logged with `console.error`; layer-scoped errors are logged only once per
	 * layer instance until it is removed.
	 */
	onError?: (error: unknown, layerId?: string) => void;
	/**
	 * 3D view configuration (`false`/omitted = flat 2D by default; `true` enables defaults; `View3DOptions` overrides
	 * `enabled`, `angle`, `zoom`, `rotate`, `zoomControl` and `rotateButton`). The live state can be updated with
	 * {@link Scene.setView3D}, {@link Scene.rotateView} and {@link Scene.zoomView}.
	 */
	view3D?: boolean | View3DOptions;
};

/** Rolling render statistics exposed by {@link Scene.frameStats}; times are wall-clock measurements of `frame()` work. */
export type FrameStats = {
	/** Total number of frames rendered since construction. */
	frames: number;
	/**
	 * Exponentially smoothed frame duration in milliseconds (80% previous + 20% newest, seeded by the first frame),
	 * measured with an internal wall clock around the frame work (`nowSeconds()` before and after) and independent of
	 * the `now` timestamp passed to {@link Scene.frame}; synthetic/simulated timestamps cannot skew it.
	 */
	drawMs: number;
	/** True when the smoothed `drawMs` exceeds the configured `budgetMs`. */
	overBudget: boolean;
	/** Smoothed frames per second derived from `drawMs` (`1000 / drawMs`, or 0 before any draw time is recorded). */
	fps: number;
};

/**
 * Complete engine snapshot read by debug/telemetry consumers through {@link Scene.getStats}. Frame timing fields are
 * the same draw-time-smoothed values as {@link Scene.frameStats} (`fps` is `1000 / drawMs`, not measured from rAF
 * timestamps); renderer counters come from `WebGLRenderer.info`, dimensions are CSS pixels and the drawing buffer is
 * in device pixels.
 */
export type SceneStats = FrameStats & {
	/** Live layer count currently registered in the scene (including hidden layers). */
	layerCount: number;
	/** Scene CSS width in pixels used for the camera/transform coordinates. */
	width: number;
	/** Scene CSS height in pixels used for the camera/transform coordinates. */
	height: number;
	/** Effective device pixel ratio applied to the renderer. */
	pixelRatio: number;
	/** Drawing buffer width in device pixels. */
	drawingBufferWidth: number;
	/** Drawing buffer height in device pixels. */
	drawingBufferHeight: number;
	/** Draw calls reported by the renderer for the last rendered pass. */
	drawCalls: number;
	/** Triangles reported by the renderer for the last rendered pass. */
	triangles: number;
	/** GPU geometries tracked by the renderer (`WebGLRenderer.info.memory.geometries`). */
	geometries: number;
	/** GPU textures tracked by the renderer (`WebGLRenderer.info.memory.textures`). */
	textures: number;
	/** WebGL renderer string from debug info/unmasked renderer when available, otherwise empty. */
	renderer: string;
};

/** Input fields assembled into a {@link SceneStats} snapshot; exposed for pure tests of the stats snapshot shape. */
export type SceneStatsInput = {
	/** Frame timing snapshot (typically {@link Scene.frameStats}). */
	frame: FrameStats;
	/** Live layer count. */
	layerCount: number;
	/** Scene CSS width in pixels. */
	width: number;
	/** Scene CSS height in pixels. */
	height: number;
	/** Effective device pixel ratio. */
	pixelRatio: number;
	/** Drawing buffer width in device pixels. */
	drawingBufferWidth: number;
	/** Drawing buffer height in device pixels. */
	drawingBufferHeight: number;
	/** Renderer draw calls. */
	drawCalls: number;
	/** Renderer triangles. */
	triangles: number;
	/** Renderer geometries. */
	geometries: number;
	/** Renderer textures. */
	textures: number;
	/** Renderer description string. */
	renderer: string;
};

function finiteCount(value: unknown): number {
	return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : 0;
}

/**
 * Read the WebGL renderer description from a context: prefers `WEBGL_debug_renderer_info`'s
 * `UNMASKED_RENDERER_WEBGL`, falls back to the masked `RENDERER`/`VENDOR` parameters, and returns `''` when no
 * context/string is available. Never throws.
 */
export function describeRenderer(gl: unknown): string {
	if (!gl || typeof gl !== 'object') return '';
	const context = gl as {
		getExtension?: (name: string) => unknown;
		getParameter?: (parameter: number) => unknown;
	};
	if (typeof context.getExtension !== 'function' || typeof context.getParameter !== 'function') {
		return '';
	}
	try {
		const extension = context.getExtension('WEBGL_debug_renderer_info') as Record<
			string,
			unknown
		> | null;
		let renderer: unknown;
		let vendor: unknown;
		if (
			extension &&
			typeof extension.UNMASKED_RENDERER_WEBGL === 'number' &&
			Number.isFinite(extension.UNMASKED_RENDERER_WEBGL)
		) {
			renderer = context.getParameter(extension.UNMASKED_RENDERER_WEBGL);
		}
		if (
			extension &&
			typeof extension.UNMASKED_VENDOR_WEBGL === 'number' &&
			Number.isFinite(extension.UNMASKED_VENDOR_WEBGL)
		) {
			vendor = context.getParameter(extension.UNMASKED_VENDOR_WEBGL);
		}
		if (typeof renderer !== 'string' || renderer.trim().length === 0) {
			renderer = context.getParameter(0x1f01);
		}
		if (typeof vendor !== 'string' || vendor.trim().length === 0) {
			vendor = context.getParameter(0x1f00);
		}
		if (typeof renderer === 'string' && renderer.trim().length > 0) return renderer.trim();
		if (typeof vendor === 'string' && vendor.trim().length > 0) return vendor.trim();
	} catch {
		return '';
	}
	return '';
}

/**
 * Build a normalized {@link SceneStats} snapshot from raw engine readings: non-finite counts clamp to `0`, strings
 * pass through, and frame timing fields are copied unchanged so `Scene.getStats()` matches `frameStats`.
 */
export function createSceneStats(input: SceneStatsInput): SceneStats {
	return {
		frames: finiteCount(input.frame.frames),
		drawMs: Number.isFinite(input.frame.drawMs) ? Math.max(0, input.frame.drawMs) : 0,
		overBudget: Boolean(input.frame.overBudget),
		fps: Number.isFinite(input.frame.fps) ? Math.max(0, input.frame.fps) : 0,
		layerCount: finiteCount(input.layerCount),
		width: finiteCount(input.width),
		height: finiteCount(input.height),
		pixelRatio: Number.isFinite(input.pixelRatio) ? Math.max(0, input.pixelRatio) : 0,
		drawingBufferWidth: finiteCount(input.drawingBufferWidth),
		drawingBufferHeight: finiteCount(input.drawingBufferHeight),
		drawCalls: finiteCount(input.drawCalls),
		triangles: finiteCount(input.triangles),
		geometries: finiteCount(input.geometries),
		textures: finiteCount(input.textures),
		renderer: typeof input.renderer === 'string' ? input.renderer : ''
	};
}

type EffectRuntime = {
	target: THREE.WebGLRenderTarget;
	width: number;
	height: number;
	material: THREE.ShaderMaterial;
	mesh: THREE.Mesh;
};

type LiveReaction = {
	id: string;
	layerId: string;
	/** Add-time snapshot of the reaction and its cloned signal entries (caller mutation cannot desynchronize state). */
	reaction: Reaction;
	/** Target parsed once at add time; avoids per-frame parsing/allocation. */
	target: ParsedTarget;
	/** Fresh persistent state per signal entry, aligned with `reaction.signals`. */
	states: ReactionSignalState[];
	/** Reused raw signal values per entry, sized to the add-time signal snapshot. */
	rawValues: Float64Array;
};

type InteractionGesture = {
	kind: LayerInteractionKind;
	pointerId: number;
	pointerType: string;
	layerId: string;
	region: HitRegion;
	startBox: ProposedBox;
	box: ProposedBox;
	guides: SnapGuide[];
	hit: LayerHit;
	pointerStart: LayerPoint;
	geometry: ProposalGeometry;
	locked: boolean;
	started: boolean;
	lastX: number;
	lastY: number;
};

function cloneReactionSignal(entry: ReactionSignal): ReactionSignal {
	const cloned: ReactionSignal = { ...entry };
	if (Array.isArray(entry.range)) cloned.range = [entry.range[0], entry.range[1]];
	if (Array.isArray(entry.to)) cloned.to = [entry.to[0], entry.to[1]];
	if (Array.isArray(entry.curve)) cloned.curve = [...entry.curve] as ReactionSignal['curve'];
	if (typeof entry.threshold === 'object' && entry.threshold !== null) {
		cloned.threshold = { ...entry.threshold };
	}
	return cloned;
}

type LiveLayer = {
	id: string;
	type: string;
	definition: LayerDefinition<
		Record<string, unknown>,
		Record<string, unknown>,
		Record<string, unknown>,
		Record<string, unknown>
	>;
	instance: LayerInstance<Record<string, unknown>>;
	object: THREE.Object3D;
	rig: THREE.Group;
	config: LayerConfig;
	/** Whether this layer uses locked-dimension square sizing (`size` instead of `width`/`height`). */
	lockedDimensions: boolean;
	/** Validated effective numeric draw-order key (explicit value or registration-sequence default). */
	orderId: OrderId;
	/** Scene-local monotonically increasing registration sequence; fixed tie-break for equal orderIds. */
	registrationSequence: number;
	/** True once an invalid runtime orderId has been reported for this layer. */
	orderErrorLogged: boolean;
	rawParams: Record<string, unknown>;
	rawPaint: Record<string, unknown>;
	rawView: Record<string, unknown>;
	spectrum: SpectrumViewBinding;
	transform: Transform;
	effects: Effects;
	outline: ResolvedOutline | null;
	visible: boolean;
	errorLogged: boolean;
	resolvedTransform: ResolvedTransform;
	resolvedEffects: Effects;
	effectRuntime: EffectRuntime | null;
	effectActive: boolean;
};

const EFFECT_FRAGMENT = /* glsl */ `
	uniform sampler2D uDiffuse;
	uniform vec2 uTexel;
	uniform float uBlur;
	uniform float uHue;
	uniform float uBrightness;
	uniform float uSaturation;
	uniform float uOpacity;
	varying vec2 vUv;

	vec3 hueRotate(vec3 color, float angle) {
		const vec3 k = vec3(0.57735);
		float c = cos(angle);
		float s = sin(angle);
		return color * c + cross(k, color) * s + k * dot(k, color) * (1.0 - c);
	}

	vec4 blurSample(vec2 uv) {
		if (uBlur <= 0.01) return texture2D(uDiffuse, uv);
		vec2 stepUv = uTexel * uBlur;
		vec4 sum = texture2D(uDiffuse, uv) * 0.25;
		sum += texture2D(uDiffuse, uv + vec2(stepUv.x, 0.0)) * 0.125;
		sum += texture2D(uDiffuse, uv - vec2(stepUv.x, 0.0)) * 0.125;
		sum += texture2D(uDiffuse, uv + vec2(0.0, stepUv.y)) * 0.125;
		sum += texture2D(uDiffuse, uv - vec2(0.0, stepUv.y)) * 0.125;
		sum += texture2D(uDiffuse, uv + stepUv * 0.7071) * 0.0625;
		sum += texture2D(uDiffuse, uv - stepUv * 0.7071) * 0.0625;
		sum += texture2D(uDiffuse, uv + vec2(stepUv.x, -stepUv.y) * 0.7071) * 0.0625;
		sum += texture2D(uDiffuse, uv + vec2(-stepUv.x, stepUv.y) * 0.7071) * 0.0625;
		return sum;
	}

	void main() {
		vec4 source = blurSample(vUv);
		float alpha = source.a;
		vec3 rgb = alpha > 0.0001 ? source.rgb / alpha : source.rgb;
		rgb = hueRotate(rgb, uHue);
		float luma = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
		rgb = mix(vec3(luma), rgb, uSaturation);
		rgb += vec3(uBrightness);
		alpha *= uOpacity;
		if (alpha <= 0.001) discard;
		gl_FragColor = vec4(clamp(rgb, 0.0, 1.0), clamp(alpha, 0.0, 1.0));
	}
`;

function finiteOr(value: unknown, fallback: number): number {
	return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function isValidOrderId(value: unknown): value is OrderId {
	return typeof value === 'number' && Number.isFinite(value);
}

function invalidOrderIdError(value: unknown, layerId: string): Error {
	const shown =
		typeof value === 'string'
			? JSON.stringify(value)
			: typeof value === 'number'
				? String(value)
				: typeof value;
	return new Error(
		`Invalid orderId for layer "${layerId}": expected a finite number, received ${shown}`
	);
}

/**
 * Normalize per-layer effects from untrusted input: finite/valid fields clamp to their documented ranges with
 * deterministic fallbacks (`blur` `0..100` default `0`, `hue` finite default `0`, `brightness` `-1..1` default `0`,
 * `saturation` `0..2` default `1`).
 */
export function normalizeEffects(input: Partial<Effects> | undefined): Effects {
	return {
		blur: Math.min(100, Math.max(0, finiteOr(input?.blur, 0))),
		hue: finiteOr(input?.hue, 0),
		brightness: Math.min(1, Math.max(-1, finiteOr(input?.brightness, 0))),
		saturation: Math.min(2, Math.max(0, finiteOr(input?.saturation, 1)))
	};
}

function effectsActive(effects: Effects): boolean {
	return (
		effects.blur > 0.001 ||
		Math.abs(effects.hue) > 0.001 ||
		Math.abs(effects.brightness) > 0.001 ||
		Math.abs(effects.saturation - 1) > 0.001
	);
}

function cloneTransform(t: Transform | undefined, lockedDimensions = false): Transform {
	return normalizeTransform(t, lockedDimensions);
}

/** Apply a numeric reaction to a Length field in the field's stored unit (px stays px, % stays %). */
function applyReactionToLength(
	length: Length | undefined,
	mapped: number,
	mode: Parameters<typeof applyReactionMode>[2],
	fallback: Length
): Length {
	const parsed = parseLength(length) ??
		parseLength(fallback) ?? { value: 0, unit: 'px' as const };
	const next = applyReactionMode(parsed.value, mapped, mode);
	return formatLength(Number.isFinite(next) ? next : 0, parsed.unit);
}

function clipAlpha(value: number): number {
	return Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
}

/**
 * Framework-agnostic Kymo rendering engine. Owns one three.js `WebGLRenderer` (antialias, alpha, high-performance,
 * sRGB output, no tone mapping) and an orthographic camera whose coordinate system is CSS pixels with the origin at
 * the bottom-left of the canvas. It shares one {@link Analyzer} across scenes, pulls it once per frame, resolves
 * each layer's multi-signal reactions (per-signal shaping, compose, then reaction-level mode) and transforms, and
 * renders visible layers strictly by ascending `orderId` (ties broken by ascending registration sequence) — no
 * type/role or `z` sorting. It applies generic opacity/blend or lazy per-layer effect render-target composites (blur,
 * hue, brightness, saturation) and renders the main scene once. Every layer and composite mesh is forced transparent,
 * depth-test-free and assigned a unique `renderOrder` range (`(index + 1) * LAYER_RENDER_ORDER_STRIDE + localOrder`)
 * so three.js's opaque-first and tie-breaking sorts cannot reorder layers.
 *
 * Layers are created from an explicit {@link LayerRegistry} through {@link addLayer}; the scene owns their transform
 * rigs, per-layer visuals/effects, error isolation and disposal, while each layer owns its geometry/materials/textures
 * and `dispose()`. Ordering changes in place through `LayerHandle.setConfig({ orderId })` or an explicit `orderId`
 * on add. Per-layer effect
 * render targets and composite materials are lazily allocated the first time any effect is active for a layer,
 * retained for reuse while the layer lives (even when effects deactivate and the composite mesh is removed from the
 * main scene), and disposed on layer removal or scene disposal. The 3D view (`view3D` config, {@link setView3D},
 * {@link rotateView}, {@link zoomView}) tilts the orthographic camera, separates visible layer rigs and effect
 * composites in depth by sorted visible index while preserving strict draw order, and exposes pointer hit-testing and
 * events in both flat and 3D modes. Call {@link dispose} when done: it removes all layers, releases the renderer and
 * force-loses the WebGL context. WebGL
 * context loss pauses frames until restoration; the rAF loop resumes automatically.
 */
export class Scene {
	readonly #canvas: HTMLCanvasElement;
	readonly #analyzer: Analyzer;
	readonly #registry: LayerRegistry;
	readonly #renderer: THREE.WebGLRenderer;
	readonly #scene = new THREE.Scene();
	readonly #camera = new THREE.OrthographicCamera(0, 1, 1, 0, 0.1, 5000);
	readonly #effectCamera = new THREE.OrthographicCamera(0, 1, 1, 0, 0.1, 5000);
	readonly #effectScene = new THREE.Scene();
	readonly #compositeGeometry = new THREE.PlaneGeometry(1, 1);
	readonly #layers = new Map<string, LiveLayer>();
	readonly #reactions = new Map<string, LiveReaction>();
	#reactionCounter = 0;
	#layerCounter = 0;
	#registrationSequence = 0;
	#orderedLayersCache: LiveLayer[] | null = null;
	#width = 1;
	#height = 1;
	#pixelRatio = 1;
	#hasSize = false;
	#hasRendered = false;
	#running = false;
	#disposed = false;
	#contextLost = false;
	#view3D: ResolvedView3D = normalizeView3DOptions(null);
	#pendingFrame: number | null = null;
	#resizeObserver: ResizeObserver | null = null;
	#lastFrameTime = Number.NaN;
	#frames = 0;
	#averageDrawMs = 0;
	#budgetMs: number;
	#onError?: (error: unknown, layerId?: string) => void;
	#pixelRatioOption: number | null;
	#startedAt = 0;
	#rendererLabel = '';
	#outlineListeners = new Set<(outlines: LayerOutlineGeometry[]) => void>();
	#lastOutlineKey = '';
	#activeOutlineCount = 0;
	#pointerListeners = new Set<(event: LayerPointerEvent) => void>();
	#moveListeners = new Set<(event: LayerInteractionEvent) => void>();
	#resizeListeners = new Set<(event: LayerInteractionEvent) => void>();
	#hoveredLayerId: string | null = null;
	#interaction: InteractionGesture | null = null;
	#modifiers = { shiftKey: false, ctrlKey: false, altKey: false, metaKey: false };
	#pointerOver = false;
	#cursorPoint: LayerPoint | null = null;
	#dragState: {
		pointerId: number;
		lastClientX: number;
		lastClientY: number;
	} | null = null;
	readonly #projectionPoint = new THREE.Vector3();

	/**
	 * Create the renderer, camera, resize observer and context-loss listeners, perform an initial resize, and start
	 * the animation loop unless `autoStart` is `false`. Throws when `registry` is missing and lets three.js surface
	 * WebGL context creation errors.
	 */
	constructor(options: SceneOptions) {
		this.#canvas = options.canvas;
		this.#analyzer = options.analyzer;
		if (!options.registry) {
			throw new Error(
				'Scene requires an explicit layer registry (use createDefaultRegistry())'
			);
		}
		this.#registry = options.registry;
		this.#budgetMs = options.budgetMs ?? 1000 / 60;
		this.#onError = options.onError;
		this.#pixelRatioOption = options.pixelRatio ?? null;
		this.#view3D = normalizeView3DOptions(options.view3D ?? null);

		this.#renderer = new THREE.WebGLRenderer({
			canvas: options.canvas,
			antialias: true,
			alpha: true,
			powerPreference: 'high-performance'
		});
		this.#renderer.setClearColor(0x000000, 0);
		this.#renderer.autoClear = false;
		this.#renderer.toneMapping = THREE.NoToneMapping;
		this.#renderer.outputColorSpace = THREE.SRGBColorSpace;
		this.#pixelRatio =
			options.pixelRatio ??
			Math.min(
				2,
				Math.max(1, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1)
			);
		this.#renderer.setPixelRatio(this.#pixelRatio);
		this.#rendererLabel = describeRenderer(
			typeof this.#renderer.getContext === 'function' ? this.#renderer.getContext() : null
		);
		this.#camera.position.set(0, 0, 1000);
		this.#effectCamera.position.set(0, 0, 1000);

		this.#resizeObserver = new ResizeObserver(() => this.resize());
		this.#resizeObserver.observe(this.#canvas);
		this.#canvas.addEventListener('webglcontextlost', this.#handleContextLost);
		this.#canvas.addEventListener('webglcontextrestored', this.#handleContextRestored);
		this.#canvas.addEventListener('pointerdown', this.#handlePointerDown);
		this.#canvas.addEventListener('pointermove', this.#handlePointerMove);
		this.#canvas.addEventListener('pointerup', this.#handlePointerUp);
		this.#canvas.addEventListener('pointercancel', this.#handlePointerCancel);
		this.#canvas.addEventListener('pointerleave', this.#handlePointerLeave);
		this.#canvas.addEventListener('lostpointercapture', this.#handleLostPointerCapture);
		this.#canvas.addEventListener('wheel', this.#handleWheel, { passive: false });
		if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
			window.addEventListener('keydown', this.#handleKeyDown);
			window.addEventListener('keyup', this.#handleKeyUp);
		}
		this.#updateView3DChrome();
		this.resize();
		this.#startedAt = nowSeconds();
		this.#lastFrameTime = this.#startedAt;

		if (options.autoStart !== false) this.start();
	}

	/** The canvas element this scene renders into. */
	get canvas(): HTMLCanvasElement {
		return this.#canvas;
	}

	/** The shared analyzer pulled on every rendered frame. */
	get analyzer(): Analyzer {
		return this.#analyzer;
	}

	/** The explicit layer registry this scene resolves layer definitions from. */
	get registry(): LayerRegistry {
		return this.#registry;
	}

	/** Snapshot of the live 3D view configuration (enabled state, camera angle, zoom and controls). */
	get view3D(): ResolvedView3D {
		return {
			enabled: this.#view3D.enabled,
			angle: { yaw: this.#view3D.angle.yaw, pitch: this.#view3D.angle.pitch },
			zoom: this.#view3D.zoom,
			rotate: this.#view3D.rotate,
			zoomControl: this.#view3D.zoomControl,
			rotateButton: [...this.#view3D.rotateButton]
		};
	}

	/** Snapshot of smoothed frame timing and draw count; computed on read, not live-updating state. */
	get frameStats(): FrameStats {
		return {
			frames: this.#frames,
			drawMs: this.#averageDrawMs,
			overBudget: this.#averageDrawMs > this.#budgetMs,
			fps: this.#averageDrawMs > 0 ? 1000 / this.#averageDrawMs : 0
		};
	}

	/**
	 * Snapshot of engine frame/GPU statistics for debug panels and telemetry: frame timing (same draw-time-smoothed
	 * values as `frameStats`), live layer count, CSS/drawing-buffer dimensions, DPR, renderer draw calls/triangles,
	 * GPU geometry/texture counts and the WebGL renderer string. Computed on read; no polling or per-frame allocation
	 * while nobody calls it.
	 */
	getStats(): SceneStats {
		const frame = this.frameStats;
		const info = this.#renderer.info;
		const drawing = this.#renderer.getDrawingBufferSize(new THREE.Vector2());
		return createSceneStats({
			frame,
			layerCount: this.#layers.size,
			width: this.#width,
			height: this.#height,
			pixelRatio: this.#pixelRatio,
			drawingBufferWidth: drawing.x,
			drawingBufferHeight: drawing.y,
			drawCalls: info?.render?.calls ?? 0,
			triangles: info?.render?.triangles ?? 0,
			geometries: info?.memory?.geometries ?? 0,
			textures: info?.memory?.textures ?? 0,
			renderer: this.#rendererLabel
		});
	}

	/**
	 * Current per-frame outline geometry snapshot: one `scope: 'layer'` entry per visible layer with an active outline,
	 * in ascending effective `orderId` order (ties by registration sequence), using each layer's resolved transform
	 * box/rotation (after anchors, scale, reactions and resize) and normalized outline options. `corners` are the
	 * box's projected TL/TR/BR/BL corners through the current camera at the layer's 3D depth (equal to the rotated 2D
	 * box corners when flat). When 3D is enabled, one muted `scope: 'scene'` entry per visible outlined layer is
	 * appended after the layer entries (same `layerId`/source order, axis-aligned scene-frame corners
	 * `(0,0),(W,0),(W,H),(0,H)` in scene CSS px, matching style/thickness, muted colour, `resizeCursor: false`); flat
	 * mode emits no scene entries. Returns an empty array when no visible layer has an outline.
	 */
	getOutlines(): LayerOutlineGeometry[] {
		const ordered = this.#orderedLayers();
		let total = 0;
		for (const live of ordered) if (live.visible) total += 1;
		this.#applyCamera(total);
		const outlines: LayerOutlineGeometry[] = [];
		const sceneSources: Array<{ live: LiveLayer; outline: ResolvedOutline }> = [];
		let visibleIndex = 0;
		for (const live of ordered) {
			if (!live.visible) continue;
			const index = visibleIndex;
			visibleIndex += 1;
			if (!live.outline) continue;
			const transform = live.resolvedTransform;
			outlines.push({
				scope: 'layer',
				layerId: live.id,
				type: live.type,
				centerX: transform.centerX,
				centerY: transform.centerY,
				width: transform.width,
				height: transform.height,
				rotation: transform.rotation,
				corners: this.#projectLayerCorners(live, index, total),
				style: live.outline.style,
				thickness: live.outline.thickness,
				color: live.outline.stroke,
				resizeCursor: live.outline.resizeCursor
			});
			if (this.#view3D.enabled) sceneSources.push({ live, outline: live.outline });
		}
		if (sceneSources.length > 0) {
			const corners = outlineSceneCorners(this.#width, this.#height);
			for (const source of sceneSources) {
				outlines.push({
					scope: 'scene',
					layerId: source.live.id,
					type: source.live.type,
					centerX: corners[2].x / 2,
					centerY: corners[2].y / 2,
					width: corners[2].x,
					height: corners[2].y,
					rotation: 0,
					corners: [
						{ ...corners[0] },
						{ ...corners[1] },
						{ ...corners[2] },
						{ ...corners[3] }
					],
					style: source.outline.style,
					thickness: source.outline.thickness,
					color: muteOutlineColor(source.outline.stroke),
					resizeCursor: false
				});
			}
		}
		return outlines;
	}

	/**
	 * All visible layers containing the scene CSS point `(x, y)` (origin top-left, y down), ordered topmost first
	 * (reverse draw order: highest effective `orderId` first, ties by higher registration sequence first). Returns an
	 * empty array on a miss or after disposal. Hit boxes use the projected visible layer quads at their render depth.
	 */
	hitTestAll(x: number, y: number): LayerHit[] {
		if (this.#disposed || !Number.isFinite(x) || !Number.isFinite(y)) return [];
		const ordered = this.#orderedLayers();
		const visible: Array<{ live: LiveLayer; index: number }> = [];
		for (const live of ordered) {
			if (live.visible) visible.push({ live, index: visible.length });
		}
		const total = visible.length;
		if (total === 0) return [];
		this.#applyCamera(total);
		const hits: LayerHit[] = [];
		const point: LayerPoint = { x, y };
		for (let slot = total - 1; slot >= 0; slot -= 1) {
			const entry = visible[slot];
			const live = entry.live;
			const corners = this.#projectLayerCorners(live, entry.index, total);
			if (!pointInConvexQuad(point, corners)) continue;
			const local = quadLocalCoordinates(point, corners);
			if (!local) continue;
			const u = clampHitFraction(local.u);
			const v = clampHitFraction(local.v);
			const width = live.resolvedTransform.width;
			const height = live.resolvedTransform.height;
			hits.push({
				id: live.id,
				type: live.type,
				orderId: live.orderId,
				corners,
				localX: u * width,
				localY: v * height,
				u,
				v,
				width,
				height
			});
		}
		return hits;
	}

	/** Topmost visible layer hit at the scene CSS point `(x, y)`, or `null` on a miss. */
	hitTest(x: number, y: number): LayerHit | null {
		return this.hitTestAll(x, y)[0] ?? null;
	}

	/**
	 * Subscribe to engine layer pointer events (`pointerdown`, `pointermove`, `pointerup`, `pointerenter`,
	 * `pointerleave`) fired for both flat and 3D rendering. Listeners fire on every pointer event including misses
	 * (`layer: null`, `hits: []`); `pointercancel` is emitted as `pointerup`; hover transitions emit
	 * `pointerleave` before `pointerenter` with the current pointer hit state. Returns an idempotent unsubscribe.
	 */
	subscribeLayerPointer(listener: (event: LayerPointerEvent) => void): () => void {
		this.#pointerListeners.add(listener);
		return () => {
			this.#pointerListeners.delete(listener);
		};
	}

	/**
	 * Subscribe to high-level layer move gestures (`body` drags on layers after the 5 CSS px slop). Triggered only
	 * when a listener is subscribed; the engine never mutates or reverts transforms. Emits `start` when travel crosses
	 * `LAYER_INTERACTION_SLOP`, `change` on subsequent moves, `end` on pointerup and `cancel` on
	 * pointercancel/lostpointercapture/Escape/layer or scene disposal. Proposed boxes include soft scene
	 * start/centre/end-line snapping and preserve stored units; `guides` lists the active snapped scene lines for
	 * `start`/`change`/`end` (and the last known guides on `cancel`, `[]` if none). Presses matching a 3D rotate
	 * button combo are claimed by the camera and emit no layer events. Returns an idempotent unsubscribe.
	 */
	subscribeLayerMove(listener: (event: LayerInteractionEvent) => void): () => void {
		this.#moveListeners.add(listener);
		return () => {
			this.#moveListeners.delete(listener);
			if (this.#interaction?.kind === 'move' && this.#moveListeners.size === 0) {
				this.#cancelInteraction();
			}
		};
	}

	/**
	 * Subscribe to high-level layer resize gestures (edge/corner drags on the topmost hovered layer whose outline has
	 * `resizeCursor: true`; layers without it classify every hit as `body`). Same phase/slop/single-pointer/capture/
	 * cancel rules and no-mutation guarantee as {@link subscribeLayerMove}; locked-dimension layers propose a square
	 * `size` box. Returns an idempotent unsubscribe.
	 */
	subscribeLayerResize(listener: (event: LayerInteractionEvent) => void): () => void {
		this.#resizeListeners.add(listener);
		return () => {
			this.#resizeListeners.delete(listener);
			if (this.#interaction?.kind === 'resize' && this.#resizeListeners.size === 0) {
				this.#cancelInteraction();
			}
		};
	}

	#projectLayerCorners(
		live: LiveLayer,
		index: number,
		total: number
	): [LayerPoint, LayerPoint, LayerPoint, LayerPoint] {
		const transform = live.resolvedTransform;
		const radians = (transform.rotation * Math.PI) / 180;
		const cos = Math.cos(radians);
		const sin = Math.sin(radians);
		const halfWidth = transform.width / 2;
		const halfHeight = transform.height / 2;
		const local: Array<[number, number]> = [
			[-halfWidth, -halfHeight],
			[halfWidth, -halfHeight],
			[halfWidth, halfHeight],
			[-halfWidth, halfHeight]
		];
		if (!this.#view3D.enabled) {
			return local.map(([dx, dy]) => ({
				x: transform.centerX + dx * cos - dy * sin,
				y: transform.centerY + dx * sin + dy * cos
			})) as [LayerPoint, LayerPoint, LayerPoint, LayerPoint];
		}
		const z = this.#layerDepthZ(index, total);
		const camera = this.#camera;
		return local.map(([dx, dy]) => {
			const cssX = transform.centerX + dx * cos - dy * sin;
			const cssY = transform.centerY + dx * sin + dy * cos;
			const point = this.#projectionPoint.set(cssX, this.#height - cssY, z);
			point.applyMatrix4(camera.matrixWorldInverse);
			point.applyMatrix4(camera.projectionMatrix);
			return {
				x: (point.x * 0.5 + 0.5) * this.#width,
				y: (0.5 - point.y * 0.5) * this.#height
			};
		}) as [LayerPoint, LayerPoint, LayerPoint, LayerPoint];
	}

	/**
	 * Subscribe to outline geometry changes. The listener is called immediately with the current snapshot, then after
	 * frames/config changes only when the snapshot actually changes (including becoming empty when the last outline is
	 * removed or a layer is hidden). Returns an idempotent unsubscribe function. Consumers can skip all overlay DOM
	 * and work while the initial snapshot is empty and no listener call updates it.
	 */
	subscribeOutlines(listener: (outlines: LayerOutlineGeometry[]) => void): () => void {
		this.#outlineListeners.add(listener);
		const initial = this.getOutlines();
		if (this.#outlineListeners.size === 1) this.#lastOutlineKey = outlineSnapshotKey(initial);
		listener(initial);
		return () => {
			this.#outlineListeners.delete(listener);
			if (this.#outlineListeners.size === 0) this.#lastOutlineKey = '';
		};
	}

	#refreshOutlineCount(): void {
		let count = 0;
		for (const live of this.#orderedLayers()) {
			if (live.visible && live.outline) count += 1;
		}
		this.#activeOutlineCount = count;
	}

	#emitOutlines(force = false): void {
		if (this.#outlineListeners.size === 0) return;
		const outlines = this.getOutlines();
		const key = outlineSnapshotKey(outlines);
		if (!force && key === this.#lastOutlineKey) return;
		this.#lastOutlineKey = key;
		for (const listener of [...this.#outlineListeners]) listener(outlines);
	}

	/** Live layer ids in ascending effective `orderId` order (ties by registration sequence), including hidden layers. */
	get layerIds(): string[] {
		return this.#orderedLayers().map((live) => live.id);
	}

	#orderedLayers(): LiveLayer[] {
		if (!this.#orderedLayersCache) {
			this.#orderedLayersCache = [...this.#layers.values()].sort(
				(a, b) => a.orderId - b.orderId || a.registrationSequence - b.registrationSequence
			);
		}
		return this.#orderedLayersCache;
	}

	#invalidateOrder(): void {
		this.#orderedLayersCache = null;
	}

	/** Whether the internal animation loop is currently scheduled/running. */
	get isRunning(): boolean {
		return this.#running;
	}

	/**
	 * Sync pixel ratio, renderer drawing buffer and camera bounds to the canvas's CSS layout size in place, without
	 * replacing the renderer or canvas. Width/height fall back to the canvas attributes (or `300x150` when
	 * zero/detached). No-ops when size and pixel ratio are unchanged (avoiding a drawing-buffer reset); when they
	 * change and a frame was already rendered, immediately redraws at the new size before returning so the resized
	 * buffer is never presented blank or cleared. No-op after disposal. Normally called automatically by the
	 * `ResizeObserver`.
	 */
	resize(): void {
		if (this.#disposed) return;
		// Fresh detached canvases in tests keep their supplied width/height attributes as the fallback size.
		const width = Math.max(1, this.#canvas.clientWidth || this.#canvas.width || 300);
		const height = Math.max(1, this.#canvas.clientHeight || this.#canvas.height || 150);
		const ratio =
			this.#pixelRatioOption ??
			Math.min(
				2,
				Math.max(1, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1)
			);
		const sizeChanged = !this.#hasSize || width !== this.#width || height !== this.#height;
		const ratioChanged = ratio !== this.#pixelRatio;
		if (!sizeChanged && !ratioChanged) return;
		this.#hasSize = true;
		this.#pixelRatio = ratio;
		this.#width = width;
		this.#height = height;
		if (ratioChanged) this.#renderer.setPixelRatio(ratio);
		if (sizeChanged) {
			this.#renderer.setSize(width, height, false);
			this.#effectCamera.left = 0;
			this.#effectCamera.right = width;
			this.#effectCamera.top = height;
			this.#effectCamera.bottom = 0;
			this.#effectCamera.updateProjectionMatrix();
			this.#applyCamera(this.#visibleLayerCount());
			this.#refreshLayerRenderState();
			this.#emitOutlines();
			this.#updateView3DChrome();
		}
		// three.js resets the canvas drawing buffer when its size/pixel ratio changes. Redraw synchronously with the
		// last frame timestamp so ResizeObserver/repaint order cannot present a blank frame, and stopped scenes keep
		// their last visual instead of going blank until the next frame.
		this.#redrawIfRendered();
	}

	#redrawIfRendered(): void {
		if (!this.#hasRendered || this.#disposed || this.#contextLost) return;
		try {
			this.frame(this.#lastFrameTime);
		} catch (error) {
			this.#report(error);
		}
	}

	/**
	 * Replace the 3D view configuration, normalized over defaults (`enabled` defaults `false`, yaw `-20`, pitch `28`,
	 * zoom `1`, `rotate`/`zoomControl` `true`, `rotateButton` `'primary'`). Applies the enabled state and camera
	 * geometry, refits the active camera and layer depth offsets, updates the canvas cursor/touch-action, emits
	 * projected outlines and redraws synchronously when a frame was already rendered. Disabling restores the exact
	 * flat 2D camera and `z = 0` (pixel-identical). No-op after {@link dispose}.
	 */
	setView3D(input: boolean | View3DOptions): void {
		if (this.#disposed) return;
		const next = normalizeView3DOptions(input);
		if (sameView3D(this.#view3D, next)) return;
		const previousButtons = this.#view3D.rotateButton;
		this.#view3D = next;
		if (
			this.#dragState &&
			(!next.enabled ||
				!next.rotate ||
				!rotateButtonListsEqual(next.rotateButton, previousButtons))
		) {
			this.#endDrag();
		}
		this.#applyCamera(this.#visibleLayerCount());
		this.#refreshLayerRenderState();
		this.#updateView3DChrome();
		this.#emitOutlines();
		this.#redrawIfRendered();
	}

	/**
	 * Orbit the 3D camera by adding delta yaw/pitch degrees (finite values only): yaw wraps to `(-180, 180]`, pitch
	 * clamps to `-85..85`, the camera refits and already-rendered scenes redraw synchronously with updated outlines.
	 * No-op after disposal or for non-finite deltas.
	 */
	rotateView(deltaYaw: number, deltaPitch: number): void {
		if (this.#disposed) return;
		if (!Number.isFinite(deltaYaw) || !Number.isFinite(deltaPitch)) return;
		const yaw = normalizeView3DYaw(this.#view3D.angle.yaw + deltaYaw);
		const pitch = clampView3DPitch(this.#view3D.angle.pitch + deltaPitch);
		if (yaw === this.#view3D.angle.yaw && pitch === this.#view3D.angle.pitch) return;
		this.#view3D = { ...this.#view3D, angle: { yaw, pitch } };
		this.#applyCamera(this.#visibleLayerCount());
		this.#emitOutlines();
		this.#redrawIfRendered();
	}

	/**
	 * Multiply the 3D orthographic zoom by a positive finite factor, clamped to `0.25..4`, refitting the camera and
	 * redrawing already-rendered scenes synchronously with updated outlines. No-op after disposal or for non-positive
	 * / non-finite factors.
	 */
	zoomView(factor: number): void {
		if (this.#disposed) return;
		if (!Number.isFinite(factor) || factor <= 0) return;
		const zoom = clampView3DZoom(this.#view3D.zoom * factor);
		if (zoom === this.#view3D.zoom) return;
		this.#view3D = { ...this.#view3D, zoom };
		this.#applyCamera(this.#visibleLayerCount());
		this.#emitOutlines();
		this.#redrawIfRendered();
	}

	#endDrag(): void {
		const drag = this.#dragState;
		if (!drag) return;
		this.#dragState = null;
		try {
			const canvas = this.#canvas as HTMLCanvasElement & {
				releasePointerCapture?: (pointerId: number) => void;
			};
			if (typeof canvas.releasePointerCapture === 'function') {
				canvas.releasePointerCapture(drag.pointerId);
			}
		} catch {
			// Pointer capture may already be released (for example after pointercancel).
		}
		this.#updateView3DChrome();
	}

	/**
	 * Start the single `requestAnimationFrame` loop. No-op when already running or disposed. Resets the scene time
	 * origin and frame delta timer so `frame.time` restarts from zero.
	 */
	start(): void {
		if (this.#running || this.#disposed) return;
		this.#running = true;
		this.#startedAt = nowSeconds();
		this.#lastFrameTime = this.#startedAt;
		this.#pendingFrame = requestAnimationFrame(this.#tick);
	}

	/**
	 * Stop scheduling frames and cancel any pending animation frame. The last frame's time is kept, so restarting
	 * via {@link start} resets scene time; layers, GPU resources and the analyzer are left intact.
	 */
	stop(): void {
		this.#running = false;
		if (this.#pendingFrame !== null) {
			cancelAnimationFrame(this.#pendingFrame);
			this.#pendingFrame = null;
		}
	}

	/**
	 * Create and mount a layer from `config.type`. Generates a unique id (`<type>-<n>` unless `config.id` is free),
	 * resolves layer-owned params/paint/view schemas and any shared spectrum view, calls the definition's
	 * `create(context)` and requires its `object` to be a traversable three.js `Object3D` (otherwise disposes it and
	 * throws). Registers `config.reactions` and returns a {@link LayerHandle}. Throws after disposal or for an
	 * unknown layer type. `config.orderId` sets the layer's finite numeric draw-order key (lower draws earlier);
	 * omitted/`undefined` assigns the scene-local registration sequence (monotonically increasing from `0`, never
	 * reused after removal). Invalid runtime values are ignored (falling back to the default) and reported once
	 * through the scene error path with the layer id. The initial transform/effects/visible config is applied to the
	 * live layer; later config changes go through `handle.setConfig`.
	 */
	addLayer(config: LayerConfig): LayerHandle {
		if (this.#disposed) throw new Error('Scene is disposed');
		const definition = this.#registry.get(config.type);
		if (!definition) throw new Error(`Unknown layer type "${config.type}"`);
		let id = config.id ?? `${config.type}-${this.#layerCounter + 1}`;
		while (this.#layers.has(id)) {
			this.#layerCounter += 1;
			id = `${config.type}-${this.#layerCounter + 1}`;
		}
		this.#layerCounter += 1;

		const registrationSequence = this.#registrationSequence;
		this.#registrationSequence += 1;
		const requestedOrderId = (config as { orderId?: unknown }).orderId;
		let orderId: OrderId = registrationSequence;
		let orderErrorLogged = false;
		if (requestedOrderId !== undefined) {
			if (isValidOrderId(requestedOrderId)) {
				orderId = requestedOrderId;
			} else {
				orderErrorLogged = true;
				this.#report(invalidOrderIdError(requestedOrderId, id), id);
			}
		}

		const lockedDimensions = definition.lockedDimensions === true;
		const liveConfig: LayerConfig = { ...config, id, type: config.type, orderId };
		delete (liveConfig as unknown as Record<string, unknown>).role;
		const context: LayerCreateContext = {
			canvas: this.#canvas,
			renderer: this.#renderer,
			scene: this.#scene,
			width: this.#width,
			height: this.#height,
			onError: (error) => this.#report(error, id)
		};
		const instance = definition.create(context);
		const object = instance.object as THREE.Object3D | null;
		if (!object || typeof object.traverse !== 'function') {
			try {
				instance.dispose();
			} catch {
				// ignore
			}
			throw new Error(
				`Layer "${config.type}" create() must return a three.js Object3D as object`
			);
		}
		const rig = new THREE.Group();
		rig.add(object);
		this.#scene.add(rig);

		const rawParams = resolveLayerParams(
			definition as unknown as Pick<
				LayerDefinition<Record<string, unknown>>,
				'defaults' | 'validate'
			>,
			liveConfig.params
		);
		const rawPaint = resolveLayerPaint(definition.paint, liveConfig.paint);
		const rawView = resolveLayerView(definition.view, liveConfig.view);
		const spectrum = createSpectrumViewBinding();
		syncSpectrumView(spectrum, this.#analyzer, definition.data, rawView);
		const live: LiveLayer = {
			id,
			type: config.type,
			definition,
			instance,
			object,
			rig,
			config: liveConfig,
			lockedDimensions,
			orderId,
			registrationSequence,
			orderErrorLogged,
			rawParams,
			rawPaint,
			rawView,
			spectrum,
			transform: cloneTransform(liveConfig.transform, lockedDimensions),
			effects: normalizeEffects(liveConfig.effects),
			outline: normalizeOutline(liveConfig.outline),
			visible: liveConfig.visible ?? true,
			errorLogged: false,
			resolvedTransform: resolveTransform(
				liveConfig.transform,
				{
					width: this.#width,
					height: this.#height
				},
				{ lockedDimensions }
			),
			resolvedEffects: normalizeEffects(liveConfig.effects),
			effectRuntime: null,
			effectActive: false
		};
		this.#layers.set(id, live);
		this.#invalidateOrder();
		this.#refreshLayerRenderState();
		this.#refreshOutlineCount();
		if (live.outline) this.#emitOutlines();
		this.#updateView3DChrome();

		if (liveConfig.reactions) {
			const handle = this.#makeHandle(live);
			for (const reaction of liveConfig.reactions)
				handle.addReaction({ ...reaction, layer: id });
		}

		return this.#makeHandle(live);
	}

	/**
	 * Remove a layer by id (no-op if absent): deletes its reactions, calls the layer instance's `dispose()` (errors
	 * are routed through `onError`), disposes any effect render target/material, releases its analyzer spectrum view
	 * and detaches the rig from the scene. Remaining layers keep their own `orderId` and registration sequence.
	 */
	removeLayer(id: string): void {
		const live = this.#layers.get(id);
		if (!live) return;
		if (this.#interaction?.layerId === id) this.#cancelInteraction();
		for (const [reactionId, reaction] of [...this.#reactions.entries()]) {
			if (reaction.layerId === id) this.#reactions.delete(reactionId);
		}
		try {
			live.instance.dispose();
		} catch (error) {
			this.#report(error, id);
		}
		this.#disposeEffect(live);
		this.#analyzer.releaseView(live.spectrum.view);
		live.spectrum.view = null;
		live.spectrum.key = '';
		this.#scene.remove(live.rig);
		this.#effectScene.remove(live.rig);
		live.rig.remove(live.object);
		this.#layers.delete(id);
		this.#invalidateOrder();
		this.#refreshLayerRenderState();
		this.#refreshOutlineCount();
		if (live.outline) this.#emitOutlines();
		this.#updateView3DChrome();
	}

	/**
	 * Attach a multi-signal {@link Reaction} targeting a layer's transform, effects, resolved paint or resolved params
	 * numeric leaf. Each signal entry maps independently (threshold → range → attack/release → smoothing → curve →
	 * optional `to` defaulting to `[0, 1]`), the reaction's `compose` folds the mapped outputs, and its `mode`
	 * combines the composed value with the layer's base value. The reaction, its parsed target, per-entry states and
	 * raw-value buffer are snapshotted once at add so later in-place mutation of the caller's arrays or entries is not
	 * observed; an empty `signals` array still registers normally but is inert during frame resolution. Assigns a
	 * unique id (`reaction-<n>` unless provided) and returns an unsubscribe function that removes the reaction only if
	 * it is still the same entry. Throws for an unknown layer id.
	 */
	addReaction(layerId: string, reaction: Reaction): () => void {
		const live = this.#layers.get(layerId);
		if (!live) throw new Error(`Unknown layer "${layerId}"`);
		const id = reaction.id ?? `reaction-${this.#reactionCounter + 1}`;
		this.#reactionCounter += 1;
		const signals = reaction.signals.map((entry) => cloneReactionSignal(entry));
		const snapshot: Reaction = {
			...reaction,
			id,
			layer: layerId,
			signals
		};
		const liveReaction: LiveReaction = {
			id,
			layerId,
			reaction: snapshot,
			target: parseReactionTarget(snapshot.target),
			states: signals.map(() => createReactionSignalState()),
			rawValues: new Float64Array(signals.length)
		};
		this.#reactions.set(id, liveReaction);
		return () => {
			if (this.#reactions.get(id) === liveReaction) this.#reactions.delete(id);
		};
	}

	/** Remove a reaction by id; no-op when the id is unknown. */
	removeReaction(id: string): void {
		this.#reactions.delete(id);
	}

	#makeHandle(live: LiveLayer): LayerHandle {
		return {
			id: live.id,
			type: live.type,
			setConfig: (patch: LayerConfigPatch) => {
				this.#configure(live, patch);
			},
			addReaction: (reaction: Reaction) => {
				return this.addReaction(live.id, { ...reaction, layer: live.id });
			},
			removeReaction: (id: string) => {
				this.removeReaction(id);
			},
			remove: () => {
				this.removeLayer(live.id);
			}
		};
	}

	#configure(live: LiveLayer, patch: LayerConfigPatch): void {
		if (patch.orderId !== undefined) {
			const requested = patch.orderId as unknown;
			if (isValidOrderId(requested)) {
				if (requested !== live.orderId) {
					live.orderId = requested;
					live.config.orderId = requested;
					this.#invalidateOrder();
					this.#refreshLayerRenderState();
					this.#emitOutlines();
					this.#redrawIfRendered();
				}
			} else if (!live.orderErrorLogged) {
				live.orderErrorLogged = true;
				this.#report(invalidOrderIdError(requested, live.id), live.id);
			}
		}
		if (patch.params !== undefined) {
			live.config.params = patch.params;
			live.rawParams = resolveLayerParams(
				live.definition as unknown as Pick<
					LayerDefinition<Record<string, unknown>>,
					'defaults' | 'validate'
				>,
				patch.params
			);
		}
		if (patch.paint !== undefined) {
			live.config.paint = patch.paint;
			live.rawPaint = resolveLayerPaint(live.definition.paint, patch.paint);
		}
		if (patch.transform !== undefined) {
			live.transform = cloneTransform(patch.transform, live.lockedDimensions);
			live.config.transform = patch.transform;
		}
		if (patch.effects !== undefined) {
			live.effects = normalizeEffects(patch.effects);
			live.config.effects = patch.effects;
		}
		let outlineDirty = false;
		if (patch.outline !== undefined) {
			live.config.outline = patch.outline;
			live.outline = normalizeOutline(patch.outline);
			outlineDirty = true;
		}
		if (patch.preAnalysis !== undefined) live.config.preAnalysis = patch.preAnalysis;
		if (patch.visible !== undefined) {
			live.visible = patch.visible;
			outlineDirty = true;
			this.#refreshLayerRenderState();
		}
		if (outlineDirty) {
			this.#refreshOutlineCount();
			this.#emitOutlines();
			this.#updateView3DChrome();
		}
		if (patch.view !== undefined) {
			live.config.view = patch.view;
			live.rawView = resolveLayerView(live.definition.view, patch.view);
			syncSpectrumView(live.spectrum, this.#analyzer, live.definition.data, live.rawView);
		}
		if (patch.reactions !== undefined) {
			for (const [id, reaction] of [...this.#reactions.entries()]) {
				if (reaction.layerId === live.id) this.#reactions.delete(id);
			}
			for (const reaction of patch.reactions) this.addReaction(live.id, reaction);
		}
	}

	#tick = (): void => {
		if (!this.#running || this.#disposed) return;
		if (!this.#contextLost) {
			const now = nowSeconds();
			try {
				this.frame(now);
			} catch (error) {
				this.#report(error);
			}
		}
		if (this.#running) this.#pendingFrame = requestAnimationFrame(this.#tick);
	};

	/**
	 * Render one frame at wall-clock time `now` in seconds (defaults to `performance.now() / 1000`). Public so tests
	 * and host loops can step deterministically; no-op after disposal. Computes clamped `dt` (0..0.25 s) and scene
	 * `time` (`now - start`), pulls the analyzer, skips invisible layers, solves each visible layer's reactions and
	 * update hook (isolating per-layer errors through `onError`), renders visible layers strictly in ascending
	 * effective `orderId` order (ties by registration sequence; no type/role or `z` sorting), renders layers with
	 * active blur/hue/brightness/saturation effects into lazy per-layer targets and composites them in the main
	 * scene, and updates smoothed {@link frameStats}. When 3D is enabled, visible layers and their composites receive
	 * sorted visible-index depth offsets and the tilted/zoomed camera refits to the stack. `drawMs` is measured with an internal wall clock around the frame work and is independent
	 * of the caller-supplied `now`, which only drives scene `time`/`dt` and the analyzer pull. When called
	 * externally, rendering errors propagate unless routed through the internal animation loop's catch-all.
	 */
	frame(now = nowSeconds()): void {
		if (this.#disposed) return;
		const stopFrameTimer = startFrameTimer(nowSeconds);
		const dt = Number.isFinite(this.#lastFrameTime)
			? Math.min(0.25, Math.max(0, now - this.#lastFrameTime))
			: 0;
		this.#lastFrameTime = now;
		const time = now - this.#startedAt;

		this.#analyzer.pull(now);
		const solved: Array<{ live: LiveLayer; frame: LayerFrame<Record<string, unknown>> }> = [];

		for (const live of this.#orderedLayers()) {
			if (!live.visible) continue;
			let solvedLayer: {
				live: LiveLayer;
				frame: LayerFrame<Record<string, unknown>>;
			} | null = null;
			try {
				solvedLayer = this.#solveLayer(live, time, dt);
			} catch (error) {
				this.#report(error, live.id);
			}
			if (solvedLayer) solved.push(solvedLayer);
		}

		const count = solved.length;
		this.#applyCamera(count);
		for (let index = 0; index < count; index += 1) {
			const entry = solved[index];
			const live = entry.live;
			const transform = live.resolvedTransform;
			const rig = live.rig;
			const debugZ = this.#layerDepthZ(index, count);
			rig.position.set(transform.centerX, this.#height - transform.centerY, debugZ);
			rig.scale.set(
				transform.width * (transform.mirrorX ? -1 : 1),
				transform.height * (transform.mirrorY ? -1 : 1),
				1
			);
			rig.rotation.z = (-transform.rotation * Math.PI) / 180;
			const baseOrder = this.#applyRenderOrder(live, index);
			const effectActive = effectsActive(live.resolvedEffects);
			live.effectActive = effectActive;
			applyMaterialState(
				rig,
				effectActive ? 1 : transform.opacity,
				effectActive ? 'normal' : transform.blend
			);
			if (effectActive) {
				const runtime = this.#ensureEffect(live);
				if (runtime) {
					const drawing = this.#renderer.getDrawingBufferSize(new THREE.Vector2());
					const tw = Math.max(2, Math.round(drawing.x));
					const th = Math.max(2, Math.round(drawing.y));
					if (runtime.width !== tw || runtime.height !== th) {
						runtime.width = tw;
						runtime.height = th;
						runtime.target.setSize(tw, th);
					}
					// Render the layer flat into its target with the dedicated 2D camera so the composite quad alone
					// carries the 3D depth offset in the main scene.
					rig.visible = true;
					rig.position.set(transform.centerX, this.#height - transform.centerY, 0);
					rig.updateMatrixWorld(true);
					if (rig.parent !== this.#effectScene) this.#effectScene.add(rig);
					this.#renderer.setRenderTarget(runtime.target);
					this.#renderer.setClearColor(0x000000, 0);
					this.#renderer.clear(true, true, true);
					this.#renderer.render(this.#effectScene, this.#effectCamera);
					this.#renderer.setRenderTarget(null);
					this.#scene.add(rig);
					rig.position.z = debugZ;
					rig.visible = false;

					const material = runtime.material;
					material.uniforms.uDiffuse.value = runtime.target.texture;
					(material.uniforms.uTexel.value as THREE.Vector2).set(1 / tw, 1 / th);
					material.uniforms.uBlur.value =
						Math.min(live.resolvedEffects.blur, 60) * this.#pixelRatio;
					material.uniforms.uHue.value = (live.resolvedEffects.hue * Math.PI) / 180;
					material.uniforms.uBrightness.value = live.resolvedEffects.brightness;
					material.uniforms.uSaturation.value = live.resolvedEffects.saturation;
					material.uniforms.uOpacity.value = transform.opacity;
					applyBlendMode(material, transform.blend);
					material.transparent = true;
					runtime.mesh.position.set(this.#width / 2, this.#height / 2, debugZ);
					runtime.mesh.scale.set(this.#width, this.#height, 1);
					runtime.mesh.renderOrder = baseOrder;
					if (runtime.mesh.parent !== this.#scene) this.#scene.add(runtime.mesh);
				}
			} else if (live.effectRuntime?.mesh.parent === this.#scene) {
				this.#scene.remove(live.effectRuntime.mesh);
			}
			if (!effectActive && rig.parent !== this.#scene) this.#scene.add(rig);
		}

		// Hide composites/rigs that are not active this frame after all layers rendered to their targets.
		for (const live of this.#orderedLayers()) {
			if (!live.visible) {
				live.rig.visible = false;
				if (live.effectRuntime?.mesh.parent === this.#scene)
					this.#scene.remove(live.effectRuntime.mesh);
			} else if (live.effectActive) {
				live.rig.visible = false;
			} else {
				live.rig.visible = true;
				if (live.effectRuntime?.mesh.parent === this.#scene)
					this.#scene.remove(live.effectRuntime.mesh);
			}
		}

		this.#renderer.setRenderTarget(null);
		this.#renderer.setClearColor(0x000000, 0);
		this.#renderer.clear(true, true, true);
		this.#renderer.render(this.#scene, this.#camera);
		this.#hasRendered = true;
		if (this.#activeOutlineCount > 0 || this.#lastOutlineKey.length > 0) this.#emitOutlines();

		this.#frames += 1;
		const drawMs = stopFrameTimer();
		this.#averageDrawMs = smoothDrawMs(this.#averageDrawMs, drawMs);
	}

	#visibleLayerCount(): number {
		let count = 0;
		for (const live of this.#orderedLayers()) {
			if (live.visible) count += 1;
		}
		return count;
	}

	#layerDepthSpacing(count: number): number {
		const minDim = Math.max(1, Math.min(this.#width, this.#height));
		const base = minDim * 0.24;
		const maxDepth = minDim * 1.1;
		return Math.min(base, maxDepth / Math.max(1, count - 1));
	}

	#layerDepthZ(index: number, count: number): number {
		if (!this.#view3D.enabled || count <= 1) return 0;
		const spacing = this.#layerDepthSpacing(count);
		return (index - (count - 1) / 2) * spacing;
	}

	#applyRenderOrder(live: LiveLayer, index: number): number {
		const base = (index + 1) * LAYER_RENDER_ORDER_STRIDE;
		applyLayerRenderOrder(live.rig, base);
		if (live.effectRuntime) live.effectRuntime.mesh.renderOrder = base;
		return base;
	}

	#refreshLayerRenderState(): void {
		const total = this.#visibleLayerCount();
		let visibleIndex = 0;
		for (const live of this.#orderedLayers()) {
			if (!live.visible) {
				this.#applyRenderOrder(live, 0);
				live.rig.position.z = 0;
				continue;
			}
			const index = visibleIndex;
			visibleIndex += 1;
			const base = this.#applyRenderOrder(live, index);
			const z = this.#layerDepthZ(index, total);
			live.rig.position.z = z;
			if (live.effectRuntime) {
				live.effectRuntime.mesh.renderOrder = base;
				live.effectRuntime.mesh.position.set(this.#width / 2, this.#height / 2, z);
			}
		}
	}

	#applyCamera(count: number): void {
		const width = this.#width;
		const height = this.#height;
		const view = this.#view3D;
		if (!view.enabled) {
			this.#camera.position.set(0, 0, 1000);
			this.#camera.up.set(0, 1, 0);
			this.#camera.quaternion.identity();
			this.#camera.left = 0;
			this.#camera.right = width;
			this.#camera.top = height;
			this.#camera.bottom = 0;
			this.#camera.near = 0.1;
			this.#camera.far = 5000;
			this.#camera.updateProjectionMatrix();
			this.#camera.updateMatrixWorld(true);
			return;
		}
		const totalDepth = this.#layerDepthSpacing(Math.max(1, count)) * Math.max(0, count - 1);
		const center = new THREE.Vector3(width / 2, height / 2, 0);
		const cameraDirection = view3DCameraDirection(view.angle.yaw, view.angle.pitch);
		const direction = new THREE.Vector3(
			cameraDirection.x,
			cameraDirection.y,
			cameraDirection.z
		).normalize();
		const distance = Math.max(width, height, 1) * 2.4 + totalDepth * 1.5;
		this.#camera.position.copy(center).addScaledVector(direction, distance);
		this.#camera.up.set(0, 1, 0);
		this.#camera.lookAt(center);
		this.#camera.updateMatrixWorld(true);
		const inverse = new THREE.Matrix4().copy(this.#camera.matrixWorld).invert();
		const point = new THREE.Vector3();
		const halfDepth = totalDepth / 2;
		let minX = Number.POSITIVE_INFINITY;
		let maxX = Number.NEGATIVE_INFINITY;
		let minY = Number.POSITIVE_INFINITY;
		let maxY = Number.NEGATIVE_INFINITY;
		let minZ = Number.POSITIVE_INFINITY;
		let maxZ = Number.NEGATIVE_INFINITY;
		for (const x of [0, width]) {
			for (const y of [0, height]) {
				for (const z of [-halfDepth, halfDepth]) {
					point.set(x, y, z).applyMatrix4(inverse);
					minX = Math.min(minX, point.x);
					maxX = Math.max(maxX, point.x);
					minY = Math.min(minY, point.y);
					maxY = Math.max(maxY, point.y);
					minZ = Math.min(minZ, point.z);
					maxZ = Math.max(maxZ, point.z);
				}
			}
		}
		const padX = (maxX - minX) * 0.06 + 8;
		const padY = (maxY - minY) * 0.06 + 8;
		const margin = Math.max(10, distance * 0.05);
		const left = minX - padX;
		const right = maxX + padX;
		const bottom = minY - padY;
		const top = maxY + padY;
		const centerX = (left + right) / 2;
		const centerY = (bottom + top) / 2;
		const halfWidth = (right - left) / 2;
		const halfHeight = (top - bottom) / 2;
		this.#camera.left = centerX - halfWidth / view.zoom;
		this.#camera.right = centerX + halfWidth / view.zoom;
		this.#camera.top = centerY + halfHeight / view.zoom;
		this.#camera.bottom = centerY - halfHeight / view.zoom;
		this.#camera.near = Math.max(0.1, -maxZ - margin);
		this.#camera.far = Math.max(this.#camera.near + 1, -minZ + margin);
		this.#camera.updateProjectionMatrix();
		this.#camera.updateMatrixWorld(true);
	}

	#solveLayer(
		live: LiveLayer,
		time: number,
		dt: number
	): { live: LiveLayer; frame: LayerFrame<Record<string, unknown>> } {
		const locked = live.lockedDimensions;
		const baseTransform = normalizeTransform(live.transform, locked);
		const baseMirror =
			typeof baseTransform.mirror === 'boolean'
				? { x: baseTransform.mirror, y: baseTransform.mirror }
				: { x: Boolean(baseTransform.mirror?.x), y: Boolean(baseTransform.mirror?.y) };
		const transformState: {
			anchor: NonNullable<Transform['anchor']>;
			x: Length;
			y: Length;
			width: Length;
			height: Length;
			size: Length;
			scaleX: number;
			scaleY: number;
			rotation: number;
			opacity: number;
			mirrorX: boolean;
			mirrorY: boolean;
			blend: NonNullable<Transform['blend']>;
		} = {
			anchor: baseTransform.anchor ?? 'center',
			x: baseTransform.x ?? 0,
			y: baseTransform.y ?? 0,
			width: baseTransform.width ?? '100%',
			height: baseTransform.height ?? '100%',
			size: baseTransform.size ?? '100%',
			scaleX: 1,
			scaleY: 1,
			rotation: finiteOr(baseTransform.rotation, 0),
			opacity: Math.min(1, Math.max(0, finiteOr(baseTransform.opacity, 1))),
			mirrorX: baseMirror.x,
			mirrorY: baseMirror.y,
			blend: baseTransform.blend ?? 'normal'
		};
		const effectsState = { ...live.effects };
		const paramsState = cloneLayerConfig(live.rawParams);
		const paintState = cloneLayerConfig(live.rawPaint);
		let paintTouched = false;

		for (const reaction of this.#reactions.values()) {
			if (reaction.layerId !== live.id) continue;
			const snapshot = reaction.reaction;
			const signals = snapshot.signals;
			if (signals.length === 0) continue;
			const rawValues = reaction.rawValues;
			for (let index = 0; index < signals.length; index += 1) {
				rawValues[index] = this.#analyzer.getSignal(signals[index].signal);
			}
			const mapped = resolveReaction(snapshot, rawValues, dt, reaction.states);
			const target = reaction.target;
			const mode = snapshot.mode;
			if (target.kind === 'transform') {
				switch (target.property) {
					case 'scale': {
						const next = applyReactionMode(transformState.scaleX, mapped, mode);
						transformState.scaleX = next;
						if (locked) {
							transformState.scaleY = next;
						} else {
							transformState.scaleY = applyReactionMode(
								transformState.scaleY,
								mapped,
								mode
							);
						}
						break;
					}
					case 'scale.x':
						if (!locked) {
							transformState.scaleX = applyReactionMode(
								transformState.scaleX,
								mapped,
								mode
							);
						}
						break;
					case 'scale.y':
						if (!locked) {
							transformState.scaleY = applyReactionMode(
								transformState.scaleY,
								mapped,
								mode
							);
						}
						break;
					case 'x':
						transformState.x = applyReactionToLength(transformState.x, mapped, mode, 0);
						break;
					case 'y':
						transformState.y = applyReactionToLength(transformState.y, mapped, mode, 0);
						break;
					case 'width':
						if (!locked) {
							transformState.width = applyReactionToLength(
								transformState.width,
								mapped,
								mode,
								'100%'
							);
						}
						break;
					case 'height':
						if (!locked) {
							transformState.height = applyReactionToLength(
								transformState.height,
								mapped,
								mode,
								'100%'
							);
						}
						break;
					case 'size':
						if (locked) {
							transformState.size = applyReactionToLength(
								transformState.size,
								mapped,
								mode,
								'100%'
							);
						}
						break;
					case 'rotation':
						transformState.rotation = applyReactionMode(
							transformState.rotation,
							mapped,
							mode
						);
						break;
					case 'opacity':
						transformState.opacity = clipAlpha(
							applyReactionMode(transformState.opacity, mapped, mode)
						);
						break;
					default:
						break;
				}
			} else if (target.kind === 'effects') {
				if (target.property === 'blur') {
					effectsState.blur = Math.min(
						100,
						Math.max(0, applyReactionMode(effectsState.blur, mapped, mode))
					);
				} else if (target.property === 'hue') {
					effectsState.hue = applyReactionMode(effectsState.hue, mapped, mode);
				} else if (target.property === 'brightness') {
					effectsState.brightness = applyReactionMode(
						effectsState.brightness,
						mapped,
						mode
					);
				} else if (target.property === 'saturation') {
					effectsState.saturation = applyReactionMode(
						effectsState.saturation,
						mapped,
						mode
					);
				}
			} else if (target.kind === 'paint') {
				const base = readNumericPath(paintState, target.property) ?? 0;
				const next = applyReactionMode(base, mapped, mode);
				if (writeNumericPath(paintState, target.property, next)) paintTouched = true;
			} else if (target.kind === 'param') {
				const base = readNumericPath(paramsState, target.property) ?? 0;
				const next = applyReactionMode(base, mapped, mode);
				writeNumericPath(paramsState, target.property, next);
			}
		}
		if (paintTouched) refreshResolvedColors(paintState);

		const transformInput: Transform = locked
			? {
					anchor: transformState.anchor,
					x: transformState.x,
					y: transformState.y,
					size: transformState.size,
					rotation: transformState.rotation,
					mirror: { x: transformState.mirrorX, y: transformState.mirrorY },
					opacity: transformState.opacity,
					blend: transformState.blend
				}
			: {
					anchor: transformState.anchor,
					x: transformState.x,
					y: transformState.y,
					width: transformState.width,
					height: transformState.height,
					rotation: transformState.rotation,
					mirror: { x: transformState.mirrorX, y: transformState.mirrorY },
					opacity: transformState.opacity,
					blend: transformState.blend
				};
		const resolved = resolveTransform(
			transformInput,
			{
				width: this.#width,
				height: this.#height
			},
			{
				lockedDimensions: locked,
				scaleX: transformState.scaleX,
				scaleY: transformState.scaleY
			}
		);
		const resolvedEffects = normalizeEffects(effectsState);
		const effectActive = effectsActive(resolvedEffects);

		live.resolvedTransform = resolved;
		live.resolvedEffects = resolvedEffects;

		const pre =
			live.config.preAnalysis !== undefined
				? live.config.preAnalysis
				: this.#analyzer.preAnalysis;
		const bpm = finiteOr(pre?.beat?.bpm, 0);
		const playhead = this.#analyzer.playhead;

		const frameTransform = effectActive
			? {
					...resolved,
					opacity: 1
				}
			: resolved;

		const layerFrame: LayerFrame<Record<string, unknown>> = {
			spectrum: live.spectrum.view?.readings ?? null,
			view: live.rawView,
			params: paramsState,
			paint: paintState,
			transform: frameTransform,
			effects: resolvedEffects,
			width: resolved.width,
			height: resolved.height,
			aspect: resolved.width / Math.max(1, resolved.height),
			time,
			dt,
			frame: this.#frames,
			layerId: live.id,
			preAnalysis: pre,
			playhead,
			playing: this.#analyzer.playing,
			bpm,
			signal: (ref) => this.#analyzer.getSignal(ref),
			waveformSnapshot: (options) => this.#analyzer.waveformSnapshot(options),
			waveformRaw: (options) => this.#analyzer.waveformRaw(options),
			waveformWindow: (options) =>
				this.#analyzer.waveformWindow({
					...options,
					preAnalysis: options?.preAnalysis !== undefined ? options.preAnalysis : pre
				})
		};

		live.instance.update(layerFrame);
		return { live, frame: layerFrame };
	}

	/**
	 * Lazily allocate and cache the layer's effect render target and composite material the first time any effect
	 * (blur/hue/brightness/saturation) is active. The runtime is retained for reuse while the layer lives, even while
	 * effects are inactive, and released only by {@link #disposeEffect} on layer removal or scene disposal.
	 */
	#ensureEffect(live: LiveLayer): EffectRuntime | null {
		if (live.effectRuntime) return live.effectRuntime;
		const material = new THREE.ShaderMaterial({
			vertexShader: /* glsl */ `
				varying vec2 vUv;
				void main() {
					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
				}
			`,
			fragmentShader: EFFECT_FRAGMENT,
			uniforms: {
				uDiffuse: { value: null },
				uTexel: { value: new THREE.Vector2(1 / 2, 1 / 2) },
				uBlur: { value: 0 },
				uHue: { value: 0 },
				uBrightness: { value: 0 },
				uSaturation: { value: 1 },
				uOpacity: { value: 1 }
			},
			transparent: true,
			depthTest: false,
			depthWrite: false,
			toneMapped: false
		});
		const target = new THREE.WebGLRenderTarget(2, 2, {
			minFilter: THREE.LinearFilter,
			magFilter: THREE.LinearFilter,
			format: THREE.RGBAFormat,
			type: THREE.UnsignedByteType,
			depthBuffer: false,
			stencilBuffer: false
		});
		const mesh = new THREE.Mesh(this.#compositeGeometry, material);
		mesh.frustumCulled = false;
		const drawing = this.#renderer.getDrawingBufferSize(new THREE.Vector2());
		live.effectRuntime = {
			target,
			width: Math.max(2, Math.round(drawing.x)),
			height: Math.max(2, Math.round(drawing.y)),
			material,
			mesh
		};
		live.effectRuntime.target.setSize(live.effectRuntime.width, live.effectRuntime.height);
		return live.effectRuntime;
	}

	/**
	 * Release the layer's cached effect runtime: detach its composite mesh, dispose the render target and material,
	 * and clear the cache. Called on layer removal and scene disposal, not when effects merely deactivate.
	 */
	#disposeEffect(live: LiveLayer): void {
		const runtime = live.effectRuntime;
		if (!runtime) return;
		if (runtime.mesh.parent) runtime.mesh.parent.remove(runtime.mesh);
		runtime.target.dispose();
		runtime.material.dispose();
		live.effectRuntime = null;
	}

	#syncModifiers(event: {
		shiftKey?: boolean;
		ctrlKey?: boolean;
		altKey?: boolean;
		metaKey?: boolean;
	}): void {
		this.#modifiers = {
			shiftKey: Boolean(event.shiftKey),
			ctrlKey: Boolean(event.ctrlKey),
			altKey: Boolean(event.altKey),
			metaKey: Boolean(event.metaKey)
		};
	}

	#hitRegionForLive(live: LiveLayer, hit: LayerHit, point: LayerPoint): HitRegion {
		if (live.outline?.resizeCursor !== true) return 'body';
		return classifyHitRegion(hit.corners, point);
	}

	#resizeCursorAt(point: LayerPoint | null): string | null {
		if (!point || !this.#pointerOver) return null;
		const hit = this.hitTestAll(point.x, point.y)[0];
		if (!hit) return null;
		const live = this.#layers.get(hit.id);
		if (!live || live.outline?.resizeCursor !== true) return null;
		const region = classifyHitRegion(hit.corners, point);
		if (region === 'body') return null;
		return hitRegionCursor(region, hit.corners);
	}

	#capturePointer(pointerId: number): void {
		try {
			const canvas = this.#canvas as HTMLCanvasElement & {
				setPointerCapture?: (id: number) => void;
			};
			if (typeof canvas.setPointerCapture === 'function') {
				canvas.setPointerCapture(pointerId);
			}
		} catch {
			// Pointer capture is best-effort (synthetic events and detached canvases may reject it).
		}
	}

	#releasePointer(pointerId: number): void {
		try {
			const canvas = this.#canvas as HTMLCanvasElement & {
				releasePointerCapture?: (id: number) => void;
			};
			if (typeof canvas.releasePointerCapture === 'function') {
				canvas.releasePointerCapture(pointerId);
			}
		} catch {
			// Pointer capture may already be released (for example after pointercancel).
		}
	}

	#makeInteractionEvent(
		gesture: InteractionGesture,
		phase: LayerInteractionPhase,
		x: number,
		y: number,
		box: ProposedBox
	): LayerInteractionEvent {
		return {
			kind: gesture.kind,
			phase,
			layerId: gesture.layerId,
			region: gesture.region,
			pointerId: gesture.pointerId,
			pointerType: gesture.pointerType,
			x,
			y,
			hit: gesture.hit,
			start: { ...gesture.startBox },
			box: { ...box },
			guides: gesture.guides.map((guide) => ({ ...guide })),
			locked: gesture.locked
		};
	}

	#emitInteraction(kind: LayerInteractionKind, event: LayerInteractionEvent): void {
		const listeners = kind === 'move' ? this.#moveListeners : this.#resizeListeners;
		for (const listener of [...listeners]) listener(event);
	}

	#proposeInteraction(gesture: InteractionGesture, x: number, y: number): SnapProposalResult {
		const geometry: ProposalGeometry = {
			...gesture.geometry,
			scene: { width: this.#width, height: this.#height },
			locked: gesture.locked
		};
		const from = gesture.pointerStart;
		const to = { x, y };
		if (gesture.kind === 'move') {
			return proposeMoveWithGuides({
				box: gesture.startBox,
				geometry,
				from,
				to,
				locked: gesture.locked
			});
		}
		return proposeResizeWithGuides({
			box: gesture.startBox,
			geometry,
			region: gesture.region,
			from,
			to,
			locked: gesture.locked
		});
	}

	#cancelInteraction(): void {
		const gesture = this.#interaction;
		if (!gesture) return;
		this.#interaction = null;
		if (gesture.started) {
			this.#emitInteraction(
				gesture.kind,
				this.#makeInteractionEvent(
					gesture,
					'cancel',
					gesture.lastX,
					gesture.lastY,
					gesture.box
				)
			);
			this.#releasePointer(gesture.pointerId);
		}
		this.#updateView3DChrome();
	}

	#updateView3DChrome(): void {
		const style = this.#canvas.style as CSSStyleDeclaration | undefined;
		if (!style) return;
		const view = this.#view3D;
		let cursor: string;
		if (this.#dragState) {
			cursor = 'grabbing';
		} else {
			const rotateActive = view.enabled && view.rotate;
			const hoverGrab =
				rotateActive &&
				(view.rotateButton.includes('left') ||
					(this.#pointerOver &&
						rotateModifiersActive(view.rotateButton, this.#modifiers)));
			if (hoverGrab) {
				cursor = 'grab';
			} else {
				const resizeCursor = this.#resizeCursorAt(this.#cursorPoint);
				if (resizeCursor) {
					cursor = resizeCursor;
				} else if (!view.enabled) {
					cursor = 'default';
				} else if (view.zoomControl) {
					cursor = 'zoom-in';
				} else {
					cursor = 'default';
				}
			}
		}
		if (style.cursor !== cursor) style.cursor = cursor;
		const touchAction = view.enabled && (view.rotate || view.zoomControl) ? 'none' : '';
		if (style.touchAction !== touchAction) style.touchAction = touchAction;
	}

	#pointerCoords(event: PointerEvent): { x: number; y: number } {
		const clientX =
			typeof event.clientX === 'number' && Number.isFinite(event.clientX) ? event.clientX : 0;
		const clientY =
			typeof event.clientY === 'number' && Number.isFinite(event.clientY) ? event.clientY : 0;
		let rect: DOMRect | null = null;
		try {
			if (typeof this.#canvas.getBoundingClientRect === 'function') {
				rect = this.#canvas.getBoundingClientRect();
			}
		} catch {
			rect = null;
		}
		if (rect && rect.width > 0 && rect.height > 0) {
			return {
				x: (clientX - rect.left) * (this.#width / rect.width),
				y: (clientY - rect.top) * (this.#height / rect.height)
			};
		}
		const fallback = event as PointerEvent & { offsetX?: number; offsetY?: number };
		return {
			x:
				typeof fallback.offsetX === 'number' && Number.isFinite(fallback.offsetX)
					? fallback.offsetX
					: clientX,
			y:
				typeof fallback.offsetY === 'number' && Number.isFinite(fallback.offsetY)
					? fallback.offsetY
					: clientY
		};
	}

	#makePointerEvent(
		type: LayerPointerEventType,
		event: PointerEvent,
		hits: LayerHit[],
		x: number,
		y: number
	): LayerPointerEvent {
		const clientX =
			typeof event.clientX === 'number' && Number.isFinite(event.clientX) ? event.clientX : 0;
		const clientY =
			typeof event.clientY === 'number' && Number.isFinite(event.clientY) ? event.clientY : 0;
		return {
			type,
			layer: hits[0] ?? null,
			hits,
			x,
			y,
			clientX,
			clientY,
			pointerId:
				typeof event.pointerId === 'number' && Number.isFinite(event.pointerId)
					? event.pointerId
					: 0,
			pointerType: typeof event.pointerType === 'string' ? event.pointerType : '',
			button:
				typeof event.button === 'number' && Number.isFinite(event.button)
					? event.button
					: 0,
			buttons:
				typeof event.buttons === 'number' && Number.isFinite(event.buttons)
					? event.buttons
					: 0,
			shiftKey: Boolean(event.shiftKey),
			ctrlKey: Boolean(event.ctrlKey),
			altKey: Boolean(event.altKey),
			metaKey: Boolean(event.metaKey),
			originalEvent: event
		};
	}

	#emitPointer(event: LayerPointerEvent): void {
		for (const listener of [...this.#pointerListeners]) listener(event);
	}

	#updateHover(event: PointerEvent, hits: LayerHit[], x: number, y: number): void {
		const nextId = hits[0]?.id ?? null;
		if (nextId === this.#hoveredLayerId) return;
		const previousId = this.#hoveredLayerId;
		this.#hoveredLayerId = nextId;
		if (previousId !== null) {
			this.#emitPointer(this.#makePointerEvent('pointerleave', event, hits, x, y));
		}
		if (nextId !== null) {
			this.#emitPointer(this.#makePointerEvent('pointerenter', event, hits, x, y));
		}
	}

	#handlePointerDown = (event: PointerEvent): void => {
		if (this.#disposed) return;
		this.#syncModifiers(event);
		const { x, y } = this.#pointerCoords(event);
		this.#pointerOver = true;
		this.#cursorPoint = { x, y };
		const hits = this.hitTestAll(x, y);
		this.#emitPointer(this.#makePointerEvent('pointerdown', event, hits, x, y));
		const pointerId =
			typeof event.pointerId === 'number' && Number.isFinite(event.pointerId)
				? event.pointerId
				: 0;
		if (this.#interaction && this.#interaction.pointerId !== pointerId) {
			this.#updateView3DChrome();
			return;
		}
		if (this.#dragState && this.#dragState.pointerId !== pointerId) {
			this.#updateView3DChrome();
			return;
		}
		const view = this.#view3D;
		const pointerType = typeof event.pointerType === 'string' ? event.pointerType : '';
		const button =
			typeof event.button === 'number' && Number.isFinite(event.button) ? event.button : 0;
		const cameraPress =
			view.enabled &&
			view.rotate &&
			!this.#dragState &&
			!this.#interaction &&
			pointerType === 'mouse' &&
			view3DMatchesRotateButton(view.rotateButton, {
				button,
				shiftKey: Boolean(event.shiftKey),
				ctrlKey: Boolean(event.ctrlKey),
				altKey: Boolean(event.altKey)
			});
		if (cameraPress) {
			this.#dragState = {
				pointerId,
				lastClientX: event.clientX,
				lastClientY: event.clientY
			};
			this.#capturePointer(pointerId);
			if (typeof event.preventDefault === 'function') event.preventDefault();
			this.#updateView3DChrome();
			return;
		}
		if (!this.#interaction && !this.#dragState && button === 0) {
			const hit = hits[0];
			if (hit) {
				const live = this.#layers.get(hit.id);
				if (live && live.visible) {
					const locked = live.lockedDimensions;
					const region = this.#hitRegionForLive(live, hit, { x, y });
					const kind: LayerInteractionKind | null =
						region !== 'body' && this.#resizeListeners.size > 0
							? 'resize'
							: this.#moveListeners.size > 0
								? 'move'
								: null;
					if (kind) {
						const startBox = boxFromTransform(live.transform, locked);
						this.#interaction = {
							kind,
							pointerId,
							pointerType,
							layerId: live.id,
							region,
							startBox,
							box: startBox,
							guides: [],
							hit,
							pointerStart: { x, y },
							geometry: {
								corners: hit.corners,
								width: hit.width,
								height: hit.height,
								rotation: live.resolvedTransform.rotation,
								scene: { width: this.#width, height: this.#height },
								locked
							},
							locked,
							started: false,
							lastX: x,
							lastY: y
						};
					}
				}
			}
		}
		this.#updateView3DChrome();
	};

	#handlePointerMove = (event: PointerEvent): void => {
		if (this.#disposed) return;
		this.#syncModifiers(event);
		const { x, y } = this.#pointerCoords(event);
		this.#pointerOver = true;
		this.#cursorPoint = { x, y };
		const hits = this.hitTestAll(x, y);
		this.#updateHover(event, hits, x, y);
		this.#emitPointer(this.#makePointerEvent('pointermove', event, hits, x, y));
		const drag = this.#dragState;
		if (drag && event.pointerId === drag.pointerId) {
			const dx = event.clientX - drag.lastClientX;
			const dy = event.clientY - drag.lastClientY;
			drag.lastClientX = event.clientX;
			drag.lastClientY = event.clientY;
			if (typeof event.preventDefault === 'function') event.preventDefault();
			if (Number.isFinite(dx) && Number.isFinite(dy)) {
				this.rotateView(dx * 0.3, dy * 0.3);
			}
		}
		const gesture = this.#interaction;
		if (gesture && event.pointerId === gesture.pointerId) {
			gesture.lastX = x;
			gesture.lastY = y;
			if (!gesture.started) {
				const travelled = Math.hypot(
					x - gesture.pointerStart.x,
					y - gesture.pointerStart.y
				);
				if (travelled > LAYER_INTERACTION_SLOP) {
					gesture.started = true;
					const proposal = this.#proposeInteraction(gesture, x, y);
					gesture.box = proposal.box;
					gesture.guides = proposal.guides;
					this.#capturePointer(gesture.pointerId);
					this.#emitInteraction(
						gesture.kind,
						this.#makeInteractionEvent(gesture, 'start', x, y, proposal.box)
					);
				}
			} else {
				const proposal = this.#proposeInteraction(gesture, x, y);
				gesture.box = proposal.box;
				gesture.guides = proposal.guides;
				this.#emitInteraction(
					gesture.kind,
					this.#makeInteractionEvent(gesture, 'change', x, y, proposal.box)
				);
			}
		}
		this.#updateView3DChrome();
	};

	#finishPointer(event: PointerEvent, type: 'pointerup', phase: 'end' | 'cancel'): void {
		if (this.#disposed) return;
		this.#syncModifiers(event);
		const { x, y } = this.#pointerCoords(event);
		this.#cursorPoint = { x, y };
		const hits = this.hitTestAll(x, y);
		this.#emitPointer(this.#makePointerEvent(type, event, hits, x, y));
		if (this.#dragState && event.pointerId === this.#dragState.pointerId) {
			this.#endDrag();
		}
		const gesture = this.#interaction;
		if (gesture && event.pointerId === gesture.pointerId) {
			gesture.lastX = x;
			gesture.lastY = y;
			if (gesture.started) {
				const proposal = this.#proposeInteraction(gesture, x, y);
				gesture.box = proposal.box;
				gesture.guides = proposal.guides;
			}
			const box = gesture.box;
			const started = gesture.started;
			this.#interaction = null;
			if (started) {
				this.#emitInteraction(
					gesture.kind,
					this.#makeInteractionEvent(gesture, phase, x, y, box)
				);
				this.#releasePointer(gesture.pointerId);
			}
			this.#updateView3DChrome();
		}
	}

	#handlePointerUp = (event: PointerEvent): void => {
		this.#finishPointer(event, 'pointerup', 'end');
	};

	#handlePointerCancel = (event: PointerEvent): void => {
		this.#finishPointer(event, 'pointerup', 'cancel');
	};

	#handleLostPointerCapture = (event: PointerEvent): void => {
		if (this.#disposed) return;
		const pointerId =
			typeof event.pointerId === 'number' && Number.isFinite(event.pointerId)
				? event.pointerId
				: 0;
		const gesture = this.#interaction;
		if (!gesture || !gesture.started || gesture.pointerId !== pointerId) return;
		this.#interaction = null;
		this.#emitInteraction(
			gesture.kind,
			this.#makeInteractionEvent(gesture, 'cancel', gesture.lastX, gesture.lastY, gesture.box)
		);
		this.#releasePointer(gesture.pointerId);
		this.#updateView3DChrome();
	};

	#handleKeyDown = (event: KeyboardEvent): void => {
		if (this.#disposed) return;
		this.#syncModifiers(event);
		if (event.key === 'Escape' && this.#interaction) {
			this.#cancelInteraction();
			return;
		}
		this.#updateView3DChrome();
	};

	#handleKeyUp = (event: KeyboardEvent): void => {
		if (this.#disposed) return;
		this.#syncModifiers(event);
		this.#updateView3DChrome();
	};

	#handlePointerLeave = (event: PointerEvent): void => {
		if (this.#disposed) return;
		const { x, y } = this.#pointerCoords(event);
		this.#pointerOver = false;
		this.#cursorPoint = null;
		const previous = this.#hoveredLayerId;
		this.#hoveredLayerId = null;
		if (previous !== null) {
			this.#emitPointer(this.#makePointerEvent('pointerleave', event, [], x, y));
		}
		this.#updateView3DChrome();
	};

	#handleWheel = (event: WheelEvent): void => {
		if (this.#disposed) return;
		const view = this.#view3D;
		if (!view.enabled || !view.zoomControl) return;
		if (typeof event.preventDefault === 'function') event.preventDefault();
		const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? this.#height : 1;
		const deltaY =
			typeof event.deltaY === 'number' && Number.isFinite(event.deltaY) ? event.deltaY : 0;
		const factor = Math.exp(-deltaY * unit * 0.0015);
		if (Number.isFinite(factor) && factor > 0) this.zoomView(factor);
	};

	#report(error: unknown, layerId?: string): void {
		if (this.#onError) {
			this.#onError(error, layerId);
			return;
		}
		const live = layerId ? this.#layers.get(layerId) : undefined;
		if (live) {
			if (live.errorLogged) return;
			live.errorLogged = true;
		}
		console.error('[kymo] scene frame error', layerId ?? '', error);
	}

	#handleContextLost = (event: Event): void => {
		event.preventDefault();
		this.#contextLost = true;
	};

	#handleContextRestored = (): void => {
		this.#contextLost = false;
	};

	/**
	 * Stop and tear down the scene permanently: stop frames, disconnect the resize observer, remove canvas context
	 * listeners, remove and dispose every layer and effect target, clear reactions, dispose the composite geometry and
	 * renderer, and call `renderer.forceContextLoss()`. The shared analyzer and canvas are not disposed here. Idempotent;
	 * the scene cannot be restarted afterwards.
	 */
	dispose(): void {
		if (this.#disposed) return;
		this.#disposed = true;
		this.stop();
		this.#resizeObserver?.disconnect();
		this.#resizeObserver = null;
		this.#canvas.removeEventListener('webglcontextlost', this.#handleContextLost);
		this.#canvas.removeEventListener('webglcontextrestored', this.#handleContextRestored);
		this.#canvas.removeEventListener('pointerdown', this.#handlePointerDown);
		this.#canvas.removeEventListener('pointermove', this.#handlePointerMove);
		this.#canvas.removeEventListener('pointerup', this.#handlePointerUp);
		this.#canvas.removeEventListener('pointercancel', this.#handlePointerCancel);
		this.#canvas.removeEventListener('pointerleave', this.#handlePointerLeave);
		this.#canvas.removeEventListener('lostpointercapture', this.#handleLostPointerCapture);
		this.#canvas.removeEventListener('wheel', this.#handleWheel);
		if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
			window.removeEventListener('keydown', this.#handleKeyDown);
			window.removeEventListener('keyup', this.#handleKeyUp);
		}
		this.#cancelInteraction();
		this.#endDrag();
		this.#hoveredLayerId = null;
		this.#pointerOver = false;
		this.#cursorPoint = null;
		this.#pointerListeners.clear();
		this.#moveListeners.clear();
		this.#resizeListeners.clear();
		const style = this.#canvas.style as CSSStyleDeclaration | undefined;
		if (style) {
			style.touchAction = '';
			style.cursor = 'default';
		}
		for (const id of [...this.#layers.keys()]) this.removeLayer(id);
		this.#invalidateOrder();
		if (this.#outlineListeners.size > 0) {
			for (const listener of [...this.#outlineListeners]) listener([]);
		}
		this.#outlineListeners.clear();
		this.#lastOutlineKey = '';
		this.#activeOutlineCount = 0;
		this.#reactions.clear();
		this.#compositeGeometry.dispose();
		this.#renderer.dispose();
		this.#renderer.forceContextLoss();
	}
}

function outlineSnapshotKey(outlines: readonly LayerOutlineGeometry[]): string {
	return outlines
		.map(
			(outline) =>
				`${outline.scope === 'scene' ? 'scene' : 'layer'}:${outline.layerId}:${outline.type}:${outline.centerX.toFixed(3)}:${outline.centerY.toFixed(3)}:${outline.width.toFixed(3)}:${outline.height.toFixed(3)}:${outline.rotation.toFixed(3)}:${outline.corners
					.map((corner) => `${corner.x.toFixed(3)},${corner.y.toFixed(3)}`)
					.join(
						';'
					)}:${outline.style}:${outline.thickness}:${outline.color}:${outline.resizeCursor ? '1' : '0'}`
		)
		.join('|');
}

function sameView3D(a: ResolvedView3D, b: ResolvedView3D): boolean {
	return (
		a.enabled === b.enabled &&
		a.angle.yaw === b.angle.yaw &&
		a.angle.pitch === b.angle.pitch &&
		a.zoom === b.zoom &&
		a.rotate === b.rotate &&
		a.zoomControl === b.zoomControl &&
		rotateButtonListsEqual(a.rotateButton, b.rotateButton)
	);
}

function nowSeconds(): number {
	return typeof performance !== 'undefined' && typeof performance.now === 'function'
		? performance.now() / 1000
		: Date.now() / 1000;
}
