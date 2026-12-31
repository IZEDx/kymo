import * as THREE from 'three';
import { type ResolvedColor } from '../core/paint.js';
import type { ViewReadings } from '../core/analyzer.js';
import type { BlendMode } from '../core/transform.js';
/** Minimal fullscreen-quad vertex shader forwarding `vUv` and applying the model-view and projection matrices. */
export declare const VERTEX_SHADER = "\n\tvarying vec2 vUv;\n\tvoid main() {\n\t\tvUv = uv;\n\t\tgl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);\n\t}\n";
/**
 * Linear lookup into a 1D resolved color ramp texture. Returns RGBA including resolved color alpha. Gradients map
 * along each layer's spatial/data coordinate; flat roles (grids, labels, markers) sample at t = 0.
 */
export declare const RAMP_GLSL = "\n\tvec4 rampAt(sampler2D ramp, float t) {\n\t\treturn texture2D(ramp, vec2(clamp(t, 0.0, 1.0), 0.5));\n\t}\n";
/**
 * GLSL data texture sampling helpers: `viewAt(tex, width, x, row)` linearly samples a two-row band texture
 * (row 0 = levels, row 1 = peaks/energy carrier) horizontally; `waveAt(tex, width, x)` linearly samples a 1D waveform
 * texture. Both clamp `x` to the texture and interpolate manually so nearest-filtered textures stay crisp.
 */
export declare const DATA_GLSL = "\n\tvec4 viewAt(sampler2D tex, float width, float x, float row) {\n\t\tfloat pos = clamp(x, 0.0, 1.0) * max(width - 1.0, 0.0);\n\t\tfloat i0 = floor(pos);\n\t\tfloat i1 = min(max(width - 1.0, 0.0), i0 + 1.0);\n\t\tfloat f = pos - i0;\n\t\tvec2 uv0 = vec2((i0 + 0.5) / max(width, 1.0), (row + 0.5) / 2.0);\n\t\tvec2 uv1 = vec2((i1 + 0.5) / max(width, 1.0), (row + 0.5) / 2.0);\n\t\treturn mix(texture2D(tex, uv0), texture2D(tex, uv1), f);\n\t}\n\n\t// Exact texel lookup for one band/point index (clamped to the texture range).\n\tvec4 viewPoint(sampler2D tex, float width, float index, float row) {\n\t\tfloat w = max(width, 1.0);\n\t\tfloat i = clamp(index, 0.0, w - 1.0);\n\t\treturn texture2D(tex, vec2((i + 0.5) / w, (row + 0.5) / 2.0));\n\t}\n\n\t// Manual linear sampling of a 1D waveform texture: width = point count, height = 1.\n\tvec4 waveAt(sampler2D tex, float width, float x) {\n\t\tfloat pos = clamp(x, 0.0, 1.0) * max(width - 1.0, 0.0);\n\t\tfloat i0 = floor(pos);\n\t\tfloat i1 = min(max(width - 1.0, 0.0), i0 + 1.0);\n\t\tfloat f = pos - i0;\n\t\tvec2 uv0 = vec2((i0 + 0.5) / max(width, 1.0), 0.5);\n\t\tvec2 uv1 = vec2((i1 + 0.5) / max(width, 1.0), 0.5);\n\t\treturn mix(texture2D(tex, uv0), texture2D(tex, uv1), f);\n\t}\n\n\t// Exact texel lookup for one waveform point index (clamped to the texture range).\n\tvec4 wavePoint(sampler2D tex, float width, float index) {\n\t\tfloat w = max(width, 1.0);\n\t\tfloat i = clamp(index, 0.0, w - 1.0);\n\t\treturn texture2D(tex, vec2((i + 0.5) / w, 0.5));\n\t}\n";
/**
 * Pixel-aware anti-aliased line coverage helper: `lineAlpha(distance, halfWidth)` fades from 1 inside the line to 0
 * beyond `halfWidth` using `fwidth` for screen-space derivatives (minimum one-pixel falloff).
 */
