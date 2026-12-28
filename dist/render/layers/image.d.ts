import { type ColorInput, type Palette, type ResolvedColor } from '../../core/paint.js';
import { type ImageFit } from './image-fit.js';
export type { ImageFit };
/**
 * Input paint for the `image` layer: flat resolved-ramp color roles for the optional border and shadow. An optional
 * `palette` supplies role fallbacks (`borderColor` ← `border`/`foreground`; `shadowColor` ← `shadow`); explicit roles
 * override palette roles.
 */
export type ImagePaint = {
    /**
     * Border color or gradient, sampled flat at ramp position 0; default `#ffffff`. Drawn inside the rounded box
     * edge when `params.borderWidth > 0`.
     */
    borderColor: ColorInput;
    /**
     * Shadow color or gradient, sampled flat at ramp position 0; default `#000000` at 60% opacity. Drawn outside the
     * rounded box when the shadow is positioned or blurred (`shadowBlur > 0` or a non-zero shadow offset).
     */
    shadowColor: ColorInput;
    /** Optional semantic palette roles: `borderColor` ← `border`/`foreground`, and `shadowColor` ← `shadow`. */
    palette?: Palette;
};
/**
 * Resolved paint for the `image` layer: normalized {@link ResolvedColor} ramps with numeric `hue`/`opacity` leaves
 * for path reactions and ramp textures. The convenience `palette` field is consumed during validation.
 */
export type ResolvedImagePaint = {
    /** Resolved flat border-color ramp (sampled at `t = 0`). */
    borderColor: ResolvedColor;
    /** Resolved flat shadow-color ramp (sampled at `t = 0`). */
    shadowColor: ResolvedColor;
};
/**
 * Validated parameters for the built-in `image` layer. Covers album art and general image use: an async URL source,
 * object-fit mode, CSS-pixel corner radius/opacity, and optional flat border/shadow controls. Colors live in
 * {@link ImagePaint}.
 */
export type ImageParams = {
    /**
     * Image URL (default `''`). Relative, absolute, `http(s):`, `data:` and `blob:` URLs are accepted; validation
     * trims surrounding whitespace and maps omitted, blank and non-string values to `''`. Empty renders nothing
     * (transparent, unless border/shadow are configured) without creating an image or reporting an error. Changing
     * the URL cancels stale loads, disposes the previous texture and detaches its image; load failures report once
     * through the layer error path and leave the layer empty. The layer treats URLs as caller-owned and never
     * revokes `blob:` URLs itself (applications revoke their own object URLs).
     */
    src: string;
    /**
     * Object-fit mode for the image inside the layer box, default `'cover'`: `cover` crops to fill preserving aspect,
     * `contain` fits inside with transparent margins, `fill` stretches to the box, and `none` draws at intrinsic
     * image pixels (1 image pixel = 1 CSS pixel), centered and clipped to the box.
     */
    fit: ImageFit;
    /**
     * Corner radius in CSS pixels, clamped `0..512`, default `0`. Applied to the image clip, border and shadow shape;
     * effectively capped at half the shorter layer side.
     */
    radius: number;
    /** Content opacity in `0..1`, default `1`; multiplies with the engine's transform opacity. Reacts via `param:opacity`. */
    opacity: number;
    /**
     * Border width in CSS pixels, clamped `0..100`, default `0`. Drawn inside the rounded box edge using
     * `paint.borderColor`; effectively capped at half the shorter layer side.
     */
    borderWidth: number;
    /**
     * Drop-shadow blur radius in CSS pixels, clamped `0..100`, default `0`. `0` gives a hard-edged shadow when an
     * offset is set; positive values fade symmetrically around the rounded box edge by this radius. A shadow is drawn
     * only when blur or an offset is non-zero, and is clipped outside the layer box from inside.
     */
    shadowBlur: number;
    /**
     * Drop-shadow horizontal offset in CSS pixels, clamped `-100..100`, default `0`; positive moves the shadow right.
     */
    shadowOffsetX: number;
    /**
     * Drop-shadow vertical offset in CSS pixels, clamped `-100..100`, default `0`; positive moves the shadow down
     * (CSS `box-shadow` convention).
     */
    shadowOffsetY: number;
};
/**
 * Built-in `image` layer definition (type `'image'`, name `'Image'`, cost `'low'`, anchors `fill`, `center` and the
 * four corners). Renders an asynchronously loaded image texture on a unit plane shipped inside the engine transform
 * rig: aspect-preserving `cover`/`contain`, stretched `fill` or intrinsic-size `none` fit; anti-aliased
 * rounded-corner clipping; border and outside drop shadow drawn in the same shader; opacity and transform/effects
 * handled through the existing frame contract. Empty `src` renders transparent (or just the configured rounded
 * border/shadow) without errors; load failures report once through `create`'s `onError`/console path and fall back
 * to empty. Discoverable from `createDefaultRegistry().get('image')`; owns `ImageParams`, `ImagePaint` and no view
 * options or spectral data request.
 */
export declare const imageDefinition: import("../../index.js").LayerDefinition<ImageParams, ImagePaint, Record<string, never>, ResolvedImagePaint>;
