import * as THREE from 'three';
import {
	color,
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
import { IMAGE_FIT_MODES, imageFitRect, type ImageFit } from './image-fit.js';
import { asRecord, colorInputField, enumFrom, numberIn, paletteFrom } from './schema.js';

export type { ImageFit };

const FRAGMENT = /* glsl */ `
	${RAMP_GLSL}
	uniform sampler2D uImage;
	uniform sampler2D uBorderColor;
	uniform sampler2D uShadowColor;
	uniform float uHasImage;
	uniform vec4 uImageRect;
	uniform vec2 uAreaSize;
	uniform float uRadius;
	uniform float uBorderWidth;
	uniform float uShadowBlur;
	uniform vec2 uShadowOffset;
	uniform float uShadowActive;
	uniform float uOpacity;
	uniform float uTime;
	uniform vec2 uSize;
	varying vec2 vUv;

	float sdRoundBox(vec2 p, vec2 halfSize, float radius) {
		vec2 q = abs(p) - (halfSize - vec2(radius));
		return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
	}

	vec4 overStraight(vec4 fg, vec4 bg) {
		float alpha = fg.a + bg.a * (1.0 - fg.a);
		vec3 rgb = alpha > 0.0001
			? (fg.rgb * fg.a + bg.rgb * bg.a * (1.0 - fg.a)) / alpha
			: vec3(0.0);
		return vec4(rgb, alpha);
	}

	void main() {
		vec2 boxSize = max(uSize, vec2(1.0));
		vec2 p = (vUv - 0.5) * uAreaSize;
		vec2 halfSize = boxSize * 0.5;
		float radius = clamp(uRadius, 0.0, min(boxSize.x, boxSize.y) * 0.5);
		float d = sdRoundBox(p, halfSize, radius);
		float aa = max(fwidth(d) * 0.75, 0.0001);
		float shapeMask = 1.0 - smoothstep(-aa, aa, d);
		vec4 layer = vec4(0.0);

		if (uShadowActive > 0.5) {
			vec4 shadowRamp = rampAt(uShadowColor, 0.0);
			if (shadowRamp.a > 0.0001) {
				// Shadow offsets use CSS coordinates (positive y down); p.y is positive up.
				vec2 shadowPoint = p - vec2(uShadowOffset.x, -uShadowOffset.y);
				float shadowDistance = sdRoundBox(shadowPoint, halfSize, radius);
				float shadowCoverage = uShadowBlur > 0.001
					? 1.0 - smoothstep(-uShadowBlur, uShadowBlur, shadowDistance)
					: 1.0 - smoothstep(-aa, aa, shadowDistance);
				// Outer box shadows are clipped inside the border box; only the outside halo shows.
				float shadowMask = shadowCoverage * (1.0 - shapeMask);
				layer = vec4(shadowRamp.rgb, shadowRamp.a * shadowMask);
			}
		}

		if (uHasImage > 0.5) {
			vec2 boxUv = p / boxSize + 0.5;
			vec2 local = (boxUv - uImageRect.xy) / max(uImageRect.zw, vec2(0.0001));
			vec2 edge = min(local, vec2(1.0) - local);
			vec2 edgeAa = max(fwidth(local) * 0.75, vec2(0.0001));
			float imageMask = smoothstep(0.0, edgeAa.x, edge.x) * smoothstep(0.0, edgeAa.y, edge.y);
			imageMask *= shapeMask;
			if (imageMask > 0.0001) {
				vec4 texel = texture2D(uImage, clamp(local, 0.0, 1.0));
				layer = overStraight(vec4(texel.rgb, texel.a * imageMask), layer);
			}
		}

		if (uBorderWidth > 0.001) {
			vec4 borderRamp = rampAt(uBorderColor, 0.0);
			if (borderRamp.a > 0.0001) {
				float borderWidth = min(uBorderWidth, min(boxSize.x, boxSize.y) * 0.5);
				float inner = 1.0 - smoothstep(-aa, aa, d + borderWidth);
				float borderMask = max(0.0, shapeMask - inner);
				layer = overStraight(vec4(borderRamp.rgb, borderRamp.a * borderMask), layer);
			}
		}

		float alpha = clamp(layer.a * uOpacity, 0.0, 1.0);
		if (alpha <= 0.001) discard;
		gl_FragColor = vec4(clamp(layer.rgb, 0.0, 1.0), alpha);
	}
`;

/**
 * Input paint for the `image` layer: flat resolved-ramp color roles for the optional border and shadow. An optional
 * `palette` supplies role fallbacks (`borderColor` ← `border`/`foreground`; `shadowColor` ← `shadow`); explicit roles
 * override palette roles.
 */
export type ImagePaint = {
	/**
	 * Border color or gradient, sampled flat at ramp position 0; default `#ffffff`. Drawn inside the rounded box
	 * edge when `params.borderWidth > 0`.
	 */
	borderColor: ColorInput;
	/**
	 * Shadow color or gradient, sampled flat at ramp position 0; default `#000000` at 60% opacity. Drawn outside the
	 * rounded box when the shadow is positioned or blurred (`shadowBlur > 0` or a non-zero shadow offset).
	 */
	shadowColor: ColorInput;
	/** Optional semantic palette roles: `borderColor` ← `border`/`foreground`, and `shadowColor` ← `shadow`. */
	palette?: Palette;
};

/**
 * Resolved paint for the `image` layer: normalized {@link ResolvedColor} ramps with numeric `hue`/`opacity` leaves
 * for path reactions and ramp textures. The convenience `palette` field is consumed during validation.
 */
export type ResolvedImagePaint = {
	/** Resolved flat border-color ramp (sampled at `t = 0`). */
	borderColor: ResolvedColor;
	/** Resolved flat shadow-color ramp (sampled at `t = 0`). */
	shadowColor: ResolvedColor;
};

/**
 * Validated parameters for the built-in `image` layer. Covers album art and general image use: an async URL source,
 * object-fit mode, CSS-pixel corner radius/opacity, and optional flat border/shadow controls. Colors live in
 * {@link ImagePaint}.
 */
export type ImageParams = {
	/**
	 * Image URL (default `''`). Relative, absolute, `http(s):`, `data:` and `blob:` URLs are accepted; validation
	 * trims surrounding whitespace and maps omitted, blank and non-string values to `''`. Empty renders nothing
	 * (transparent, unless border/shadow are configured) without creating an image or reporting an error. Changing
	 * the URL cancels stale loads, disposes the previous texture and detaches its image; load failures report once
	 * through the layer error path and leave the layer empty. The layer treats URLs as caller-owned and never
	 * revokes `blob:` URLs itself (applications revoke their own object URLs).
	 */
	src: string;
	/**
	 * Object-fit mode for the image inside the layer box, default `'cover'`: `cover` crops to fill preserving aspect,
	 * `contain` fits inside with transparent margins, `fill` stretches to the box, and `none` draws at intrinsic
	 * image pixels (1 image pixel = 1 CSS pixel), centered and clipped to the box.
	 */
	fit: ImageFit;
	/**
	 * Corner radius in CSS pixels, clamped `0..512`, default `0`. Applied to the image clip, border and shadow shape;
	 * effectively capped at half the shorter layer side.
	 */
	radius: number;
	/** Content opacity in `0..1`, default `1`; multiplies with the engine's transform opacity. Reacts via `param:opacity`. */
	opacity: number;
	/**
	 * Border width in CSS pixels, clamped `0..100`, default `0`. Drawn inside the rounded box edge using
	 * `paint.borderColor`; effectively capped at half the shorter layer side.
	 */
	borderWidth: number;
	/**
	 * Drop-shadow blur radius in CSS pixels, clamped `0..100`, default `0`. `0` gives a hard-edged shadow when an
	 * offset is set; positive values fade symmetrically around the rounded box edge by this radius. A shadow is drawn
	 * only when blur or an offset is non-zero, and is clipped outside the layer box from inside.
	 */
	shadowBlur: number;
	/**
	 * Drop-shadow horizontal offset in CSS pixels, clamped `-100..100`, default `0`; positive moves the shadow right.
	 */
	shadowOffsetX: number;
	/**
	 * Drop-shadow vertical offset in CSS pixels, clamped `-100..100`, default `0`; positive moves the shadow down
	 * (CSS `box-shadow` convention).
	 */
	shadowOffsetY: number;
};

const DEFAULT_PAINT: ImagePaint = {
	borderColor: '#ffffff',
	shadowColor: color('#000000', { opacity: 0.6 })
};

const DEFAULT_RADIUS_MAX = 512;
const BORDER_MAX = 100;
const SHADOW_BLUR_MAX = 100;
const SHADOW_OFFSET_LIMIT = 100;

function normalizeSrc(value: unknown): string {
	return typeof value === 'string' ? value.trim() : '';
}

function validatePaint(input: unknown): Partial<ImagePaint> {
	const raw = asRecord(input);
	const palette = paletteFrom(raw);
	return {
		borderColor: colorInputField(
			raw.borderColor,
			palette,
			['border', 'foreground'],
			DEFAULT_PAINT.borderColor
		),
		shadowColor: colorInputField(
			raw.shadowColor,
			palette,
			['shadow'],
			DEFAULT_PAINT.shadowColor
		)
	};
}

function resolvePaint(paint: ImagePaint): ResolvedImagePaint {
	return {
		borderColor: resolveColor(paint.borderColor, DEFAULT_PAINT.borderColor),
		shadowColor: resolveColor(paint.shadowColor, DEFAULT_PAINT.shadowColor)
	};
}

function maxAnisotropy(renderer: unknown): number {
	const capabilities = (
		renderer as { capabilities?: { getMaxAnisotropy?: () => number } } | null | undefined
	)?.capabilities;
	const value =
		typeof capabilities?.getMaxAnisotropy === 'function' ? capabilities.getMaxAnisotropy() : 1;
	return Number.isFinite(value) ? Math.max(1, Math.min(4, value)) : 1;
}

/**
 * Built-in `image` layer definition (type `'image'`, name `'Image'`, cost `'low'`, anchors `fill`, `center` and the
 * four corners). Renders an asynchronously loaded image texture on a unit plane shipped inside the engine transform
 * rig: aspect-preserving `cover`/`contain`, stretched `fill` or intrinsic-size `none` fit; anti-aliased
 * rounded-corner clipping; border and outside drop shadow drawn in the same shader; opacity and transform/effects
 * handled through the existing frame contract. Empty `src` renders transparent (or just the configured rounded
 * border/shadow) without errors; load failures report once through `create`'s `onError`/console path and fall back
 * to empty. Discoverable from `createDefaultRegistry().get('image')`; owns `ImageParams`, `ImagePaint` and no view
 * options or spectral data request.
 */
export const imageDefinition = defineLayer<
	ImageParams,
	ImagePaint,
	Record<string, never>,
	ResolvedImagePaint
>({
	type: 'image',
	name: 'Image',
	description:
		'Image or album-art cover with fit modes, rounded corners, border and drop shadow.',
	defaults: {
		src: '',
		fit: 'cover',
		radius: 0,
		opacity: 1,
		borderWidth: 0,
		shadowBlur: 0,
		shadowOffsetX: 0,
		shadowOffsetY: 0
	},
	validate(input) {
		const raw = asRecord(input);
		return {
			src: normalizeSrc(raw.src),
			fit: enumFrom(raw.fit, IMAGE_FIT_MODES, 'cover'),
			radius: numberIn(raw.radius, 0, 0, DEFAULT_RADIUS_MAX),
			opacity: numberIn(raw.opacity, 1, 0, 1),
			borderWidth: numberIn(raw.borderWidth, 0, 0, BORDER_MAX),
			shadowBlur: numberIn(raw.shadowBlur, 0, 0, SHADOW_BLUR_MAX),
			shadowOffsetX: numberIn(
				raw.shadowOffsetX,
				0,
				-SHADOW_OFFSET_LIMIT,
				SHADOW_OFFSET_LIMIT
			),
			shadowOffsetY: numberIn(raw.shadowOffsetY, 0, -SHADOW_OFFSET_LIMIT, SHADOW_OFFSET_LIMIT)
		};
	},
	paint: {
		defaults: DEFAULT_PAINT,
		validate: validatePaint,
		resolve: resolvePaint
	},
	anchors: ['fill', 'center', 'topLeft', 'topRight', 'bottomLeft', 'bottomRight'],
	cost: 'low',
	params: {
		src: { label: 'Image URL', default: '' },
		fit: { label: 'Fit', default: 'cover', options: IMAGE_FIT_MODES },
		radius: {
			label: 'Corner radius (px)',
			min: 0,
			max: DEFAULT_RADIUS_MAX,
			step: 1,
			default: 0
		},
		opacity: { label: 'Opacity', min: 0, max: 1, step: 0.01, default: 1 },
		borderWidth: { label: 'Border width (px)', min: 0, max: BORDER_MAX, step: 1, default: 0 },
		shadowBlur: {
			label: 'Shadow blur (px)',
			min: 0,
			max: SHADOW_BLUR_MAX,
			step: 1,
			default: 0
		},
		shadowOffsetX: {
			label: 'Shadow offset X (px)',
			min: -SHADOW_OFFSET_LIMIT,
			max: SHADOW_OFFSET_LIMIT,
			step: 1,
			default: 0
		},
		shadowOffsetY: {
			label: 'Shadow offset Y (px)',
			min: -SHADOW_OFFSET_LIMIT,
			max: SHADOW_OFFSET_LIMIT,
			step: 1,
			default: 0
		}
	},
	create(context) {
		const reportError = (error: unknown): void => {
			if (typeof context.onError === 'function') context.onError(error);
			else if (typeof console !== 'undefined') {
				console.error('[kymo] image layer error', error);
			}
		};

		const placeholder = new THREE.DataTexture(
			new Uint8Array([0, 0, 0, 0]),
			1,
			1,
			THREE.RGBAFormat,
			THREE.UnsignedByteType
		);
		placeholder.needsUpdate = true;
		const borderTexture = createRampTexture(
			resolveColor(DEFAULT_PAINT.borderColor),
			64,
			'image-border'
		);
		const shadowTexture = createRampTexture(
			resolveColor(DEFAULT_PAINT.shadowColor),
			64,
			'image-shadow'
		);
		const material = createShaderMaterial(FRAGMENT, {
			...createFrameUniforms(),
			uImage: { value: placeholder },
			uBorderColor: { value: borderTexture.texture },
			uShadowColor: { value: shadowTexture.texture },
			uHasImage: { value: 0 },
			uImageRect: { value: new THREE.Vector4(0, 0, 1, 1) },
			uAreaSize: { value: new THREE.Vector2(1, 1) },
			uRadius: { value: 0 },
			uBorderWidth: { value: 0 },
			uShadowBlur: { value: 0 },
			uShadowOffset: { value: new THREE.Vector2(0, 0) },
			uShadowActive: { value: 0 }
		});
		const mesh = quadMesh(material);

		let currentSrc = '';
		let loadToken = 0;
		let pendingImage: HTMLImageElement | null = null;
		let loadedImage: HTMLImageElement | null = null;
		let imageTexture: THREE.Texture | null = null;
		let imageWidth = 0;
		let imageHeight = 0;
		let disposed = false;

		const detachImage = (image: HTMLImageElement | null): void => {
			if (!image) return;
			image.onload = null;
			image.onerror = null;
			try {
				image.removeAttribute('src');
			} catch {
				// ignore detached/mock elements without removeAttribute support
			}
		};

		const clearPendingImage = (): void => {
			const image = pendingImage;
			pendingImage = null;
			detachImage(image);
		};

		const disposeImage = (): void => {
			const texture = imageTexture;
			imageTexture = null;
			imageWidth = 0;
			imageHeight = 0;
			if (texture) texture.dispose();
			const image = loadedImage;
			loadedImage = null;
			detachImage(image);
			material.uniforms.uImage.value = placeholder;
			material.uniforms.uHasImage.value = 0;
		};

		const adoptImage = (
			image: HTMLImageElement,
			texture: THREE.Texture,
			width: number,
			height: number
		): void => {
			disposeImage();
			imageTexture = texture;
			loadedImage = image;
			imageWidth = width;
			imageHeight = height;
			material.uniforms.uImage.value = texture;
			material.uniforms.uHasImage.value = 1;
		};

		const loadImage = (src: string): void => {
			loadToken += 1;
			const token = loadToken;
			clearPendingImage();
			disposeImage();
			currentSrc = src;
			if (!src) return;
			if (typeof document === 'undefined') {
				reportError(new Error('Image layers require a browser document to load images'));
				return;
			}
			const image = document.createElement('img');
			if (!/^(data|blob):/i.test(src)) image.crossOrigin = 'anonymous';
			image.decoding = 'async';
			image.onload = () => {
				if (disposed || token !== loadToken) return;
				pendingImage = null;
				image.onload = null;
				image.onerror = null;
				const width = image.naturalWidth || image.width || 1;
				const height = image.naturalHeight || image.height || 1;
				try {
					const texture = new THREE.Texture(image);
					texture.name = 'image-layer-texture';
					texture.flipY = true;
					texture.wrapS = THREE.ClampToEdgeWrapping;
					texture.wrapT = THREE.ClampToEdgeWrapping;
					texture.minFilter = THREE.LinearMipmapLinearFilter;
					texture.magFilter = THREE.LinearFilter;
					texture.generateMipmaps = true;
					// Raw ShaderMaterial output matches the other layers' direct shader colour pipeline.
					texture.colorSpace = THREE.NoColorSpace;
					texture.anisotropy = maxAnisotropy(context.renderer);
					texture.needsUpdate = true;
					adoptImage(image, texture, width, height);
				} catch (error) {
					detachImage(image);
					reportError(error);
					disposeImage();
				}
			};
			image.onerror = () => {
				if (disposed || token !== loadToken) return;
				pendingImage = null;
				detachImage(image);
				reportError(new Error(`Failed to load image "${src}"`));
				disposeImage();
			};
			pendingImage = image;
			try {
				image.src = src;
			} catch (error) {
				clearPendingImage();
				reportError(error);
				disposeImage();
			}
		};

		return {
			object: mesh,
			update(frame) {
				const params = frame.params;
				const paint = frame.paint;
				const src = normalizeSrc(params.src);
				if (src !== currentSrc) loadImage(src);

				borderTexture.update(paint.borderColor);
				shadowTexture.update(paint.shadowColor);

				const width = Math.max(1, frame.width);
				const height = Math.max(1, frame.height);
				const shadowActive =
					params.shadowBlur > 0 ||
					params.shadowOffsetX !== 0 ||
					params.shadowOffsetY !== 0;
				const pad = shadowActive
					? params.shadowBlur +
						Math.max(Math.abs(params.shadowOffsetX), Math.abs(params.shadowOffsetY)) +
						1
					: 0;
				const areaWidth = width + pad * 2;
				const areaHeight = height + pad * 2;
				mesh.scale.set(areaWidth / width, areaHeight / height, 1);

				const fitRect = imageFitRect(
					params.fit,
					width,
					height,
					imageTexture ? imageWidth : 1,
					imageTexture ? imageHeight : 1
				);
				updateFrameUniforms(material, {
					time: frame.time,
					opacity: frame.transform.opacity * Math.max(0, Math.min(1, params.opacity)),
					width,
					height
				});
				material.uniforms.uImage.value = imageTexture ?? placeholder;
				material.uniforms.uHasImage.value = imageTexture ? 1 : 0;
				(material.uniforms.uImageRect.value as THREE.Vector4).set(
					fitRect.x,
					fitRect.y,
					fitRect.width,
					fitRect.height
				);
				(material.uniforms.uAreaSize.value as THREE.Vector2).set(areaWidth, areaHeight);
				material.uniforms.uRadius.value = Math.max(0, params.radius);
				material.uniforms.uBorderWidth.value = Math.max(0, params.borderWidth);
				material.uniforms.uShadowBlur.value = Math.max(0, params.shadowBlur);
				(material.uniforms.uShadowOffset.value as THREE.Vector2).set(
					params.shadowOffsetX,
					params.shadowOffsetY
				);
				material.uniforms.uShadowActive.value = shadowActive ? 1 : 0;
				material.uniforms.uBorderColor.value = borderTexture.texture;
				material.uniforms.uShadowColor.value = shadowTexture.texture;
			},
			dispose() {
				disposed = true;
				loadToken += 1;
				clearPendingImage();
				disposeImage();
				placeholder.dispose();
				borderTexture.dispose();
				shadowTexture.dispose();
				material.dispose();
				mesh.geometry.dispose();
			}
		};
	}
});
