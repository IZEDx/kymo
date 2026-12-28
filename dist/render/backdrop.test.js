import { describe, expect, test } from 'bun:test';
import { resolveLayerPaint, resolveLayerParams } from '../core/layer.js';
import { resolveTransform } from '../core/transform.js';
import { backdropDefinition } from './layers/backdrop.js';
function makeFrame(src) {
    const params = resolveLayerParams(backdropDefinition, src === undefined ? {} : { src });
    const paint = resolveLayerPaint(backdropDefinition.paint, {});
    const frame = {
        spectrum: null,
        view: {},
        params,
        paint,
        transform: resolveTransform({}, { width: 320, height: 180 }),
        effects: { blur: 0, hue: 0 },
        width: 320,
        height: 180,
        aspect: 320 / 180,
        time: 0,
        dt: 0.016,
        frame: 0,
        layerId: 'backdrop',
        preAnalysis: null,
        playhead: 0,
        playing: true,
        beatPhase: 0,
        bpm: 0,
        signal: () => 0,
        waveformSnapshot: () => {
            throw new Error('backdrop does not use waveformSnapshot');
        },
        waveformRaw: () => {
            throw new Error('backdrop does not use waveformRaw');
        },
        waveformWindow: () => {
            throw new Error('backdrop does not use waveformWindow');
        }
    };
    return frame;
}
function createFakeVideo(options) {
    const listeners = new Map();
    const frameCallbacks = new Map();
    const cancelled = [];
    let nextId = 1;
    const base = {
        muted: false,
        loop: false,
        autoplay: false,
        playsInline: false,
        preload: '',
        crossOrigin: '',
        style: {},
        src: '',
        readyState: 0,
        error: null,
        play() {
            return Promise.resolve();
        },
        pause() { },
        load() { },
        remove() { },
        setAttribute() { },
        removeAttribute() { },
        addEventListener(type, listener) {
            let set = listeners.get(type);
            if (!set) {
                set = new Set();
                listeners.set(type, set);
            }
            set.add(listener);
        },
        removeEventListener(type, listener) {
            listeners.get(type)?.delete(listener);
        }
    };
    if (options.rvfc) {
        base.requestVideoFrameCallback = (callback) => {
            const id = nextId;
            nextId += 1;
            frameCallbacks.set(id, () => {
                frameCallbacks.delete(id);
                callback();
            });
            return id;
        };
        base.cancelVideoFrameCallback = (id) => {
            cancelled.push(id);
            frameCallbacks.delete(id);
        };
    }
    const element = base;
    return {
        element,
        emitError() {
            for (const listener of [...(listeners.get('error') ?? [])])
                listener();
        },
        errorListenerCount() {
            return listeners.get('error')?.size ?? 0;
        },
        frameCallbacks,
        cancelled,
        get readyState() {
            return base.readyState;
        },
        set readyState(value) {
            base.readyState = value;
        },
        get src() {
            return base.src;
        },
        set src(value) {
            base.src = value;
        }
    };
}
function installDocument(videos, rvfc = true) {
    const globalRecord = globalThis;
    const hadDocument = 'document' in globalThis;
    const original = globalRecord.document;
    const fakeDocument = {
        createElement(tag) {
            if (tag !== 'video')
                throw new Error(`unexpected element "${tag}"`);
            const video = createFakeVideo({ rvfc });
            videos.push(video);
            return video.element;
        },
        body: {
            appendChild() { }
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
function setupContext(onError) {
    return {
        canvas: null,
        renderer: null,
        scene: null,
        width: 320,
        height: 180,
        ...(onError ? { onError } : {})
    };
}
function setupLayer(onError) {
    const instance = backdropDefinition.create(setupContext(onError));
    const mesh = instance.object;
    const material = mesh.material;
    return { instance, material };
}
describe('backdrop params validation', () => {
    test('defaults fill every param and src is an optional trimmed video URL', () => {
        const defaults = { ripple: 0.5, speed: 1, strength: 1, src: '' };
        expect(resolveLayerParams(backdropDefinition, undefined)).toEqual(defaults);
        expect(resolveLayerParams(backdropDefinition, {})).toEqual(defaults);
        expect(resolveLayerParams(backdropDefinition, { src: ' /clips/bg.mp4 ' })).toEqual({
            ...defaults,
            src: '/clips/bg.mp4'
        });
        expect(resolveLayerParams(backdropDefinition, { src: 'https://cdn.example/bg.webm' }).src).toBe('https://cdn.example/bg.webm');
        for (const blank of ['', '   ', '\n\t', 42, null, undefined, { url: '/x.mp4' }]) {
            expect(resolveLayerParams(backdropDefinition, { src: blank }).src).toBe('');
        }
        expect(resolveLayerParams(backdropDefinition, { ripple: -1, speed: 99, strength: 'wide' })).toEqual({ ripple: 0, speed: 4, strength: 1, src: '' });
    });
});
describe('backdrop procedural fallback', () => {
    test('omitted, blank and cleared src keep or restore the procedural placeholder state', () => {
        const videos = [];
        const restoreDocument = installDocument(videos);
        const { instance, material } = setupLayer();
        try {
            const placeholder = material.uniforms.uVideo.value;
            instance.update(makeFrame());
            expect(videos).toHaveLength(0);
            expect(material.uniforms.uHasVideo.value).toBe(0);
            expect(material.uniforms.uVideo.value).toBe(placeholder);
            instance.update(makeFrame('   '));
            expect(videos).toHaveLength(0);
            expect(material.uniforms.uHasVideo.value).toBe(0);
            instance.update(makeFrame('/clip.mp4'));
            expect(videos).toHaveLength(1);
            expect(material.uniforms.uHasVideo.value).toBe(1);
            instance.update(makeFrame(''));
            expect(material.uniforms.uHasVideo.value).toBe(0);
            expect(material.uniforms.uVideo.value).toBe(placeholder);
            expect(videos[0]?.errorListenerCount()).toBe(0);
        }
        finally {
            instance.dispose();
            restoreDocument();
        }
    });
});
describe('backdrop video error handling', () => {
    test('reports a load failure once through context.onError and falls back to the placeholder', () => {
        const videos = [];
        const restoreDocument = installDocument(videos);
        const errors = [];
        const { instance, material } = setupLayer((error) => errors.push(error));
        try {
            const placeholder = material.uniforms.uVideo.value;
            instance.update(makeFrame('/broken.mp4'));
            expect(videos).toHaveLength(1);
            expect(videos[0]?.src).toBe('/broken.mp4');
            expect(videos[0]?.errorListenerCount()).toBe(1);
            expect(material.uniforms.uHasVideo.value).toBe(1);
            videos[0]?.emitError();
            videos[0]?.emitError();
            expect(errors).toHaveLength(1);
            expect(errors[0]).toBeInstanceOf(Error);
            expect(errors[0].message).toBe('Backdrop video failed to load: "/broken.mp4"');
            expect(material.uniforms.uHasVideo.value).toBe(0);
            expect(material.uniforms.uVideo.value).toBe(placeholder);
            // A new setup resets the guard but removes the old element's listener.
            instance.update(makeFrame('/next.mp4'));
            expect(videos).toHaveLength(2);
            expect(videos[0]?.errorListenerCount()).toBe(0);
            expect(videos[1]?.errorListenerCount()).toBe(1);
            videos[1]?.emitError();
            expect(errors).toHaveLength(2);
            expect(errors[1].message).toBe('Backdrop video failed to load: "/next.mp4"');
        }
        finally {
            instance.dispose();
            restoreDocument();
        }
        expect(videos[1]?.errorListenerCount()).toBe(0);
    });
    test('logs once via console.error when no onError reporter is supplied', () => {
        const videos = [];
        const restoreDocument = installDocument(videos);
        const logged = [];
        const originalError = console.error;
        console.error = (...args) => {
            logged.push(args);
        };
        const { instance, material } = setupLayer();
        try {
            instance.update(makeFrame('/missing.mp4'));
            videos[0]?.emitError();
            videos[0]?.emitError();
            expect(logged).toHaveLength(1);
            expect(logged[0]?.[0]).toBe('[kymo] backdrop video error');
            expect(logged[0]?.[1]).toBeInstanceOf(Error);
            expect(material.uniforms.uHasVideo.value).toBe(0);
        }
        finally {
            instance.dispose();
            console.error = originalError;
            restoreDocument();
        }
    });
});
describe('backdrop video frame uploads', () => {
    test('marks uploads from requestVideoFrameCallback and cancels pending callbacks on dispose', () => {
        const videos = [];
        const restoreDocument = installDocument(videos);
        const { instance, material } = setupLayer();
        try {
            instance.update(makeFrame('/clip.mp4'));
            const video = videos[0];
            expect(video).toBeDefined();
            if (!video)
                return;
            const texture = material.uniforms.uVideo.value;
            const beforeCallbacks = video.frameCallbacks.size;
            expect(beforeCallbacks).toBeGreaterThanOrEqual(1);
            const before = texture.version;
            for (const callback of [...video.frameCallbacks.values()])
                callback();
            expect(texture.version).toBeGreaterThan(before);
            expect(video.frameCallbacks.size).toBe(beforeCallbacks);
        }
        finally {
            instance.dispose();
            restoreDocument();
        }
        expect(videos[0]?.frameCallbacks.size).toBe(0);
    });
    test('falls back to readyState >= 2 upload checks when requestVideoFrameCallback is unavailable', () => {
        const videos = [];
        const restoreDocument = installDocument(videos, false);
        const { instance, material } = setupLayer();
        try {
            instance.update(makeFrame('/clip.mp4'));
            const video = videos[0];
            expect(video).toBeDefined();
            if (!video)
                return;
            const texture = material.uniforms.uVideo.value;
            const before = texture.version;
            video.readyState = 1;
            instance.update(makeFrame('/clip.mp4'));
            expect(texture.version).toBe(before);
            video.readyState = 2;
            instance.update(makeFrame('/clip.mp4'));
            expect(texture.version).toBeGreaterThan(before);
        }
        finally {
            instance.dispose();
            restoreDocument();
        }
    });
});
