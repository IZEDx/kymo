import * as THREE from 'three';
import { color, colorCss, rampKey, resolveColor } from '../../core/paint.js';
import { defineLayer } from '../../core/layer.js';
import { DEFAULT_VIEW, normalizeView, spectralViewData, spectralViewSchema } from '../../core/bands.js';
import { DATA_GLSL, RAMP_GLSL, createFrameUniforms, createRampTexture, createShaderMaterial, createViewTexture, updateFrameUniforms } from '../gfx.js';
import { frequencyTicks, levelTicks } from '../ticks.js';
import { GRID_FONT_FAMILY, clampLabelCenter, computeGridLayout, gridFontSize, monospaceTextWidth, visibleFrequencyLabels, visibleLevelLabels } from '../grid.js';
import { canvasKey, createGridCanvas, quadMesh } from './helpers.js';
import { CURVE_GLSL } from './curve-smoothing.js';
import { asRecord, booleanFrom, colorInputField, enumFrom, numberIn, paletteFrom } from './schema.js';
const FRAGMENT = /* glsl */ `
	${RAMP_GLSL}
	${DATA_GLSL}
	${CURVE_GLSL}
	uniform sampler2D uForeground;
	uniform sampler2D uPeak;
	uniform sampler2D uData;
	uniform float uDataWidth;
	uniform float uGain;
	uniform float uThickness;
	uniform float uShowPeaks;
	uniform float uStyle;
	uniform float uOpacity;
	uniform vec2 uSize;
	varying vec2 vUv;

	vec4 styleColor(float t) {
		return rampAt(uForeground, t);
	}

	float spectrumCurve(float x) {
		float last = max(uDataWidth - 1.0, 0.0);
		float pos = clamp(x, 0.0, 1.0) * last;
		float i0 = floor(pos);
		float s = pos - i0;
		float i1 = min(i0 + 1.0, last);
		float yPrev = viewPoint(uData, uDataWidth, max(i0 - 1.0, 0.0), 0.0).r;
		float y0 = viewPoint(uData, uDataWidth, i0, 0.0).r;
		float y1 = viewPoint(uData, uDataWidth, i1, 0.0).r;
		float yNext = viewPoint(uData, uDataWidth, min(i1 + 1.0, last), 0.0).r;
		return monotoneCubic(yPrev, y0, y1, yNext, s);
	}

	void main() {
		int style = int(uStyle + 0.5);
		float level = clamp(spectrumCurve(vUv.x) * uGain, 0.0, 1.0);
		vec4 base = styleColor(vUv.y);
		vec3 col = base.rgb;
		float alpha = 0.0;

		if (style == 3) {
			float bars = max(1.0, floor(uDataWidth));
			float bx = vUv.x * bars;
			float idx = floor(bx);
			float local = fract(bx);
			float barMask = step(abs(local - 0.5), 0.5 - 0.18 * 0.5);
			float barLevel = clamp(viewAt(uData, uDataWidth, (idx + 0.5) / bars, 0.0).r * uGain, 0.0, 1.0);
			vec4 barColor = styleColor(clamp(vUv.y / max(barLevel, 0.001), 0.0, 1.0));
			col = barColor.rgb;
			alpha = barMask * step(vUv.y, barLevel) * step(0.001, barLevel) * barColor.a;
		} else {
			float aa = max(0.0025, fwidth(level) * 0.75);
			float fillMask = 1.0 - smoothstep(level - aa, level + aa, vUv.y);
			float lineHalf = max(uThickness * 0.5, 0.7) / max(uSize.y, 1.0);
			float lineMask = 1.0 - smoothstep(lineHalf - aa, lineHalf + aa, abs(vUv.y - level));
			if (style == 1) alpha = lineMask;
			else if (style == 2) alpha = fillMask * 0.35 + lineMask * 0.9;
			else alpha = max(fillMask, lineMask);
			alpha *= step(0.002, level + lineMask * 0.02) * base.a;
		}

		if (uShowPeaks > 0.5) {
			vec4 peakColor = rampAt(uPeak, 0.0);
			float peak = clamp(viewAt(uData, uDataWidth, vUv.x, 1.0).r * uGain, 0.0, 1.0);
			float peakHalf = 1.0 / max(uSize.y, 1.0);
			float peakMask = 1.0 - smoothstep(peakHalf, peakHalf * 2.0, abs(vUv.y - peak));
			float visible = peakMask * step(0.001, peak);
			col = mix(col, peakColor.rgb, visible * peakColor.a);
			alpha = max(alpha, visible * 0.65 * peakColor.a);
		}

		float a = clamp(alpha, 0.0, 1.0) * uOpacity;
		if (a <= 0.001) discard;
		gl_FragColor = vec4(col, a);
	}
`;
const STYLES = ['fill', 'line', 'ghost', 'bars'];
const STYLE_INDEX = {
    fill: 0,
    line: 1,
    ghost: 2,
    bars: 3
};
const DB_LABEL_SIDES = ['both', 'left', 'right', 'none'];
const DEFAULT_GRID_COLOR = color('#c9d6f2', { opacity: 0.42 });
const DEFAULT_LABEL_COLOR = color('#e4ecff', { opacity: 0.86 });
const DEFAULT_PAINT = {
    style: 'fill',
    thickness: 2,
    foreground: '#7c8cf8',
    peaks: { show: false, color: '#ffffff' },
    grid: {
        show: false,
        labels: true,
        minor: true,
        color: DEFAULT_GRID_COLOR,
        labelColor: DEFAULT_LABEL_COLOR,
        opacity: 1,
        width: 1,
        minorOpacity: 0.42,
        dbStep: 6,
        dbLabels: 'both'
    }
};
function validatePaint(input) {
    const raw = asRecord(input);
    const palette = paletteFrom(raw);
    const rawPeaks = asRecord(raw.peaks);
    const rawGrid = asRecord(raw.grid);
    return {
        style: enumFrom(raw.style === 'smooth' ? 'fill' : raw.style, STYLES, DEFAULT_PAINT.style),
        thickness: numberIn(raw.thickness, DEFAULT_PAINT.thickness, 0.5, 64),
        foreground: colorInputField(raw.foreground, palette, ['foreground'], DEFAULT_PAINT.foreground),
        peaks: {
            show: booleanFrom(rawPeaks.show, DEFAULT_PAINT.peaks.show),
            color: colorInputField(rawPeaks.color, palette, ['accent', 'foreground'], DEFAULT_PAINT.peaks.color)
        },
        grid: {
            show: booleanFrom(rawGrid.show, DEFAULT_PAINT.grid.show),
            labels: booleanFrom(rawGrid.labels, DEFAULT_PAINT.grid.labels),
            minor: booleanFrom(rawGrid.minor, DEFAULT_PAINT.grid.minor),
            color: colorInputField(rawGrid.color, palette, ['grid', 'foreground'], DEFAULT_PAINT.grid.color),
            labelColor: colorInputField(rawGrid.labelColor, palette, ['label', 'foreground'], DEFAULT_PAINT.grid.labelColor),
            opacity: numberIn(rawGrid.opacity, DEFAULT_PAINT.grid.opacity, 0, 1),
            width: numberIn(rawGrid.width, DEFAULT_PAINT.grid.width, 0.5, 4),
            minorOpacity: numberIn(rawGrid.minorOpacity, DEFAULT_PAINT.grid.minorOpacity, 0, 1),
            dbStep: numberIn(rawGrid.dbStep, DEFAULT_PAINT.grid.dbStep, 1, 60),
            dbLabels: enumFrom(rawGrid.dbLabels, DB_LABEL_SIDES, DEFAULT_PAINT.grid.dbLabels)
        }
    };
}
function resolvePaint(paint) {
    return {
        style: paint.style,
        thickness: paint.thickness,
        foreground: resolveColor(paint.foreground, DEFAULT_PAINT.foreground),
        peaks: {
            show: paint.peaks.show,
            color: resolveColor(paint.peaks.color, DEFAULT_PAINT.peaks.color)
        },
        grid: {
            show: paint.grid.show,
            labels: paint.grid.labels,
            minor: paint.grid.minor,
            color: resolveColor(paint.grid.color, DEFAULT_PAINT.grid.color),
            labelColor: resolveColor(paint.grid.labelColor, DEFAULT_PAINT.grid.labelColor),
            opacity: paint.grid.opacity,
            width: paint.grid.width,
            minorOpacity: paint.grid.minorOpacity,
            dbStep: paint.grid.dbStep,
            dbLabels: paint.grid.dbLabels
        }
    };
}
/**
 * Built-in `spectrum` layer definition (cost `'low'`, anchors `fill`/`bottom`/`center`). Requests characteristic
 * spectral bands through `data: spectralViewData`, draws band levels across the layer box in four styles (`fill`,
 * `line`, `ghost` on a monotone cubic smooth curve plus `bars`), optionally overlays peaks, and lays out/caches an
 * inset log-frequency and dB scale grid in a high-DPI canvas. Owns `SpectrumParams`, `SpectrumPaint` and
 * `SpectrumView`.
 */
