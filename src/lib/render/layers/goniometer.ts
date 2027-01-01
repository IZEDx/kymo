import * as THREE from 'three';
import {
	color,
	resolveColor,
	type ColorInput,
	type Palette,
	type ResolvedColor
} from '../../core/paint.js';
import { defineLayer, type LayerFrame } from '../../core/layer.js';
import {
	RAMP_GLSL,
	createFrameUniforms,
	createRampTexture,
	createShaderMaterial,
	updateFrameUniforms
} from '../gfx.js';
import { quadMesh } from './helpers.js';
import {
	asRecord,
	booleanFrom,
	colorInputField,
	enumFrom,
	numberIn,
	paletteFrom
} from './schema.js';
import { stereoGoniometerPoint } from './spatial-helpers.js';

const DEFAULT_POINTS = 512;

const PLANE_FRAGMENT = /* glsl */ `
	${RAMP_GLSL}
	uniform sampler2D uRing;
	uniform sampler2D uAxes;
	uniform sampler2D uDiagonals;
	uniform float uRadius;
	uniform float uRingWidth;
	uniform float uAxesWidth;
	uniform float uDiagonalWidth;
	uniform float uShowRing;
	uniform float uShowAxes;
	uniform float uShowDiagonals;
	uniform float uOpacity;
	uniform vec2 uSize;
	varying vec2 vUv;

	void over(inout vec3 col, inout float alpha, vec3 c, float a) {
		if (a <= 0.0001) return;
		float outAlpha = a + alpha * (1.0 - a);
		if (outAlpha <= 0.0001) return;
		col = (c * a + col * alpha * (1.0 - a)) / outAlpha;
		alpha = outAlpha;
	}

	float lineMask(float distance, float halfWidth, float aa) {
		return 1.0 - smoothstep(halfWidth, halfWidth + aa, distance);
	}

	void main() {
		float minDim = max(min(uSize.x, uSize.y), 1.0);
		vec2 local = (vUv - 0.5) * uSize / minDim;
		float radius = max(uRadius, 0.05) * 0.5;
		float r = length(local);
		float aa = 1.5 / minDim;
		float inside = 1.0 - smoothstep(radius - aa, radius + aa, r);

		float ringHalf = max(uRingWidth * 0.5, 0.5) / minDim;
		float ring = lineMask(abs(r - radius), ringHalf, aa);
		float axesHalf = max(uAxesWidth * 0.5, 0.5) / minDim;
		float axes = max(
			lineMask(abs(local.x), axesHalf, aa),
			lineMask(abs(local.y), axesHalf, aa)
		) * inside;
		float diagonalHalf = max(uDiagonalWidth * 0.5, 0.5) / minDim;
		float diagonals = max(
			lineMask(abs(local.x - local.y) * 0.70710678, diagonalHalf, aa),
			lineMask(abs(local.x + local.y) * 0.70710678, diagonalHalf, aa)
		) * inside;

		vec3 col = vec3(0.0);
		float alpha = 0.0;
		if (uShowRing > 0.5) {
			vec4 ringColor = rampAt(uRing, 0.0);
			over(col, alpha, ringColor.rgb, ring * ringColor.a);
		}
		if (uShowAxes > 0.5) {
			vec4 axesColor = rampAt(uAxes, 0.0);
			over(col, alpha, axesColor.rgb, axes * axesColor.a);
		}
		if (uShowDiagonals > 0.5) {
			vec4 diagonalColor = rampAt(uDiagonals, 0.0);
			over(col, alpha, diagonalColor.rgb, diagonals * diagonalColor.a);
		}
		alpha *= uOpacity;
		if (alpha <= 0.001) discard;
		gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
	}
`;

const POINTS_VERTEX = /* glsl */ `
	attribute float aT;
	uniform float uPointSize;
	varying float vT;
	void main() {
		vT = aT;
		gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
		gl_PointSize = max(uPointSize, 1.0);
	}
`;

const POINTS_FRAGMENT = /* glsl */ `
	${RAMP_GLSL}
	uniform sampler2D uPoints;
	uniform float uOpacity;
	varying float vT;
	void main() {
		vec2 c = gl_PointCoord - 0.5;
		float d = length(c);
		vec4 pointColor = rampAt(uPoints, vT);
		float alpha = (1.0 - smoothstep(0.28, 0.5, d)) * uOpacity * pointColor.a;
		if (alpha <= 0.001) discard;
		gl_FragColor = vec4(pointColor.rgb, alpha);
	}
`;

