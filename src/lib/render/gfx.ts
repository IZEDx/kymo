// Shared rendering primitives: data textures for views/waveforms, resolved-ramp LUT textures, opt-in GLSL helpers,
// a generic ShaderMaterial factory and frame uniform helpers. No global paint vocabulary is baked in; layers include
// only the helpers and uniforms they use.

import * as THREE from 'three';
import { buildRampLut, rampKey, type ResolvedColor } from '../core/paint.js';
import type { ViewReadings } from '../core/analyzer.js';
import type { BlendMode } from '../core/transform.js';

/** Minimal fullscreen-quad vertex shader forwarding `vUv` and applying the model-view and projection matrices. */
export const VERTEX_SHADER = /* glsl */ `
	varying vec2 vUv;
	void main() {
		vUv = uv;
		gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
	}
`;

/**
 * Linear lookup into a 1D resolved color ramp texture. Returns RGBA including resolved color alpha. Gradients map
 * along each layer's spatial/data coordinate; flat roles (grids, labels, markers) sample at t = 0.
 */
export const RAMP_GLSL = /* glsl */ `
	vec4 rampAt(sampler2D ramp, float t) {
		return texture2D(ramp, vec2(clamp(t, 0.0, 1.0), 0.5));
	}
`;

/**
 * GLSL data texture sampling helpers: `viewAt(tex, width, x, row)` linearly samples a two-row band texture
 * (row 0 = levels, row 1 = peaks/energy carrier) horizontally; `waveAt(tex, width, x)` linearly samples a 1D waveform
 * texture. Both clamp `x` to the texture and interpolate manually so nearest-filtered textures stay crisp.
 */
export const DATA_GLSL = /* glsl */ `
	vec4 viewAt(sampler2D tex, float width, float x, float row) {
		float pos = clamp(x, 0.0, 1.0) * max(width - 1.0, 0.0);
		float i0 = floor(pos);
		float i1 = min(max(width - 1.0, 0.0), i0 + 1.0);
		float f = pos - i0;
		vec2 uv0 = vec2((i0 + 0.5) / max(width, 1.0), (row + 0.5) / 2.0);
		vec2 uv1 = vec2((i1 + 0.5) / max(width, 1.0), (row + 0.5) / 2.0);
		return mix(texture2D(tex, uv0), texture2D(tex, uv1), f);
	}

	// Exact texel lookup for one band/point index (clamped to the texture range).
	vec4 viewPoint(sampler2D tex, float width, float index, float row) {
		float w = max(width, 1.0);
		float i = clamp(index, 0.0, w - 1.0);
		return texture2D(tex, vec2((i + 0.5) / w, (row + 0.5) / 2.0));
	}

	// Manual linear sampling of a 1D waveform texture: width = point count, height = 1.
	vec4 waveAt(sampler2D tex, float width, float x) {
		float pos = clamp(x, 0.0, 1.0) * max(width - 1.0, 0.0);
		float i0 = floor(pos);
		float i1 = min(max(width - 1.0, 0.0), i0 + 1.0);
		float f = pos - i0;
		vec2 uv0 = vec2((i0 + 0.5) / max(width, 1.0), 0.5);
		vec2 uv1 = vec2((i1 + 0.5) / max(width, 1.0), 0.5);
		return mix(texture2D(tex, uv0), texture2D(tex, uv1), f);
	}

	// Exact texel lookup for one waveform point index (clamped to the texture range).
	vec4 wavePoint(sampler2D tex, float width, float index) {
		float w = max(width, 1.0);
		float i = clamp(index, 0.0, w - 1.0);
		return texture2D(tex, vec2((i + 0.5) / w, 0.5));
	}
`;

/**
 * Pixel-aware anti-aliased line coverage helper: `lineAlpha(distance, halfWidth)` fades from 1 inside the line to 0
 * beyond `halfWidth` using `fwidth` for screen-space derivatives (minimum one-pixel falloff).
 */
export const LINE_GLSL = /* glsl */ `
	float lineAlpha(float distance, float halfWidth) {
		float aa = max(fwidth(distance), 0.0008);
		return 1.0 - smoothstep(halfWidth - aa, halfWidth + aa, distance);
	}
`;

/**
 * Reusable two-row RGBA float `DataTexture` for folded analyzer band readings. Row 0 channels are `(mix, left,
 * right, side)` levels and row 1 is `(peaks, energy, 0, 0)`; the texture is rebuilt when `ViewReadings.bandCount`
 * changes. Nearest filtering and clamp-to-edge wrapping suit one-texel-per-band shader lookups.
 */
