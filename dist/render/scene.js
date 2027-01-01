// The three.js Scene engine: one renderer, one frame loop per scene, shared analyzer data, generic layer transform
// rigs, reactions resolved per layer, lazy per-layer effect targets and strict orderId-ordered compositing.
import * as THREE from 'three';
import { Analyzer } from '../core/analyzer.js';
import { cloneLayerConfig, createSpectrumViewBinding, resolveLayerPaint, resolveLayerParams, resolveLayerView, syncSpectrumView } from '../core/layer.js';
import { refreshResolvedColors } from '../core/paint.js';
import { muteOutlineColor, normalizeOutline, outlineSceneCorners } from '../core/outline.js';
import { applyReactionMode, createReactionSignalState, parseReactionTarget, readNumericPath, resolveReaction, writeNumericPath } from '../core/reactions.js';
import { formatLength, normalizeTransform, parseLength, resolveTransform } from '../core/transform.js';
import { boxFromTransform, classifyHitRegion, hitRegionCursor, proposeMoveWithGuides, proposeResizeWithGuides, LAYER_INTERACTION_SLOP } from '../core/manipulation.js';
import { applyBlendMode, applyMaterialState } from './gfx.js';
import { smoothDrawMs, startFrameTimer } from './frame-timing.js';
import { applyLayerRenderOrder, LAYER_RENDER_ORDER_STRIDE } from './render-order.js';
import { clampHitFraction, clampView3DPitch, clampView3DZoom, normalizeView3DOptions, normalizeView3DYaw, pointInConvexQuad, quadLocalCoordinates, rotateButtonListsEqual, rotateModifiersActive, view3DCameraDirection, view3DMatchesRotateButton } from './view3d.js';
export { LAYER_LOCAL_ORDER_MAX, LAYER_RENDER_ORDER_STRIDE } from './render-order.js';
function finiteCount(value) {
    return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : 0;
}
/**
 * Read the WebGL renderer description from a context: prefers `WEBGL_debug_renderer_info`'s
 * `UNMASKED_RENDERER_WEBGL`, falls back to the masked `RENDERER`/`VENDOR` parameters, and returns `''` when no
 * context/string is available. Never throws.
 */
export function describeRenderer(gl) {
    if (!gl || typeof gl !== 'object')
        return '';
    const context = gl;
    if (typeof context.getExtension !== 'function' || typeof context.getParameter !== 'function') {
        return '';
    }
    try {
        const extension = context.getExtension('WEBGL_debug_renderer_info');
        let renderer;
        let vendor;
        if (extension &&
            typeof extension.UNMASKED_RENDERER_WEBGL === 'number' &&
            Number.isFinite(extension.UNMASKED_RENDERER_WEBGL)) {
            renderer = context.getParameter(extension.UNMASKED_RENDERER_WEBGL);
        }
        if (extension &&
            typeof extension.UNMASKED_VENDOR_WEBGL === 'number' &&
            Number.isFinite(extension.UNMASKED_VENDOR_WEBGL)) {
            vendor = context.getParameter(extension.UNMASKED_VENDOR_WEBGL);
        }
        if (typeof renderer !== 'string' || renderer.trim().length === 0) {
            renderer = context.getParameter(0x1f01);
        }
        if (typeof vendor !== 'string' || vendor.trim().length === 0) {
            vendor = context.getParameter(0x1f00);
        }
        if (typeof renderer === 'string' && renderer.trim().length > 0)
            return renderer.trim();
        if (typeof vendor === 'string' && vendor.trim().length > 0)
            return vendor.trim();
    }
    catch {
        return '';
    }
    return '';
}
/**
 * Build a normalized {@link SceneStats} snapshot from raw engine readings: non-finite counts clamp to `0`, strings
 * pass through, and frame timing fields are copied unchanged so `Scene.getStats()` matches `frameStats`.
 */
