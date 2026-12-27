import { color, resolveColor } from '../../core/paint.js';
import { defineLayer } from '../../core/layer.js';
import { DATA_GLSL, RAMP_GLSL, createFrameUniforms, createRampTexture, createShaderMaterial, createWaveTexture, updateFrameUniforms } from '../gfx.js';
import { quadMesh } from './helpers.js';
import { PEAK_BUCKETS, fillPeakWindow } from './lookahead-resample.js';
import { asRecord, booleanFrom, colorInputField, enumFrom, numberIn, paletteFrom } from './schema.js';
const MAX_ONSETS = 64;
const FRAGMENT = /* glsl */ `
	${RAMP_GLSL}
	${DATA_GLSL}
	uniform sampler2D uColor;
	uniform sampler2D uGrid;
	uniform sampler2D uOnset;
	uniform sampler2D uPlayhead;
	uniform sampler2D uBaseline;
	uniform sampler2D uPeaks;
	uniform float uPeakWidth;
	uniform float uGain;
	uniform float uThickness;
	uniform float uStyle;
	uniform float uShowGrid;
	uniform float uShowOnsets;
	uniform float uShowPlayhead;
	uniform float uShowBaseline;
	uniform float uGridWidth;
	uniform float uOnsetWidth;
	uniform float uPlayheadWidth;
	uniform float uPlayheadX;
	uniform float uBeatSpacing;
	uniform float uBeatPhase;
	uniform float uOnsetCount;
	uniform float uOnsets[${MAX_ONSETS}];
	uniform float uOpacity;
	uniform vec2 uSize;
	varying vec2 vUv;

	void main() {
		int style = int(uStyle + 0.5);
		vec2 peak = waveAt(uPeaks, uPeakWidth, vUv.x).rg;
		float top = 0.5 + clamp(peak.g * uGain, -1.0, 1.0) * 0.44;
		float bottom = 0.5 + clamp(peak.r * uGain, -1.0, 1.0) * 0.44;
		float aa = max(fwidth(vUv.y) * 0.75, 0.0004);
		float fillMask = smoothstep(bottom - aa, bottom + aa, vUv.y) * (1.0 - smoothstep(top - aa, top + aa, vUv.y));
		float lineHalf = max(uThickness * 0.5, 0.75) / max(uSize.y, 1.0);
		float topLine = 1.0 - smoothstep(lineHalf - aa, lineHalf + aa, abs(vUv.y - top));
		float bottomLine = 1.0 - smoothstep(lineHalf - aa, lineHalf + aa, abs(vUv.y - bottom));
		float lineMask = max(topLine, bottomLine);
		float alpha = 0.0;
		vec4 waveColor = rampAt(uColor, vUv.y);
		vec3 col = waveColor.rgb;
		if (style == 4) {
			float bars = 256.0;
			float bx = vUv.x * bars;
			float idx = floor(bx);
			float local = fract(bx);
			float barHalf = 0.5 - 0.16 * 0.5;
			float inside = (barHalf - abs(local - 0.5)) / bars;
			float aaX = max(fwidth(vUv.x), 0.0001);
			float barMask = smoothstep(-aaX, aaX, inside);
			// Aggregate the envelope across the bar slot so narrow peaks do not blink between bar centers.
			vec2 s0 = waveAt(uPeaks, uPeakWidth, (idx + 0.125) / bars).rg;
			vec2 s1 = waveAt(uPeaks, uPeakWidth, (idx + 0.375) / bars).rg;
			vec2 s2 = waveAt(uPeaks, uPeakWidth, (idx + 0.625) / bars).rg;
			vec2 s3 = waveAt(uPeaks, uPeakWidth, (idx + 0.875) / bars).rg;
			float barLow = min(min(s0.r, s1.r), min(s2.r, s3.r));
			float barHigh = max(max(s0.g, s1.g), max(s2.g, s3.g));
			float barTop = 0.5 + clamp(barHigh * uGain, -1.0, 1.0) * 0.44;
			float barBottom = 0.5 + clamp(barLow * uGain, -1.0, 1.0) * 0.44;
			float barBottomMask = smoothstep(barBottom - aa, barBottom + aa, vUv.y);
			float barTopMask = 1.0 - smoothstep(barTop - aa, barTop + aa, vUv.y);
			alpha = barMask * barBottomMask * barTopMask;
		} else if (style == 2) {
			alpha = lineMask;
		} else if (style == 3) {
			alpha = fillMask * 0.32 + lineMask * 0.9;
		} else {
			alpha = max(fillMask, lineMask * 0.5);
		}
		alpha *= waveColor.a;

		// Baseline so a silent/absent pre-analysis still reads as a waveform lane.
		if (uShowBaseline > 0.5) {
			float centre = 1.0 - smoothstep(0.75 / max(uSize.y, 1.0), 1.5 / max(uSize.y, 1.0), abs(vUv.y - 0.5));
			vec4 baselineColor = rampAt(uBaseline, 0.0);
			float baselineAlpha = centre * baselineColor.a * 0.5;
			col = mix(col, baselineColor.rgb, clamp(baselineAlpha * 2.0, 0.0, 1.0));
			alpha = max(alpha, baselineAlpha);
		}

		if (uShowGrid > 0.5 && uBeatSpacing > 0.0001) {
			float g = vUv.x / uBeatSpacing + uBeatPhase;
			float distPx = abs(fract(g + 0.5) - 0.5) * uBeatSpacing * uSize.x;
			float grid = 1.0 - smoothstep(uGridWidth * 0.5, uGridWidth * 1.5, distPx);
			vec4 gridColor = rampAt(uGrid, 0.0);
			col = mix(col, gridColor.rgb, grid * gridColor.a);
			alpha = max(alpha, grid * 0.5 * gridColor.a);
		}

		if (uShowOnsets > 0.5) {
			float onsetDist = 100000.0;
			for (int i = 0; i < ${MAX_ONSETS}; i++) {
				if (float(i) < uOnsetCount) {
					float x = uOnsets[i];
					onsetDist = min(onsetDist, abs(vUv.x - x) * uSize.x);
				}
			}
			float onsetMask = 1.0 - smoothstep(uOnsetWidth * 0.5, uOnsetWidth * 1.4, onsetDist);
			if (onsetMask > 0.001) {
				vec4 onsetColor = rampAt(uOnset, 0.0);
				alpha = max(alpha, onsetMask * onsetColor.a * 0.8);
				col = mix(col, onsetColor.rgb, onsetMask * onsetColor.a);
			}
		}

		if (uShowPlayhead > 0.5) {
			float playDist = abs(vUv.x - uPlayheadX) * uSize.x;
			float playMask = 1.0 - smoothstep(uPlayheadWidth * 0.5, uPlayheadWidth * 1.25, playDist);
			vec4 playColor = rampAt(uPlayhead, 0.0);
			alpha = max(alpha, playMask * playColor.a * 0.8);
			col = mix(col, playColor.rgb, playMask * playColor.a * 0.75);
		}

		alpha *= uOpacity;
		if (alpha <= 0.001) discard;
		gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
	}
`;
const STYLES = ['fill', 'line', 'ghost', 'bars'];
const STYLE_INDEX = { fill: 0, line: 2, ghost: 3, bars: 4 };
const DEFAULT_PAINT = {
    style: 'fill',
    thickness: 1.5,
    color: '#7c8cf8',
    grid: { show: true, color: color('#d9e6ff', { opacity: 0.65 }), width: 1.5 },
    onsets: { show: true, color: color('#fff2bf', { opacity: 0.95 }), width: 1.5 },
    playhead: { show: true, color: '#ffffff', width: 1.5 },
    baseline: { show: true, color: color('#ffffff', { opacity: 0.3 }) }
};
const DEFAULT_VIEW = { peaks: 'high', windowBeats: 16 };
function validatePaint(input) {
    const raw = asRecord(input);
    const palette = paletteFrom(raw);
    const rawGrid = asRecord(raw.grid);
    const rawOnsets = asRecord(raw.onsets);
    const rawPlayhead = asRecord(raw.playhead);
    const rawBaseline = asRecord(raw.baseline);
    return {
        style: enumFrom(raw.style, STYLES, DEFAULT_PAINT.style),
        thickness: numberIn(raw.thickness, DEFAULT_PAINT.thickness, 0.5, 64),
        color: colorInputField(raw.color, palette, ['foreground'], DEFAULT_PAINT.color),
        grid: {
            show: booleanFrom(rawGrid.show, DEFAULT_PAINT.grid.show),
            color: colorInputField(rawGrid.color, palette, ['grid', 'foreground'], DEFAULT_PAINT.grid.color),
            width: numberIn(rawGrid.width, DEFAULT_PAINT.grid.width, 0.5, 16)
        },
        onsets: {
            show: booleanFrom(rawOnsets.show, DEFAULT_PAINT.onsets.show),
            color: colorInputField(rawOnsets.color, palette, ['accent', 'foreground'], DEFAULT_PAINT.onsets.color),
            width: numberIn(rawOnsets.width, DEFAULT_PAINT.onsets.width, 0.5, 16)
        },
        playhead: {
            show: booleanFrom(rawPlayhead.show, DEFAULT_PAINT.playhead.show),
            color: colorInputField(rawPlayhead.color, palette, ['playhead', 'foreground'], DEFAULT_PAINT.playhead.color),
            width: numberIn(rawPlayhead.width, DEFAULT_PAINT.playhead.width, 0.5, 16)
        },
        baseline: {
            show: booleanFrom(rawBaseline.show, DEFAULT_PAINT.baseline.show),
            color: colorInputField(rawBaseline.color, palette, ['baseline', 'foreground'], DEFAULT_PAINT.baseline.color)
        }
    };
}
function resolvePaint(paint) {
    return {
        style: paint.style,
        thickness: paint.thickness,
        color: resolveColor(paint.color, DEFAULT_PAINT.color),
        grid: {
            show: paint.grid.show,
            color: resolveColor(paint.grid.color, DEFAULT_PAINT.grid.color),
            width: paint.grid.width
        },
        onsets: {
            show: paint.onsets.show,
            color: resolveColor(paint.onsets.color, DEFAULT_PAINT.onsets.color),
            width: paint.onsets.width
        },
        playhead: {
            show: paint.playhead.show,
            color: resolveColor(paint.playhead.color, DEFAULT_PAINT.playhead.color),
            width: paint.playhead.width
        },
        baseline: {
            show: paint.baseline.show,
            color: resolveColor(paint.baseline.color, DEFAULT_PAINT.baseline.color)
        }
    };
}
function chooseTier(tiers, choice) {
    if (tiers.length === 0)
        return null;
    const sorted = [...tiers].sort((a, b) => a.peaksPerSecond - b.peaksPerSecond);
    if (typeof choice === 'number' && Number.isFinite(choice)) {
        let best = sorted[0];
        let bestDistance = Math.abs(best.peaksPerSecond - choice);
        for (const tier of sorted) {
            const distance = Math.abs(tier.peaksPerSecond - choice);
            if (distance < bestDistance) {
                best = tier;
                bestDistance = distance;
            }
        }
        return best;
    }
    if (choice === 'low')
        return sorted[0];
    return sorted[sorted.length - 1];
}
/**
 * Built-in `lookahead-waveform` layer definition (cost `'low'`, anchors `bottom`/`fill`/`center`). Allocates no
 * spectral view; continuously resamples pre-analysis peak tiers through `fillPeakWindow` over a beat-scaled window
 * centered around `playheadFraction` and draws beat grid, up to 64 onset markers, playhead and baseline from paint.
 * Owns `LookaheadParams`, `LookaheadView` and `LookaheadPaint`.
 */
