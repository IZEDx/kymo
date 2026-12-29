import { describe, expect, test } from 'bun:test';
import * as THREE from 'three';
import { imageDefinition as publicImageDefinition, createDefaultRegistry as publicCreateDefaultRegistry } from '../index.js';
import { resolveLayerPaint, resolveLayerParams } from '../core/layer.js';
import { resolveTransform } from '../core/transform.js';
import { IMAGE_FIT_MODES, imageFitRect, imageFitUv } from './layers/image-fit.js';
import { imageDefinition } from './layers/image.js';
import { createDefaultRegistry } from './registry.js';
function makeFrame(paramsInput = {}, paintInput = {}, size = { width: 200, height: 100 }) {
    const params = resolveLayerParams(imageDefinition, paramsInput);
    const paint = resolveLayerPaint(imageDefinition.paint, paintInput);
    const transform = resolveTransform({ opacity: size.opacity ?? 1 }, { width: size.width, height: size.height });
    return {
        spectrum: null,
        view: {},
        params,
        paint,
        transform,
        effects: { blur: 0, hue: 0, brightness: 0, saturation: 1 },
        width: transform.width,
        height: transform.height,
        aspect: transform.width / Math.max(1, transform.height),
        time: 0,
        dt: 0.016,
        frame: 0,
        layerId: 'image',
        preAnalysis: null,
        playhead: 0,
        playing: true,
        bpm: 0,
        signal: () => 0,
        waveformSnapshot: () => {
            throw new Error('image does not use waveformSnapshot');
        },
        waveformRaw: () => {
            throw new Error('image does not use waveformRaw');
        },
        waveformWindow: () => {
            throw new Error('image does not use waveformWindow');
        }
    };
}
function createFakeImage() {
    let src = '';
    let onload = null;
    let onerror = null;
    let removed = false;
    const base = {
        crossOrigin: null,
        decoding: '',
        naturalWidth: 0,
        naturalHeight: 0,
        width: 0,
        height: 0,
        removeAttribute(name) {
            if (name === 'src') {
                src = '';
                removed = true;
            }
        }
    };
    Object.defineProperties(base, {
        src: {
            get: () => src,
            set: (value) => {
                src = String(value);
            }
        },
        onload: {
            get: () => onload,
            set: (value) => {
                onload = typeof value === 'function' ? value : null;
            }
        },
        onerror: {
            get: () => onerror,
            set: (value) => {
                onerror = typeof value === 'function' ? value : null;
            }
        }
    });
    const element = base;
    return {
        element,
        get src() {
            return src;
        },
        set src(value) {
            src = value;
        },
        get crossOrigin() {
            return base.crossOrigin;
        },
        set crossOrigin(value) {
            base.crossOrigin = value;
        },
        get decoding() {
            return base.decoding;
        },
        set decoding(value) {
            base.decoding = value;
        },
        get removed() {
            return removed;
        },
        set removed(value) {
            removed = value;
        },
        hasHandlers() {
            return onload !== null || onerror !== null;
        },
        load(width = 200, height = 200) {
            base.naturalWidth = width;
            base.naturalHeight = height;
            base.width = width;
            base.height = height;
            const handler = onload;
            handler?.();
        },
        fail() {
            const handler = onerror;
            handler?.();
        }
    };
}
function installDocument(images) {
    const globalRecord = globalThis;
    const hadDocument = 'document' in globalThis;
    const original = globalRecord.document;
    const fakeDocument = {
        createElement(tag) {
            if (tag !== 'img')
                throw new Error(`unexpected element "${tag}"`);
            const image = createFakeImage();
            images.push(image);
            return image.element;
        }
    };
    Object.defineProperty(globalThis, 'document', {
        value: fakeDocument,
        configurable: true,
        writable: true
    });
    return () => {
        if (hadDocument) {
            Object.defineProperty(globalThis, 'document', {
                value: original,
                configurable: true,
                writable: true
            });
        }
        else {
            delete globalRecord.document;
        }
    };
}
function createContext(renderer = null, onError) {
    return {
        canvas: null,
        renderer,
        scene: null,
        width: 200,
        height: 100,
        ...(onError ? { onError } : {})
    };
}
function setupLayer(renderer = null, onError) {
    const instance = imageDefinition.create(createContext(renderer, onError));
    const mesh = instance.object;
    const material = mesh.material;
    return { instance, mesh, material, uniforms: material.uniforms };
}
describe('image layer schema and catalogue metadata', () => {
    test('defaults and validation clamp every param and normalize src', () => {
        const defaults = {
            src: '',
            fit: 'cover',
            radius: 0,
            opacity: 1,
            borderWidth: 0,
            shadowBlur: 0,
            shadowOffsetX: 0,
            shadowOffsetY: 0
        };
        expect(resolveLayerParams(imageDefinition, undefined)).toEqual(defaults);
        expect(resolveLayerParams(imageDefinition, {})).toEqual(defaults);
        expect(resolveLayerParams(imageDefinition, { src: ' /covers/a.png ' }).src).toBe('/covers/a.png');
        for (const url of [
            'https://cdn.example/art.jpg',
            '//cdn.example/art.jpg',
            'data:image/png;base64,AAAA',
            'blob:https://example.test/abc'
        ]) {
            expect(resolveLayerParams(imageDefinition, { src: url }).src).toBe(url);
        }
        for (const blank of ['', '   ', '\n\t', 42, null, undefined, { url: '/a.png' }]) {
            expect(resolveLayerParams(imageDefinition, { src: blank }).src).toBe('');
        }
        for (const fit of IMAGE_FIT_MODES) {
            expect(resolveLayerParams(imageDefinition, { fit }).fit).toBe(fit);
        }
        expect(resolveLayerParams(imageDefinition, { fit: 'stretch' }).fit).toBe('cover');
        expect(resolveLayerParams(imageDefinition, {
            radius: -4,
            opacity: 5,
            borderWidth: 999,
            shadowBlur: -2,
            shadowOffsetX: -999,
            shadowOffsetY: 999
        })).toEqual({
            src: '',
            fit: 'cover',
            radius: 0,
            opacity: 1,
            borderWidth: 100,
            shadowBlur: 0,
            shadowOffsetX: -100,
            shadowOffsetY: 100
        });
        expect(resolveLayerParams(imageDefinition, {
            radius: 9999,
            opacity: -1,
            shadowBlur: 999,
            shadowOffsetX: 999
        })).toMatchObject({
            radius: 512,
            opacity: 0,
            shadowBlur: 100,
            shadowOffsetX: 100
        });
        expect(resolveLayerParams(imageDefinition, {
            radius: Number.NaN,
            opacity: Number.POSITIVE_INFINITY,
            borderWidth: 'wide'
        })).toMatchObject({ radius: 0, opacity: 1, borderWidth: 0 });
    });
    test('paint resolves border and shadow ramps with palette roles and overrides', () => {
        const paint = resolveLayerPaint(imageDefinition.paint, {});
        expect(paint.borderColor.color).toBe('#ffffff');
        expect(paint.borderColor.opacity).toBe(1);
        expect(paint.shadowColor.color).toBe('#000000');
        expect(paint.shadowColor.opacity).toBeCloseTo(0.6, 5);
        const fromPalette = resolveLayerPaint(imageDefinition.paint, {
            palette: { border: '#112233', shadow: '#445566' }
        });
        expect(fromPalette.borderColor.color).toBe('#112233');
        expect(fromPalette.shadowColor.color).toBe('#445566');
        const explicit = resolveLayerPaint(imageDefinition.paint, {
            palette: { border: '#112233', shadow: '#445566' },
            borderColor: '#abcdef',
            shadowColor: { color: '#111111', opacity: 0.25 }
        });
        expect(explicit.borderColor.color).toBe('#abcdef');
        expect(explicit.shadowColor.color).toBe('#111111');
        expect(explicit.shadowColor.opacity).toBeCloseTo(0.25, 5);
    });
    test('flat params metadata exposes labels, controls and fit options for discovery', () => {
        expect(imageDefinition).toMatchObject({
            type: 'image',
            name: 'Image',
            cost: 'low'
        });
        expect(imageDefinition.description).toBeTypeOf('string');
        expect(imageDefinition.anchors).toEqual([
            'fill',
            'center',
            'topLeft',
            'topRight',
            'bottomLeft',
            'bottomRight'
        ]);
        expect(imageDefinition.view).toBeUndefined();
        expect(imageDefinition.data).toBeUndefined();
        expect(imageDefinition.params).toEqual({
            src: { label: 'Image URL', default: '' },
            fit: { label: 'Fit', default: 'cover', options: ['cover', 'contain', 'fill', 'none'] },
            radius: { label: 'Corner radius (px)', min: 0, max: 512, step: 1, default: 0 },
            opacity: { label: 'Opacity', min: 0, max: 1, step: 0.01, default: 1 },
            borderWidth: { label: 'Border width (px)', min: 0, max: 100, step: 1, default: 0 },
            shadowBlur: { label: 'Shadow blur (px)', min: 0, max: 100, step: 1, default: 0 },
            shadowOffsetX: {
                label: 'Shadow offset X (px)',
                min: -100,
                max: 100,
                step: 1,
                default: 0
            },
            shadowOffsetY: {
                label: 'Shadow offset Y (px)',
                min: -100,
                max: 100,
                step: 1,
                default: 0
            }
        });
        expect(imageDefinition.params?.fit?.options).toEqual(['cover', 'contain', 'fill', 'none']);
    });
    test('default registry and kymo entry expose the image definition once among twelve built-ins', () => {
        const registry = createDefaultRegistry();
        expect(registry.types()).toEqual([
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
        expect(registry.has('image')).toBe(true);
        expect(registry.get('image')).toBe(imageDefinition);
        expect(registry.list()).toHaveLength(12);
        expect(publicImageDefinition).toBe(imageDefinition);
        const publicRegistry = publicCreateDefaultRegistry();
        expect(publicRegistry.get('image')).toBe(publicImageDefinition);
        const params = resolveLayerParams(imageDefinition, { fit: 'contain' });
        const paint = imageDefinition.paint?.defaults ?? {
            borderColor: '',
            shadowColor: ''
        };
        const resolved = resolveLayerPaint(imageDefinition.paint, {});
        const fit = params.fit;
        const fitAlias = fit;
        expect(fitAlias).toBe('contain');
        expect(paint.borderColor).toBe('#ffffff');
        expect(resolved?.shadowColor.color).toBe('#000000');
    });
});
describe('image fit geometry', () => {
    test('fill stretches to the whole box regardless of aspect ratio', () => {
        expect(imageFitRect('fill', 200, 100, 100, 400)).toEqual({
            x: 0,
            y: 0,
            width: 1,
            height: 1
        });
        expect(imageFitUv('fill', 0.25, 0.75, 200, 100, 100, 400)).toEqual({
            u: 0.25,
            v: 0.75,
            inside: true
        });
    });
    test('cover crops the longer image axis and preserves aspect ratio', () => {
        // Tall image in a wide box: full width sampled, centre vertical band cropped.
        expect(imageFitRect('cover', 200, 100, 100, 200)).toEqual({
            x: 0,
            y: -1.5,
            width: 1,
            height: 4
        });
        expect(imageFitUv('cover', 0.5, 0.5, 200, 100, 100, 200)).toEqual({
            u: 0.5,
            v: 0.5,
            inside: true
        });
        expect(imageFitUv('cover', 0, 0, 200, 100, 100, 200)).toEqual({
            u: 0,
            v: 0.375,
            inside: true
        });
        expect(imageFitUv('cover', 1, 1, 200, 100, 100, 200)).toEqual({
            u: 1,
            v: 0.625,
            inside: true
        });
        // Wide image in a tall box: full height sampled, centre horizontal band cropped.
        expect(imageFitRect('cover', 100, 200, 200, 100)).toEqual({
            x: -1.5,
            y: 0,
            width: 4,
            height: 1
        });
        expect(imageFitUv('cover', 0, 0.5, 100, 200, 200, 100)).toEqual({
            u: 0.375,
            v: 0.5,
            inside: true
        });
        expect(imageFitUv('cover', 1, 0.5, 100, 200, 200, 100)).toEqual({
            u: 0.625,
            v: 0.5,
            inside: true
        });
    });
    test('contain fits the whole image inside the box with centered margins', () => {
        // Tall image in a wide box: full height, 25% width centered.
        const rect = imageFitRect('contain', 200, 100, 100, 200);
        expect(rect.x).toBeCloseTo(0.375, 10);
        expect(rect.y).toBe(0);
        expect(rect.width).toBeCloseTo(0.25, 10);
        expect(rect.height).toBe(1);
        expect(imageFitUv('contain', 0.5, 0.5, 200, 100, 100, 200)).toEqual({
            u: 0.5,
            v: 0.5,
            inside: true
        });
        const edge = imageFitUv('contain', 0.25, 0.5, 200, 100, 100, 200);
        expect(edge.inside).toBe(false);
        expect(edge.u).toBe(0);
        const left = imageFitUv('contain', 0.375, 0.5, 200, 100, 100, 200);
        expect(left).toEqual({ u: 0, v: 0.5, inside: true });
        const right = imageFitUv('contain', 0.625, 0.5, 200, 100, 100, 200);
        expect(right.u).toBeCloseTo(1, 10);
        expect(right.inside).toBe(true);
        // Wide image in a tall box: full width, 25% height centered.
        const tallTarget = imageFitRect('contain', 100, 200, 200, 100);
        expect(tallTarget.x).toBe(0);
        expect(tallTarget.y).toBeCloseTo(0.375, 10);
        expect(tallTarget.width).toBe(1);
        expect(tallTarget.height).toBeCloseTo(0.25, 10);
        expect(imageFitUv('contain', 0.5, 0, 100, 200, 200, 100).inside).toBe(false);
    });
    test('none uses intrinsic image pixels as CSS pixels, centered and clipped', () => {
        // Small image (50x100) in 200x100 box: 25% width centered, full height.
        const small = imageFitRect('none', 200, 100, 50, 100);
        expect(small.x).toBeCloseTo(0.375, 10);
        expect(small.y).toBe(0);
        expect(small.width).toBeCloseTo(0.25, 10);
        expect(small.height).toBe(1);
        expect(imageFitUv('none', 0.5, 0.5, 200, 100, 50, 100)).toEqual({
            u: 0.5,
            v: 0.5,
            inside: true
        });
        expect(imageFitUv('none', 0, 0.5, 200, 100, 50, 100).inside).toBe(false);
        // Large image (400x200) in 200x100 box overflows on both axes and is clipped to the centre half.
        expect(imageFitRect('none', 200, 100, 400, 200)).toEqual({
            x: -0.5,
            y: -0.5,
            width: 2,
            height: 2
        });
        expect(imageFitUv('none', 0, 0, 200, 100, 400, 200)).toEqual({
            u: 0.25,
            v: 0.25,
            inside: true
        });
        expect(imageFitUv('none', 1, 1, 200, 100, 400, 200)).toEqual({
            u: 0.75,
            v: 0.75,
            inside: true
        });
    });
    test('invalid dimensions and unknown fit values fall back safely', () => {
        expect(imageFitRect('cover', 0, 0, 0, 0)).toEqual({
            x: 0,
            y: 0,
            width: 1,
            height: 1
        });
        expect(imageFitRect('contain', Number.NaN, -5, Number.POSITIVE_INFINITY, 0)).toEqual({
            x: 0,
            y: 0,
            width: 1,
            height: 1
        });
        expect(imageFitRect('bogus', 200, 100, 100, 200)).toEqual(imageFitRect('cover', 200, 100, 100, 200));
    });
});
describe('image layer renderer harness', () => {
    test('empty src renders transparent placeholder without creating images or reporting errors', () => {
        const images = [];
        const restoreDocument = installDocument(images);
        const errors = [];
        const { instance, mesh, uniforms } = setupLayer(null, (error) => errors.push(error));
        try {
            const placeholder = uniforms.uImage.value;
            instance.update(makeFrame({ opacity: 0.5 }, {}, { width: 200, height: 100, opacity: 0.8 }));
            expect(images).toHaveLength(0);
            expect(errors).toEqual([]);
            expect(uniforms.uHasImage.value).toBe(0);
            expect(uniforms.uImage.value).toBe(placeholder);
            expect(uniforms.uOpacity.value).toBeCloseTo(0.4, 6);
            expect(uniforms.uSize.value.toArray()).toEqual([200, 100]);
            expect(uniforms.uImageRect.value.toArray()).toEqual([0, -0.5, 1, 2]);
            expect(uniforms.uAreaSize.value.toArray()).toEqual([200, 100]);
            expect(mesh.scale.toArray()).toEqual([1, 1, 1]);
            expect(uniforms.uRadius.value).toBe(0);
            expect(uniforms.uBorderWidth.value).toBe(0);
            expect(uniforms.uShadowActive.value).toBe(0);
        }
        finally {
            instance.dispose();
            restoreDocument();
        }
    });
    test('fit, radius, border, shadow and opacity uniforms update per frame', () => {
        const { instance, mesh, uniforms } = setupLayer();
        try {
            instance.update(makeFrame({
                fit: 'contain',
                radius: 24,
                opacity: 0.75,
                borderWidth: 6,
                shadowBlur: 10,
                shadowOffsetX: 5,
                shadowOffsetY: -3
            }, { borderColor: '#ff0000', shadowColor: 'rgba(0, 0, 0, 0.5)' }, { width: 200, height: 100, opacity: 0.5 }));
            expect(uniforms.uOpacity.value).toBeCloseTo(0.375, 6);
            expect(uniforms.uRadius.value).toBe(24);
            expect(uniforms.uBorderWidth.value).toBe(6);
            expect(uniforms.uShadowBlur.value).toBe(10);
            expect(uniforms.uShadowActive.value).toBe(1);
            expect(uniforms.uShadowOffset.value.toArray()).toEqual([5, -3]);
            // Square placeholder image contained in a 2:1 box: half width centered.
            const rect = uniforms.uImageRect.value;
            expect(rect.x).toBeCloseTo(0.25, 10);
            expect(rect.y).toBe(0);
            expect(rect.width).toBeCloseTo(0.5, 10);
            expect(rect.height).toBe(1);
            // Shadow padding = blur 10 + max(|5|, |-3|) + 1 = 16 px on every side.
            expect(uniforms.uAreaSize.value.toArray()).toEqual([232, 132]);
            expect(mesh.scale.x).toBeCloseTo(232 / 200, 10);
            expect(mesh.scale.y).toBeCloseTo(132 / 100, 10);
            const borderTexture = uniforms.uBorderColor.value;
            const shadowTexture = uniforms.uShadowColor.value;
            expect(borderTexture).toBeInstanceOf(THREE.DataTexture);
            expect(shadowTexture).toBeInstanceOf(THREE.DataTexture);
            expect(borderTexture.image.data).toBeInstanceOf(Uint8Array);
            expect(borderTexture.image.data[0]).toBe(255);
            expect(shadowTexture.image.data[4]).toBe(0);
            // Deactivating shadow returns mesh scale and area to the plain layer box.
            instance.update(makeFrame({ shadowBlur: 0, shadowOffsetX: 0, shadowOffsetY: 0 }, {}, { width: 320, height: 180 }));
            expect(uniforms.uShadowActive.value).toBe(0);
            expect(uniforms.uAreaSize.value.toArray()).toEqual([320, 180]);
            expect(mesh.scale.toArray()).toEqual([1, 1, 1]);
        }
        finally {
            instance.dispose();
        }
    });
    test('async image load uploads a texture, updates fit rect and handles source replacement', () => {
        const images = [];
        const restoreDocument = installDocument(images);
        const errors = [];
        const { instance, uniforms } = setupLayer({ capabilities: { getMaxAnisotropy: () => 8 } }, (error) => errors.push(error));
        try {
            const placeholder = uniforms.uImage.value;
            instance.update(makeFrame({ src: ' /covers/a.png ', fit: 'cover' }));
            expect(images).toHaveLength(1);
            const first = images[0];
            expect(first?.src).toBe('/covers/a.png');
            expect(first?.crossOrigin).toBe('anonymous');
            expect(first?.decoding).toBe('async');
            expect(uniforms.uHasImage.value).toBe(0);
            expect(uniforms.uImage.value).toBe(placeholder);
            first?.load(400, 200);
            expect(uniforms.uHasImage.value).toBe(1);
            const firstTexture = uniforms.uImage.value;
            expect(firstTexture).toBeInstanceOf(THREE.Texture);
            expect(firstTexture.name).toBe('image-layer-texture');
            expect(firstTexture.flipY).toBe(true);
            expect(firstTexture.generateMipmaps).toBe(true);
            expect(firstTexture.colorSpace).toBe(THREE.NoColorSpace);
            expect(firstTexture.anisotropy).toBe(4);
            const firstDispose = firstTexture.dispose.bind(firstTexture);
            let firstDisposed = false;
            firstTexture.dispose = () => {
                firstDisposed = true;
                firstDispose();
            };
            // Wide 400x200 cover in 200x200 target: 2x wide rect centered horizontally.
            instance.update(makeFrame({ src: '/covers/a.png', fit: 'cover' }, {}, { width: 200, height: 200 }));
            const coverRect = uniforms.uImageRect.value;
            expect(coverRect.x).toBeCloseTo(-0.5, 10);
            expect(coverRect.y).toBe(0);
            expect(coverRect.width).toBeCloseTo(2, 10);
            expect(coverRect.height).toBe(1);
            // Same URL does not reload or create another image.
            instance.update(makeFrame({ src: '/covers/a.png', fit: 'contain' }, {}, { width: 200, height: 200 }));
            expect(images).toHaveLength(1);
            const containRect = uniforms.uImageRect.value;
            expect(containRect.x).toBe(0);
            expect(containRect.y).toBeCloseTo(0.25, 10);
            expect(containRect.width).toBe(1);
            expect(containRect.height).toBeCloseTo(0.5, 10);
            // Changing src disposes the old texture, detaches its image and shows the placeholder until loaded.
            instance.update(makeFrame({ src: '/covers/b.png' }));
            expect(images).toHaveLength(2);
            expect(firstDisposed).toBe(true);
            expect(first?.src).toBe('');
            expect(first?.hasHandlers()).toBe(false);
            expect(uniforms.uHasImage.value).toBe(0);
            expect(uniforms.uImage.value).toBe(placeholder);
            expect(images[1]?.src).toBe('/covers/b.png');
            expect(errors).toEqual([]);
        }
        finally {
            instance.dispose();
            restoreDocument();
        }
    });
    test('data and blob URLs skip crossOrigin while http(s) sets anonymous', () => {
        const images = [];
        const restoreDocument = installDocument(images);
        const { instance } = setupLayer();
        try {
            instance.update(makeFrame({ src: 'data:image/png;base64,AAAA' }));
            expect(images[0]?.crossOrigin).toBeNull();
            instance.update(makeFrame({ src: 'blob:https://example.test/cover' }));
            expect(images[1]?.crossOrigin).toBeNull();
            instance.update(makeFrame({ src: 'https://cdn.example/cover.jpg' }));
            expect(images[2]?.crossOrigin).toBe('anonymous');
        }
        finally {
            instance.dispose();
            restoreDocument();
        }
    });
    test('stale loads are ignored after source changes', () => {
        const images = [];
        const restoreDocument = installDocument(images);
        const { instance, uniforms } = setupLayer();
        try {
            instance.update(makeFrame({ src: '/first.png' }));
            const stale = images[0];
            const staleLoad = (stale?.element)
                .onload;
            instance.update(makeFrame({ src: '/second.png' }));
            const current = images[1];
            expect(stale?.src).toBe('');
            expect(stale?.hasHandlers()).toBe(false);
            expect(current?.src).toBe('/second.png');
            // A callback captured from the stale load must still be ignored by the load token guard.
            staleLoad?.();
            expect(uniforms.uHasImage.value).toBe(0);
            current?.load(300, 300);
            expect(uniforms.uHasImage.value).toBe(1);
            const texture = uniforms.uImage.value;
            expect(texture.name).toBe('image-layer-texture');
        }
        finally {
            instance.dispose();
            restoreDocument();
        }
    });
    test('load errors report once through onError and leave the layer empty', () => {
        const images = [];
        const restoreDocument = installDocument(images);
        const errors = [];
        const { instance, uniforms } = setupLayer(null, (error) => errors.push(error));
        try {
            const placeholder = uniforms.uImage.value;
            instance.update(makeFrame({ src: '/broken.png' }));
            const failed = images[0];
            failed?.fail();
            expect(errors).toHaveLength(1);
            expect(errors[0]).toBeInstanceOf(Error);
            expect(errors[0].message).toBe('Failed to load image "/broken.png"');
            expect(failed?.src).toBe('');
            expect(failed?.hasHandlers()).toBe(false);
            expect(uniforms.uHasImage.value).toBe(0);
            expect(uniforms.uImage.value).toBe(placeholder);
            // Repeated updates for the same broken URL do not reload or report again.
            instance.update(makeFrame({ src: '/broken.png' }));
            expect(images).toHaveLength(1);
            expect(errors).toHaveLength(1);
            // A new URL retries and reports its own failure once.
            instance.update(makeFrame({ src: '/also-broken.png' }));
            images[1]?.fail();
            expect(errors).toHaveLength(2);
            expect(errors[1].message).toBe('Failed to load image "/also-broken.png"');
            // Changing to a working URL recovers.
            instance.update(makeFrame({ src: '/works.png' }));
            images[2]?.load(120, 120);
            expect(uniforms.uHasImage.value).toBe(1);
        }
        finally {
            instance.dispose();
            restoreDocument();
        }
    });
    test('logs once via console.error when no onError reporter is supplied', () => {
        const images = [];
        const restoreDocument = installDocument(images);
        const logged = [];
        const originalError = console.error;
        console.error = (...args) => {
            logged.push(args);
        };
        const { instance } = setupLayer();
        try {
            instance.update(makeFrame({ src: '/missing.png' }));
            images[0]?.fail();
            expect(logged).toHaveLength(1);
            expect(logged[0]?.[0]).toBe('[kymo] image layer error');
            expect(logged[0]?.[1]).toBeInstanceOf(Error);
        }
        finally {
            instance.dispose();
            console.error = originalError;
            restoreDocument();
        }
    });
    test('missing document reports a recoverable error without throwing', () => {
        const globalRecord = globalThis;
        const hadDocument = 'document' in globalThis;
        const original = globalRecord.document;
        delete globalRecord.document;
        const errors = [];
        const { instance, uniforms } = setupLayer(null, (error) => errors.push(error));
        try {
            expect(() => instance.update(makeFrame({ src: '/cover.png' }))).not.toThrow();
            expect(errors).toHaveLength(1);
            expect(errors[0].message).toBe('Image layers require a browser document to load images');
            expect(uniforms.uHasImage.value).toBe(0);
            instance.update(makeFrame({ src: '/cover.png' }));
            expect(errors).toHaveLength(1);
        }
        finally {
            instance.dispose();
            if (hadDocument) {
                Object.defineProperty(globalThis, 'document', {
                    value: original,
                    configurable: true,
                    writable: true
                });
            }
        }
    });
    test('dispose cleans pending loads, loaded images, textures, materials and geometry', () => {
        const images = [];
        const restoreDocument = installDocument(images);
        const { instance, mesh, material, uniforms } = setupLayer();
        let placeholderDisposed = false;
        const placeholder = uniforms.uImage.value;
        const originalPlaceholderDispose = placeholder.dispose.bind(placeholder);
        placeholder.dispose = () => {
            placeholderDisposed = true;
            originalPlaceholderDispose();
        };
        let materialDisposed = false;
        const originalMaterialDispose = material.dispose.bind(material);
        material.dispose = () => {
            materialDisposed = true;
            originalMaterialDispose();
        };
        let geometryDisposed = false;
        const originalGeometryDispose = mesh.geometry.dispose.bind(mesh.geometry);
        mesh.geometry.dispose = () => {
            geometryDisposed = true;
            originalGeometryDispose();
        };
        try {
            // Pending load cancellation.
            instance.update(makeFrame({ src: '/pending.png' }));
            const pending = images[0];
            instance.dispose();
            expect(pending?.src).toBe('');
            expect(pending?.hasHandlers()).toBe(false);
            expect(placeholderDisposed).toBe(true);
            expect(materialDisposed).toBe(true);
            expect(geometryDisposed).toBe(true);
        }
        finally {
            restoreDocument();
        }
        const images2 = [];
        const restoreDocument2 = installDocument(images2);
        const second = setupLayer();
        try {
            const placeholder2 = second.uniforms.uImage.value;
            second.instance.update(makeFrame({ src: '/loaded.png' }));
            images2[0]?.load(64, 64);
            const texture = second.uniforms.uImage.value;
            let textureDisposed = false;
            texture.dispose = () => {
                textureDisposed = true;
            };
            second.instance.dispose();
            expect(textureDisposed).toBe(true);
            expect(images2[0]?.src).toBe('');
            expect(images2[0]?.hasHandlers()).toBe(false);
            expect(second.uniforms.uHasImage.value).toBe(0);
            expect(second.uniforms.uImage.value).toBe(placeholder2);
            // Late callbacks after dispose are ignored.
            (images2[0]?.element).onload?.();
            expect(second.uniforms.uHasImage.value).toBe(0);
        }
        finally {
            restoreDocument2();
        }
    });
});