const CURVE_VERTEX = /* glsl */ `
	attribute float aT;
	varying float vT;
	void main() {
		vT = aT;
		gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
	}
`;

const CURVE_FRAGMENT = /* glsl */ `
	${RAMP_GLSL}
	uniform sampler2D uCurve;
	uniform float uOpacity;
	varying float vT;
	void main() {
		vec4 curveColor = rampAt(uCurve, vT);
		float alpha = uOpacity * curveColor.a;
		if (alpha <= 0.001) discard;
		gl_FragColor = vec4(curveColor.rgb, alpha);
	}
`;

/**
 * Which geometry the goniometer draws: `'points'` shows the additive point cloud, `'curve'` shows only the connected
 * line trace, and `'both'` shows the point cloud over the curve. The ring/axes/diagonals plane is governed separately
 * by their `show` flags.
 */
export type GoniometerStyle = 'points' | 'curve' | 'both';

/**
 * Input paint for the `goniometer` layer. Color fields accept `ColorInput` and resolve to ramps; an optional
 * `palette` supplies role fallbacks (`points.color` ← `points`/`accent`/`foreground`, `curve.color` ←
 * `curve`/`points`/`accent`/`foreground`, `ring.color` ← `ring`/`grid`/`foreground`, `axes.color` ←
 * `axes`/`grid`/`foreground`, `diagonals.color` ← `diagonals`/`grid`/`foreground`), with explicit fields overriding
 * palette roles.
 */
export type GoniometerPaint = {
	/** Trace geometry style; defaults to `'points'`. */
	style: GoniometerStyle;
	/** Additive point-cloud styling for stereo sample points. */
	points: {
		/**
		 * Point color or gradient, default `#7c8cf8`. Sampled per point by `level` (normalized radial distance 0..1
		 * from the origin after gain), so gradients radiate outward from centre to edge. Palette fallback: `points`,
		 * then `accent`, then `foreground`.
		 */
		color: ColorInput;
		/**
		 * Point sprite size as `gl_PointSize`, validated to `1..16` (default `3.2`). Rendered as a soft additive circular
		 * dot; `gl_PointSize` is in framebuffer pixels, so it is not DPI-normalized by the scene pixel ratio.
		 */
		size: number;
		/**
		 * Stereo mapping gain, validated to `0..4` (default `1`). Multiplies side (x) and mid (y) sample values in
		 * `stereoGoniometerPoint`; coordinates are clamped to `±1.5` before scaling, and values beyond the plot box are
		 * clipped by the quad. It also affects each point's radial `level` color coordinate. Reacts through
		 * `paint:points.gain`.
		 */
		gain: number;
		/**
		 * Point-cloud opacity multiplier, validated to `0..1` (default `0.85`). Combined with the layer transform opacity
		 * for point alpha.
		 */
		opacity: number;
	};
	/** Connected waveform line styling (unit-width three.js line, one vertex per resampled sample). */
	curve: {
		/**
		 * Curve color or gradient, default `#7c8cf8`. Sampled per vertex by its radial `level` 0..1. Palette fallback:
		 * `curve`, then `points`, then `accent`, then `foreground`.
		 */
		color: ColorInput;
		/**
		 * Curve opacity multiplier, validated to `0..1` (default `0.7`), combined with the layer transform opacity for
		 * line alpha.
		 */
		opacity: number;
	};
	/** Outer reference circle of the goniometer disc. */
	ring: {
		/** Whether the ring is drawn; defaults to `true`. */
		show: boolean;
		/**
		 * Ring color or gradient sampled at position 0, default `#e6ebff` at 65% opacity. Palette fallback: `ring`, then
		 * `grid`, then `foreground`.
		 */
		color: ColorInput;
		/** Ring stroke width in CSS pixels, validated to `0.5..16` (default `1.5`); minimum 0.5 px in shader. */
		thickness: number;
	};
	/** Horizontal (mid) and vertical (side) crosshair axes clipped inside the ring circle. */
	axes: {
		/** Whether the axes are drawn; defaults to `true`. */
		show: boolean;
		/**
		 * Axes color or gradient sampled at position 0, default `#e6ebff` at 28% opacity. Palette fallback: `axes`, then
		 * `grid`, then `foreground`.
		 */
		color: ColorInput;
		/** Axis stroke width in CSS pixels, validated to `0.5..16` (default `1`); drawn only inside the ring. */
		thickness: number;
	};
	/** ±45° diagonal reference lines (L/R correlation diagonals) clipped inside the ring circle. */
	diagonals: {
		/** Whether the diagonals are drawn; defaults to `true`. */
		show: boolean;
		/**
		 * Diagonal color or gradient sampled at position 0, default `#e6ebff` at 18% opacity. Palette fallback:
		 * `diagonals`, then `grid`, then `foreground`.
		 */
		color: ColorInput;
		/** Diagonal stroke width in CSS pixels, validated to `0.5..16` (default `1`); drawn only inside the ring. */
		thickness: number;
	};
	/** Optional semantic palette roles consumed by validation for the five color slots above. */
	palette?: Palette;
};

