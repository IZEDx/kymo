import { type ColorInput, type Palette, type ResolvedColor } from '../../core/paint.js';
/**
 * Input paint for the `video` layer: a color ramp for the procedural fallback and a tint for ripple shimmering.
 * An optional `palette` supplies role fallbacks (`gradient` ← `gradient`/`background`/`foreground`, `tint` ←
 * `tint`); explicit fields override palette roles.
 */
export type VideoPaint = {
    /**
     * Color or gradient ramp used by the procedural fallback when no video `src` is loaded (stops are sampled around
     * 0.15 and 0.85 and mixed with an animated coordinate). Defaults to a blue-violet gradient (`#8f9df9` →
     * `#5b70f0`).
     */
    gradient: ColorInput;
    /**
     * Color or gradient sampled at ramp position 0 and added as a subtle sinusoidal shimmer modulated by
     * `ripple * strength`; its resolved alpha also scales the shimmer. Defaults to dark navy `#0d121f`.
     */
    tint: ColorInput;
    /** Optional semantic palette roles: `gradient` (fallback `background`, then `foreground`) and `tint`. */
    palette?: Palette;
};
/**
 * Resolved paint for the `video` layer produced by its paint resolver: both roles are normalized to
 * {@link ResolvedColor} ramps with numeric `hue`/`opacity` leaves and LUT keys for path reactions and ramp textures.
 * The convenience `palette` field is consumed during validation and is absent here.
 */
export type ResolvedVideoPaint = {
    /** Resolved ramp for the procedural fallback gradient. */
    gradient: ResolvedColor;
    /** Resolved ramp for the ripple shimmer tint (sampled at `t = 0`). */
    tint: ResolvedColor;
};
/**
 * Validated parameters for the `video` layer, which renders either a looping muted video as a shader plane or a
 * procedural gradient fallback, with concentric ripple distortion and shimmer added on top.
 */
export type VideoParams = {
    /**
     * Ripple amount in `0..2` (default `0.5`). Scales the radial sinusoidal UV displacement
     * (`dist * 34 - time * 2.4 * speed`) and a small horizontal swirl, and together with `strength` drives the
     * additive tint shimmer. `0` disables all distortion and shimmer.
     */
    ripple: number;
    /**
     * Animation speed multiplier in `0..4` (default `1`). Controls procedural noise drift, ripple phase speed and
     * swirl speed. The shader floors its time factors (0.05 for procedural drift, 0.01 for ripple phase), so `0`
     * still leaves a very slow residual drift rather than a fully static frame.
     */
    speed: number;
    /**
     * Effect strength multiplier in `0..2` (default `1`). Scales both the ripple UV displacement (with `ripple`) and
     * the additive tint shimmer amplitude; `0` flattens the distortion/shimmer while still rendering the base
     * source or gradient.
     */
    strength: number;
    /**
     * Optional editable video URL (default `''`). Video media only (for example MP4/WebM; image URLs are not rendered
     * as images). Values are treated as opaque URLs accepted by `<video>` (relative/absolute or `blob:`/`data:`):
     * validation trims surrounding whitespace and maps omitted, blank and non-string values to `''`. When empty a
     * procedural gradient from the `gradient` paint ramp is rendered; when set, a hidden muted looping inline
     * `<video>` with `crossOrigin="anonymous"` is created and used as a `VideoTexture` sampled directly across the
     * layer box UVs (stretched to the box; `uSize` only shapes the radial ripple and video vignette). Changing the URL
     * disposes and reloads; a load error (malformed URL, unsupported media, network or CORS failure) falls back to the
     * procedural gradient and is reported once through the layer create context's `onError` (or once via
     * `console.error` when no reporter is attached). Texture uploads are synchronized with `requestVideoFrameCallback`
     * when available, falling back to per-frame `readyState >= 2` updates otherwise.
     */
    src: string;
};
/**
 * Built-in `video` layer definition (type `'video'`, name `Video`, role `'backdrop'`, cost `'medium'`, anchor
 * `fill`). Renders a looping muted video plane from `params.src` or a procedural gradient fallback with ripple
 * distortion; renders strictly in scene list order (the backdrop role is metadata and never reorders it), while
 * adding a backdrop-role layer still removes any existing one. `src` is an
 * optional editable video URL (`''` by default, trimmed; omitted/blank/non-string becomes `''` and renders the
 * gradient); video load failures are reported once through the create context's `onError` while the procedural
 * gradient fallback keeps rendering. Discoverable from `createDefaultRegistry().get('video')` / `registry.list()`;
 * owns `VideoParams`, `VideoPaint` and no view options.
 */
export declare const videoDefinition: import("../../index.js").LayerDefinition<VideoParams, VideoPaint, Record<string, never>, ResolvedVideoPaint>;
