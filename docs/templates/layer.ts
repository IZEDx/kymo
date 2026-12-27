// Minimal copyable Kymo layer template (not compiled into the package).
import * as THREE from 'three';
import {
	color,
	createDefaultRegistry,
	createFrameUniforms,
	createRampTexture,
	createShaderMaterial,
	createViewTexture,
	DATA_GLSL,
	defineLayer,
	isColorValue,
	pickColorInput,
	RAMP_GLSL,
	resolveColor,
	spectralViewData,
	spectralViewSchema,
	updateFrameUniforms,
	type ColorInput,
	type Palette,
	type ResolvedColor,
	type SpectralView
} from 'kymo';

type PulseParams = { gain: number };
type PulsePaint = {
	style: 'fill' | 'line';
	thickness: number;
	foreground: ColorInput;
	palette?: Palette;
};
type ResolvedPulsePaint = {
	style: 'fill' | 'line';
	thickness: number;
	foreground: ResolvedColor;
};
type PulseView = SpectralView;

const DEFAULT_PAINT: PulsePaint = {
	style: 'fill',
	thickness: 2,
	foreground: color('#7c8cf8', { opacity: 0.9 })
};

const FRAGMENT = /* glsl */ `
	${RAMP_GLSL}
	${DATA_GLSL}
	uniform sampler2D uForeground;
	uniform sampler2D uData;
	uniform float uDataWidth;
	uniform float uGain;
	uniform float uThickness;
	uniform float uOpacity;
	uniform vec2 uSize;
	varying vec2 vUv;

	void main() {
		float level = clamp(viewAt(uData, uDataWidth, vUv.x, 0.0).r * uGain, 0.0, 1.0);
		float aa = max(0.0025, fwidth(level) * 0.75);
		float fillMask = 1.0 - smoothstep(level - aa, level + aa, vUv.y);
		float lineHalf = max(uThickness * 0.5, 0.7) / max(uSize.y, 1.0);
		float lineMask = 1.0 - smoothstep(lineHalf - aa, lineHalf + aa, abs(vUv.y - level));
		float alpha = max(fillMask, lineMask) * step(0.002, level) * uOpacity;
		if (alpha <= 0.001) discard;
		gl_FragColor = vec4(rampAt(uForeground, vUv.y).rgb, alpha);
	}
`;

export const pulseBars = defineLayer<PulseParams, PulsePaint, PulseView, ResolvedPulsePaint>({
	type: 'pulse-bars',
	name: 'Pulse bars',
	description: 'A minimal spectrum-driven layer with layer-owned params, paint and view.',
	defaults: { gain: 1 },
	validate(input) {
		const raw =
			typeof input === 'object' && input !== null ? (input as Record<string, unknown>) : {};
		return {
			gain:
				typeof raw.gain === 'number' && Number.isFinite(raw.gain)
					? Math.min(3, Math.max(0, raw.gain))
					: 1
		};
	},
	view: spectralViewSchema({ minHz: 40, maxHz: 8000, bands: 32 }),
	data: spectralViewData,
	paint: {
		defaults: DEFAULT_PAINT,
		validate(input) {
			const raw =
				typeof input === 'object' && input !== null
					? (input as Record<string, unknown>)
					: {};
			const palette =
				typeof raw.palette === 'object' && raw.palette !== null
					? (raw.palette as Palette)
					: undefined;
			return {
				style: raw.style === 'line' ? 'line' : 'fill',
				thickness:
					typeof raw.thickness === 'number' && Number.isFinite(raw.thickness)
						? Math.min(12, Math.max(0.5, raw.thickness))
						: DEFAULT_PAINT.thickness,
				foreground: pickColorInput(
					isColorValue(raw.foreground) ? raw.foreground : undefined,
					palette,
					['foreground', 'accent'],
					DEFAULT_PAINT.foreground
				)
			};
		},
		resolve(paint) {
			return {
				style: paint.style,
				thickness: paint.thickness,
				foreground: resolveColor(paint.foreground, DEFAULT_PAINT.foreground)
			};
		}
	},
	params: { gain: { label: 'Gain', min: 0, max: 3, step: 0.01, default: 1 } },
	anchors: ['fill', 'bottom', 'center'],
	cost: 'low',
	create(context) {
		void context;
		const foreground = createRampTexture(
			resolveColor(DEFAULT_PAINT.foreground),
			64,
			'pulse-foreground'
		);
		const data = createViewTexture(32);
		const material = createShaderMaterial(FRAGMENT, {
			...createFrameUniforms(),
			uForeground: { value: foreground.texture },
			uData: { value: data.texture },
			uDataWidth: { value: 32 },
			uGain: { value: 1 },
			uThickness: { value: DEFAULT_PAINT.thickness }
		});
		const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
		mesh.frustumCulled = false;

		return {
			object: mesh,
			update(frame) {
				if (!frame.spectrum) return;
				data.update(frame.spectrum);
				foreground.update(frame.paint.foreground);
				material.uniforms.uForeground.value = foreground.texture;
				material.uniforms.uData.value = data.texture;
				material.uniforms.uDataWidth.value = data.width;
				material.uniforms.uGain.value = Math.max(0, frame.params.gain);
				material.uniforms.uThickness.value = Math.max(0.5, frame.paint.thickness);
				updateFrameUniforms(material, {
					time: frame.time,
					opacity: frame.transform.opacity,
					width: frame.width,
					height: frame.height
				});
			},
			dispose() {
				foreground.dispose();
				data.dispose();
				material.dispose();
				mesh.geometry.dispose();
			}
		};
	}
});

// Register with a normal registry:
//   const registry = createPulseRegistry();
//   <Scene {analyzer} {registry}><Layer type="pulse-bars" /></Scene>
export function createPulseRegistry() {
	return createDefaultRegistry().register(pulseBars);
}