/**
 * Resolved paint for the `goniometer` layer: every color slot (`points`, `curve`, `ring`, `axes`, `diagonals`) is a
 * normalized {@link ResolvedColor} ramp with numeric hue/opacity leaves; `palette` is consumed; sizes, gains,
 * thicknesses, opacities and show flags retain validated values.
 */
export type ResolvedGoniometerPaint = {
	/** Validated geometry style. */
	style: GoniometerStyle;
	/** Resolved point-cloud styling. */
	points: {
		/** Resolved point ramp sampled by radial `level`. */
		color: ResolvedColor;
		/** Point sprite size in framebuffer pixels. */
		size: number;
		/** Stereo mapping gain applied in `stereoGoniometerPoint`. */
		gain: number;
		/** Point opacity multiplier `0..1`. */
		opacity: number;
	};
	/** Resolved curve styling. */
	curve: {
		/** Resolved curve ramp sampled per vertex by radial `level`. */
		color: ResolvedColor;
		/** Curve opacity multiplier `0..1`. */
		opacity: number;
	};
	/** Resolved ring styling. */
	ring: {
		/** Whether the ring is drawn. */
		show: boolean;
		/** Resolved flat ring ramp sampled at `t = 0`. */
		color: ResolvedColor;
		/** Ring stroke width in CSS pixels. */
		thickness: number;
	};
	/** Resolved axes styling. */
	axes: {
		/** Whether the axes are drawn. */
		show: boolean;
		/** Resolved flat axes ramp sampled at `t = 0`. */
		color: ResolvedColor;
		/** Axis stroke width in CSS pixels. */
		thickness: number;
	};
	/** Resolved diagonals styling. */
	diagonals: {
		/** Whether the diagonals are drawn. */
		show: boolean;
		/** Resolved flat diagonals ramp sampled at `t = 0`. */
		color: ResolvedColor;
		/** Diagonal stroke width in CSS pixels. */
		thickness: number;
	};
};

/** Validated parameters for the `goniometer` layer, which plots stereo vectorscope points and a curve on a disc. */
export type GoniometerParams = {
	/**
	 * Plot radius as a fraction of half the shorter layer-box dimension, validated to `0.05..1.5` (default `0.82`).
	 * Scales the ring circle, axes/diagonal clip boundary and point/curve positions; values above `1` push the ring
	 * beyond the layer box where the quad clips it.
	 */
	radius: number;
};

/**
 * View options for the `goniometer` layer (no spectral view is allocated). Selects how much recent stereo waveform
 * history is mapped into the vectorscope and how many sample points are read per frame.
 */
export type GoniometerView = {
	/**
	 * Rolling time-domain window length in seconds, validated to `0.005..2` (default `0.035`). The analyzer's waveform
	 * ring is read for left and right channels across this window; short windows emphasize transients, longer windows
	 * trace full cycles.
	 */
	windowSeconds: number;
	/**
	 * Number of stereo sample points read per frame from each channel, rounded and validated to `32..2048` (default
	 * `512`). Drives the point count and curve vertices; resized buffers/attributes are rebuilt when changed.
	 */
	points: number;
};

const STYLES: readonly GoniometerStyle[] = ['points', 'curve', 'both'];