export declare const LINE_GLSL = "\n\tfloat lineAlpha(float distance, float halfWidth) {\n\t\tfloat aa = max(fwidth(distance), 0.0008);\n\t\treturn 1.0 - smoothstep(halfWidth - aa, halfWidth + aa, distance);\n\t}\n";
/**
 * Reusable two-row RGBA float `DataTexture` for folded analyzer band readings. Row 0 channels are `(mix, left,
 * right, side)` levels and row 1 is `(peaks, energy, 0, 0)`; the texture is rebuilt when `ViewReadings.bandCount`
 * changes. Nearest filtering and clamp-to-edge wrapping suit one-texel-per-band shader lookups.
 */
export type ViewTexture = {
    /** Current float `DataTexture`, width `width` and height 2. Replaced when the band count changes. */
    texture: THREE.DataTexture;
    /** Current band count (at least 1) matching the texture width. */
    width: number;
    /** Copy a frame's readings into the texture, rebuilding GPU storage when `readings.bandCount` changes. */
    update(readings: ViewReadings): void;
    /** Dispose the current texture and drop the reference; do not sample it afterwards. */
    dispose(): void;
};
/**
 * Create a {@link ViewTexture} sized to `initialWidth` (clamped to at least 1 band). The first {@link ViewTexture.update}
 * resizes it to the actual reading band count; caller must {@link ViewTexture.dispose} it with the layer.
 */
export declare function createViewTexture(initialWidth?: number): ViewTexture;
/**
 * Reusable 1D RGBA float `DataTexture` holding per-point waveform/peak values (nearest filtered, clamp-to-edge).
 * The lookahead layer writes `(min, max, 0, 1)` envelopes per column, while oscilloscope-style layers write sample
 * value in the red channel.
 */
export type WaveTexture = {
    /** Current single-row float `DataTexture` of width `width`. */
    texture: THREE.DataTexture;
    /** Current point count (at least 1). */
    width: number;
    /** Fill RGBA floats per point; `data.length` must equal width * 4. */
    write(values: Float32Array): void;
    /** Dispose the texture; the wrapper must not be reused after disposal. */
    dispose(): void;
};
/**
 * Create a {@link WaveTexture} with `width` points (default 1024, min 1). {@link WaveTexture.write} reuses the
 * existing texture when the input length matches `width * 4`; a different length reallocates with width
 * `floor(length / 4)` and adopts the given array as texture storage.
 */
export declare function createWaveTexture(width?: number): WaveTexture;
/**
 * One-dimensional RGBA byte `DataTexture` built from a {@link ResolvedColor} ramp (stops interpolated into a
 * `size`-entry LUT, linear filtered, clamp-to-edge) so shaders can sample gradients with `RAMP_GLSL`.
 */
export type RampTexture = {
    /** Current RGBA `UnsignedByteType` DataTexture containing the LUT. */
    texture: THREE.DataTexture;
    /** Number of LUT entries (default 64, rounded/floored to at least 1). */
    size: number;
    /** Upload the resolved ramp when its stops/hue/opacity key changed. */
    update(ramp: ResolvedColor): THREE.DataTexture;
    /** Dispose the texture; the wrapper must not be reused after disposal. */
    dispose(): void;
};
/**
 * Create a {@link RampTexture} from an initial resolved color ramp with `size` LUT entries (default 64) and an
 * optional three.js texture `name` (default `'kymo-ramp'`). Subsequent updates compare `rampKey` and rebuild the LUT
 * only when stops, hue or opacity change, returning the texture for uniform assignment.
 */
export declare function createRampTexture(initial: ResolvedColor, size?: number, name?: string): RampTexture;
/**
 * Optional overrides for {@link createShaderMaterial}; omitted fields use the layer-friendly defaults documented per
 * field.
 */
