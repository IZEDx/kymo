import { describe, expect, test } from 'bun:test';
import { customSignal, parseReactionTarget } from '../core/reactions.js';
import { getSignalCurvePreset } from '../core/signal-curve-presets.js';
import { ANCHORS } from '../core/transform.js';
import { color, gradient, resolveColor } from '../core/paint.js';
const snippet = (() => { });
const easeCurve = getSignalCurvePreset('ease').curve;
describe('Transform layer prop anchors', () => {
    test('accepts every exported point Anchor and length fields', () => {
        const transforms = ANCHORS.map((anchor) => ({ anchor }));
        const layerProps = {
            transform: {
                anchor: 'topCenter',
                x: '10%',
                y: 20,
                width: '50%',
                height: '100px'
            }
        };
        const locked = { anchor: 'center', size: '50%' };
        expect(transforms).toHaveLength(ANCHORS.length);
        expect(layerProps.transform?.anchor).toBe('topCenter');
        expect(locked.size).toBe('50%');
        // @ts-expect-error -- removed legacy anchors are rejected by the type.
        const legacyAnchor = { anchor: 'fill' };
        void legacyAnchor;
    });
    test('rejects unknown anchors on the Transform prop type', () => {
        // @ts-expect-error -- unknown anchor names are rejected by the public Transform type.
        const invalid = { anchor: 'topMiddle' };
        expect(invalid.anchor).toBe('topMiddle');
    });
});
describe('Video layer types', () => {
    test('exports Video params, paint and resolved paint types', () => {
        const params = { ripple: 0.5, speed: 1, strength: 1, src: '/clip.mp4' };
        const paint = {
            gradient: gradient(['#8f9df9', '#5b70f0']),
            tint: color('#0d121f')
        };
        const resolved = {
            gradient: resolveColor(paint.gradient),
            tint: resolveColor(paint.tint)
        };
        expect(params.src).toBe('/clip.mp4');
        expect(resolved.gradient.gradient).toBe(true);
        expect(resolved.tint.color).toBe('#0d121f');
    });
});
describe('ReactionProps', () => {
    test('accepts string and object targets with signals arrays', () => {
        const stringTarget = {
            target: 'transform:opacity',
            signals: [{ signal: 'energy', output: [0.2, 1] }]
        };
        const objectTarget = {
            target: { kind: 'param', property: 'gain' },
            mode: 'multiply',
            compose: 'multiply',
            signals: [{ signal: 'energy', output: [0, 2] }]
        };
        expect(parseReactionTarget(stringTarget.target)).toEqual({
            kind: 'transform',
            property: 'opacity'
        });
        expect(parseReactionTarget(objectTarget.target)).toEqual({
            kind: 'param',
            property: 'gain'
        });
        expect(objectTarget.mode).toBe('multiply');
        expect(objectTarget.compose).toBe('multiply');
    });
    test('accepts object targets in every target namespace', () => {
        const targets = [
            { kind: 'transform', property: 'scale' },
            { kind: 'effects', property: 'blur' },
            { kind: 'paint', property: 'foreground.hue' },
            { kind: 'param', property: 'gain' }
        ];
        for (const target of targets) {
            const props = { target, signals: [] };
            expect(parseReactionTarget(props.target)).toEqual(target);
        }
    });
    test('allows child-only, mixed, empty and omitted signals plus children', () => {
        const childOnly = { target: 'transform:scale', children: snippet };
        const mixed = {
            id: 'mixed',
            layer: 'radial',
            target: 'transform:scale',
            mode: 'add',
            compose: 'multiply',
            signals: [
                { signal: 'beat', output: [0, 0.12], attack: 0.004, release: 0.16 },
                { signal: 'onset' }
            ],
            children: snippet
        };
        const empty = { target: 'param:gain', signals: [] };
        const omitted = { target: 'effects:blur' };
        expect(childOnly.children).toBe(snippet);
        expect(mixed.signals).toHaveLength(2);
        expect(empty.signals).toEqual([]);
        expect(omitted.signals).toBeUndefined();
    });
    test('accepts energy params with optional bounds, custom signals and full per-entry mapping', () => {
        const props = {
            target: 'paint:foreground.hue',
            compose: 'add',
            signals: [
                { signal: 'energy' },
                { signal: { name: 'energy' } },
                { signal: { name: 'energy', params: {} } },
                { signal: { name: 'energy', params: { minHz: 20 } } },
                { signal: { name: 'energy', params: { maxHz: 200 } } },
                { signal: { name: 'energy', params: { minHz: 20, maxHz: 200 } } },
                { signal: customSignal('kickDrive') },
                {
                    signal: 'beat',
                    input: [0, 1],
                    curve: easeCurve,
                    output: [1, 1.2],
                    attack: 0.004,
                    release: 0.16
                }
            ]
        };
        expect(props.signals).toHaveLength(8);
    });
});
describe('ReactionProps type rejections', () => {
    test('rejects retired signal mapping fields inside the signals array', () => {
        const retired = {
            target: 'transform:scale',
            signals: [
                {
                    signal: 'energy',
                    // @ts-expect-error -- legacy range field is retired from ReactionSignalMap.
                    range: [0, 1]
                },
                {
                    signal: 'energy',
                    // @ts-expect-error -- legacy to field is retired from ReactionSignalMap.
                    to: [0, 1]
                },
                {
                    signal: 'energy',
                    // @ts-expect-error -- scalar to/output is retired.
                    output: 2
                },
                {
                    signal: 'energy',
                    // @ts-expect-error -- legacy string curves are retired.
                    curve: 'linear'
                },
                {
                    signal: 'energy',
                    // @ts-expect-error -- legacy tuple curves are retired.
                    curve: [0.2, 0, 0.8, 1]
                },
                {
                    signal: 'energy',
                    // @ts-expect-error -- smoothing is removed from runtime types.
                    smoothing: 0.1
                },
                {
                    signal: 'energy',
                    // @ts-expect-error -- threshold is removed from runtime types.
                    threshold: 0.5
                }
            ]
        };
        expect(retired.signals).toHaveLength(7);
    });
    test('rejects legacy flat props, invalid reaction fields and removed bandEnergy', () => {
        const children = snippet;
        // @ts-expect-error -- legacy flat `signal` prop is removed.
        const legacySignal = { target: 'transform:scale', signal: 'onset' };
        // @ts-expect-error -- legacy flat `to` prop is removed.
        const legacyTo = { target: 'transform:scale', to: [0, 1] };
        // @ts-expect-error -- legacy flat `range` prop is removed.
        const legacyRange = { target: 'transform:scale', range: [0, 1] };
        // @ts-expect-error -- legacy flat `curve` prop is removed.
        const legacyCurve = { target: 'transform:scale', curve: 'ease' };
        // @ts-expect-error -- legacy flat `attack` prop is removed.
        const legacyAttack = { target: 'transform:scale', attack: 0.1 };
        // @ts-expect-error -- legacy flat `release` prop is removed.
        const legacyRelease = { target: 'transform:scale', release: 0.2 };
        // @ts-expect-error -- legacy flat `smoothing` prop is removed.
        const legacySmoothing = { target: 'transform:scale', smoothing: 0.1 };
        // @ts-expect-error -- legacy flat `threshold` prop is removed.
        const legacyThreshold = { target: 'transform:scale', threshold: 0.5 };
        // @ts-expect-error -- missing required target.
        const missingTarget = { signals: [{ signal: 'energy' }] };
        // @ts-expect-error -- invalid reaction mode literal.
        const badMode = { target: 'transform:scale', mode: 'max' };
        // @ts-expect-error -- invalid reaction compose literal.
        const badCompose = { target: 'transform:scale', compose: 'max' };
        const bandSignal = {
            target: 'transform:scale',
            // @ts-expect-error -- bandEnergy is removed from signal refs.
            signals: [{ signal: 'bandEnergy' }]
        };
        const bandObject = {
            target: 'transform:scale',
            // @ts-expect-error -- bandEnergy object refs are rejected too.
            signals: [{ signal: { name: 'bandEnergy', params: { minHz: 20, maxHz: 200 } } }]
        };
        // @ts-expect-error -- children must be a Snippet, not arbitrary markup/value.
        const badChildren = { target: 'transform:scale', children: 'nope' };
        expect([children]).toHaveLength(1);
        expect([
            legacySignal,
            legacyTo,
            legacyRange,
            legacyCurve,
            legacyAttack,
            legacyRelease,
            legacySmoothing,
            legacyThreshold,
            missingTarget,
            badMode,
            badCompose,
            bandSignal,
            bandObject,
            badChildren
        ]).toHaveLength(14);
    });
});
describe('SignalProps type rejections', () => {
    test('accepts minimal and fully specified signal props', () => {
        const minimal = { signal: 'energy' };
        const energyBounds = {
            signal: { name: 'energy', params: { minHz: 40, maxHz: 140 } }
        };
        const custom = { signal: customSignal('kickDrive') };
        const full = {
            signal: 'beat',
            output: [1, 1.2],
            input: [0, 1],
            curve: easeCurve,
            attack: 0.004,
            release: 0.16
        };
        expect([minimal, energyBounds, custom, full]).toHaveLength(4);
    });
    test('rejects invalid Signal props', () => {
        const children = snippet;
        // @ts-expect-error -- signal is required.
        const missingSignal = { to: [0, 1] };
        // @ts-expect-error -- mode is reaction-level, not a Signal prop.
        const mode = { signal: 'energy', mode: 'add' };
        // @ts-expect-error -- compose is reaction-level, not a Signal prop.
        const compose = { signal: 'energy', compose: 'multiply' };
        // @ts-expect-error -- id is reaction-level, not a Signal prop.
        const id = { signal: 'energy', id: 'x' };
        // @ts-expect-error -- children are not accepted on Signal.
        const badChildren = { signal: 'energy', children };
        // @ts-expect-error -- unknown props are rejected.
        const unknown = { signal: 'energy', gain: 2 };
        // @ts-expect-error -- output bounds must be a [number, number] pair, not a string.
        const badOutput = { signal: 'energy', output: 'wide' };
        // @ts-expect-error -- output bounds pairs must contain numbers.
        const badOutputTuple = { signal: 'energy', output: [0, '1'] };
        // @ts-expect-error -- scalar output is retired.
        const scalarOutput = { signal: 'onset', output: 2 };
        // @ts-expect-error -- legacy string curves are retired.
        const stringCurve = { signal: 'energy', curve: 'ease' };
        // @ts-expect-error -- legacy cubic-bezier tuples are retired.
        const tupleCurve = { signal: 'energy', curve: [0.2, 0, 0.8, 1] };
        // @ts-expect-error -- legacy range is renamed to input.
        const legacyRange = { signal: 'energy', range: [0, 1] };
        // @ts-expect-error -- legacy to is retired.
        const legacyTo = { signal: 'energy', to: [0, 1] };
        // @ts-expect-error -- smoothing is removed from runtime types.
        const legacySmoothing = { signal: 'energy', smoothing: 0.1 };
        // @ts-expect-error -- threshold is removed from runtime types.
        const legacyThreshold = { signal: 'energy', threshold: 0.5 };
        // @ts-expect-error -- bandEnergy is removed.
        const bandSignal = { signal: 'bandEnergy' };
        // @ts-expect-error -- params on paramless built-ins are rejected.
        const paramlessParams = { signal: { name: 'onset', params: { on: 1 } } };
        expect([
            missingSignal,
            mode,
            compose,
            id,
            badChildren,
            unknown,
            badOutput,
            badOutputTuple,
            scalarOutput,
            stringCurve,
            tupleCurve,
            legacyRange,
            legacyTo,
            legacySmoothing,
            legacyThreshold,
            bandSignal,
            paramlessParams
        ]).toHaveLength(17);
    });
});
describe('CurveEditor and CurvePreview prop types', () => {
    test('accepts controlled CurveEditor curve, bounds and callbacks', () => {
        const props = {
            curve: easeCurve,
            bounds: { input: [0, 10], output: [-1, 1] },
            editableBounds: true,
            editableEndpoints: false,
            aspectRatio: '3 / 2',
            disabled: false,
            showGrid: true,
            label: 'Signal curve',
            description: 'Help',
            class: 'custom',
            style: '--kymo-curve-bg: #000',
            onchange: (next) => void next.points.length,
            onboundschange: (next) => void next.input[0]
        };
        const minimal = { curve: easeCurve, onchange: () => undefined };
        expect(props.bounds?.input).toEqual([0, 10]);
        expect(minimal.editableBounds).toBeUndefined();
        // @ts-expect-error -- curve is required.
        const missingCurve = { onchange: () => undefined };
        // @ts-expect-error -- onchange is required.
        const missingChange = { curve: easeCurve };
        const badBounds = {
            curve: easeCurve,
            onchange: () => undefined,
            // @ts-expect-error -- bounds must be a SignalCurveBounds object.
            bounds: [0, 1]
        };
        const badCallback = {
            curve: easeCurve,
            // @ts-expect-error -- onchange receives a SignalCurve, not a number.
            onchange: (value) => value
        };
        expect([missingCurve, missingChange, badBounds, badCallback]).toHaveLength(4);
    });
    test('accepts CurvePreview Lucide-style props and rejects owned SVG attributes', () => {
        const props = {
            curve: easeCurve,
            size: 32,
            color: '#ffffff',
            strokeWidth: 3,
            absoluteStrokeWidth: true,
            class: 'custom',
            style: 'opacity: 0.5',
            'aria-label': 'Ease curve',
            role: 'img',
            id: 'curve-icon'
        };
        const stringSize = { curve: easeCurve, size: '2rem' };
        expect(props.strokeWidth).toBe(3);
        expect(stringSize.size).toBe('2rem');
        // @ts-expect-error -- curve is required.
        const missingCurve = {};
        // @ts-expect-error -- viewBox is owned by CurvePreview.
        const badViewBox = { curve: easeCurve, viewBox: '0 0 10 10' };
        // @ts-expect-error -- fill is owned by CurvePreview.
        const badFill = { curve: easeCurve, fill: '#fff' };
        // @ts-expect-error -- size must be a number or string.
        const badSize = { curve: easeCurve, size: true };
        expect([missingCurve, badViewBox, badFill, badSize]).toHaveLength(4);
    });
});
describe('WaveformSeekerProps', () => {
    test('accepts controlled timing, peaks, buffered, paint, label, style and seek callback', () => {
        const paint = {
            wave: color('#8b93b5', { opacity: 0.45 }),
            played: gradient(['#fb923c', '#f43f5e']),
            buffered: '#222222',
            track: '#111111',
            palette: { foreground: gradient(['#22d3ee', '#a78bfa']) }
        };
        const modes = ['none', 'line', 'region', 'waveform'];
        const full = {
            peaks: [0, 0.5, 1],
            duration: 120,
            position: 30,
            buffered: 60,
            bufferedMode: 'waveform',
            disabled: false,
            label: 'Playback position',
            playedGradient: gradient(['#22d3ee', '#a78bfa']),
            paint,
            onseek: (seconds) => void seconds,
            class: 'custom',
            style: '--kymo-waveform-played: #fff'
        };
        const solidPlayed = {
            onseek: () => undefined,
            playedGradient: '#ff0000'
        };
        const colorPlayed = {
            onseek: () => undefined,
            playedGradient: color('#ff0000', { hue: 15, opacity: 0.5 })
        };
        const minimal = {
            onseek: (seconds) => void seconds
        };
        const emptyPaint = { onseek: () => undefined, paint: {} };
        expect(modes).toHaveLength(4);
        expect(full.peaks).toHaveLength(3);
        expect(full.bufferedMode).toBe('waveform');
        expect(full.paint?.played).toBe(paint.played);
        expect(full.playedGradient).toBeDefined();
        expect(solidPlayed.playedGradient).toBe('#ff0000');
        expect(colorPlayed.playedGradient).toEqual(color('#ff0000', { hue: 15, opacity: 0.5 }));
        expect(emptyPaint.paint).toEqual({});
        expect(minimal.duration).toBeUndefined();
    });
    test('rejects missing callback and invalid prop shapes', () => {
        // @ts-expect-error -- onseek is required.
        const missingSeek = { duration: 120 };
        // @ts-expect-error -- peaks must be an array of numbers or null.
        const badPeaks = { peaks: 'wave', onseek: () => undefined };
        // @ts-expect-error -- duration must be a number.
        const badDuration = { duration: '120', onseek: () => undefined };
        // @ts-expect-error -- unknown props are rejected.
        const unknown = { onseek: () => undefined, gain: 2 };
        // @ts-expect-error -- paint must be a WaveformSeekerPaint object.
        const badPaint = { onseek: () => undefined, paint: 'gradient' };
        const badPaintColor = {
            onseek: () => undefined,
            // @ts-expect-error -- paint color fields only accept ColorInput values.
            paint: { played: 2 }
        };
        const badPaintField = {
            onseek: () => undefined,
            // @ts-expect-error -- unknown paint fields are rejected.
            paint: { accent: '#fff' }
        };
        const badPlayedGradient = {
            onseek: () => undefined,
            // @ts-expect-error -- playedGradient must be a ColorInput.
            playedGradient: 2
        };
        const badBufferedMode = {
            onseek: () => undefined,
            // @ts-expect-error -- bufferedMode must be one of none, line, region or waveform.
            bufferedMode: 'band'
        };
        expect([
            missingSeek,
            badPeaks,
            badDuration,
            unknown,
            badPaint,
            badPaintColor,
            badPaintField,
            badPlayedGradient,
            badBufferedMode
        ]).toHaveLength(9);
    });
});
describe('Debug and outline types', () => {
    test('accepts debug boolean, corners, row toggles and style/class passthroughs', () => {
        const defaults = { analyzer: {}, debug: true };
        const options = {
            corner: 'bottomRight',
            collapsed: true,
            rows: { fps: false, renderer: true, frameMs: true },
            style: '--kymo-debug-offset-y: 24px',
            class: 'qdd-debug'
        };
        const scene = { analyzer: {}, debug: options };
        const disabled = { analyzer: {}, debug: false };
        const corners = ['topLeft', 'topRight', 'bottomLeft', 'bottomRight'];
        expect(defaults.debug).toBe(true);
        expect(scene.debug).toBe(options);
        expect(disabled.debug).toBe(false);
        expect(corners).toHaveLength(4);
        // @ts-expect-error -- debug corners are restricted to the four corner literals.
        const badCorner = { corner: 'center' };
        // @ts-expect-error -- row keys are restricted to DebugRowKey.
        const badRow = { rows: { unknown: true } };
        expect([badCorner, badRow]).toHaveLength(2);
    });
    test('accepts outline boolean/object on Layer, wrapper and config props', () => {
        const options = {
            color: gradient(['#fff', '#000']),
            thickness: 4,
            style: 'corners'
        };
        const layer = { outline: true };
        const layerOptions = { outline: options };
        const disabled = { outline: false };
        const wrapper = { outline: { style: 'dotted' } };
        expect(layer.outline).toBe(true);
        expect(layerOptions.outline).toBe(options);
        expect(disabled.outline).toBe(false);
        expect(wrapper.outline).toEqual({ style: 'dotted' });
        // @ts-expect-error -- outline style literals are checked.
        const badStyle = { style: 'dashed' };
        // @ts-expect-error -- outline thickness must be a number.
        const badThickness = { thickness: '2px' };
        expect([badStyle, badThickness]).toHaveLength(2);
    });
    test('accepts layers3D in DebugOptions', () => {
        const options = { layers3D: false };
        expect(options.layers3D).toBe(false);
        // @ts-expect-error -- layers3D must be a boolean.
        const badLayers3D = { layers3D: 'no' };
        expect(badLayers3D).toBeDefined();
    });
});
describe('View3D and layer pointer types', () => {
    test('accepts view3d config, pointer callback props and pointer payload shapes', () => {
        const angle = { yaw: -20, pitch: 28 };
        const button = 'middle';
        const options = {
            enabled: true,
            angle,
            zoom: 2,
            rotate: true,
            zoomControl: false,
            rotateButton: button
        };
        const hit = {
            id: 'shape-1',
            type: 'shape',
            orderId: 0,
            corners: [
                { x: 0, y: 0 },
                { x: 10, y: 0 },
                { x: 10, y: 10 },
                { x: 0, y: 10 }
            ],
            localX: 5,
            localY: 5,
            u: 0.5,
            v: 0.5,
            width: 10,
            height: 10
        };
        const event = {
            type: 'pointerdown',
            layer: hit,
            hits: [hit],
            x: 5,
            y: 5,
            clientX: 5,
            clientY: 5,
            pointerId: 1,
            pointerType: 'mouse',
            button: 0,
            buttons: 1,
            shiftKey: false,
            ctrlKey: false,
            altKey: false,
            metaKey: false,
            originalEvent: {}
        };
        const scene = {
            analyzer: {},
            view3d: options,
            onlayerpointerdown: (pointerEvent) => void pointerEvent.layer,
            onlayerpointermove: () => undefined,
            onlayerpointerup: () => undefined,
            onlayerpointerenter: () => undefined,
            onlayerpointerleave: () => undefined
        };
        const booleanView = { analyzer: {}, view3d: false };
        const resolved = {
            enabled: false,
            angle: { yaw: -20, pitch: 28 },
            zoom: 1,
            rotate: true,
            zoomControl: true,
            rotateButton: ['left']
        };
        const comboOptions = { rotateButton: ['middle', 'shift_left'] };
        const singleCombo = { rotateButton: 'shift_left' };
        expect(comboOptions.rotateButton).toEqual(['middle', 'shift_left']);
        expect(singleCombo.rotateButton).toBe('shift_left');
        expect(scene.view3d).toBe(options);
        expect(booleanView.view3d).toBe(false);
        expect(event.hits[0]?.u).toBe(0.5);
        expect(resolved.enabled).toBe(false);
        // @ts-expect-error -- rotateButton is restricted to the supported combo names.
        const badButton = { rotateButton: 'back' };
        const badCallback = {
            analyzer: {},
            // @ts-expect-error -- pointer callbacks receive LayerPointerEvent.
            onlayerpointerdown: (value) => value
        };
        expect([badButton, badCallback]).toHaveLength(2);
    });
    test('accepts onlayermove/onlayerresize, interaction payload and outline resizeCursor', () => {
        const hit = {
            id: 'shape-1',
            type: 'shape',
            orderId: 0,
            corners: [
                { x: 0, y: 0 },
                { x: 10, y: 0 },
                { x: 10, y: 10 },
                { x: 0, y: 10 }
            ],
            localX: 5,
            localY: 5,
            u: 0.5,
            v: 0.5,
            width: 10,
            height: 10
        };
        const event = {
            kind: 'resize',
            phase: 'change',
            layerId: 'shape-1',
            region: 'se',
            pointerId: 1,
            pointerType: 'mouse',
            x: 12,
            y: 13,
            hit,
            start: { anchor: 'topLeft', x: 0, y: 0, width: 10, height: 10 },
            box: { anchor: 'topLeft', x: 0, y: 0, width: 12, height: 12 },
            guides: [{ axis: 'x', position: 500, target: 'center', source: 'end' }],
            locked: false
        };
        const lockedEvent = {
            ...event,
            layerId: 'radial',
            start: { anchor: 'center', x: 0, y: 0, size: '50%' },
            box: { anchor: 'center', x: '2%', y: 0, size: '55%' },
            locked: true
        };
        const scene = {
            analyzer: {},
            onlayermove: (payload) => void payload.box,
            onlayerresize: (payload) => void payload.region
        };
        const outline = { resizeCursor: true };
        const layer = { outline };
        expect(event.region).toBe('se');
        expect(lockedEvent.locked).toBe(true);
        expect(scene.onlayermove).toBeTypeOf('function');
        expect(layer.outline).toEqual({ resizeCursor: true });
        // @ts-expect-error -- resizeCursor must be boolean.
        const badResizeCursor = { resizeCursor: 'yes' };
        // @ts-expect-error -- event phase is constrained.
        const badPhase = { ...event, phase: 'done' };
        expect([badResizeCursor, badPhase]).toHaveLength(2);
    });
});
