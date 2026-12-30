import * as THREE from 'three';
import {
	color,
	gradient,
	resolveColor,
	type ColorInput,
	type Palette,
	type ResolvedColor
} from '../../core/paint.js';
import { defineLayer } from '../../core/layer.js';
import {
	RAMP_GLSL,
	createFrameUniforms,
	createRampTexture,
	createShaderMaterial,
	updateFrameUniforms
} from '../gfx.js';
import { quadMesh } from './helpers.js';
import { asRecord, colorInputField, numberIn, paletteFrom } from './schema.js';

const FRAGMENT = /* glsl */ `
	${RAMP_GLSL}
	uniform sampler2D uVideo;
	uniform sampler2D uGradient;
	uniform sampler2D uTint;
	uniform float uHasVideo;
	uniform float uRipple;
	uniform float uSpeed;
	uniform float uStrength;
	uniform float uTime;
	uniform float uOpacity;
	uniform vec2 uSize;
	varying vec2 vUv;

	float hash(vec2 p) {
		return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
	}

	float noise(vec2 p) {
		vec2 i = floor(p);
		vec2 f = fract(p);
		f = f * f * (3.0 - 2.0 * f);
		return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
	}

	vec4 procedural(vec2 uv) {
		float t = uTime * 0.12 * max(uSpeed, 0.05);
		float n = noise(uv * 3.0 + vec2(t, t * 0.7)) * 0.6 + noise(uv * 6.0 - vec2(t * 0.6, t)) * 0.4;
		float band = smoothstep(0.15, 0.85, n);
		vec4 a = rampAt(uGradient, 0.15);
		vec4 b = rampAt(uGradient, 0.85);
		vec4 c = rampAt(uGradient, fract(uv.x * 0.7 + n * 0.4 + t * 0.15));
		vec3 rgb = mix(mix(a.rgb, b.rgb, band), c.rgb, 0.35) * 0.75;
		float alpha = mix(mix(a.a, b.a, band), c.a, 0.35);
		return vec4(rgb, alpha);
	}

	void main() {
		float aspect = max(uSize.x, 1.0) / max(uSize.y, 1.0);
		vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
		float dist = length(p);
		float phase = dist * 34.0 - uTime * 2.4 * max(uSpeed, 0.01);
		float wave = sin(phase) * 0.018 * uRipple * uStrength;
		float swirl = sin(vUv.y * 11.0 + uTime * 0.8 * uSpeed) * 0.004 * uRipple;
		vec2 dir = dist > 0.0001 ? p / dist : vec2(0.0);
		vec2 uv = vUv + dir * wave * (0.5 + dist) + vec2(swirl, -swirl * 0.5);
		uv = clamp(uv, vec2(0.001), vec2(0.999));

		vec3 col;
		float alpha;
		if (uHasVideo > 0.5) {
			vec3 base = texture2D(uVideo, uv).rgb;
			float vignette = smoothstep(1.15, 0.25, dist);
			col = base * (0.72 + 0.28 * vignette);
			alpha = 1.0;
		} else {
			vec4 fallback = procedural(uv);
			col = fallback.rgb;
			alpha = fallback.a;
		}
		vec4 tint = rampAt(uTint, 0.0);
		// Subtle ripple shading independent of source content.
		col += tint.rgb * tint.a * (0.5 + 0.5 * sin(phase + 1.2)) * uRipple * uStrength * 0.45;
		gl_FragColor = vec4(clamp(col, 0.0, 1.0), clamp(uOpacity * alpha, 0.0, 1.0));
	}
`;

/**
 * Input paint for the `video` layer: a color ramp for the procedural fallback and a tint for ripple shimmering.
 * An optional `palette` supplies role fallbacks (`gradient` ← `gradient`/`background`/`foreground`, `tint` ←
 * `tint`); explicit fields override palette roles.
 */