export type ViewTexture = {
	/** Current float `DataTexture`, width `width` and height 2. Replaced when the band count changes. */
	texture: THREE.DataTexture;
	/** Current band count (at least 1) matching the texture width. */
	width: number;
	/** Copy a frame's readings into the texture, rebuilding GPU storage when `readings.bandCount` changes. */
	update(readings: ViewReadings): void;
	/** Dispose the current texture and drop the reference; do not sample it afterwards. */
	dispose(): void;
};

/**
 * Create a {@link ViewTexture} sized to `initialWidth` (clamped to at least 1 band). The first {@link ViewTexture.update}
 * resizes it to the actual reading band count; caller must {@link ViewTexture.dispose} it with the layer.
 */
export function createViewTexture(initialWidth = 128): ViewTexture {
	let width = 0;
	let data = new Float32Array(0);
	let texture: THREE.DataTexture | null = null;

	const build = (bands: number): void => {
		width = Math.max(1, bands);
		data = new Float32Array(width * 2 * 4);
		if (texture) texture.dispose();
		texture = new THREE.DataTexture(data, width, 2, THREE.RGBAFormat, THREE.FloatType);
		texture.minFilter = THREE.NearestFilter;
		texture.magFilter = THREE.NearestFilter;
		texture.wrapS = THREE.ClampToEdgeWrapping;
		texture.wrapT = THREE.ClampToEdgeWrapping;
		texture.generateMipmaps = false;
		texture.flipY = false;
		texture.needsUpdate = true;
	};

	build(initialWidth);

	return {
		get texture(): THREE.DataTexture {
			return texture as THREE.DataTexture;
		},
		get width(): number {
			return width;
		},
		update(readings: ViewReadings): void {
			const bands = Math.max(1, readings.bandCount);
			if (bands !== width || !texture) build(bands);
			for (let i = 0; i < bands; i += 1) {
				const base = i * 4;
				data[base] = readings.bands[i] ?? 0;
				data[base + 1] = readings.left[i] ?? 0;
				data[base + 2] = readings.right[i] ?? 0;
				data[base + 3] = readings.side[i] ?? 0;
				const row1 = (bands + i) * 4;
				data[row1] = readings.peaks[i] ?? 0;
				data[row1 + 1] = i === 0 ? readings.energy : 0;
				data[row1 + 2] = 0;
				data[row1 + 3] = 0;
			}
			(texture as THREE.DataTexture).needsUpdate = true;
		},
		dispose(): void {
			texture?.dispose();
			texture = null;
		}
	};
}

/**
 * Reusable 1D RGBA float `DataTexture` holding per-point waveform/peak values (nearest filtered, clamp-to-edge).
 * The lookahead layer writes `(min, max, 0, 1)` envelopes per column, while oscilloscope-style layers write sample
 * value in the red channel.
 */
export type WaveTexture = {
	/** Current single-row float `DataTexture` of width `width`. */
	texture: THREE.DataTexture;
	/** Current point count (at least 1). */
	width: number;
	/** Fill RGBA floats per point; `data.length` must equal width * 4. */
	write(values: Float32Array): void;
	/** Dispose the texture; the wrapper must not be reused after disposal. */
	dispose(): void;
};

/**
 * Create a {@link WaveTexture} with `width` points (default 1024, min 1). {@link WaveTexture.write} reuses the
 * existing texture when the input length matches `width * 4`; a different length reallocates with width
 * `floor(length / 4)` and adopts the given array as texture storage.
 */
export function createWaveTexture(width = 1024): WaveTexture {
	let currentWidth = Math.max(1, width);
	let data: Float32Array = new Float32Array(currentWidth * 4);
	let texture = makeWaveTexture(data, currentWidth);

	function makeWaveTexture(values: Float32Array, w: number): THREE.DataTexture {
		const tex = new THREE.DataTexture(values, w, 1, THREE.RGBAFormat, THREE.FloatType);
		tex.minFilter = THREE.NearestFilter;
		tex.magFilter = THREE.NearestFilter;
		tex.wrapS = THREE.ClampToEdgeWrapping;
		tex.wrapT = THREE.ClampToEdgeWrapping;
		tex.generateMipmaps = false;
		tex.flipY = false;
		tex.needsUpdate = true;
		return tex;
	}

	return {
		get texture(): THREE.DataTexture {
			return texture;
		},
		get width(): number {
			return currentWidth;
		},
		write(values: Float32Array): void {
			if (values.length !== currentWidth * 4) {
				currentWidth = Math.max(1, Math.floor(values.length / 4));
				data = values;
				texture.dispose();
				texture = makeWaveTexture(data, currentWidth);
				return;
			}
			data.set(values);
			texture.needsUpdate = true;
		},
		dispose(): void {
			texture.dispose();
		}
	};
}