export function createSceneStats(input) {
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
function cloneReactionSignal(entry) {
    const cloned = { ...entry };
    if (Array.isArray(entry.range))
        cloned.range = [entry.range[0], entry.range[1]];
    if (Array.isArray(entry.to))
        cloned.to = [entry.to[0], entry.to[1]];
    if (Array.isArray(entry.curve))
        cloned.curve = [...entry.curve];
    if (typeof entry.threshold === 'object' && entry.threshold !== null) {
        cloned.threshold = { ...entry.threshold };
    }
    return cloned;
}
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
function finiteOr(value, fallback) {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}
function isValidOrderId(value) {
    return typeof value === 'number' && Number.isFinite(value);
}
function invalidOrderIdError(value, layerId) {
    const shown = typeof value === 'string'
        ? JSON.stringify(value)
        : typeof value === 'number'
            ? String(value)
            : typeof value;
    return new Error(`Invalid orderId for layer "${layerId}": expected a finite number, received ${shown}`);
}
/**
 * Normalize per-layer effects from untrusted input: finite/valid fields clamp to their documented ranges with
 * deterministic fallbacks (`blur` `0..100` default `0`, `hue` finite default `0`, `brightness` `-1..1` default `0`,
 * `saturation` `0..2` default `1`).
 */
export function normalizeEffects(input) {
    return {
        blur: Math.min(100, Math.max(0, finiteOr(input?.blur, 0))),
        hue: finiteOr(input?.hue, 0),
        brightness: Math.min(1, Math.max(-1, finiteOr(input?.brightness, 0))),
        saturation: Math.min(2, Math.max(0, finiteOr(input?.saturation, 1)))
    };
}
function effectsActive(effects) {
    return (effects.blur > 0.001 ||
        Math.abs(effects.hue) > 0.001 ||
        Math.abs(effects.brightness) > 0.001 ||
        Math.abs(effects.saturation - 1) > 0.001);
}
function cloneTransform(t, lockedDimensions = false) {
    return normalizeTransform(t, lockedDimensions);
}
/** Apply a numeric reaction to a Length field in the field's stored unit (px stays px, % stays %). */
function applyReactionToLength(length, mapped, mode, fallback) {
    const parsed = parseLength(length) ??
        parseLength(fallback) ?? { value: 0, unit: 'px' };
    const next = applyReactionMode(parsed.value, mapped, mode);
    return formatLength(Number.isFinite(next) ? next : 0, parsed.unit);
}
function clipAlpha(value) {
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
    #canvas;
    #analyzer;
    #registry;
    #renderer;
    #scene = new THREE.Scene();
    #camera = new THREE.OrthographicCamera(0, 1, 1, 0, 0.1, 5000);
    #effectCamera = new THREE.OrthographicCamera(0, 1, 1, 0, 0.1, 5000);
    #effectScene = new THREE.Scene();
    #compositeGeometry = new THREE.PlaneGeometry(1, 1);
    #layers = new Map();
    #reactions = new Map();
    #reactionCounter = 0;
    #layerCounter = 0;
    #registrationSequence = 0;
    #orderedLayersCache = null;
    #width = 1;
    #height = 1;
    #pixelRatio = 1;
    #hasSize = false;
    #hasRendered = false;
    #running = false;
    #disposed = false;
    #contextLost = false;
    #view3D = normalizeView3DOptions(null);
    #pendingFrame = null;
    #resizeObserver = null;
    #lastFrameTime = Number.NaN;
    #frames = 0;
    #averageDrawMs = 0;
    #budgetMs;
    #onError;
    #pixelRatioOption;
    #startedAt = 0;
    #rendererLabel = '';
    #outlineListeners = new Set();
    #lastOutlineKey = '';
    #activeOutlineCount = 0;
    #pointerListeners = new Set();
    #moveListeners = new Set();
    #resizeListeners = new Set();
    #hoveredLayerId = null;
    #interaction = null;
    #modifiers = { shiftKey: false, ctrlKey: false, altKey: false, metaKey: false };
    #pointerOver = false;
    #cursorPoint = null;
    #dragState = null;
    #projectionPoint = new THREE.Vector3();
    /**
     * Create the renderer, camera, resize observer and context-loss listeners, perform an initial resize, and start
     * the animation loop unless `autoStart` is `false`. Throws when `registry` is missing and lets three.js surface
     * WebGL context creation errors.
     */
    constructor(options) {
        this.#canvas = options.canvas;
        this.#analyzer = options.analyzer;
        if (!options.registry) {
            throw new Error('Scene requires an explicit layer registry (use createDefaultRegistry())');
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
                Math.min(2, Math.max(1, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1));
        this.#renderer.setPixelRatio(this.#pixelRatio);
        this.#rendererLabel = describeRenderer(typeof this.#renderer.getContext === 'function' ? this.#renderer.getContext() : null);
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
        if (options.autoStart !== false)
            this.start();
    }
    /** The canvas element this scene renders into. */
    get canvas() {
        return this.#canvas;
    }
    /** The shared analyzer pulled on every rendered frame. */
    get analyzer() {
        return this.#analyzer;
    }
    /** The explicit layer registry this scene resolves layer definitions from. */
    get registry() {
        return this.#registry;
    }
    /** Snapshot of the live 3D view configuration (enabled state, camera angle, zoom and controls). */
    get view3D() {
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
    get frameStats() {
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
    getStats() {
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
    getOutlines() {
        const ordered = this.#orderedLayers();
        let total = 0;
        for (const live of ordered)
            if (live.visible)
                total += 1;
        this.#applyCamera(total);
        const outlines = [];
        const sceneSources = [];
        let visibleIndex = 0;
        for (const live of ordered) {
            if (!live.visible)
                continue;
            const index = visibleIndex;
            visibleIndex += 1;
            if (!live.outline)
                continue;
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
            if (this.#view3D.enabled)
                sceneSources.push({ live, outline: live.outline });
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
    hitTestAll(x, y) {
        if (this.#disposed || !Number.isFinite(x) || !Number.isFinite(y))
            return [];
        const ordered = this.#orderedLayers();
        const visible = [];
        for (const live of ordered) {
            if (live.visible)
                visible.push({ live, index: visible.length });
        }
        const total = visible.length;
        if (total === 0)
            return [];
        this.#applyCamera(total);
        const hits = [];
        const point = { x, y };
        for (let slot = total - 1; slot >= 0; slot -= 1) {
            const entry = visible[slot];
            const live = entry.live;
            const corners = this.#projectLayerCorners(live, entry.index, total);
            if (!pointInConvexQuad(point, corners))
                continue;
            const local = quadLocalCoordinates(point, corners);
            if (!local)
                continue;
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
    hitTest(x, y) {
        return this.hitTestAll(x, y)[0] ?? null;
    }
    /**
     * Subscribe to engine layer pointer events (`pointerdown`, `pointermove`, `pointerup`, `pointerenter`,
     * `pointerleave`) fired for both flat and 3D rendering. Listeners fire on every pointer event including misses
     * (`layer: null`, `hits: []`); `pointercancel` is emitted as `pointerup`; hover transitions emit
     * `pointerleave` before `pointerenter` with the current pointer hit state. Returns an idempotent unsubscribe.
     */
    subscribeLayerPointer(listener) {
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
    subscribeLayerMove(listener) {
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
    subscribeLayerResize(listener) {
        this.#resizeListeners.add(listener);
        return () => {
            this.#resizeListeners.delete(listener);
            if (this.#interaction?.kind === 'resize' && this.#resizeListeners.size === 0) {
                this.#cancelInteraction();
            }
        };
    }
    #projectLayerCorners(live, index, total) {
        const transform = live.resolvedTransform;
        const radians = (transform.rotation * Math.PI) / 180;
        const cos = Math.cos(radians);
        const sin = Math.sin(radians);
        const halfWidth = transform.width / 2;
        const halfHeight = transform.height / 2;
        const local = [
            [-halfWidth, -halfHeight],
            [halfWidth, -halfHeight],
            [halfWidth, halfHeight],
            [-halfWidth, halfHeight]
        ];
        if (!this.#view3D.enabled) {
            return local.map(([dx, dy]) => ({
                x: transform.centerX + dx * cos - dy * sin,
                y: transform.centerY + dx * sin + dy * cos
            }));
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
        });
    }
    /**
     * Subscribe to outline geometry changes. The listener is called immediately with the current snapshot, then after
     * frames/config changes only when the snapshot actually changes (including becoming empty when the last outline is
     * removed or a layer is hidden). Returns an idempotent unsubscribe function. Consumers can skip all overlay DOM
     * and work while the initial snapshot is empty and no listener call updates it.
     */
    subscribeOutlines(listener) {
        this.#outlineListeners.add(listener);
        const initial = this.getOutlines();
        if (this.#outlineListeners.size === 1)
            this.#lastOutlineKey = outlineSnapshotKey(initial);
        listener(initial);
        return () => {
            this.#outlineListeners.delete(listener);
            if (this.#outlineListeners.size === 0)
                this.#lastOutlineKey = '';
        };
    }
    #refreshOutlineCount() {
        let count = 0;
        for (const live of this.#orderedLayers()) {
            if (live.visible && live.outline)
                count += 1;
        }
        this.#activeOutlineCount = count;
    }
    #emitOutlines(force = false) {
        if (this.#outlineListeners.size === 0)
            return;
        const outlines = this.getOutlines();
        const key = outlineSnapshotKey(outlines);
        if (!force && key === this.#lastOutlineKey)
            return;
        this.#lastOutlineKey = key;
        for (const listener of [...this.#outlineListeners])
            listener(outlines);
    }
    /** Live layer ids in ascending effective `orderId` order (ties by registration sequence), including hidden layers. */
    get layerIds() {
        return this.#orderedLayers().map((live) => live.id);
    }
    #orderedLayers() {
        if (!this.#orderedLayersCache) {
            this.#orderedLayersCache = [...this.#layers.values()].sort((a, b) => a.orderId - b.orderId || a.registrationSequence - b.registrationSequence);
        }
        return this.#orderedLayersCache;
    }
    #invalidateOrder() {
        this.#orderedLayersCache = null;
    }
    /** Whether the internal animation loop is currently scheduled/running. */
    get isRunning() {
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
    resize() {
        if (this.#disposed)
            return;
        // Fresh detached canvases in tests keep their supplied width/height attributes as the fallback size.
        const width = Math.max(1, this.#canvas.clientWidth || this.#canvas.width || 300);
        const height = Math.max(1, this.#canvas.clientHeight || this.#canvas.height || 150);
        const ratio = this.#pixelRatioOption ??
            Math.min(2, Math.max(1, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1));
        const sizeChanged = !this.#hasSize || width !== this.#width || height !== this.#height;
        const ratioChanged = ratio !== this.#pixelRatio;
        if (!sizeChanged && !ratioChanged)
            return;
        this.#hasSize = true;
        this.#pixelRatio = ratio;
        this.#width = width;
        this.#height = height;
        if (ratioChanged)
            this.#renderer.setPixelRatio(ratio);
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
    #redrawIfRendered() {
        if (!this.#hasRendered || this.#disposed || this.#contextLost)
            return;
        try {
            this.frame(this.#lastFrameTime);
        }
        catch (error) {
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
    setView3D(input) {
        if (this.#disposed)
            return;
        const next = normalizeView3DOptions(input);
        if (sameView3D(this.#view3D, next))
            return;
        const previousButtons = this.#view3D.rotateButton;
        this.#view3D = next;
        if (this.#dragState &&
            (!next.enabled ||
                !next.rotate ||
                !rotateButtonListsEqual(next.rotateButton, previousButtons))) {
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
    rotateView(deltaYaw, deltaPitch) {
        if (this.#disposed)
            return;
        if (!Number.isFinite(deltaYaw) || !Number.isFinite(deltaPitch))
            return;
        const yaw = normalizeView3DYaw(this.#view3D.angle.yaw + deltaYaw);
        const pitch = clampView3DPitch(this.#view3D.angle.pitch + deltaPitch);
        if (yaw === this.#view3D.angle.yaw && pitch === this.#view3D.angle.pitch)
            return;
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
    zoomView(factor) {
        if (this.#disposed)
            return;
        if (!Number.isFinite(factor) || factor <= 0)
            return;
        const zoom = clampView3DZoom(this.#view3D.zoom * factor);
        if (zoom === this.#view3D.zoom)
            return;
        this.#view3D = { ...this.#view3D, zoom };
        this.#applyCamera(this.#visibleLayerCount());
        this.#emitOutlines();
        this.#redrawIfRendered();
    }
    #endDrag() {
        const drag = this.#dragState;
        if (!drag)
            return;
        this.#dragState = null;
        try {
            const canvas = this.#canvas;
            if (typeof canvas.releasePointerCapture === 'function') {
                canvas.releasePointerCapture(drag.pointerId);
            }
        }
        catch {
            // Pointer capture may already be released (for example after pointercancel).
        }
        this.#updateView3DChrome();
    }
    /**
     * Start the single `requestAnimationFrame` loop. No-op when already running or disposed. Resets the scene time
     * origin and frame delta timer so `frame.time` restarts from zero.
     */
    start() {
        if (this.#running || this.#disposed)
            return;
        this.#running = true;
        this.#startedAt = nowSeconds();
        this.#lastFrameTime = this.#startedAt;
        this.#pendingFrame = requestAnimationFrame(this.#tick);
    }
    /**
     * Stop scheduling frames and cancel any pending animation frame. The last frame's time is kept, so restarting
     * via {@link start} resets scene time; layers, GPU resources and the analyzer are left intact.
     */
    stop() {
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
    addLayer(config) {
        if (this.#disposed)
            throw new Error('Scene is disposed');
        const definition = this.#registry.get(config.type);
        if (!definition)
            throw new Error(`Unknown layer type "${config.type}"`);
        let id = config.id ?? `${config.type}-${this.#layerCounter + 1}`;
        while (this.#layers.has(id)) {
            this.#layerCounter += 1;
            id = `${config.type}-${this.#layerCounter + 1}`;
        }
        this.#layerCounter += 1;
        const registrationSequence = this.#registrationSequence;
        this.#registrationSequence += 1;
        const requestedOrderId = config.orderId;
        let orderId = registrationSequence;
        let orderErrorLogged = false;
        if (requestedOrderId !== undefined) {
            if (isValidOrderId(requestedOrderId)) {
                orderId = requestedOrderId;
            }
            else {
                orderErrorLogged = true;
                this.#report(invalidOrderIdError(requestedOrderId, id), id);
            }
        }
        const lockedDimensions = definition.lockedDimensions === true;
        const liveConfig = { ...config, id, type: config.type, orderId };
        delete liveConfig.role;
        const context = {
            canvas: this.#canvas,
            renderer: this.#renderer,
            scene: this.#scene,
            width: this.#width,
            height: this.#height,
            onError: (error) => this.#report(error, id)
        };
        const instance = definition.create(context);
        const object = instance.object;
        if (!object || typeof object.traverse !== 'function') {
            try {
                instance.dispose();
            }
            catch {
                // ignore
            }
            throw new Error(`Layer "${config.type}" create() must return a three.js Object3D as object`);
        }
        const rig = new THREE.Group();
        rig.add(object);
        this.#scene.add(rig);
        const rawParams = resolveLayerParams(definition, liveConfig.params);
        const rawPaint = resolveLayerPaint(definition.paint, liveConfig.paint);
        const rawView = resolveLayerView(definition.view, liveConfig.view);
        const spectrum = createSpectrumViewBinding();
        syncSpectrumView(spectrum, this.#analyzer, definition.data, rawView);
        const live = {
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
            resolvedTransform: resolveTransform(liveConfig.transform, {
                width: this.#width,
                height: this.#height
            }, { lockedDimensions }),
            resolvedEffects: normalizeEffects(liveConfig.effects),
            effectRuntime: null,
            effectActive: false
        };
        this.#layers.set(id, live);
        this.#invalidateOrder();
        this.#refreshLayerRenderState();
        this.#refreshOutlineCount();
        if (live.outline)
            this.#emitOutlines();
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
    removeLayer(id) {
        const live = this.#layers.get(id);
        if (!live)
            return;
        if (this.#interaction?.layerId === id)
            this.#cancelInteraction();
        for (const [reactionId, reaction] of [...this.#reactions.entries()]) {
            if (reaction.layerId === id)
                this.#reactions.delete(reactionId);
        }
        try {
            live.instance.dispose();
        }
        catch (error) {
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
        if (live.outline)
            this.#emitOutlines();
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
    addReaction(layerId, reaction) {
        const live = this.#layers.get(layerId);
        if (!live)
            throw new Error(`Unknown layer "${layerId}"`);
        const id = reaction.id ?? `reaction-${this.#reactionCounter + 1}`;
        this.#reactionCounter += 1;
        const signals = reaction.signals.map((entry) => cloneReactionSignal(entry));
        const snapshot = {
            ...reaction,
            id,
            layer: layerId,
            signals
        };
        const liveReaction = {
            id,
            layerId,
            reaction: snapshot,
            target: parseReactionTarget(snapshot.target),
            states: signals.map(() => createReactionSignalState()),
            rawValues: new Float64Array(signals.length)
        };
        this.#reactions.set(id, liveReaction);
        return () => {
            if (this.#reactions.get(id) === liveReaction)
                this.#reactions.delete(id);
        };
    }
    /** Remove a reaction by id; no-op when the id is unknown. */
    removeReaction(id) {
        this.#reactions.delete(id);
    }
    #makeHandle(live) {
        return {
            id: live.id,
            type: live.type,
            setConfig: (patch) => {
                this.#configure(live, patch);
            },
            addReaction: (reaction) => {
                return this.addReaction(live.id, { ...reaction, layer: live.id });
            },
            removeReaction: (id) => {
                this.removeReaction(id);
            },
            remove: () => {
                this.removeLayer(live.id);
            }
        };
    }
    #configure(live, patch) {
        if (patch.orderId !== undefined) {
            const requested = patch.orderId;
            if (isValidOrderId(requested)) {
                if (requested !== live.orderId) {
                    live.orderId = requested;
                    live.config.orderId = requested;
                    this.#invalidateOrder();
                    this.#refreshLayerRenderState();
                    this.#emitOutlines();
                    this.#redrawIfRendered();
                }
            }
            else if (!live.orderErrorLogged) {
                live.orderErrorLogged = true;
                this.#report(invalidOrderIdError(requested, live.id), live.id);
            }
        }
        if (patch.params !== undefined) {
            live.config.params = patch.params;
            live.rawParams = resolveLayerParams(live.definition, patch.params);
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
        if (patch.preAnalysis !== undefined)
            live.config.preAnalysis = patch.preAnalysis;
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
                if (reaction.layerId === live.id)
                    this.#reactions.delete(id);
            }
            for (const reaction of patch.reactions)
                this.addReaction(live.id, reaction);
        }
    }
    #tick = () => {
        if (!this.#running || this.#disposed)
            return;
        if (!this.#contextLost) {
            const now = nowSeconds();
            try {
                this.frame(now);
            }
            catch (error) {
                this.#report(error);
            }
        }
        if (this.#running)
            this.#pendingFrame = requestAnimationFrame(this.#tick);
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
    frame(now = nowSeconds()) {
        if (this.#disposed)
            return;
        const stopFrameTimer = startFrameTimer(nowSeconds);
        const dt = Number.isFinite(this.#lastFrameTime)
            ? Math.min(0.25, Math.max(0, now - this.#lastFrameTime))
            : 0;
        this.#lastFrameTime = now;
        const time = now - this.#startedAt;
        this.#analyzer.pull(now);
        const solved = [];
        for (const live of this.#orderedLayers()) {
            if (!live.visible)
                continue;
            let solvedLayer = null;
            try {
                solvedLayer = this.#solveLayer(live, time, dt);
            }
            catch (error) {
                this.#report(error, live.id);
            }
            if (solvedLayer)
                solved.push(solvedLayer);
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
            rig.scale.set(transform.width * (transform.mirrorX ? -1 : 1), transform.height * (transform.mirrorY ? -1 : 1), 1);
            rig.rotation.z = (-transform.rotation * Math.PI) / 180;
            const baseOrder = this.#applyRenderOrder(live, index);
            const effectActive = effectsActive(live.resolvedEffects);
            live.effectActive = effectActive;
            applyMaterialState(rig, effectActive ? 1 : transform.opacity, effectActive ? 'normal' : transform.blend);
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
                    if (rig.parent !== this.#effectScene)
                        this.#effectScene.add(rig);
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
                    material.uniforms.uTexel.value.set(1 / tw, 1 / th);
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
                    if (runtime.mesh.parent !== this.#scene)
                        this.#scene.add(runtime.mesh);
                }
            }
            else if (live.effectRuntime?.mesh.parent === this.#scene) {
                this.#scene.remove(live.effectRuntime.mesh);
            }
            if (!effectActive && rig.parent !== this.#scene)
                this.#scene.add(rig);
        }
        // Hide composites/rigs that are not active this frame after all layers rendered to their targets.
        for (const live of this.#orderedLayers()) {
            if (!live.visible) {
                live.rig.visible = false;
                if (live.effectRuntime?.mesh.parent === this.#scene)
                    this.#scene.remove(live.effectRuntime.mesh);
            }
            else if (live.effectActive) {
                live.rig.visible = false;
            }
            else {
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
        if (this.#activeOutlineCount > 0 || this.#lastOutlineKey.length > 0)
            this.#emitOutlines();
        this.#frames += 1;
        const drawMs = stopFrameTimer();
        this.#averageDrawMs = smoothDrawMs(this.#averageDrawMs, drawMs);
    }
    #visibleLayerCount() {
        let count = 0;
        for (const live of this.#orderedLayers()) {
            if (live.visible)
                count += 1;
        }
        return count;
    }
    #layerDepthSpacing(count) {
        const minDim = Math.max(1, Math.min(this.#width, this.#height));
        const base = minDim * 0.24;
        const maxDepth = minDim * 1.1;
        return Math.min(base, maxDepth / Math.max(1, count - 1));
    }
    #layerDepthZ(index, count) {
        if (!this.#view3D.enabled || count <= 1)
            return 0;
        const spacing = this.#layerDepthSpacing(count);
        return (index - (count - 1) / 2) * spacing;
    }
    #applyRenderOrder(live, index) {
        const base = (index + 1) * LAYER_RENDER_ORDER_STRIDE;
        applyLayerRenderOrder(live.rig, base);
        if (live.effectRuntime)
            live.effectRuntime.mesh.renderOrder = base;
        return base;
    }
    #refreshLayerRenderState() {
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
    #applyCamera(count) {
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
        const direction = new THREE.Vector3(cameraDirection.x, cameraDirection.y, cameraDirection.z).normalize();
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
    #solveLayer(live, time, dt) {
        const locked = live.lockedDimensions;
        const baseTransform = normalizeTransform(live.transform, locked);
        const baseMirror = typeof baseTransform.mirror === 'boolean'
            ? { x: baseTransform.mirror, y: baseTransform.mirror }
            : { x: Boolean(baseTransform.mirror?.x), y: Boolean(baseTransform.mirror?.y) };
        const transformState = {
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
            if (reaction.layerId !== live.id)
                continue;
            const snapshot = reaction.reaction;
            const signals = snapshot.signals;
            if (signals.length === 0)
                continue;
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
                        }
                        else {
                            transformState.scaleY = applyReactionMode(transformState.scaleY, mapped, mode);
                        }
                        break;
                    }
                    case 'scale.x':
                        if (!locked) {
                            transformState.scaleX = applyReactionMode(transformState.scaleX, mapped, mode);
                        }
                        break;
                    case 'scale.y':
                        if (!locked) {
                            transformState.scaleY = applyReactionMode(transformState.scaleY, mapped, mode);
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
                            transformState.width = applyReactionToLength(transformState.width, mapped, mode, '100%');
                        }
                        break;
                    case 'height':
                        if (!locked) {
                            transformState.height = applyReactionToLength(transformState.height, mapped, mode, '100%');
                        }
                        break;
                    case 'size':
                        if (locked) {
                            transformState.size = applyReactionToLength(transformState.size, mapped, mode, '100%');
                        }
                        break;
                    case 'rotation':
                        transformState.rotation = applyReactionMode(transformState.rotation, mapped, mode);
                        break;
                    case 'opacity':
                        transformState.opacity = clipAlpha(applyReactionMode(transformState.opacity, mapped, mode));
                        break;
                    default:
                        break;
                }
            }
            else if (target.kind === 'effects') {
                if (target.property === 'blur') {
                    effectsState.blur = Math.min(100, Math.max(0, applyReactionMode(effectsState.blur, mapped, mode)));
                }
                else if (target.property === 'hue') {
                    effectsState.hue = applyReactionMode(effectsState.hue, mapped, mode);
                }
                else if (target.property === 'brightness') {
                    effectsState.brightness = applyReactionMode(effectsState.brightness, mapped, mode);
                }
                else if (target.property === 'saturation') {
                    effectsState.saturation = applyReactionMode(effectsState.saturation, mapped, mode);
                }
            }
            else if (target.kind === 'paint') {
                const base = readNumericPath(paintState, target.property) ?? 0;
                const next = applyReactionMode(base, mapped, mode);
                if (writeNumericPath(paintState, target.property, next))
                    paintTouched = true;
            }
            else if (target.kind === 'param') {
                const base = readNumericPath(paramsState, target.property) ?? 0;
                const next = applyReactionMode(base, mapped, mode);
                writeNumericPath(paramsState, target.property, next);
            }
        }
        if (paintTouched)
            refreshResolvedColors(paintState);
        const transformInput = locked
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
        const resolved = resolveTransform(transformInput, {
            width: this.#width,
            height: this.#height
        }, {
            lockedDimensions: locked,
            scaleX: transformState.scaleX,
            scaleY: transformState.scaleY
        });
        const resolvedEffects = normalizeEffects(effectsState);
        const effectActive = effectsActive(resolvedEffects);
        live.resolvedTransform = resolved;
        live.resolvedEffects = resolvedEffects;
        const pre = live.config.preAnalysis !== undefined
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
        const layerFrame = {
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
            waveformWindow: (options) => this.#analyzer.waveformWindow({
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
    #ensureEffect(live) {
        if (live.effectRuntime)
            return live.effectRuntime;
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
    #disposeEffect(live) {
        const runtime = live.effectRuntime;
        if (!runtime)
            return;
        if (runtime.mesh.parent)
            runtime.mesh.parent.remove(runtime.mesh);
        runtime.target.dispose();
        runtime.material.dispose();
        live.effectRuntime = null;
    }
    #syncModifiers(event) {
        this.#modifiers = {
            shiftKey: Boolean(event.shiftKey),
            ctrlKey: Boolean(event.ctrlKey),
            altKey: Boolean(event.altKey),
            metaKey: Boolean(event.metaKey)
        };
    }
    #hitRegionForLive(live, hit, point) {
        if (live.outline?.resizeCursor !== true)
            return 'body';
        return classifyHitRegion(hit.corners, point);
    }
    #resizeCursorAt(point) {
        if (!point || !this.#pointerOver)
            return null;
        const hit = this.hitTestAll(point.x, point.y)[0];
        if (!hit)
            return null;
        const live = this.#layers.get(hit.id);
        if (!live || live.outline?.resizeCursor !== true)
            return null;
        const region = classifyHitRegion(hit.corners, point);
        if (region === 'body')
            return null;
        return hitRegionCursor(region, hit.corners);
    }
    #capturePointer(pointerId) {
        try {
            const canvas = this.#canvas;
            if (typeof canvas.setPointerCapture === 'function') {
                canvas.setPointerCapture(pointerId);
            }
        }
        catch {
            // Pointer capture is best-effort (synthetic events and detached canvases may reject it).
        }
    }
    #releasePointer(pointerId) {
        try {
            const canvas = this.#canvas;
            if (typeof canvas.releasePointerCapture === 'function') {
                canvas.releasePointerCapture(pointerId);
            }
        }
        catch {
            // Pointer capture may already be released (for example after pointercancel).
        }
    }
    #makeInteractionEvent(gesture, phase, x, y, box) {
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
    #emitInteraction(kind, event) {
        const listeners = kind === 'move' ? this.#moveListeners : this.#resizeListeners;
        for (const listener of [...listeners])
            listener(event);
    }
    #proposeInteraction(gesture, x, y) {
        const geometry = {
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
    #cancelInteraction() {
        const gesture = this.#interaction;
        if (!gesture)
            return;
        this.#interaction = null;
        if (gesture.started) {
            this.#emitInteraction(gesture.kind, this.#makeInteractionEvent(gesture, 'cancel', gesture.lastX, gesture.lastY, gesture.box));
            this.#releasePointer(gesture.pointerId);
        }
        this.#updateView3DChrome();
    }
    #updateView3DChrome() {
        const style = this.#canvas.style;
        if (!style)
            return;
        const view = this.#view3D;
        let cursor;
        if (this.#dragState) {
            cursor = 'grabbing';
        }
        else {
            const rotateActive = view.enabled && view.rotate;
            const hoverGrab = rotateActive &&
                (view.rotateButton.includes('left') ||
                    (this.#pointerOver &&
                        rotateModifiersActive(view.rotateButton, this.#modifiers)));
            if (hoverGrab) {
                cursor = 'grab';
            }
            else {
                const resizeCursor = this.#resizeCursorAt(this.#cursorPoint);
                if (resizeCursor) {
                    cursor = resizeCursor;
                }
                else if (!view.enabled) {
                    cursor = 'default';
                }
                else if (view.zoomControl) {
                    cursor = 'zoom-in';
                }
                else {
                    cursor = 'default';
                }
            }
        }
        if (style.cursor !== cursor)
            style.cursor = cursor;
        const touchAction = view.enabled && (view.rotate || view.zoomControl) ? 'none' : '';
        if (style.touchAction !== touchAction)
            style.touchAction = touchAction;
    }
    #pointerCoords(event) {
        const clientX = typeof event.clientX === 'number' && Number.isFinite(event.clientX) ? event.clientX : 0;
        const clientY = typeof event.clientY === 'number' && Number.isFinite(event.clientY) ? event.clientY : 0;
        let rect = null;
        try {
            if (typeof this.#canvas.getBoundingClientRect === 'function') {
                rect = this.#canvas.getBoundingClientRect();
            }
        }
        catch {
            rect = null;
        }
        if (rect && rect.width > 0 && rect.height > 0) {
            return {
                x: (clientX - rect.left) * (this.#width / rect.width),
                y: (clientY - rect.top) * (this.#height / rect.height)
            };
        }
        const fallback = event;
        return {
            x: typeof fallback.offsetX === 'number' && Number.isFinite(fallback.offsetX)
                ? fallback.offsetX
                : clientX,
            y: typeof fallback.offsetY === 'number' && Number.isFinite(fallback.offsetY)
                ? fallback.offsetY
                : clientY
        };
    }
    #makePointerEvent(type, event, hits, x, y) {
        const clientX = typeof event.clientX === 'number' && Number.isFinite(event.clientX) ? event.clientX : 0;
        const clientY = typeof event.clientY === 'number' && Number.isFinite(event.clientY) ? event.clientY : 0;
        return {
            type,
            layer: hits[0] ?? null,
            hits,
            x,
            y,
            clientX,
            clientY,
            pointerId: typeof event.pointerId === 'number' && Number.isFinite(event.pointerId)
                ? event.pointerId
                : 0,
            pointerType: typeof event.pointerType === 'string' ? event.pointerType : '',
            button: typeof event.button === 'number' && Number.isFinite(event.button)
                ? event.button
                : 0,
            buttons: typeof event.buttons === 'number' && Number.isFinite(event.buttons)
                ? event.buttons
                : 0,
            shiftKey: Boolean(event.shiftKey),
            ctrlKey: Boolean(event.ctrlKey),
            altKey: Boolean(event.altKey),
            metaKey: Boolean(event.metaKey),
            originalEvent: event
        };
    }
    #emitPointer(event) {
        for (const listener of [...this.#pointerListeners])
            listener(event);
    }
    #updateHover(event, hits, x, y) {
        const nextId = hits[0]?.id ?? null;
        if (nextId === this.#hoveredLayerId)
            return;
        const previousId = this.#hoveredLayerId;
        this.#hoveredLayerId = nextId;
        if (previousId !== null) {
            this.#emitPointer(this.#makePointerEvent('pointerleave', event, hits, x, y));
        }
        if (nextId !== null) {
            this.#emitPointer(this.#makePointerEvent('pointerenter', event, hits, x, y));
        }
    }
    #handlePointerDown = (event) => {
        if (this.#disposed)
            return;
        this.#syncModifiers(event);
        const { x, y } = this.#pointerCoords(event);
        this.#pointerOver = true;
        this.#cursorPoint = { x, y };
        const hits = this.hitTestAll(x, y);
        this.#emitPointer(this.#makePointerEvent('pointerdown', event, hits, x, y));
        const pointerId = typeof event.pointerId === 'number' && Number.isFinite(event.pointerId)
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
        const button = typeof event.button === 'number' && Number.isFinite(event.button) ? event.button : 0;
        const cameraPress = view.enabled &&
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
            if (typeof event.preventDefault === 'function')
                event.preventDefault();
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
                    const kind = region !== 'body' && this.#resizeListeners.size > 0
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
    #handlePointerMove = (event) => {
        if (this.#disposed)
            return;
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
            if (typeof event.preventDefault === 'function')
                event.preventDefault();
            if (Number.isFinite(dx) && Number.isFinite(dy)) {
                this.rotateView(dx * 0.3, dy * 0.3);
            }
        }
        const gesture = this.#interaction;
        if (gesture && event.pointerId === gesture.pointerId) {
            gesture.lastX = x;
            gesture.lastY = y;
            if (!gesture.started) {
                const travelled = Math.hypot(x - gesture.pointerStart.x, y - gesture.pointerStart.y);
                if (travelled > LAYER_INTERACTION_SLOP) {
                    gesture.started = true;
                    const proposal = this.#proposeInteraction(gesture, x, y);
                    gesture.box = proposal.box;
                    gesture.guides = proposal.guides;
                    this.#capturePointer(gesture.pointerId);
                    this.#emitInteraction(gesture.kind, this.#makeInteractionEvent(gesture, 'start', x, y, proposal.box));
                }
            }
            else {
                const proposal = this.#proposeInteraction(gesture, x, y);
                gesture.box = proposal.box;
                gesture.guides = proposal.guides;
                this.#emitInteraction(gesture.kind, this.#makeInteractionEvent(gesture, 'change', x, y, proposal.box));
            }
        }
        this.#updateView3DChrome();
    };
    #finishPointer(event, type, phase) {
        if (this.#disposed)
            return;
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
                this.#emitInteraction(gesture.kind, this.#makeInteractionEvent(gesture, phase, x, y, box));
                this.#releasePointer(gesture.pointerId);
            }
            this.#updateView3DChrome();
        }
    }
    #handlePointerUp = (event) => {
        this.#finishPointer(event, 'pointerup', 'end');
    };
    #handlePointerCancel = (event) => {
        this.#finishPointer(event, 'pointerup', 'cancel');
    };
    #handleLostPointerCapture = (event) => {
        if (this.#disposed)
            return;
        const pointerId = typeof event.pointerId === 'number' && Number.isFinite(event.pointerId)
            ? event.pointerId
            : 0;
        const gesture = this.#interaction;
        if (!gesture || !gesture.started || gesture.pointerId !== pointerId)
            return;
        this.#interaction = null;
        this.#emitInteraction(gesture.kind, this.#makeInteractionEvent(gesture, 'cancel', gesture.lastX, gesture.lastY, gesture.box));
        this.#releasePointer(gesture.pointerId);
        this.#updateView3DChrome();
    };
    #handleKeyDown = (event) => {
        if (this.#disposed)
            return;
        this.#syncModifiers(event);
        if (event.key === 'Escape' && this.#interaction) {
            this.#cancelInteraction();
            return;
        }
        this.#updateView3DChrome();
    };
    #handleKeyUp = (event) => {
        if (this.#disposed)
            return;
        this.#syncModifiers(event);
        this.#updateView3DChrome();
    };
    #handlePointerLeave = (event) => {
        if (this.#disposed)
            return;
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
    #handleWheel = (event) => {
        if (this.#disposed)
            return;
        const view = this.#view3D;
        if (!view.enabled || !view.zoomControl)
            return;
        if (typeof event.preventDefault === 'function')
            event.preventDefault();
        const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? this.#height : 1;
        const deltaY = typeof event.deltaY === 'number' && Number.isFinite(event.deltaY) ? event.deltaY : 0;
        const factor = Math.exp(-deltaY * unit * 0.0015);
        if (Number.isFinite(factor) && factor > 0)
            this.zoomView(factor);
    };
    #report(error, layerId) {
        if (this.#onError) {
            this.#onError(error, layerId);
            return;
        }
        const live = layerId ? this.#layers.get(layerId) : undefined;
        if (live) {
            if (live.errorLogged)
                return;
            live.errorLogged = true;
        }
        console.error('[kymo] scene frame error', layerId ?? '', error);
    }
    #handleContextLost = (event) => {
        event.preventDefault();
        this.#contextLost = true;
    };
    #handleContextRestored = () => {
        this.#contextLost = false;
    };
    /**
     * Stop and tear down the scene permanently: stop frames, disconnect the resize observer, remove canvas context
     * listeners, remove and dispose every layer and effect target, clear reactions, dispose the composite geometry and
     * renderer, and call `renderer.forceContextLoss()`. The shared analyzer and canvas are not disposed here. Idempotent;
     * the scene cannot be restarted afterwards.
     */
    dispose() {
        if (this.#disposed)
            return;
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
        const style = this.#canvas.style;
        if (style) {
            style.touchAction = '';
            style.cursor = 'default';
        }
        for (const id of [...this.#layers.keys()])
            this.removeLayer(id);
        this.#invalidateOrder();
        if (this.#outlineListeners.size > 0) {
            for (const listener of [...this.#outlineListeners])
                listener([]);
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
function outlineSnapshotKey(outlines) {
    return outlines
        .map((outline) => `${outline.scope === 'scene' ? 'scene' : 'layer'}:${outline.layerId}:${outline.type}:${outline.centerX.toFixed(3)}:${outline.centerY.toFixed(3)}:${outline.width.toFixed(3)}:${outline.height.toFixed(3)}:${outline.rotation.toFixed(3)}:${outline.corners
        .map((corner) => `${corner.x.toFixed(3)},${corner.y.toFixed(3)}`)
        .join(';')}:${outline.style}:${outline.thickness}:${outline.color}:${outline.resizeCursor ? '1' : '0'}`)
        .join('|');
}
function sameView3D(a, b) {
    return (a.enabled === b.enabled &&
        a.angle.yaw === b.angle.yaw &&
        a.angle.pitch === b.angle.pitch &&
        a.zoom === b.zoom &&
        a.rotate === b.rotate &&
        a.zoomControl === b.zoomControl &&
        rotateButtonListsEqual(a.rotateButton, b.rotateButton));
}
function nowSeconds() {
    return typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now() / 1000
        : Date.now() / 1000;
}