export type VideoPaint = {
	/**
	 * Color or gradient ramp used by the procedural fallback when no video `src` is loaded (stops are sampled around
	 * 0.15 and 0.85 and mixed with an animated coordinate). Defaults to a blue-violet gradient (`#8f9df9` →
	 * `#5b70f0`).
	 */
	gradient: ColorInput;
	/**
	 * Color or gradient sampled at ramp position 0 and added as a subtle sinusoidal shimmer modulated by
	 * `ripple * strength`; its resolved alpha also scales the shimmer. Defaults to dark navy `#0d121f`.
	 */
	tint: ColorInput;
	/** Optional semantic palette roles: `gradient` (fallback `background`, then `foreground`) and `tint`. */
	palette?: Palette;
};

/**
 * Resolved paint for the `video` layer produced by its paint resolver: both roles are normalized to
 * {@link ResolvedColor} ramps with numeric `hue`/`opacity` leaves and LUT keys for path reactions and ramp textures.
 * The convenience `palette` field is consumed during validation and is absent here.
 */
export type ResolvedVideoPaint = {
	/** Resolved ramp for the procedural fallback gradient. */
	gradient: ResolvedColor;
	/** Resolved ramp for the ripple shimmer tint (sampled at `t = 0`). */
	tint: ResolvedColor;
};

/**
 * Validated parameters for the `video` layer, which renders either a looping muted video as a shader plane or a
 * procedural gradient fallback, with concentric ripple distortion and shimmer added on top.
 */
export type VideoParams = {
	/**
	 * Ripple amount in `0..2` (default `0.5`). Scales the radial sinusoidal UV displacement
	 * (`dist * 34 - time * 2.4 * speed`) and a small horizontal swirl, and together with `strength` drives the
	 * additive tint shimmer. `0` disables all distortion and shimmer.
	 */
	ripple: number;
	/**
	 * Animation speed multiplier in `0..4` (default `1`). Controls procedural noise drift, ripple phase speed and
	 * swirl speed. The shader floors its time factors (0.05 for procedural drift, 0.01 for ripple phase), so `0`
	 * still leaves a very slow residual drift rather than a fully static frame.
	 */
	speed: number;
	/**
	 * Effect strength multiplier in `0..2` (default `1`). Scales both the ripple UV displacement (with `ripple`) and
	 * the additive tint shimmer amplitude; `0` flattens the distortion/shimmer while still rendering the base
	 * source or gradient.
	 */
	strength: number;
	/**
	 * Optional editable video URL (default `''`). Video media only (for example MP4/WebM; image URLs are not rendered
	 * as images). Values are treated as opaque URLs accepted by `<video>` (relative/absolute or `blob:`/`data:`):
	 * validation trims surrounding whitespace and maps omitted, blank and non-string values to `''`. When empty a
	 * procedural gradient from the `gradient` paint ramp is rendered; when set, a hidden muted looping inline
	 * `<video>` with `crossOrigin="anonymous"` is created and used as a `VideoTexture` sampled directly across the
	 * layer box UVs (stretched to the box; `uSize` only shapes the radial ripple and video vignette). Changing the URL
	 * disposes and reloads; a load error (malformed URL, unsupported media, network or CORS failure) falls back to the
	 * procedural gradient and is reported once through the layer create context's `onError` (or once via
	 * `console.error` when no reporter is attached). Texture uploads are synchronized with `requestVideoFrameCallback`
	 * when available, falling back to per-frame `readyState >= 2` updates otherwise.
	 */
	src: string;
};

function normalizeSrc(value: unknown): string {
	return typeof value === 'string' ? value.trim() : '';
}

const DEFAULT_PAINT: VideoPaint = {
	gradient: gradient(['#8f9df9', '#5b70f0']),
	tint: color('#0d121f')
};

function validatePaint(input: unknown): Partial<VideoPaint> {
	const raw = asRecord(input);
	const palette = paletteFrom(raw);
	return {
		gradient: colorInputField(
			raw.gradient,
			palette,
			['gradient', 'background', 'foreground'],
			DEFAULT_PAINT.gradient
		),
		tint: colorInputField(raw.tint, palette, ['tint'], DEFAULT_PAINT.tint)
	};
}