export const lookaheadDefinition = defineLayer({
    type: 'lookahead-waveform',
    name: 'Lookahead waveform',
    description: 'Scrolling peak waveform with a BPM grid, onset markers and playhead from pre-analysis.',
    defaults: { gain: 1, playheadFraction: 0.25 },
    validate(input) {
        const raw = asRecord(input);
        return {
            gain: numberIn(raw.gain, 1, 0, 3),
            playheadFraction: numberIn(raw.playheadFraction, 0.25, 0, 1)
        };
    },
    view: {
        defaults: DEFAULT_VIEW,
        validate(input) {
            const raw = asRecord(input);
            let peaks = DEFAULT_VIEW.peaks;
            if (typeof raw.peaks === 'number' && Number.isFinite(raw.peaks) && raw.peaks > 0) {
                peaks = raw.peaks;
            }
            else if (raw.peaks === 'low' || raw.peaks === 'high' || raw.peaks === 'auto') {
                peaks = raw.peaks;
            }
            return {
                peaks,
                windowBeats: numberIn(raw.windowBeats, DEFAULT_VIEW.windowBeats, 1, 64)
            };
        }
    },
    paint: {
        defaults: DEFAULT_PAINT,
        validate: validatePaint,
        resolve: resolvePaint
    },
    anchors: ['bottom', 'fill', 'center'],
    cost: 'low',
    params: {
        gain: { label: 'Gain', min: 0, max: 3, step: 0.01, default: 1 },
        playheadFraction: { label: 'Playhead position', min: 0, max: 1, step: 0.01, default: 0.25 }
    },
    create(context) {
        void context;
        const colorTexture = createRampTexture(resolveColor(DEFAULT_PAINT.color), 64, 'lookahead-color');
        const gridTexture = createRampTexture(resolveColor(DEFAULT_PAINT.grid.color), 64, 'lookahead-grid');
        const onsetTexture = createRampTexture(resolveColor(DEFAULT_PAINT.onsets.color), 64, 'lookahead-onsets');
        const playheadTexture = createRampTexture(resolveColor(DEFAULT_PAINT.playhead.color), 64, 'lookahead-playhead');
        const baselineTexture = createRampTexture(resolveColor(DEFAULT_PAINT.baseline.color), 64, 'lookahead-baseline');
        const peaksTexture = createWaveTexture(PEAK_BUCKETS);
        const scratch = new Float32Array(PEAK_BUCKETS * 4);
        const onsetUniform = new Float32Array(MAX_ONSETS);
        const material = createShaderMaterial(FRAGMENT, {
            ...createFrameUniforms(),
            uColor: { value: colorTexture.texture },
            uGrid: { value: gridTexture.texture },
            uOnset: { value: onsetTexture.texture },
            uPlayhead: { value: playheadTexture.texture },
            uBaseline: { value: baselineTexture.texture },
            uPeaks: { value: peaksTexture.texture },
            uPeakWidth: { value: PEAK_BUCKETS },
            uGain: { value: 1 },
            uThickness: { value: 1.5 },
            uStyle: { value: 0 },
            uShowGrid: { value: 1 },
            uShowOnsets: { value: 1 },
            uShowPlayhead: { value: 1 },
            uShowBaseline: { value: 1 },
            uGridWidth: { value: 1.5 },
            uOnsetWidth: { value: 1.5 },
            uPlayheadWidth: { value: 1.5 },
            uPlayheadX: { value: 0.25 },
            uBeatSpacing: { value: 0.0625 },
            uBeatPhase: { value: 0 },
            uOnsetCount: { value: 0 },
            uOnsets: { value: onsetUniform }
        });
        const mesh = quadMesh(material);
        return {
            object: mesh,
            update(frame) {
                const params = frame.params;
                const view = frame.view;
                const paint = frame.paint;
                colorTexture.update(paint.color);
                gridTexture.update(paint.grid.color);
                onsetTexture.update(paint.onsets.color);
                playheadTexture.update(paint.playhead.color);
                baselineTexture.update(paint.baseline.color);
                updateFrameUniforms(material, {
                    time: frame.time,
                    opacity: frame.transform.opacity,
                    width: frame.width,
                    height: frame.height
                });
                const pre = frame.preAnalysis;
                const bpm = pre?.beat && pre.beat.bpm > 0 ? pre.beat.bpm : 120;
                const interval = 60 / bpm;
                const windowBeats = Math.max(1, view.windowBeats);
                const windowSeconds = windowBeats * interval;
                const playhead = frame.playhead;
                const fraction = Math.max(0, Math.min(0.95, params.playheadFraction));
                const startTime = playhead - fraction * windowSeconds;
                const endTime = startTime + windowSeconds;
                const tier = chooseTier(pre?.peaks?.tiers ?? [], view.peaks);
                fillPeakWindow(tier, startTime, endTime, scratch);
                peaksTexture.write(scratch);
                const offset = pre?.beat?.offset ?? 0;
                const beatSpacing = interval / windowSeconds;
                const beatPhase = (startTime - offset) / interval;
                onsetUniform.fill(0);
                let onsetCount = 0;
                if (paint.onsets.show && pre?.onsets) {
                    for (const onset of pre.onsets) {
                        if (onset.time < startTime || onset.time > endTime)
                            continue;
                        onsetUniform[onsetCount] = (onset.time - startTime) / windowSeconds;
                        onsetCount += 1;
                        if (onsetCount >= MAX_ONSETS)
                            break;
                    }
                }
                material.uniforms.uColor.value = colorTexture.texture;
                material.uniforms.uGrid.value = gridTexture.texture;
                material.uniforms.uOnset.value = onsetTexture.texture;
                material.uniforms.uPlayhead.value = playheadTexture.texture;
                material.uniforms.uBaseline.value = baselineTexture.texture;
                material.uniforms.uPeaks.value = peaksTexture.texture;
                material.uniforms.uPeakWidth.value = PEAK_BUCKETS;
                material.uniforms.uGain.value = Math.max(0, params.gain);
                material.uniforms.uThickness.value = Math.max(0.5, paint.thickness);
                material.uniforms.uStyle.value = STYLE_INDEX[paint.style] ?? 0;
                material.uniforms.uShowGrid.value = paint.grid.show ? 1 : 0;
                material.uniforms.uShowOnsets.value = paint.onsets.show ? 1 : 0;
                material.uniforms.uShowPlayhead.value = paint.playhead.show ? 1 : 0;
                material.uniforms.uShowBaseline.value = paint.baseline.show ? 1 : 0;
                material.uniforms.uGridWidth.value = Math.max(0.5, paint.grid.width);
                material.uniforms.uOnsetWidth.value = Math.max(0.5, paint.onsets.width);
                material.uniforms.uPlayheadWidth.value = Math.max(0.5, paint.playhead.width);
                material.uniforms.uPlayheadX.value = fraction;
                material.uniforms.uBeatSpacing.value = beatSpacing;
                material.uniforms.uBeatPhase.value = beatPhase;
                material.uniforms.uOnsetCount.value = onsetCount;
                material.uniforms.uOnsets.value = onsetUniform;
            },
            dispose() {
                peaksTexture.dispose();
                colorTexture.dispose();
                gridTexture.dispose();
                onsetTexture.dispose();
                playheadTexture.dispose();
                baselineTexture.dispose();
                material.dispose();
                mesh.geometry.dispose();
            }
        };
    }
});
