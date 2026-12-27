import * as THREE from 'three';
import { color, colorCss, rampKey, resolveColor } from '../../core/paint.js';
import { defineLayer } from '../../core/layer.js';
import { RAMP_GLSL, createFrameUniforms, createRampTexture, createShaderMaterial, updateFrameUniforms } from '../gfx.js';
import { canvasKey, createGridCanvas, quadMesh } from './helpers.js';
import { asRecord, booleanFrom, colorInputField, enumFrom, numberIn, paletteFrom } from './schema.js';
import { formatMeterValue, meterFillRange, meterTickValues } from './spatial-helpers.js';
const FRAGMENT = /* glsl */ `
	${RAMP_GLSL}
	uniform sampler2D uTrack;
	uniform sampler2D uFill;
	uniform sampler2D uBackground;
	uniform float uShowBackground;
	uniform float uInset;
	uniform float uThickness;
	uniform float uShowCorrelation;
	uniform float uShowWidth;
	uniform float uShowBalance;
	uniform vec3 uRows;
	uniform vec2 uCorrelationRange;
	uniform vec2 uWidthRange;
	uniform vec2 uBalanceRange;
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

	float rectMask(
		float x,
		float y,
		float x0,
		float x1,
		float cy,
		float halfHeight,
		float aax,
		float aay
	) {
		if (x1 - x0 <= 0.0001) return 0.0;
		float mx = smoothstep(x0 - aax, x0 + aax, x) * (1.0 - smoothstep(x1 - aax, x1 + aax, x));
		float my = 1.0 - smoothstep(halfHeight, halfHeight + aay, abs(y - cy));
		return mx * my;
	}

	float fillMask(
		float x,
		float y,
		float x0,
		float span,
		float cy,
		float halfHeight,
		vec2 range,
		float aax,
		float aay
	) {
		if (range.y - range.x <= 0.0001) return 0.0;
		return rectMask(
			x,
			y,
			x0 + range.x * span,
			x0 + range.y * span,
			cy,
			halfHeight,
			aax,
			aay
		);
	}

	void main() {
		float aax = 1.0 / max(uSize.x, 1.0);
		float aay = 1.0 / max(uSize.y, 1.0);
		float x0 = clamp(uInset, 0.0, 0.45);
		float span = max(0.05, 1.0 - 2.0 * x0);
		float barHalf = max(uThickness * 0.5, 0.5) / max(uSize.y, 1.0);
		float fillHalf = max(barHalf * 0.62, 0.75 / max(uSize.y, 1.0));

		float trackMask = 0.0;
		float metersMask = 0.0;
		if (uShowCorrelation > 0.5) {
			trackMask = max(trackMask, rectMask(vUv.x, vUv.y, x0, x0 + span, uRows.x, barHalf, aax, aay));
			metersMask = max(
				metersMask,
				fillMask(vUv.x, vUv.y, x0, span, uRows.x, fillHalf, uCorrelationRange, aax, aay)
			);
		}
		if (uShowWidth > 0.5) {
			trackMask = max(trackMask, rectMask(vUv.x, vUv.y, x0, x0 + span, uRows.y, barHalf, aax, aay));
			metersMask = max(
				metersMask,
				fillMask(vUv.x, vUv.y, x0, span, uRows.y, fillHalf, uWidthRange, aax, aay)
			);
		}
		if (uShowBalance > 0.5) {
			trackMask = max(trackMask, rectMask(vUv.x, vUv.y, x0, x0 + span, uRows.z, barHalf, aax, aay));
			metersMask = max(
				metersMask,
				fillMask(vUv.x, vUv.y, x0, span, uRows.z, fillHalf, uBalanceRange, aax, aay)
			);
		}

		vec3 col = vec3(0.0);
		float alpha = 0.0;
		if (uShowBackground > 0.5) {
			vec4 background = rampAt(uBackground, 0.0);
			over(col, alpha, background.rgb, background.a);
		}
		vec4 track = rampAt(uTrack, 0.0);
		over(col, alpha, track.rgb, trackMask * track.a);
		float rampT = clamp((vUv.x - x0) / span, 0.0, 1.0);
		vec4 fill = rampAt(uFill, rampT);
		over(col, alpha, fill.rgb, metersMask * fill.a);

		alpha *= uOpacity;
		if (alpha <= 0.001) discard;
		gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
	}
`;
const METER_ORDER = ['correlation', 'width', 'balance'];
const METER_PARAM_KEYS = {
    correlation: 'showCorrelation',
    width: 'showWidth',
    balance: 'showBalance'
};
const METER_NAMES = {
    correlation: 'CORRELATION',
    width: 'WIDTH',
    balance: 'BALANCE'
};
const LABEL_PLACEMENTS = ['inside', 'above', 'below'];
const LABEL_FORMATS = ['decimal', 'percent'];
const DEFAULT_PARAMS = {
    showCorrelation: true,
    showWidth: true,
    showBalance: true
};
const DEFAULT_PAINT = {
    thickness: 6,
    inset: 0.12,
    background: { show: false, color: color('#0b0e1c', { opacity: 0.65 }) },
    track: { color: color('#e6ebff', { opacity: 0.16 }) },
    fill: { color: '#7c8cf8' },
    labels: {
        show: true,
        names: true,
        scale: true,
        color: color('#e6ebff', { opacity: 0.65 }),
        placement: 'above',
        format: 'decimal'
    }
};
function validatePaint(input) {
    const raw = asRecord(input);
    const palette = paletteFrom(raw);
    const rawBackground = asRecord(raw.background);
    const rawTrack = asRecord(raw.track);
    const rawFill = asRecord(raw.fill);
    const rawLabels = asRecord(raw.labels);
    return {
        thickness: numberIn(raw.thickness, DEFAULT_PAINT.thickness, 1, 64),
        inset: numberIn(raw.inset, DEFAULT_PAINT.inset, 0, 0.45),
        background: {
            show: booleanFrom(rawBackground.show, DEFAULT_PAINT.background.show),
            color: colorInputField(rawBackground.color, palette, ['background', 'panel', 'track'], DEFAULT_PAINT.background.color)
        },
        track: {
            color: colorInputField(rawTrack.color, palette, ['track', 'background', 'foreground'], DEFAULT_PAINT.track.color)
        },
        fill: {
            color: colorInputField(rawFill.color, palette, ['fill', 'meters', 'accent', 'foreground'], DEFAULT_PAINT.fill.color)
        },
        labels: {
            show: booleanFrom(rawLabels.show, DEFAULT_PAINT.labels.show),
            names: booleanFrom(rawLabels.names, DEFAULT_PAINT.labels.names),
            scale: booleanFrom(rawLabels.scale, DEFAULT_PAINT.labels.scale),
            color: colorInputField(rawLabels.color, palette, ['labels', 'text', 'foreground'], DEFAULT_PAINT.labels.color),
            placement: enumFrom(rawLabels.placement, LABEL_PLACEMENTS, DEFAULT_PAINT.labels.placement),
            format: enumFrom(rawLabels.format, LABEL_FORMATS, DEFAULT_PAINT.labels.format)
        }
    };
}
function resolvePaint(paint) {
    return {
        thickness: paint.thickness,
        inset: paint.inset,
        background: {
            show: paint.background.show,
            color: resolveColor(paint.background.color, DEFAULT_PAINT.background.color)
        },
        track: {
            color: resolveColor(paint.track.color, DEFAULT_PAINT.track.color)
        },
        fill: {
            color: resolveColor(paint.fill.color, DEFAULT_PAINT.fill.color)
        },
        labels: {
            show: paint.labels.show,
            names: paint.labels.names,
            scale: paint.labels.scale,
            color: resolveColor(paint.labels.color, DEFAULT_PAINT.labels.color),
            placement: paint.labels.placement,
            format: paint.labels.format
        }
    };
}
/**
 * Built-in `spatial-meters` layer definition (cost `'low'`, anchors `center`/`fill`). Allocates no spectral or
 * waveform view; reads the analyzer's `stereoCorrelation`, `width` and `balance` signals each frame, renders inset
 * track/fill bars in the shader and caches high-DPI canvas names/scale labels keyed on size, label config and
 * resolved colors. Independent of `goniometer`; there is no combined `spatial` layer. Owns `SpatialMetersParams` and
 * `SpatialMetersPaint` with no view options.
 */