export const spectrumDefinition = defineLayer({
    type: 'spectrum',
    name: 'Spectrum',
    description: 'Band values across the frame with an optional frequency and level scale grid.',
    defaults: { gain: 1 },
    validate(input) {
        const raw = asRecord(input);
        return { gain: numberIn(raw.gain, 1, 0, 3) };
    },
    view: spectralViewSchema({ ...DEFAULT_VIEW, bands: 128 }),
    data: spectralViewData,
    paint: {
        defaults: DEFAULT_PAINT,
        validate: validatePaint,
        resolve: resolvePaint
    },
    anchors: ['fill', 'bottom', 'center'],
    cost: 'low',
    params: {
        gain: { label: 'Gain', min: 0, max: 3, step: 0.01, default: 1 }
    },
    create(context) {
        void context;
        const foregroundTexture = createRampTexture(resolveColor(DEFAULT_PAINT.foreground), 64, 'spectrum-foreground');
        const peakTexture = createRampTexture(resolveColor(DEFAULT_PAINT.peaks.color), 64, 'spectrum-peak');
        const viewTexture = createViewTexture(128);
        const material = createShaderMaterial(FRAGMENT, {
            ...createFrameUniforms(),
            uForeground: { value: foregroundTexture.texture },
            uPeak: { value: peakTexture.texture },
            uData: { value: viewTexture.texture },
            uDataWidth: { value: 128 },
            uGain: { value: 1 },
            uThickness: { value: 2 },
            uShowPeaks: { value: 0 },
            uStyle: { value: 0 }
        });
        const mesh = quadMesh(material);
        const grid = createGridCanvas(1);
        const object = new THREE.Group();
        object.add(mesh);
        object.add(grid.mesh);
        let gridKey = '';
        const layoutFor = (width, height, gridPaint, levels) => {
            const fontSize = gridFontSize(width, height);
            let dbLabelWidth = 0;
            if (gridPaint.labels) {
                for (const tick of levels) {
                    dbLabelWidth = Math.max(dbLabelWidth, monospaceTextWidth(tick.label, fontSize));
                }
            }
            return computeGridLayout({
                width,
                height,
                labels: gridPaint.labels,
                dbLabels: gridPaint.dbLabels,
                dbLabelWidth,
                fontSize
            });
        };
        const drawGrid = (ctx, width, height, layout, gridPaint, freqs, levels, dpr) => {
            const plot = layout.plot;
            const opacity = Math.min(1, Math.max(0, gridPaint.opacity));
            if (opacity <= 0)
                return;
            const strongColor = colorCss(gridPaint.color, 0, opacity);
            const minorColor = colorCss(gridPaint.color, 0, opacity * gridPaint.minorOpacity);
            const labelColor = colorCss(gridPaint.labelColor, 0, opacity);
            const lineWidth = Math.max(0.5, gridPaint.width);
            const minorWidth = Math.max(0.5, lineWidth * 0.75);
            const frameWidth = Math.max(1, lineWidth);
            const crisp = (value, strokeWidth) => {
                const deviceWidth = strokeWidth * dpr;
                const odd = Math.abs(deviceWidth - Math.round(deviceWidth)) < 0.05 &&
                    Math.round(deviceWidth) % 2 === 1;
                return Math.round(value * dpr) / dpr + (odd ? 0.5 / dpr : 0);
            };
            const xFor = (position) => plot.x + position * plot.width;
            const yFor = (position) => plot.y + plot.height * (1 - position);
            ctx.lineCap = 'butt';
            ctx.lineJoin = 'miter';
            if (gridPaint.minor && gridPaint.minorOpacity > 0) {
                ctx.strokeStyle = minorColor;
                ctx.lineWidth = minorWidth;
                ctx.beginPath();
                for (const tick of freqs) {
                    if (tick.major)
                        continue;
                    const x = crisp(xFor(tick.position), minorWidth);
                    ctx.moveTo(x, plot.y);
                    ctx.lineTo(x, plot.y + plot.height);
                }
                ctx.stroke();
            }
            ctx.strokeStyle = strongColor;
            ctx.lineWidth = lineWidth;
            ctx.beginPath();
            for (const tick of freqs) {
                if (!tick.major)
                    continue;
                const x = crisp(xFor(tick.position), lineWidth);
                ctx.moveTo(x, plot.y);
                ctx.lineTo(x, plot.y + plot.height);
            }
            for (const tick of levels) {
                const y = crisp(yFor(tick.position), lineWidth);
                ctx.moveTo(plot.x, y);
                ctx.lineTo(plot.x + plot.width, y);
            }
            ctx.stroke();
            const frameX = crisp(plot.x, frameWidth);
            const frameY = crisp(plot.y, frameWidth);
            const frameRight = crisp(plot.x + plot.width, frameWidth);
            const frameBottom = crisp(plot.y + plot.height, frameWidth);
            ctx.strokeStyle = strongColor;
            ctx.lineWidth = frameWidth;
            ctx.strokeRect(frameX, frameY, frameRight - frameX, frameBottom - frameY);
            if (!layout.showLabels)
                return;
            ctx.font = `500 ${layout.fontSize}px ${GRID_FONT_FAMILY}`;
            ctx.fillStyle = labelColor;
            if (freqs.length > 0) {
                const freqLabels = visibleFrequencyLabels(freqs, plot, width, layout.fontSize, (text) => ctx.measureText(text).width);
                ctx.textAlign = 'center';
                ctx.textBaseline = 'top';
                const labelY = plot.y + plot.height + layout.labelGap;
                for (const tick of freqLabels) {
                    const textWidth = ctx.measureText(tick.label).width;
                    const center = clampLabelCenter(xFor(tick.position), textWidth, width, 2);
                    ctx.fillText(tick.label, center, labelY);
                }
            }
            if ((layout.sides.left || layout.sides.right) && levels.length > 0) {
                const levelLabels = visibleLevelLabels(levels, plot.height, layout.fontSize);
                ctx.textBaseline = 'middle';
                for (const tick of levelLabels) {
                    const y = yFor(tick.position);
                    if (layout.sides.left) {
                        ctx.textAlign = 'right';
                        ctx.fillText(tick.label, plot.x - layout.labelGap, y);
                    }
                    if (layout.sides.right) {
                        ctx.textAlign = 'left';
                        ctx.fillText(tick.label, plot.x + plot.width + layout.labelGap, y);
                    }
                }
            }
        };
        return {
            object,
            update(frame) {
                const params = frame.params;
                const paint = frame.paint;
                const gridPaint = paint.grid;
                const layerWidth = Math.max(1, frame.width);
                const layerHeight = Math.max(1, frame.height);
                if (frame.spectrum)
                    viewTexture.update(frame.spectrum);
                foregroundTexture.update(paint.foreground);
                peakTexture.update(paint.peaks.color);
                const showGrid = Boolean(gridPaint.show);
                grid.mesh.visible = showGrid;
                let plotX = 0;
                let plotY = 0;
                let plotWidth = layerWidth;
                let plotHeight = layerHeight;
                if (showGrid) {
                    const view = normalizeView(frame.view);
                    const freqs = frequencyTicks(view.minHz, view.maxHz);
                    const levels = levelTicks(view.floorDb, view.ceilingDb, gridPaint.dbStep);
                    const layout = layoutFor(layerWidth, layerHeight, gridPaint, levels);
                    plotX = layout.plot.x;
                    plotY = layout.plot.y;
                    plotWidth = layout.plot.width;
                    plotHeight = layout.plot.height;
                    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
                    const key = canvasKey(layerWidth, layerHeight, [
                        'spectrum-grid',
                        dpr,
                        view.minHz,
                        view.maxHz,
                        view.floorDb,
                        view.ceilingDb,
                        gridPaint.labels ? 1 : 0,
                        gridPaint.minor ? 1 : 0,
                        gridPaint.width,
                        gridPaint.minorOpacity,
                        gridPaint.dbStep,
                        gridPaint.dbLabels,
                        gridPaint.opacity.toFixed(4),
                        rampKey(gridPaint.color),
                        rampKey(gridPaint.labelColor)
                    ].join('|'));
                    if (key !== gridKey) {
                        gridKey = key;
                        grid.redraw(layerWidth, layerHeight, (ctx, w, h) => {
                            drawGrid(ctx, w, h, layout, gridPaint, freqs, levels, dpr);
                        });
                    }
                }
                mesh.scale.set(plotWidth / layerWidth, plotHeight / layerHeight, 1);
                mesh.position.set((plotX + plotWidth / 2) / layerWidth - 0.5, 0.5 - (plotY + plotHeight / 2) / layerHeight, 0);
                updateFrameUniforms(material, {
                    time: frame.time,
                    opacity: frame.transform.opacity,
                    width: layerWidth,
                    height: layerHeight
                });
                if (showGrid) {
                    material.uniforms.uSize.value.set(plotWidth, plotHeight);
                }
                material.uniforms.uForeground.value = foregroundTexture.texture;
                material.uniforms.uPeak.value = peakTexture.texture;
                material.uniforms.uData.value = viewTexture.texture;
                material.uniforms.uDataWidth.value = viewTexture.width;
                material.uniforms.uGain.value = Math.max(0, params.gain);
                material.uniforms.uThickness.value = Math.max(0.5, paint.thickness);
                material.uniforms.uShowPeaks.value = paint.peaks.show ? 1 : 0;
                material.uniforms.uStyle.value = STYLE_INDEX[paint.style] ?? 0;
            },
            dispose() {
                viewTexture.dispose();
                foregroundTexture.dispose();
                peakTexture.dispose();
                material.dispose();
                mesh.geometry.dispose();
                grid.dispose();
            }
        };
    }
});
