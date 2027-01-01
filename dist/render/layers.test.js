import { describe, expect, test } from 'bun:test';
import { videoDefinition as publicVideoDefinition, imageDefinition as publicImageDefinition, createDefaultRegistry as publicCreateDefaultRegistry, levelDefinition as publicLevelDefinition, shapeDefinition as publicShapeDefinition, textDefinition as publicTextDefinition } from '../index.js';
import { resolveLayerPaint, resolveLayerParams, resolveLayerView } from '../core/layer.js';
import { readNumericPath, writeNumericPath } from '../core/reactions.js';
import { refreshResolvedColors } from '../core/paint.js';
import { EmberPalette } from '../core/presets.js';
import { videoDefinition } from './layers/video.js';
import { imageDefinition } from './layers/image.js';
import { lookaheadDefinition } from './layers/lookahead-waveform.js';
import { oscilloscopeDefinition } from './layers/oscilloscope.js';
import { psyscopeDefinition } from './layers/psyscope.js';
import { radialDefinition } from './layers/radial.js';
import { goniometerDefinition } from './layers/goniometer.js';
import { spatialMetersDefinition } from './layers/spatial-meters.js';
import { levelDefinition } from './layers/level.js';
import { shapeDefinition } from './layers/shape.js';
import { textDefinition } from './layers/text.js';
import { createDefaultRegistry } from './registry.js';
import { spectrumDefinition } from './layers/spectrum.js';
describe('built-in layer paint and view schemas', () => {
    test('spectrum paint resolves colors and expands palettes with explicit overrides', () => {
        expect(resolveLayerParams(spectrumDefinition, { gain: 2 })).toEqual({ gain: 2 });
        expect(resolveLayerParams(spectrumDefinition, { gain: -1 })).toEqual({ gain: 0 });
        expect(spectrumDefinition.paint?.defaults).not.toHaveProperty('width');
        const defaults = resolveLayerPaint(spectrumDefinition.paint, {});
        expect(defaults.style).toBe('fill');
        expect(defaults.thickness).toBe(2);
        expect(defaults.foreground.color).toBe('#7c8cf8');
        expect(defaults.foreground.hue).toBe(0);
        expect(defaults.foreground.opacity).toBe(1);
        expect(defaults.peaks.show).toBe(false);
        const palettePaint = resolveLayerPaint(spectrumDefinition.paint, {
            palette: EmberPalette
        });
        expect(palettePaint.foreground.gradient).toBe(true);
        expect(palettePaint.peaks.color.color).toBe('#fbbf24');
        const explicit = resolveLayerPaint(spectrumDefinition.paint, {
            palette: EmberPalette,
            foreground: '#00ff00',
            style: 'bars',
            thickness: 99
        });
        expect(explicit.foreground.gradient).toBe(false);
        expect(explicit.foreground.color).toBe('#00ff00');
        expect(explicit.style).toBe('bars');
        expect(explicit.thickness).toBe(64);
        const invalid = resolveLayerPaint(spectrumDefinition.paint, { style: 'nope' });
        expect(invalid.style).toBe('fill');
        const legacySmooth = resolveLayerPaint(spectrumDefinition.paint, { style: 'smooth' });
        expect(legacySmooth.style).toBe('fill');
        expect(legacySmooth).not.toHaveProperty('smooth');
        const view = resolveLayerView(spectrumDefinition.view, { bands: 64 });
        expect(view.bands).toBe(64);
        expect(view.minHz).toBe(20);
        expect(spectrumDefinition.data?.spectrum).toBeTypeOf('function');
    });
    test('radial spectrum owns its style and drops removed arrangement/smooth options', () => {
        expect(radialDefinition.paint?.defaults).not.toHaveProperty('width');
        expect(resolveLayerParams(radialDefinition, {})).toEqual({
            radius: 0.32,
            gain: 1,
            mirror: true
        });
        const paint = resolveLayerPaint(radialDefinition.paint, {
            arrangement: 'gapped',
            style: 'smooth',
            thickness: 6,
            foreground: { color: '#ff0000', hue: 10 }
        });
        expect(paint.style).toBe('fill');
        expect('arrangement' in paint).toBe(false);
        expect(paint.thickness).toBe(6);
        expect(paint.left).toBeNull();
        expect(paint.right).toBeNull();
        expect(paint.foreground.hue).toBe(10);
        const withLeft = resolveLayerPaint(radialDefinition.paint, {
            left: '#111111',
            right: '#222222'
        });
        expect(withLeft.left?.color).toBe('#111111');
        expect(withLeft.right?.color).toBe('#222222');
        const base = resolveLayerPaint(radialDefinition.paint, { foreground: '#ff0000' });
        const frame = { ...base, foreground: { ...base.foreground } };
        const before = frame.foreground.key;
        writeNumericPath(frame, 'foreground.hue', 30);
        refreshResolvedColors(frame);
        expect(readNumericPath(frame, 'foreground.hue')).toBe(30);
        expect(frame.foreground.key).not.toBe(before);
        expect(base.foreground.hue).toBe(0);
    });
    test('non-spectral layers declare no spectrum request and own their view/params', () => {
        for (const definition of [
            videoDefinition,
            oscilloscopeDefinition,
            lookaheadDefinition,
            psyscopeDefinition,
            goniometerDefinition,
            spatialMetersDefinition,
            levelDefinition,
            shapeDefinition,
            textDefinition
        ]) {
            expect(definition.data?.spectrum).toBeUndefined();
        }
        expect(videoDefinition.view).toBeUndefined();
        expect(levelDefinition.view).toBeUndefined();
        expect(shapeDefinition.view).toBeUndefined();
        expect(textDefinition.view).toBeUndefined();
        const oscilloscopeView = resolveLayerView(oscilloscopeDefinition.view, {
            channel: 'left',
            points: 2048
        });
        expect(oscilloscopeView).toEqual({ channel: 'left', points: 2048 });
        expect(resolveLayerView(oscilloscopeDefinition.view, {})).toEqual({
            channel: 'mix',
            points: 1024
        });
        const oscilloscopePaint = resolveLayerPaint(oscilloscopeDefinition.paint, {
            style: 'line',
            color: '#ff0000'
        });
        expect(oscilloscopePaint.style).toBe('line');
        expect(oscilloscopePaint.color.color).toBe('#ff0000');
        expect(oscilloscopePaint.zeroLine.show).toBe(true);
        const lookaheadView = resolveLayerView(lookaheadDefinition.view, {
            peaks: 64,
            windowBeats: 8
        });
        expect(lookaheadView).toEqual({ peaks: 64, windowBeats: 8 });
        expect(resolveLayerParams(lookaheadDefinition, {})).toEqual({
            gain: 1,
            playheadFraction: 0.25
        });
        const lookaheadPaint = resolveLayerPaint(lookaheadDefinition.paint, {
            color: '#ff000080'
        });
        expect(lookaheadPaint.color.opacity).toBeCloseTo(128 / 255, 2);
        expect(lookaheadPaint.grid.show).toBe(true);
        expect(lookaheadPaint.onsets.color.opacity).toBeCloseTo(0.95, 2);
        expect(lookaheadPaint.playhead.show).toBe(true);
        const psyscopeView = resolveLayerView(psyscopeDefinition.view, {
            channels: ['left', 'left', 'bogus', 'mix']
        });
        expect(psyscopeView.channels).toEqual(['left', 'mix']);
        expect(psyscopeView.beats).toBe(1);
        const psyscopePaint = resolveLayerPaint(psyscopeDefinition.paint, {
            left: '#111111',
            right: '#222222',
            mix: '#333333',
            style: 'ghost'
        });
        expect(psyscopePaint.left.color).toBe('#111111');
        expect(psyscopePaint.right.color).toBe('#222222');
        expect(psyscopePaint.mix.color).toBe('#333333');
        expect(psyscopePaint.style).toBe('ghost');
        const psyscopePalette = resolveLayerPaint(psyscopeDefinition.paint, {
            palette: { left: '#aaaaaa', accent: '#bbbbbb' }
        });
        expect(psyscopePalette.left.color).toBe('#aaaaaa');
        expect(psyscopePalette.right.color).toBe('#bbbbbb');
        const goniometerView = resolveLayerView(goniometerDefinition.view, { points: 1024 });
        expect(goniometerView.windowSeconds).toBe(0.035);
        expect(goniometerView.points).toBe(1024);
        expect(goniometerDefinition.data).toBeUndefined();
        expect(resolveLayerParams(goniometerDefinition, {})).toEqual({ radius: 0.82 });
        expect(resolveLayerParams(goniometerDefinition, { radius: 5 })).toEqual({ radius: 1.5 });
        const goniometerPaint = resolveLayerPaint(goniometerDefinition.paint, {
            style: 'both',
            points: { color: EmberPalette.foreground, size: 5, gain: 2 },
            curve: { opacity: 0.4 },
            ring: { show: false },
            axes: { show: false },
            diagonals: { show: false }
        });
        expect(goniometerPaint.style).toBe('both');
        expect(goniometerPaint.points.color.gradient).toBe(true);
        expect(goniometerPaint.points.size).toBe(5);
        expect(goniometerPaint.points.gain).toBe(2);
        expect(goniometerPaint.curve.opacity).toBe(0.4);
        expect(goniometerPaint.ring.show).toBe(false);
        expect(goniometerPaint.axes.show).toBe(false);
        expect(goniometerPaint.diagonals.show).toBe(false);
        const goniometerPalette = resolveLayerPaint(goniometerDefinition.paint, {
            palette: { points: '#111111', ring: '#222222' }
        });
        expect(goniometerPalette.points.color.color).toBe('#111111');
        expect(goniometerPalette.ring.color.color).toBe('#222222');
        expect(spatialMetersDefinition.view).toBeUndefined();
        expect(spatialMetersDefinition.data).toBeUndefined();
        expect(resolveLayerParams(spatialMetersDefinition, { showBalance: false })).toEqual({
            showCorrelation: true,
            showWidth: true,
            showBalance: false
        });
        const metersPaint = resolveLayerPaint(spatialMetersDefinition.paint, {
            palette: { fill: EmberPalette.foreground, labels: '#abcdef' },
            track: { color: '#112233' },
            background: { show: true },
            labels: { placement: 'inside', format: 'percent' },
            thickness: 99,
            inset: 1
        });
        expect(metersPaint.fill.color.gradient).toBe(true);
        expect(metersPaint.track.color.color).toBe('#112233');
        expect(metersPaint.background.show).toBe(true);
        expect(metersPaint.labels.placement).toBe('inside');
        expect(metersPaint.labels.format).toBe('percent');
        expect(metersPaint.labels.color.color).toBe('#abcdef');
        expect(metersPaint.thickness).toBe(64);
        expect(metersPaint.inset).toBe(0.45);
        const videoPaint = resolveLayerPaint(videoDefinition.paint, {});
        expect(videoPaint.gradient.gradient).toBe(true);
        expect(videoPaint.tint.color).toBe('#0d121f');
        const videoPalette = resolveLayerPaint(videoDefinition.paint, {
            palette: EmberPalette
        });
        expect(videoPalette.gradient.stops[0].color).toBe('#fb923c');
        const videoExplicit = resolveLayerPaint(videoDefinition.paint, {
            palette: EmberPalette,
            gradient: '#123456'
        });
        expect(videoExplicit.gradient.color).toBe('#123456');
        expect(levelDefinition.view).toBeUndefined();
        expect(levelDefinition.data).toBeUndefined();
        expect(resolveLayerParams(levelDefinition, {})).toEqual({
            gain: 1,
            minHz: 20,
            maxHz: 20000,
            smoothing: 0.08
        });
        expect(resolveLayerParams(levelDefinition, {
            gain: 99,
            minHz: -5,
            maxHz: 99999,
            smoothing: 99
        })).toEqual({ gain: 4, minHz: 0, maxHz: 20000, smoothing: 2 });
        const levelPaint = resolveLayerPaint(levelDefinition.paint, {
            palette: { fill: EmberPalette.foreground, track: '#112233' },
            orientation: 'vertical',
            track: { show: false }
        });
        expect(levelPaint.orientation).toBe('vertical');
        expect(levelPaint.fill.gradient).toBe(true);
        expect(levelPaint.track.show).toBe(false);
        expect(levelPaint.track.color.color).toBe('#112233');
        expect(resolveLayerPaint(levelDefinition.paint, { orientation: 'diagonal' }).orientation).toBe('horizontal');
        expect(shapeDefinition.view).toBeUndefined();
        expect(shapeDefinition.data).toBeUndefined();
        expect(resolveLayerParams(shapeDefinition, {})).toEqual({ cornerRadius: 0 });
        expect(resolveLayerParams(shapeDefinition, { cornerRadius: 999 })).toEqual({
            cornerRadius: 512
        });
        expect(resolveLayerParams(shapeDefinition, { cornerRadius: -4 })).toEqual({
            cornerRadius: 0
        });
        const shapePaint = resolveLayerPaint(shapeDefinition.paint, {
            palette: EmberPalette,
            shape: 'ellipse',
            fill: '#123456'
        });
        expect(shapePaint.shape).toBe('ellipse');
        expect(shapePaint.fill.color).toBe('#123456');
        expect(shapePaint.fill.gradient).toBe(false);
        const shapePalette = resolveLayerPaint(shapeDefinition.paint, {
            palette: { fill: EmberPalette.foreground }
        });
        expect(shapePalette.fill.gradient).toBe(true);
        expect(resolveLayerPaint(shapeDefinition.paint, { shape: 'star' }).shape).toBe('rect');
    });
    test('level and shape params metadata expose flat editable controls', () => {
        expect(levelDefinition.params).toEqual({
            gain: { label: 'Gain', min: 0, max: 4, step: 0.01, default: 1 },
            minHz: { label: 'Min frequency (Hz)', min: 0, max: 20000, step: 1, default: 20 },
            maxHz: { label: 'Max frequency (Hz)', min: 0, max: 20000, step: 1, default: 20000 },
            smoothing: { label: 'Smoothing (seconds)', min: 0, max: 2, step: 0.01, default: 0.08 }
        });
        expect(shapeDefinition.params).toEqual({
            cornerRadius: { label: 'Corner radius (px)', min: 0, max: 512, step: 1, default: 0 }
        });
        expect(levelDefinition).toMatchObject({
            type: 'level',
            name: 'Level',
            cost: 'low',
            anchors: ['center', 'bottomCenter', 'topCenter', 'leftCenter', 'rightCenter']
        });
        expect(levelDefinition.description).toBeTypeOf('string');
        expect(shapeDefinition).toMatchObject({ type: 'shape', name: 'Shape', cost: 'low' });
        expect(shapeDefinition.description).toBeTypeOf('string');
        const levelParams = resolveLayerParams(levelDefinition, {});
        const levelPaint = levelDefinition.paint?.defaults ?? {
            orientation: 'horizontal',
            fill: '',
            track: { show: true, color: '' }
        };
        const resolvedLevelPaint = resolveLayerPaint(levelDefinition.paint, {});
        const shapeParams = resolveLayerParams(shapeDefinition, {});
        const shapePaint = shapeDefinition.paint?.defaults ?? {
            shape: 'rect',
            fill: ''
        };
        const resolvedShapePaint = resolveLayerPaint(shapeDefinition.paint, {});
        expect(levelParams.gain).toBe(1);
        expect(levelPaint.track.show).toBe(true);
        expect(resolvedLevelPaint?.fill.color).toBe('#7c8cf8');
        expect(shapeParams.cornerRadius).toBe(0);
        expect(shapePaint.shape).toBe('rect');
        expect(resolvedShapePaint?.fill.color).toBe('#7c8cf8');
        expect(resolveLayerParams(textDefinition, {})).toMatchObject({
            text: '',
            placeholder: 'Text',
            fontSize: 48,
            align: 'center',
            verticalAlign: 'middle'
        });
        const textPaint = resolveLayerPaint(textDefinition.paint, {
            palette: EmberPalette,
            opacity: 0.5,
            foreground: '#00ff00'
        });
        expect(textPaint.foreground.color).toBe('#00ff00');
        expect(textPaint.opacity).toBe(0.5);
        expect(textDefinition.params?.align?.options).toEqual(['left', 'center', 'right']);
    });
    test('style values validate and removed smooth/arrangement options remain compatible', () => {
        for (const style of ['fill', 'line', 'ghost']) {
            expect(resolveLayerPaint(oscilloscopeDefinition.paint, { style }).style).toBe(style);
            expect(resolveLayerPaint(radialDefinition.paint, { style }).style).toBe(style);
            if (style !== 'ghost') {
                expect(resolveLayerPaint(spectrumDefinition.paint, { style }).style).toBe(style);
            }
        }
        for (const style of ['fill', 'smooth', 'line', 'ghost']) {
            expect(resolveLayerPaint(psyscopeDefinition.paint, { style }).style).toBe(style);
        }
        expect(resolveLayerPaint(oscilloscopeDefinition.paint, { style: 'smooth' }).style).toBe('line');
        expect(resolveLayerPaint(radialDefinition.paint, { style: 'smooth' }).style).toBe('fill');
        expect(resolveLayerPaint(radialDefinition.paint, {
            style: 'bars',
            arrangement: 'gapped'
        })).not.toHaveProperty('arrangement');
        expect(resolveLayerPaint(oscilloscopeDefinition.paint, { style: 'bogus' }).style).toBe('fill');
        expect(resolveLayerPaint(psyscopeDefinition.paint, { style: 'bogus' }).style).toBe('fill');
    });
    test('video and oscilloscope params metadata expose flat controls', () => {
        expect(videoDefinition.params?.src).toMatchObject({
            label: 'Video URL',
            default: ''
        });
        expect(oscilloscopeDefinition.params?.gain).toMatchObject({
            label: 'Gain',
            min: 0,
            max: 3,
            step: 0.01,
            default: 1
        });
        expect(oscilloscopeDefinition.params?.windowSeconds).toMatchObject({
            label: 'Window (seconds)',
            min: 0.01,
            max: 1,
            step: 0.01,
            default: 0.1
        });
        // Nested trigger params are schema-owned but intentionally omitted from flat LayerParamMeta.
        expect(oscilloscopeDefinition.params).not.toHaveProperty('trigger');
    });
    test('default registry exposes video as an addable metadata-rich layer with editable src metadata', () => {
        const registry = createDefaultRegistry();
        expect(registry.types()[0]).toBe('video');
        const definition = registry.get('video');
        expect(definition).toBe(videoDefinition);
        if (!definition)
            throw new Error('video definition missing from registry');
        expect(definition).toMatchObject({
            type: 'video',
            name: 'Video',
            cost: 'medium',
            anchors: ['center']
        });
        expect('role' in definition).toBe(false);
        for (const entry of registry.list()) {
            expect('role' in entry).toBe(false);
        }
        expect(registry.get('radial-spectrum')?.lockedDimensions).toBe(true);
        expect(registry.get('goniometer')?.lockedDimensions).toBe(true);
        expect(registry.get('shape')?.lockedDimensions).not.toBe(true);
        expect(radialDefinition.lockedDimensions).toBe(true);
        expect(goniometerDefinition.lockedDimensions).toBe(true);
        expect(definition.description).toBeTypeOf('string');
        expect(definition.description).toContain('video');
        expect(definition.description).toContain('gradient fallback');
        expect(definition.defaults).toEqual({ ripple: 0.5, speed: 1, strength: 1, src: '' });
        expect(definition.view).toBeUndefined();
        expect(definition.params).toEqual({
            ripple: { label: 'Ripple', min: 0, max: 2, step: 0.01, default: 0.5 },
            speed: { label: 'Speed', min: 0, max: 4, step: 0.01, default: 1 },
            strength: { label: 'Strength', min: 0, max: 2, step: 0.01, default: 1 },
            src: { label: 'Video URL', default: '' }
        });
        expect(typeof definition.params?.src?.default).toBe('string');
        expect(definition.paint?.defaults).toHaveProperty('gradient');
        expect(definition.paint?.defaults).toHaveProperty('tint');
        expect(registry.list().map((entry) => entry.type)).toContain('video');
        expect(registry.has('backdrop')).toBe(false);
        expect(registry.get('backdrop')).toBeUndefined();
        const params = resolveLayerParams(videoDefinition, { src: '/bg.mp4' });
        const paint = videoDefinition.paint?.defaults ?? {
            gradient: '',
            tint: ''
        };
        const resolvedPaint = resolveLayerPaint(videoDefinition.paint, {});
        expect(params.src).toBe('/bg.mp4');
        expect(paint.tint).toBeDefined();
        expect(resolvedPaint?.gradient.gradient).toBe(true);
    });
    test('kymo entry re-exports the built-in definitions and default registry catalogue', () => {
        expect(publicVideoDefinition).toBe(videoDefinition);
        expect(publicLevelDefinition).toBe(levelDefinition);
        expect(publicShapeDefinition).toBe(shapeDefinition);
        const registry = publicCreateDefaultRegistry();
        expect(registry.get('video')).toBe(publicVideoDefinition);
        expect(registry.get('level')).toBe(publicLevelDefinition);
        expect(registry.get('shape')).toBe(publicShapeDefinition);
        expect(registry.list().map((definition) => definition.type)).toEqual([
            'video',
            'image',
            'level',
            'shape',
            'text',
            'spectrum',
            'radial-spectrum',
            'oscilloscope',
            'lookahead-waveform',
            'psyscope',
            'goniometer',
            'spatial-meters'
        ]);
        expect(publicImageDefinition).toBe(imageDefinition);
        expect(registry.get('image')).toBe(publicImageDefinition);
        expect(publicTextDefinition).toBe(textDefinition);
        expect(registry.get('text')).toBe(publicTextDefinition);
    });
    test('default registry registers both spatial layers and drops the combined spatial type', () => {
        const registry = createDefaultRegistry();
        expect(registry.has('goniometer')).toBe(true);
        expect(registry.has('spatial-meters')).toBe(true);
        expect(registry.has('spatial')).toBe(false);
        expect(registry.has('video')).toBe(true);
        expect(registry.has('image')).toBe(true);
        expect(registry.has('level')).toBe(true);
        expect(registry.has('shape')).toBe(true);
        expect(registry.has('text')).toBe(true);
        expect(registry.types()).toHaveLength(12);
    });
});