export type ShaderMaterialOptions = {
    /** Vertex shader source; defaults to {@link VERTEX_SHADER} (UV passthrough for a unit quad). */
    vertexShader?: string;
    /** Whether the material is alpha blended; defaults to `true`. */
    transparent?: boolean;
    /** Whether to test the depth buffer; defaults to `false` (2D layers draw in submission order). */
    depthTest?: boolean;
    /** Whether to write the depth buffer; defaults to `false`. */
    depthWrite?: boolean;
    /** Face culling side; defaults to `THREE.DoubleSide`. */
    side?: THREE.Side;
    /** three.js blending setup; defaults to `THREE.NormalBlending`. */
    blending?: THREE.Blending;
    /** Whether renderer tone mapping applies; defaults to `false` so layer colors stay direct. */
    toneMapped?: boolean;
};
/**
 * Generic shader material factory with no baked paint uniforms. Defaults to the transparent, depth-test-off,
 * depth-write-off, double-sided, normal-blended, tone-map-disabled configuration layers use for 2D quads.
 */
export declare function createShaderMaterial(fragmentShader: string, uniforms?: Record<string, THREE.IUniform>, options?: ShaderMaterialOptions): THREE.ShaderMaterial;
/**
 * Fresh standard frame uniform set: `uTime` in seconds since scene start (initial 0), `uOpacity` clamped by
 * {@link updateFrameUniforms} to 0..1 (initial 1) and `uSize` in CSS pixels (initial 1x1). Pair with
 * {@link updateFrameUniforms} per frame.
 */
export declare function createFrameUniforms(): {
    /** Scene time in seconds since the scene started; initially `0`. */
    uTime: THREE.IUniform<number>;
    /** Transform opacity clamped to `0..1` when updated; initially `1`. */
    uOpacity: THREE.IUniform<number>;
    /** Layer box size in CSS pixels, clamped to at least `1x1` when updated; initially `(1, 1)`. */
    uSize: THREE.IUniform<THREE.Vector2>;
};
/**
 * Update any of the standard `uTime`/`uOpacity`/`uSize` uniforms present on `material`. Opacity is clamped to `0..1`
 * (non-finite values become `1`) and size is clamped to at least 1 CSS pixel; missing uniforms are ignored.
 */
export declare function updateFrameUniforms(material: THREE.ShaderMaterial, options: {
    /** Scene time in seconds since the scene started, assigned verbatim to `uTime` (non-finite values are not sanitized). */
    time: number;
    /**
     * Transform opacity assigned to `uOpacity` after clamping to `0..1`; non-finite values fall back to `1`.
     */
    opacity: number;
    /** Layer box width in CSS pixels assigned to `uSize.x`, clamped to at least `1`. */
    width: number;
    /** Layer box height in CSS pixels assigned to `uSize.y`, clamped to at least `1`. */
    height: number;
}): void;
/**
 * Map a supported layer {@link BlendMode} onto three.js material blending: `normal` → normal, `add` → additive,
 * `multiply` → custom `dst * src` with `1 - srcAlpha` destination retention (works for straight-alpha materials; three's
 * built-in multiply mode requires `premultipliedAlpha = true`), `screen` → custom `1 - dst` source factor plus
 * destination with additive blending. Alpha factors are set explicitly so switching modes on a reused material cannot
 * leak stale factors. Unknown runtime values outside the declared modes fall back to normal blending.
 */
export declare function applyBlendMode(material: THREE.Material, blend: BlendMode): void;
/**
 * Traverse an object subtree and set every mesh material's `opacity`, force `transparent = true`, and apply `blend`.
 * Used by the scene rig for direct rendering; `opacity` is written as given (the scene passes a clamped transform
 * opacity or `1` when the composite effect path handles opacity instead).
 */
export declare function applyMaterialState(object: THREE.Object3D, opacity: number, blend: BlendMode): void;
/**
 * Traverse an object subtree and dispose every mesh geometry and material found. Textures and render targets are not
 * disposed here; layers or wrappers must dispose those themselves.
 */
export declare function disposeObject(object: THREE.Object3D): void;
