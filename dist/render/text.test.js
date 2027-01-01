import { describe, expect, test } from 'bun:test';
import { resolveLayerPaint, resolveLayerParams } from '../core/layer.js';
import { gradient } from '../core/paint.js';
import { resolveTransform } from '../core/transform.js';
import { textDefinition, TEXT_ALIGNS, TEXT_VERTICAL_ALIGNS } from './layers/text.js';
import { createDefaultRegistry } from './registry.js';
function createFakeCanvas(options = {}) {
    const transforms = [];
    const fillCalls = [];
    const measureCalls = [];
    const clearCalls = [];
    const contextBase = {
        font: '',
        fillStyle: '',
        textAlign: 'start',
        textBaseline: 'alphabetic',
        transforms,
        fillCalls,
        measureCalls,
        clearCalls,
        setTransform(...args) {
            transforms.push(args);
        },
        clearRect(x, y, width, height) {
            clearCalls.push(x, y, width, height);
            fillCalls.length = 0;
        },
        measureText(text) {
            measureCalls.push(text);
            return { width: Array.from(text).length * 10 };
        },
        fillText(text, x, y) {
            fillCalls.push({ text, x, y });
        }
    };
    if (options.letterSpacing) {
        let spacing = '0px';
        Object.defineProperty(contextBase, 'letterSpacing', {
            get: () => spacing,
            set: (value) => {
                spacing = value;
            },
            enumerable: true,
            configurable: true
        });
    }
    const context = contextBase;
    const canvasRecord = {
        width: 300,
        height: 150,
        getContext(kind) {
            if (kind !== '2d')
                return null;
            return options.context === false ? null : context;
        }
    };
    return { canvas: canvasRecord, context };
}
function installFakeDom(options) {
    const canvases = [];
    const globalRecord = globalThis;
    const hadDocument = 'document' in globalThis;
    const originalDocument = globalRecord.document;
    const hadWindow = 'window' in globalThis;
    const originalWindow = globalRecord.window;
    const fakeDocument = {
        createElement(tag) {
            if (tag !== 'canvas')
                throw new Error(`unexpected element "${tag}"`);
            const fake = createFakeCanvas(options);
            canvases.push(fake);
            return fake.canvas;
        }
    };
    Object.defineProperty(globalThis, 'document', {
        value: fakeDocument,
        configurable: true,
        writable: true
    });
    Object.defineProperty(globalThis, 'window', {
        value: { devicePixelRatio: options?.dpr ?? 1 },
        configurable: true,
        writable: true
    });
    return {
        canvases,
        restore() {
            if (hadDocument) {
                Object.defineProperty(globalThis, 'document', {
                    value: originalDocument,
                    configurable: true,
                    writable: true
                });
            }
            else {
                delete globalRecord.document;
            }
            if (hadWindow) {
                Object.defineProperty(globalThis, 'window', {
                    value: originalWindow,
                    configurable: true,
                    writable: true
                });
            }
            else {
                delete globalRecord.window;
            }
        }
    };
}
function makeFrame(options) {
    const width = options?.width ?? 320;
    const height = options?.height ?? 180;
    return {
        spectrum: null,
        view: {},
        params: resolveLayerParams(textDefinition, options?.params ?? {}),
        paint: resolveLayerPaint(textDefinition.paint, options?.paint ?? {}),
        transform: resolveTransform({ opacity: options?.opacity ?? 1 }, { width, height }),
        effects: { blur: 0, hue: 0, brightness: 0, saturation: 1 },
        width,
        height,
        aspect: width / height,
        time: options?.time ?? 0,
        dt: 0.016,
        frame: 0,
        layerId: 'text',
        preAnalysis: null,
        playhead: 0,
        playing: true,
        bpm: 0,
        signal: () => 0,
        waveformSnapshot: () => {
            throw new Error('text does not use waveformSnapshot');
        },
        waveformRaw: () => {
            throw new Error('text does not use waveformRaw');
        },
        waveformWindow: () => {
            throw new Error('text does not use waveformWindow');
        }
    };
}
function setupLayer(renderer = null) {
    const instance = textDefinition.create({
        canvas: null,
        renderer,
        scene: null,
        width: 320,
        height: 180
    });
    const mesh = instance.object;
    const material = mesh.material;
    const texture = material.uniforms.uText.value;
    const rampTexture = material.uniforms.uForeground.value;
    return { instance, mesh, material, texture, rampTexture };
}
describe('text layer schema and catalogue', () => {
    test('resolves default params, clamps numeric values and falls back on invalid strings/enums', () => {
        expect(resolveLayerParams(textDefinition, undefined)).toEqual({
            text: '',
            placeholder: 'Text',
            fontFamily: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
            fontSize: 48,
            fontWeight: 600,
            lineHeight: 1.2,
            letterSpacing: 0,
            maxWidth: 0.9,
            align: 'center',
            verticalAlign: 'middle'
        });
        expect(resolveLayerParams(textDefinition, {
            text: '  Hello\nworld  ',
            placeholder: 'Fallback',
            fontFamily: '  "Inter", sans-serif  ',
            fontSize: 24,
            fontWeight: 400,
            lineHeight: 1.6,
            letterSpacing: 2,
            maxWidth: 0.5,
            align: 'left',
            verticalAlign: 'bottom'
        })).toEqual({
            text: '  Hello\nworld  ',
            placeholder: 'Fallback',
            fontFamily: '"Inter", sans-serif',
            fontSize: 24,
            fontWeight: 400,
            lineHeight: 1.6,
            letterSpacing: 2,
            maxWidth: 0.5,
            align: 'left',
            verticalAlign: 'bottom'
        });
        const clamped = resolveLayerParams(textDefinition, {
            text: 42,
            placeholder: null,
            fontFamily: '   ',
            fontSize: 1,
            fontWeight: 5000,
            lineHeight: 99,
            letterSpacing: -999,
            maxWidth: 0,
            align: 'bogus',
            verticalAlign: 'bogus'
        });
        expect(clamped).toEqual({
            text: '',
            placeholder: 'Text',
            fontFamily: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
            fontSize: 4,
            fontWeight: 900,
            lineHeight: 4,
            letterSpacing: -20,
            maxWidth: 0.05,
            align: 'center',
            verticalAlign: 'middle'
        });
        expect(resolveLayerParams(textDefinition, { fontSize: 'huge', maxWidth: -3 })).toMatchObject({
            fontSize: 48,
            maxWidth: 0.05
        });
    });
    test('exposes flat discoverable params metadata with labels, ranges and select options', () => {
        expect(textDefinition).toMatchObject({
            type: 'text',
            name: 'Text',
            cost: 'low'
        });
        expect(textDefinition.description).toBeTypeOf('string');
        expect(textDefinition.view).toBeUndefined();
        expect(textDefinition.data).toBeUndefined();
        expect(textDefinition.anchors).toContain('topCenter');
        expect(textDefinition.anchors).not.toContain('fill');
        expect(textDefinition.anchors).toContain('center');
        expect(textDefinition.params?.text).toEqual({ label: 'Text', default: '' });
        expect(textDefinition.params?.placeholder).toEqual({
            label: 'Placeholder',
            default: 'Text'
        });
        expect(textDefinition.params?.fontFamily).toMatchObject({
            label: 'Font family',
            default: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif'
        });
        expect(textDefinition.params?.fontSize).toEqual({
            label: 'Font size',
            min: 4,
            max: 512,
            step: 1,
            default: 48
        });
        expect(textDefinition.params?.fontWeight).toEqual({
            label: 'Font weight',
            min: 100,
            max: 900,
            step: 100,
            default: 600
        });
        expect(textDefinition.params?.lineHeight).toEqual({
            label: 'Line height',
            min: 0.5,
            max: 4,
            step: 0.05,
            default: 1.2
        });
        expect(textDefinition.params?.letterSpacing).toEqual({
            label: 'Letter spacing',
            min: -20,
            max: 100,
            step: 0.1,
            default: 0
        });
        expect(textDefinition.params?.maxWidth).toEqual({
            label: 'Max width',
            min: 0.05,
            max: 1,
            step: 0.01,
            default: 0.9
        });
        expect(textDefinition.params?.align).toEqual({
            label: 'Horizontal align',
            options: TEXT_ALIGNS,
            default: 'center'
        });
        expect(textDefinition.params?.verticalAlign).toEqual({
            label: 'Vertical align',
            options: TEXT_VERTICAL_ALIGNS,
            default: 'middle'
        });
        expect([...(textDefinition.params?.align?.options ?? [])]).toEqual([
            'left',
            'center',
            'right'
        ]);
        expect([...(textDefinition.params?.verticalAlign?.options ?? [])]).toEqual([
            'top',
            'middle',
            'bottom'
        ]);
    });
    test('resolves paint colors, palette fallbacks, gradients and opacity', () => {
        const defaults = resolveLayerPaint(textDefinition.paint, {});
        expect(defaults.foreground.color).toBe('#f4f6ff');
        expect(defaults.foreground.opacity).toBe(1);
        expect(defaults.opacity).toBe(1);
        expect(defaults).not.toHaveProperty('palette');
        const palettePaint = resolveLayerPaint(textDefinition.paint, {
            palette: { foreground: '#abcdef' }
        });
        expect(palettePaint.foreground.color).toBe('#abcdef');
        const fallbackRole = resolveLayerPaint(textDefinition.paint, {
            palette: { text: '#123456' }
        });
        expect(fallbackRole.foreground.color).toBe('#123456');
        const accentRole = resolveLayerPaint(textDefinition.paint, {
            palette: { accent: '#654321' }
        });
        expect(accentRole.foreground.color).toBe('#654321');
        const explicit = resolveLayerPaint(textDefinition.paint, {
            palette: { foreground: '#abcdef' },
            foreground: gradient(['#ff0000', '#0000ff']),
            opacity: 0.35
        });
        expect(explicit.foreground.gradient).toBe(true);
        expect(explicit.foreground.stops[0]?.color).toBe('#ff0000');
        expect(explicit.opacity).toBe(0.35);
        expect(resolveLayerPaint(textDefinition.paint, { opacity: 9 }).opacity).toBe(1);
        expect(resolveLayerPaint(textDefinition.paint, { opacity: -2 }).opacity).toBe(0);
    });
    test('is registered in the default registry and re-exported from kymo', async () => {
        const registry = createDefaultRegistry();
        expect(registry.has('text')).toBe(true);
        expect(registry.get('text')).toBe(textDefinition);
        expect(registry.types()).toHaveLength(12);
        const publicEntry = await import('../index.js');
        expect(publicEntry.textDefinition).toBe(textDefinition);
        expect(publicEntry.createDefaultRegistry().get('text')).toBe(textDefinition);
        expect(publicEntry.TEXT_ALIGNS).toEqual(TEXT_ALIGNS);
        expect(publicEntry.TEXT_VERTICAL_ALIGNS).toEqual(TEXT_VERTICAL_ALIGNS);
    });
});
describe('text layer renderer lifecycle', () => {
    test('draws placeholder/content into a high-DPI canvas texture and updates live params', () => {
        const dom = installFakeDom({ letterSpacing: true, dpr: 1 });
        const { instance, mesh, material, texture } = setupLayer();
        const fake = dom.canvases[0];
        if (!fake)
            throw new Error('fake canvas missing');
        try {
            expect(mesh.visible).toBe(false);
            expect(material.uniforms.uText.value).toBe(texture);
            // Default params draw the placeholder "Text" and mark the texture for upload once.
            const beforeVersion = texture.version;
            instance.update(makeFrame());
            expect(mesh.visible).toBe(true);
            expect(fake.canvas.width).toBe(320);
            expect(fake.canvas.height).toBe(180);
            expect(fake.context.fillCalls).toHaveLength(1);
            expect(fake.context.fillCalls[0]).toMatchObject({ text: 'Text', x: 160, y: 90 });
            expect(fake.context.font).toBe('600 48px ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif');
            expect(fake.context.textAlign).toBe('center');
            expect(fake.context.textBaseline).toBe('middle');
            expect(fake.context.letterSpacing).toBe('0px');
            expect(texture.version).toBeGreaterThan(beforeVersion);
            expect(fake.context.transforms).toEqual([
                [1, 0, 0, 1, 0, 0],
                [1, 0, 0, 1, 0, 0]
            ]);
            // Identical frames do not redraw or re-upload the canvas texture.
            const versionAfterFirst = texture.version;
            const measureCount = fake.context.measureCalls.length;
            instance.update(makeFrame());
            expect(texture.version).toBe(versionAfterFirst);
            expect(fake.context.measureCalls.length).toBe(measureCount);
            expect(fake.context.fillCalls).toHaveLength(1);
            // Live text/placeholder updates redraw in place without replacing the canvas texture.
            instance.update(makeFrame({ params: { text: 'Hello\nworld' } }));
            expect(fake.context.fillCalls.map((call) => call.text)).toEqual(['Hello', 'world']);
            expect(texture.version).toBeGreaterThan(versionAfterFirst);
            expect(material.uniforms.uText.value).toBe(texture);
            instance.update(makeFrame({ params: { placeholder: 'Nothing yet' } }));
            expect(fake.context.fillCalls.at(-1)?.text).toBe('Nothing yet');
            // Clearing both text and placeholder hides the mesh without errors; restoring shows it again.
            const hiddenVersion = texture.version;
            instance.update(makeFrame({ params: { text: '  ', placeholder: '\n' } }));
            expect(mesh.visible).toBe(false);
            expect(texture.version).toBe(hiddenVersion);
            instance.update(makeFrame({ params: { text: 'Back' } }));
            expect(mesh.visible).toBe(true);
            expect(fake.context.fillCalls.at(-1)?.text).toBe('Back');
        }
        finally {
            instance.dispose();
            dom.restore();
        }
    });
    test('resizes in place on box size and DPR changes and reuses the same textures', () => {
        const dom = installFakeDom({ letterSpacing: true, dpr: 1 });
        const { instance, mesh, material, texture } = setupLayer();
        const fake = dom.canvases[0];
        if (!fake)
            throw new Error('fake canvas missing');
        try {
            instance.update(makeFrame({ params: { text: 'Hi' } }));
            const versionAfterDraw = texture.version;
            expect(fake.canvas.width).toBe(320);
            expect(fake.canvas.height).toBe(180);
            // Box resize redraws at the new CSS size on the same texture.
            instance.update(makeFrame({ params: { text: 'Hi' }, width: 640, height: 360 }));
            expect(fake.canvas.width).toBe(640);
            expect(fake.canvas.height).toBe(360);
            expect(texture.version).toBeGreaterThan(versionAfterDraw);
            expect(material.uniforms.uText.value).toBe(texture);
            expect(fake.context.fillCalls.at(-1)).toMatchObject({ text: 'Hi', x: 320, y: 180 });
            // DPR change redraws at scaled backing resolution and updates the transform.
            const versionAfterResize = texture.version;
            const windowRecord = globalThis;
            windowRecord.window.devicePixelRatio = 2;
            instance.update(makeFrame({ params: { text: 'Hi' }, width: 640, height: 360 }));
            expect(fake.canvas.width).toBe(1280);
            expect(fake.canvas.height).toBe(720);
            expect(texture.version).toBeGreaterThan(versionAfterResize);
            expect(fake.context.transforms.at(-2)).toEqual([1, 0, 0, 1, 0, 0]);
            expect(fake.context.transforms.at(-1)).toEqual([2, 0, 0, 2, 0, 0]);
            expect(fake.context.fillCalls.at(-1)).toMatchObject({ text: 'Hi', x: 320, y: 180 });
            // Returning DPR to 1 resizes the same canvas backing store back.
            windowRecord.window.devicePixelRatio = 1;
            instance.update(makeFrame({ params: { text: 'Hi' }, width: 640, height: 360 }));
            expect(fake.canvas.width).toBe(640);
            expect(fake.canvas.height).toBe(360);
            expect(mesh.geometry.type).toBe('PlaneGeometry');
            // Renderer pixel ratio takes precedence over the window DPR when available.
            const ratioLayer = setupLayer({
                getPixelRatio: () => 2
            });
            const ratioFake = dom.canvases[1];
            if (!ratioFake)
                throw new Error('fake canvas missing');
            try {
                ratioLayer.instance.update(makeFrame({ params: { text: 'Hi' } }));
                expect(ratioFake.canvas.width).toBe(640);
                expect(ratioFake.canvas.height).toBe(360);
            }
            finally {
                ratioLayer.instance.dispose();
            }
        }
        finally {
            instance.dispose();
            dom.restore();
        }
    });
    test('updates foreground ramps/opacity without repainting the glyph canvas', () => {
        const dom = installFakeDom({ letterSpacing: true, dpr: 1 });
        const { instance, material, texture, rampTexture } = setupLayer();
        const fake = dom.canvases[0];
        if (!fake)
            throw new Error('fake canvas missing');
        try {
            instance.update(makeFrame({ params: { text: 'Hi' }, opacity: 0.8 }));
            expect(material.uniforms.uOpacity.value).toBeCloseTo(0.8);
            const canvasVersion = texture.version;
            const rampVersion = rampTexture.version;
            instance.update(makeFrame({
                params: { text: 'Hi' },
                paint: { foreground: gradient(['#ff0000', '#0000ff']), opacity: 0.5 },
                opacity: 0.8
            }));
            expect(material.uniforms.uOpacity.value).toBeCloseTo(0.4);
            expect(rampTexture.version).toBeGreaterThan(rampVersion);
            expect(material.uniforms.uForeground.value).toBe(rampTexture);
            expect(texture.version).toBe(canvasVersion);
            expect(fake.context.fillCalls).toHaveLength(1);
            instance.update(makeFrame({
                params: { text: 'Hi' },
                paint: { foreground: '#00ff00', opacity: 5 },
                opacity: 0.25
            }));
            expect(material.uniforms.uOpacity.value).toBeCloseTo(0.25);
        }
        finally {
            instance.dispose();
            dom.restore();
        }
    });
    test('draws letter-spacing natively when supported and per codepoint otherwise', () => {
        const nativeDom = installFakeDom({ letterSpacing: true, dpr: 1 });
        const nativeLayer = setupLayer();
        const nativeFake = nativeDom.canvases[0];
        if (!nativeFake)
            throw new Error('fake canvas missing');
        try {
            nativeLayer.instance.update(makeFrame({ params: { text: 'AB', letterSpacing: 5 } }));
            expect(nativeFake.context.fillCalls).toHaveLength(1);
            expect(nativeFake.context.fillCalls[0]).toMatchObject({ text: 'AB' });
            expect(nativeFake.context.letterSpacing).toBe('5px');
        }
        finally {
            nativeLayer.instance.dispose();
            nativeDom.restore();
        }
        const fallbackDom = installFakeDom({ letterSpacing: false, dpr: 1 });
        const fallbackLayer = setupLayer();
        const fallbackFake = fallbackDom.canvases[0];
        if (!fallbackFake)
            throw new Error('fake canvas missing');
        try {
            fallbackLayer.instance.update(makeFrame({ params: { text: 'AB', letterSpacing: 5 } }));
            const calls = fallbackFake.context.fillCalls;
            expect(calls.map((call) => call.text)).toEqual(['A', 'B']);
            expect(fallbackFake.context.textAlign).toBe('left');
            // "AB" = 20 + 5 = 25 px wide, centered in 320 px -> left 147.5; second glyph at 147.5 + 10 + 5.
            expect(calls[0]?.x).toBeCloseTo(147.5);
            expect(calls[1]?.x).toBeCloseTo(162.5);
            expect(calls[0]?.y).toBeCloseTo(90);
        }
        finally {
            fallbackLayer.instance.dispose();
            fallbackDom.restore();
        }
    });
    test('hides safely when no 2D context exists and disposes all owned resources', () => {
        const noContextDom = installFakeDom({ context: false, dpr: 1 });
        const noContextLayer = setupLayer();
        try {
            noContextLayer.instance.update(makeFrame({ params: { text: 'Hi' } }));
            expect(noContextLayer.mesh.visible).toBe(false);
        }
        finally {
            noContextLayer.instance.dispose();
            noContextDom.restore();
        }
        const dom = installFakeDom({ letterSpacing: true, dpr: 1 });
        const { instance, mesh, material, texture, rampTexture } = setupLayer();
        try {
            instance.update(makeFrame({ params: { text: 'Dispose me' } }));
            const disposals = { material: 0, texture: 0, ramp: 0, geometry: 0 };
            const originalMaterialDispose = material.dispose.bind(material);
            material.dispose = () => {
                disposals.material += 1;
                originalMaterialDispose();
            };
            const originalTextureDispose = texture.dispose.bind(texture);
            texture.dispose = () => {
                disposals.texture += 1;
                originalTextureDispose();
            };
            const originalRampDispose = rampTexture.dispose.bind(rampTexture);
            rampTexture.dispose = () => {
                disposals.ramp += 1;
                originalRampDispose();
            };
            const originalGeometryDispose = mesh.geometry.dispose.bind(mesh.geometry);
            mesh.geometry.dispose = () => {
                disposals.geometry += 1;
                originalGeometryDispose();
            };
            instance.dispose();
            expect(disposals).toEqual({ material: 1, texture: 1, ramp: 1, geometry: 1 });
        }
        finally {
            dom.restore();
        }
    });
});