const DEFAULT_PAINT: GoniometerPaint = {
	style: 'points',
	points: { color: '#7c8cf8', size: 3.2, gain: 1, opacity: 0.85 },
	curve: { color: '#7c8cf8', opacity: 0.7 },
	ring: { show: true, color: color('#e6ebff', { opacity: 0.65 }), thickness: 1.5 },
	axes: { show: true, color: color('#e6ebff', { opacity: 0.28 }), thickness: 1 },
	diagonals: { show: true, color: color('#e6ebff', { opacity: 0.18 }), thickness: 1 }
};

const DEFAULT_PARAMS: GoniometerParams = { radius: 0.82 };
const DEFAULT_VIEW: GoniometerView = { windowSeconds: 0.035, points: DEFAULT_POINTS };

function validatePaint(input: unknown): Partial<GoniometerPaint> {
	const raw = asRecord(input);
	const palette = paletteFrom(raw);
	const rawPoints = asRecord(raw.points);
	const rawCurve = asRecord(raw.curve);
	const rawRing = asRecord(raw.ring);
	const rawAxes = asRecord(raw.axes);
	const rawDiagonals = asRecord(raw.diagonals);
	return {
		style: enumFrom(raw.style, STYLES, DEFAULT_PAINT.style),
		points: {
			color: colorInputField(
				rawPoints.color,
				palette,
				['points', 'accent', 'foreground'],
				DEFAULT_PAINT.points.color
			),
			size: numberIn(rawPoints.size, DEFAULT_PAINT.points.size, 1, 16),
			gain: numberIn(rawPoints.gain, DEFAULT_PAINT.points.gain, 0, 4),
			opacity: numberIn(rawPoints.opacity, DEFAULT_PAINT.points.opacity, 0, 1)
		},
		curve: {
			color: colorInputField(
				rawCurve.color,
				palette,
				['curve', 'points', 'accent', 'foreground'],
				DEFAULT_PAINT.curve.color
			),
			opacity: numberIn(rawCurve.opacity, DEFAULT_PAINT.curve.opacity, 0, 1)
		},
		ring: {
			show: booleanFrom(rawRing.show, DEFAULT_PAINT.ring.show),
			color: colorInputField(
				rawRing.color,
				palette,
				['ring', 'grid', 'foreground'],
				DEFAULT_PAINT.ring.color
			),
			thickness: numberIn(rawRing.thickness, DEFAULT_PAINT.ring.thickness, 0.5, 16)
		},
		axes: {
			show: booleanFrom(rawAxes.show, DEFAULT_PAINT.axes.show),
			color: colorInputField(
				rawAxes.color,
				palette,
				['axes', 'grid', 'foreground'],
				DEFAULT_PAINT.axes.color
			),
			thickness: numberIn(rawAxes.thickness, DEFAULT_PAINT.axes.thickness, 0.5, 16)
		},
		diagonals: {
			show: booleanFrom(rawDiagonals.show, DEFAULT_PAINT.diagonals.show),
			color: colorInputField(
				rawDiagonals.color,
				palette,
				['diagonals', 'grid', 'foreground'],
				DEFAULT_PAINT.diagonals.color
			),
			thickness: numberIn(rawDiagonals.thickness, DEFAULT_PAINT.diagonals.thickness, 0.5, 16)
		}
	};
}

function resolvePaint(paint: GoniometerPaint): ResolvedGoniometerPaint {
	return {
		style: paint.style,
		points: {
			color: resolveColor(paint.points.color, DEFAULT_PAINT.points.color),
			size: paint.points.size,
			gain: paint.points.gain,
			opacity: paint.points.opacity
		},
		curve: {
			color: resolveColor(paint.curve.color, DEFAULT_PAINT.curve.color),
			opacity: paint.curve.opacity
		},
		ring: {
			show: paint.ring.show,
			color: resolveColor(paint.ring.color, DEFAULT_PAINT.ring.color),
			thickness: paint.ring.thickness
		},
		axes: {
			show: paint.axes.show,
			color: resolveColor(paint.axes.color, DEFAULT_PAINT.axes.color),
			thickness: paint.axes.thickness
		},
		diagonals: {
			show: paint.diagonals.show,
			color: resolveColor(paint.diagonals.color, DEFAULT_PAINT.diagonals.color),
			thickness: paint.diagonals.thickness
		}
	};
}