/**
 * One-dimensional RGBA byte `DataTexture` built from a {@link ResolvedColor} ramp (stops interpolated into a
 * `size`-entry LUT, linear filtered, clamp-to-edge) so shaders can sample gradients with `RAMP_GLSL`.
 */
export type RampTexture = {
	/** Current RGBA `UnsignedByteType` DataTexture containing the LUT. */
	texture: THREE.DataTexture;
	/** Number of LUT entries (default 64, rounded/floored to at least 1). */
	size: number;
	/** Upload the resolved ramp when its stops/hue/opacity key changed. */
	update(ramp: ResolvedColor): THREE.DataTexture;
	/** Dispose the texture; the wrapper must not be reused after disposal. */
	dispose(): void;
};

/**
 * Create a {@link RampTexture} from an initial resolved color ramp with `size` LUT entries (default 64) and an
 * optional three.js texture `name` (default `'kymo-ramp'`). Subsequent updates compare `rampKey` and rebuild the LUT
 * only when stops, hue or opacity change, returning the texture for uniform assignment.
 */
export function createRampTexture(
	initial: ResolvedColor,
	size = 64,
	name = 'kymo-ramp'
): RampTexture {
	const entries = Math.max(1, Math.floor(size));
	const data = new Uint8Array(buildRampLut(initial, entries));
	let key = rampKey(initial);
	const texture = new THREE.DataTexture(
		data,
		entries,
		1,
		THREE.RGBAFormat,
		THREE.UnsignedByteType
	);
	texture.name = name;
	texture.minFilter = THREE.LinearFilter;
	texture.magFilter = THREE.LinearFilter;
	texture.wrapS = THREE.ClampToEdgeWrapping;
	texture.wrapT = THREE.ClampToEdgeWrapping;
	texture.generateMipmaps = false;
	texture.flipY = false;
	texture.needsUpdate = true;

	return {
		texture,
		size: entries,
		update(ramp: ResolvedColor): THREE.DataTexture {
			const nextKey = rampKey(ramp);
			if (nextKey !== key) {
				key = nextKey;
				data.set(buildRampLut(ramp, entries));
				texture.needsUpdate = true;
			}
			return texture;
		},
		dispose(): void {
			texture.dispose();
		}
	};
}

/**
 * Optional overrides for {@link createShaderMaterial}; omitted fields use the layer-friendly defaults documented per
 * field.
 */
export type ShaderMaterialOptions = {
	/** Vertex shader source; defaults to {@link VERTEX_SHADER} (UV passthrough for a unit quad). */
	vertexShader?: string;
	/** Whether the material is alpha blended; defaults to `true`. */
	transparent?: boolean;
	/** Whether to test the depth buffer; defaults to `false` (2D layers draw in submission order). */
	depthTest?: boolean;
	/** Whether to write the depth buffer; defaults to `false`. */
	depthWrite?: boolean;
	/** Face culling side; defaults to `THREE.DoubleSide`. */
	side?: THREE.Side;
	/** three.js blending setup; defaults to `THREE.NormalBlending`. */
	blending?: THREE.Blending;
	/** Whether renderer tone mapping applies; defaults to `false` so layer colors stay direct. */
	toneMapped?: boolean;
};

/**
 * Generic shader material factory with no baked paint uniforms. Defaults to the transparent, depth-test-off,
 * depth-write-off, double-sided, normal-blended, tone-map-disabled configuration layers use for 2D quads.
 */
export function createShaderMaterial(
	fragmentShader: string,
	uniforms: Record<string, THREE.IUniform> = {},
	options: ShaderMaterialOptions = {}
): THREE.ShaderMaterial {
	return new THREE.ShaderMaterial({
		vertexShader: options.vertexShader ?? VERTEX_SHADER,
		fragmentShader,
		uniforms,
		transparent: options.transparent ?? true,
		depthTest: options.depthTest ?? false,
		depthWrite: options.depthWrite ?? false,
		side: options.side ?? THREE.DoubleSide,
		blending: options.blending ?? THREE.NormalBlending,
		toneMapped: options.toneMapped ?? false
	});
}

/**
 * Fresh standard frame uniform set: `uTime` in seconds since scene start (initial 0), `uOpacity` clamped by
 * {@link updateFrameUniforms} to 0..1 (initial 1) and `uSize` in CSS pixels (initial 1x1). Pair with
 * {@link updateFrameUniforms} per frame.
 */