function resolvePaint(paint: VideoPaint): ResolvedVideoPaint {
	return {
		gradient: resolveColor(paint.gradient, DEFAULT_PAINT.gradient),
		tint: resolveColor(paint.tint, DEFAULT_PAINT.tint)
	};
}

/**
 * Built-in `video` layer definition (type `'video'`, name `Video`, role `'backdrop'`, cost `'medium'`, anchor
 * `fill`). Renders a looping muted video plane from `params.src` or a procedural gradient fallback with ripple
 * distortion; renders strictly in scene list order (the backdrop role is metadata and never reorders it), while
 * adding a backdrop-role layer still removes any existing one. `src` is an
 * optional editable video URL (`''` by default, trimmed; omitted/blank/non-string becomes `''` and renders the
 * gradient); video load failures are reported once through the create context's `onError` while the procedural
 * gradient fallback keeps rendering. Discoverable from `createDefaultRegistry().get('video')` / `registry.list()`;
 * owns `VideoParams`, `VideoPaint` and no view options.
 */
export const videoDefinition = defineLayer<
	VideoParams,
	VideoPaint,
	Record<string, never>,
	ResolvedVideoPaint
>({
	type: 'video',
	name: 'Video',
	description:
		'Video background layer with an optional video src, shader ripple and procedural gradient fallback.',
	role: 'backdrop',
	defaults: { ripple: 0.5, speed: 1, strength: 1, src: '' },
	validate(input) {
		const raw = asRecord(input);
		return {
			ripple: numberIn(raw.ripple, 0.5, 0, 2),
			speed: numberIn(raw.speed, 1, 0, 4),
			strength: numberIn(raw.strength, 1, 0, 2),
			src: normalizeSrc(raw.src)
		};
	},
	paint: {
		defaults: DEFAULT_PAINT,
		validate: validatePaint,
		resolve: resolvePaint
	},
	anchors: ['fill'],
	cost: 'medium',
	params: {
		ripple: { label: 'Ripple', min: 0, max: 2, step: 0.01, default: 0.5 },
		speed: { label: 'Speed', min: 0, max: 4, step: 0.01, default: 1 },
		strength: { label: 'Strength', min: 0, max: 2, step: 0.01, default: 1 },
		src: { label: 'Video URL', default: '' }
	},
	create(context) {
		const reportError = (error: unknown): void => {
			if (typeof context.onError === 'function') context.onError(error);
			else if (typeof console !== 'undefined') {
				console.error('[kymo] video layer error', error);
			}
		};
		const gradientTexture = createRampTexture(
			resolveColor(DEFAULT_PAINT.gradient),
			64,
			'video-gradient'
		);
		const tintTexture = createRampTexture(resolveColor(DEFAULT_PAINT.tint), 64, 'video-tint');
		const placeholder = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
		placeholder.needsUpdate = true;
		const material = createShaderMaterial(FRAGMENT, {
			...createFrameUniforms(),
			uVideo: { value: placeholder },
			uGradient: { value: gradientTexture.texture },
			uTint: { value: tintTexture.texture },
			uHasVideo: { value: 0 },
			uRipple: { value: 0.5 },
			uSpeed: { value: 1 },
			uStrength: { value: 1 }
		});
		const mesh = quadMesh(material);
		let video: HTMLVideoElement | null = null;
		let videoTexture: THREE.VideoTexture | null = null;
		let currentSrc = '';
		let videoErrorListener: (() => void) | null = null;
		let videoErrorReported = false;
		let videoFrameCallbackId: number | null = null;

		const cancelVideoFrameUpload = (): void => {
			if (videoFrameCallbackId === null) return;
			const id = videoFrameCallbackId;
			videoFrameCallbackId = null;
			if (video && typeof video.cancelVideoFrameCallback === 'function') {
				try {
					video.cancelVideoFrameCallback(id);
				} catch {
					// ignore
				}
			}
		};

		const disposeVideo = (): void => {
			cancelVideoFrameUpload();
			if (video && videoErrorListener) {
				video.removeEventListener('error', videoErrorListener);
				videoErrorListener = null;
			}
			if (videoTexture) {
				videoTexture.dispose();
				videoTexture = null;
			}
			if (video) {
				try {
					video.pause();
				} catch {
					// ignore
				}
				video.removeAttribute('src');
				video.load();
				video.remove();
				video = null;
			}
		};

		const scheduleVideoFrameUpload = (element: HTMLVideoElement): void => {
			if (typeof element.requestVideoFrameCallback !== 'function') return;
			const onVideoFrame = (): void => {
				if (video !== element) return;
				if (videoTexture) videoTexture.needsUpdate = true;
				if (typeof element.requestVideoFrameCallback === 'function') {
					videoFrameCallbackId = element.requestVideoFrameCallback(onVideoFrame);
				}
			};
			videoFrameCallbackId = element.requestVideoFrameCallback(onVideoFrame);
		};

		const setupVideo = (value: string): void => {
			const src = normalizeSrc(value);
			disposeVideo();
			currentSrc = src;
			videoErrorReported = false;
			if (!src) {
				material.uniforms.uHasVideo.value = 0;
				material.uniforms.uVideo.value = placeholder;
				return;
			}
			const element = document.createElement('video');
			element.muted = true;
			element.loop = true;
			element.autoplay = true;
			element.playsInline = true;
			element.preload = 'auto';
			element.crossOrigin = 'anonymous';
			element.setAttribute('aria-hidden', 'true');
			element.style.position = 'fixed';
			element.style.width = '1px';
			element.style.height = '1px';
			element.style.opacity = '0';
			element.style.pointerEvents = 'none';
			element.style.left = '-9999px';
			video = element;
			const onError = (): void => {
				if (video !== element) return;
				material.uniforms.uHasVideo.value = 0;
				material.uniforms.uVideo.value = placeholder;
				if (videoErrorReported) return;
				videoErrorReported = true;
				cancelVideoFrameUpload();
				reportError(new Error(`Video failed to load: "${src}"`));
			};
			videoErrorListener = onError;
			element.addEventListener('error', onError);
			element.src = src;
			document.body.appendChild(element);
			videoTexture = new THREE.VideoTexture(element);
			videoTexture.minFilter = THREE.LinearFilter;
			videoTexture.magFilter = THREE.LinearFilter;
			videoTexture.generateMipmaps = false;
			videoTexture.colorSpace = THREE.SRGBColorSpace;
			if (!videoErrorReported) {
				material.uniforms.uVideo.value = videoTexture;
				material.uniforms.uHasVideo.value = 1;
				scheduleVideoFrameUpload(element);
			} else {
				material.uniforms.uVideo.value = placeholder;
				material.uniforms.uHasVideo.value = 0;
			}
			void element.play().catch(() => undefined);
		};

		return {
			object: mesh,
			update(frame) {
				const params = frame.params;
				const paint = frame.paint;
				const src = normalizeSrc(params.src);
				if (src !== currentSrc) setupVideo(src);
				gradientTexture.update(paint.gradient);
				tintTexture.update(paint.tint);
				updateFrameUniforms(material, {
					time: frame.time,
					opacity: frame.transform.opacity,
					width: frame.width,
					height: frame.height
				});
				material.uniforms.uGradient.value = gradientTexture.texture;
				material.uniforms.uTint.value = tintTexture.texture;
				material.uniforms.uRipple.value = Math.max(0, params.ripple);
				material.uniforms.uSpeed.value = Math.max(0, params.speed);
				material.uniforms.uStrength.value = Math.max(0, params.strength);
				if (
					video &&
					videoTexture &&
					typeof video.requestVideoFrameCallback !== 'function' &&
					video.readyState >= 2
				) {
					videoTexture.needsUpdate = true;
				}
			},
			dispose() {
				disposeVideo();
				placeholder.dispose();
				gradientTexture.dispose();
				tintTexture.dispose();
				material.dispose();
				mesh.geometry.dispose();
			}
		};
	}
});