/**
 * Built-in `goniometer` layer definition (cost `'medium'`, anchors `center`/`fill`). Allocates no spectral view;
 * reads left/right stereo samples from the waveform ring, maps each pair to side (x) and mid (y) coordinates via
 * `stereoGoniometerPoint` (positive x right-heavy, positive y loud mid), and draws a ring/axes/diagonals plane plus
 * additive points and/or a curve. Does not render correlation/width/balance meters (use `spatial-meters`). Owns
 * `GoniometerParams`, `GoniometerView` and `GoniometerPaint`.
 */
export const goniometerDefinition = defineLayer<
	GoniometerParams,
	GoniometerPaint,
	GoniometerView,
	ResolvedGoniometerPaint
>({
	type: 'goniometer',
	name: 'Goniometer',
	description:
		'Stereo left/right vectorscope point cloud and curve with a ring, axes and diagonals.',
	defaults: DEFAULT_PARAMS,
	validate(input) {
		const raw = asRecord(input);
		return { radius: numberIn(raw.radius, DEFAULT_PARAMS.radius, 0.05, 1.5) };
	},
	view: {
		defaults: DEFAULT_VIEW,
		validate(input) {
			const raw = asRecord(input);
			return {
				windowSeconds: numberIn(raw.windowSeconds, DEFAULT_VIEW.windowSeconds, 0.005, 2),
				points: Math.round(numberIn(raw.points, DEFAULT_VIEW.points, 32, 2048))
			};
		}
	},
	paint: {
		defaults: DEFAULT_PAINT,
		validate: validatePaint,
		resolve: resolvePaint
	},
	anchors: ['center'],
	lockedDimensions: true,
	cost: 'medium',
	params: {
		radius: { label: 'Radius', min: 0.05, max: 1.5, step: 0.01, default: 0.82 }
	},
	create(context) {
		void context;
		const ringTexture = createRampTexture(
			resolveColor(DEFAULT_PAINT.ring.color),
			64,
			'goniometer-ring'
		);
		const axesTexture = createRampTexture(
			resolveColor(DEFAULT_PAINT.axes.color),
			64,
			'goniometer-axes'
		);
		const diagonalTexture = createRampTexture(
			resolveColor(DEFAULT_PAINT.diagonals.color),
			64,
			'goniometer-diagonals'
		);
		const pointTexture = createRampTexture(
			resolveColor(DEFAULT_PAINT.points.color),
			64,
			'goniometer-points'
		);
		const curveTexture = createRampTexture(
			resolveColor(DEFAULT_PAINT.curve.color),
			64,
			'goniometer-curve'
		);
		const planeMaterial = createShaderMaterial(PLANE_FRAGMENT, {
			...createFrameUniforms(),
			uRing: { value: ringTexture.texture },
			uAxes: { value: axesTexture.texture },
			uDiagonals: { value: diagonalTexture.texture },
			uRadius: { value: DEFAULT_PARAMS.radius },
			uRingWidth: { value: DEFAULT_PAINT.ring.thickness },
			uAxesWidth: { value: DEFAULT_PAINT.axes.thickness },
			uDiagonalWidth: { value: DEFAULT_PAINT.diagonals.thickness },
			uShowRing: { value: 1 },
			uShowAxes: { value: 1 },
			uShowDiagonals: { value: 1 }
		});
		const plane = quadMesh(planeMaterial);
		plane.userData.localOrder = 0;

		let positions = new Float32Array(DEFAULT_POINTS * 3);
		let levels = new Float32Array(DEFAULT_POINTS);
		const geometry = new THREE.BufferGeometry();
		geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
		geometry.setAttribute('aT', new THREE.BufferAttribute(levels, 1));

		const pointsMaterial = createShaderMaterial(
			POINTS_FRAGMENT,
			{
				uPoints: { value: pointTexture.texture },
				uPointSize: { value: DEFAULT_PAINT.points.size },
				uOpacity: { value: DEFAULT_PAINT.points.opacity }
			},
			{
				vertexShader: POINTS_VERTEX,
				blending: THREE.AdditiveBlending,
				depthTest: false,
				depthWrite: false
			}
		);
		const points = new THREE.Points(geometry, pointsMaterial);
		points.frustumCulled = false;
		points.userData.localOrder = 2;

		const curveMaterial = createShaderMaterial(
			CURVE_FRAGMENT,
			{
				uCurve: { value: curveTexture.texture },
				uOpacity: { value: DEFAULT_PAINT.curve.opacity }
			},
			{
				vertexShader: CURVE_VERTEX,
				depthTest: false,
				depthWrite: false
			}
		);
		const curve = new THREE.Line(geometry, curveMaterial);
		curve.frustumCulled = false;
		curve.userData.localOrder = 1;

		const object = new THREE.Group();
		object.add(plane);
		object.add(curve);
		object.add(points);

		return {
			object,
			update(frame: LayerFrame<GoniometerParams, ResolvedGoniometerPaint, GoniometerView>) {
				const paint = frame.paint;
				const params = frame.params;
				ringTexture.update(paint.ring.color);
				axesTexture.update(paint.axes.color);
				diagonalTexture.update(paint.diagonals.color);
				pointTexture.update(paint.points.color);
				curveTexture.update(paint.curve.color);
				updateFrameUniforms(planeMaterial, {
					time: frame.time,
					opacity: frame.transform.opacity,
					width: frame.width,
					height: frame.height
				});
				planeMaterial.uniforms.uRing.value = ringTexture.texture;
				planeMaterial.uniforms.uAxes.value = axesTexture.texture;
				planeMaterial.uniforms.uDiagonals.value = diagonalTexture.texture;
				planeMaterial.uniforms.uRadius.value = Math.max(0.05, params.radius);
				planeMaterial.uniforms.uRingWidth.value = Math.max(0.5, paint.ring.thickness);
				planeMaterial.uniforms.uAxesWidth.value = Math.max(0.5, paint.axes.thickness);
				planeMaterial.uniforms.uDiagonalWidth.value = Math.max(
					0.5,
					paint.diagonals.thickness
				);
				planeMaterial.uniforms.uShowRing.value = paint.ring.show ? 1 : 0;
				planeMaterial.uniforms.uShowAxes.value = paint.axes.show ? 1 : 0;
				planeMaterial.uniforms.uShowDiagonals.value = paint.diagonals.show ? 1 : 0;

				points.visible = paint.style !== 'curve';
				curve.visible = paint.style !== 'points';
				pointsMaterial.uniforms.uPoints.value = pointTexture.texture;
				pointsMaterial.uniforms.uPointSize.value = paint.points.size;
				pointsMaterial.uniforms.uOpacity.value =
					frame.transform.opacity * paint.points.opacity;
				curveMaterial.uniforms.uCurve.value = curveTexture.texture;
				curveMaterial.uniforms.uOpacity.value =
					frame.transform.opacity * paint.curve.opacity;

				const pointCount = Math.max(2, Math.round(frame.view.points));
				const left = frame.waveformWindow({
					seconds: frame.view.windowSeconds,
					points: pointCount,
					channel: 'left'
				}).samples;
				const right = frame.waveformWindow({
					seconds: frame.view.windowSeconds,
					points: pointCount,
					channel: 'right'
				}).samples;
				if (positions.length !== pointCount * 3) {
					positions = new Float32Array(pointCount * 3);
					levels = new Float32Array(pointCount);
					geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
					geometry.setAttribute('aT', new THREE.BufferAttribute(levels, 1));
				}
				const width = Math.max(1, frame.width);
				const height = Math.max(1, frame.height);
				const minDim = Math.min(width, height);
				const radius = Math.max(0.05, params.radius) * 0.5;
				const scaleX = (radius * minDim) / width;
				const scaleY = (radius * minDim) / height;
				for (let i = 0; i < pointCount; i += 1) {
					const point = stereoGoniometerPoint(
						left[i] ?? 0,
						right[i] ?? 0,
						paint.points.gain
					);
					const x = Math.max(-1.5, Math.min(1.5, point.x));
					const y = Math.max(-1.5, Math.min(1.5, point.y));
					positions[i * 3] = x * scaleX;
					positions[i * 3 + 1] = y * scaleY;
					positions[i * 3 + 2] = 0;
					levels[i] = point.level;
				}
				geometry.attributes.position.needsUpdate = true;
				geometry.attributes.aT.needsUpdate = true;
			},
			dispose() {
				geometry.dispose();
				pointsMaterial.dispose();
				curveMaterial.dispose();
				planeMaterial.dispose();
				plane.geometry.dispose();
				ringTexture.dispose();
				axesTexture.dispose();
				diagonalTexture.dispose();
				pointTexture.dispose();
				curveTexture.dispose();
			}
		};
	}
});