export function createFrameUniforms(): {
	/** Scene time in seconds since the scene started; initially `0`. */
	uTime: THREE.IUniform<number>;
	/** Transform opacity clamped to `0..1` when updated; initially `1`. */
	uOpacity: THREE.IUniform<number>;
	/** Layer box size in CSS pixels, clamped to at least `1x1` when updated; initially `(1, 1)`. */
	uSize: THREE.IUniform<THREE.Vector2>;
} {
	return {
		uTime: { value: 0 },
		uOpacity: { value: 1 },
		uSize: { value: new THREE.Vector2(1, 1) }
	};
}

/**
 * Update any of the standard `uTime`/`uOpacity`/`uSize` uniforms present on `material`. Opacity is clamped to `0..1`
 * (non-finite values become `1`) and size is clamped to at least 1 CSS pixel; missing uniforms are ignored.
 */
export function updateFrameUniforms(
	material: THREE.ShaderMaterial,
	options: {
		/** Scene time in seconds since the scene started, assigned verbatim to `uTime` (non-finite values are not sanitized). */
		time: number;
		/**
		 * Transform opacity assigned to `uOpacity` after clamping to `0..1`; non-finite values fall back to `1`.
		 */
		opacity: number;
		/** Layer box width in CSS pixels assigned to `uSize.x`, clamped to at least `1`. */
		width: number;
		/** Layer box height in CSS pixels assigned to `uSize.y`, clamped to at least `1`. */
		height: number;
	}
): void {
	const u = material.uniforms;
	if (u.uTime) u.uTime.value = options.time;
	if (u.uOpacity) {
		u.uOpacity.value = Math.min(
			1,
			Math.max(0, Number.isFinite(options.opacity) ? options.opacity : 1)
		);
	}
	if (u.uSize) {
		(u.uSize.value as THREE.Vector2).set(
			Math.max(1, options.width),
			Math.max(1, options.height)
		);
	}
}

/**
 * Map a supported layer {@link BlendMode} onto three.js material blending: `normal` → normal, `add` → additive,
 * `multiply` → custom `dst * src` with `1 - srcAlpha` destination retention (works for straight-alpha materials; three's
 * built-in multiply mode requires `premultipliedAlpha = true`), `screen` → custom `1 - dst` source factor plus
 * destination with additive blending. Alpha factors are set explicitly so switching modes on a reused material cannot
 * leak stale factors. Unknown runtime values outside the declared modes fall back to normal blending.
 */
export function applyBlendMode(material: THREE.Material, blend: BlendMode): void {
	switch (blend) {
		case 'add':
			material.blending = THREE.AdditiveBlending;
			break;
		case 'multiply':
			material.blending = THREE.CustomBlending;
			material.blendSrc = THREE.DstColorFactor;
			material.blendDst = THREE.OneMinusSrcAlphaFactor;
			material.blendSrcAlpha = THREE.ZeroFactor;
			material.blendDstAlpha = THREE.OneFactor;
			material.blendEquation = THREE.AddEquation;
			material.blendEquationAlpha = THREE.AddEquation;
			break;
		case 'screen':
			material.blending = THREE.CustomBlending;
			material.blendSrc = THREE.OneMinusDstColorFactor;
			material.blendDst = THREE.OneFactor;
			material.blendSrcAlpha = THREE.OneFactor;
			material.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
			material.blendEquation = THREE.AddEquation;
			material.blendEquationAlpha = THREE.AddEquation;
			break;
		default:
			material.blending = THREE.NormalBlending;
			break;
	}
}

/**
 * Traverse an object subtree and set every mesh material's `opacity`, force `transparent = true`, and apply `blend`.
 * Used by the scene rig for direct rendering; `opacity` is written as given (the scene passes a clamped transform
 * opacity or `1` when the composite effect path handles opacity instead).
 */
export function applyMaterialState(
	object: THREE.Object3D,
	opacity: number,
	blend: BlendMode
): void {
	object.traverse((child) => {
		const mesh = child as THREE.Mesh;
		const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
		const materials = Array.isArray(material) ? material : material ? [material] : [];
		for (const item of materials) {
			item.opacity = opacity;
			item.transparent = true;
			applyBlendMode(item, blend);
		}
	});
}

/**
 * Traverse an object subtree and dispose every mesh geometry and material found. Textures and render targets are not
 * disposed here; layers or wrappers must dispose those themselves.
 */
export function disposeObject(object: THREE.Object3D): void {
	object.traverse((child) => {
		const mesh = child as THREE.Mesh;
		mesh.geometry?.dispose?.();
		const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
		const materials = Array.isArray(material) ? material : material ? [material] : [];
		for (const item of materials) item.dispose();
	});
}