export const spatialMetersDefinition = defineLayer({
    type: 'spatial-meters',
    name: 'Spatial meters',
    description: 'Stereo correlation, width and balance meters driven by analyzer signals.',
    defaults: DEFAULT_PARAMS,
    validate(input) {
        const raw = asRecord(input);
        return {
            showCorrelation: booleanFrom(raw.showCorrelation, DEFAULT_PARAMS.showCorrelation),
            showWidth: booleanFrom(raw.showWidth, DEFAULT_PARAMS.showWidth),
            showBalance: booleanFrom(raw.showBalance, DEFAULT_PARAMS.showBalance)
        };
    },
    paint: {
        defaults: DEFAULT_PAINT,
        validate: validatePaint,
        resolve: resolvePaint
    },
    anchors: ['center', 'fill'],
    cost: 'low',
    params: {
        showCorrelation: { label: 'Show correlation', default: true },
        showWidth: { label: 'Show width', default: true },
        showBalance: { label: 'Show balance', default: true }
    },
    create(context) {
        void context;
        const trackTexture = createRampTexture(resolveColor(DEFAULT_PAINT.track.color), 64, 'spatial-meters-track');
        const fillTexture = createRampTexture(resolveColor(DEFAULT_PAINT.fill.color), 64, 'spatial-meters-fill');
        const backgroundTexture = createRampTexture(resolveColor(DEFAULT_PAINT.background.color), 64, 'spatial-meters-background');
        const material = createShaderMaterial(FRAGMENT, {
            ...createFrameUniforms(),
            uTrack: { value: trackTexture.texture },
            uFill: { value: fillTexture.texture },
            uBackground: { value: backgroundTexture.texture },
            uShowBackground: { value: 0 },
            uInset: { value: DEFAULT_PAINT.inset },
            uThickness: { value: DEFAULT_PAINT.thickness },
            uShowCorrelation: { value: 1 },
            uShowWidth: { value: 1 },
            uShowBalance: { value: 1 },
            uRows: { value: new THREE.Vector3(5 / 6, 0.5, 1 / 6) },
            uCorrelationRange: { value: new THREE.Vector2(0.5, 0.5) },
            uWidthRange: { value: new THREE.Vector2(0, 0) },
            uBalanceRange: { value: new THREE.Vector2(0.5, 0.5) }
        });
        const mesh = quadMesh(material);
        mesh.userData.localOrder = 0;
        const labels = createGridCanvas(1);
        labels.mesh.userData.localOrder = 1;
        let labelKey = '';
        const drawLabels = (width, height, paint, visible) => {
            const key = canvasKey(width, height, [
                'spatial-meters',
                rampKey(paint.labels.color),
                paint.labels.names ? 1 : 0,
                paint.labels.scale ? 1 : 0,
                paint.labels.placement,
                paint.labels.format,
                paint.thickness.toFixed(2),
                paint.inset.toFixed(4),
                visible.join(',')
            ].join('|'));
            if (key === labelKey)
                return;
            labelKey = key;
            labels.redraw(width, height, (ctx, w, h) => {
                const x0 = Math.max(0, Math.min(0.45, paint.inset)) * w;
                const x1 = w - x0;
                const span = x1 - x0;
                const laneHeight = h / Math.max(1, visible.length);
                const barHalf = Math.max(paint.thickness * 0.5, 0.5);
                ctx.fillStyle = colorCss(paint.labels.color, 0);
                ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
                ctx.textBaseline = 'alphabetic';
                visible.forEach((kind, index) => {
                    const centerY = (index + 0.5) * laneHeight;
                    const laneBottom = (index + 1) * laneHeight;
                    if (paint.labels.names) {
                        ctx.textAlign = 'left';
                        const text = METER_NAMES[kind];
                        if (paint.labels.placement === 'inside') {
                            ctx.fillText(text, x0 + 6, centerY + 3.5);
                        }
                        else if (paint.labels.placement === 'below') {
                            ctx.fillText(text, x0, Math.min(centerY + barHalf + 12, laneBottom - 4));
                        }
                        else {
                            ctx.fillText(text, x0, Math.max(11, centerY - barHalf - 4));
                        }
                    }
                    if (paint.labels.scale) {
                        const ticks = meterTickValues(kind);
                        const baseline = laneBottom - 4;
                        ctx.textAlign = 'left';
                        ctx.fillText(formatMeterValue(kind, ticks[0], paint.labels.format), x0, baseline);
                        ctx.textAlign = 'center';
                        ctx.fillText(formatMeterValue(kind, ticks[1], paint.labels.format), x0 + span * 0.5, baseline);
                        ctx.textAlign = 'right';
                        ctx.fillText(formatMeterValue(kind, ticks[2], paint.labels.format), x1, baseline);
                    }
                });
            });
        };
        const object = new THREE.Group();
        object.add(mesh);
        object.add(labels.mesh);
        return {
            object,
            update(frame) {
                const params = frame.params;
                const paint = frame.paint;
                trackTexture.update(paint.track.color);
                fillTexture.update(paint.fill.color);
                backgroundTexture.update(paint.background.color);
                updateFrameUniforms(material, {
                    time: frame.time,
                    opacity: frame.transform.opacity,
                    width: frame.width,
                    height: frame.height
                });
                const visible = METER_ORDER.filter((kind) => params[METER_PARAM_KEYS[kind]]);
                const rowCenters = {
                    correlation: 0,
                    width: 0,
                    balance: 0
                };
                visible.forEach((kind, index) => {
                    rowCenters[kind] = 1 - (index + 0.5) / visible.length;
                });
                const correlationRange = meterFillRange('correlation', frame.signal('stereoCorrelation'));
                const widthRange = meterFillRange('width', frame.signal('width'));
                const balanceRange = meterFillRange('balance', frame.signal('balance'));
                material.uniforms.uTrack.value = trackTexture.texture;
                material.uniforms.uFill.value = fillTexture.texture;
                material.uniforms.uBackground.value = backgroundTexture.texture;
                material.uniforms.uShowBackground.value = paint.background.show ? 1 : 0;
                material.uniforms.uInset.value = Math.max(0, Math.min(0.45, paint.inset));
                material.uniforms.uThickness.value = Math.max(1, paint.thickness);
                material.uniforms.uShowCorrelation.value = params.showCorrelation ? 1 : 0;
                material.uniforms.uShowWidth.value = params.showWidth ? 1 : 0;
                material.uniforms.uShowBalance.value = params.showBalance ? 1 : 0;
                material.uniforms.uRows.value.set(rowCenters.correlation, rowCenters.width, rowCenters.balance);
                material.uniforms.uCorrelationRange.value.set(correlationRange.start, correlationRange.end);
                material.uniforms.uWidthRange.value.set(widthRange.start, widthRange.end);
                material.uniforms.uBalanceRange.value.set(balanceRange.start, balanceRange.end);
                const labelsVisible = paint.labels.show && visible.length > 0;
                labels.mesh.visible = labelsVisible;
                if (labelsVisible)
                    drawLabels(frame.width, frame.height, paint, visible);
            },
            dispose() {
                labels.dispose();
                trackTexture.dispose();
                fillTexture.dispose();
                backgroundTexture.dispose();
                material.dispose();
                mesh.geometry.dispose();
            }
        };
    }
});
