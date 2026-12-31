import { type ColorInput, type Palette, type ResolvedColor } from '../../core/paint.js';
import { type SpectralView } from '../../core/bands.js';
/**
 * Rendering style for the radial spectrum. `fill` draws a full-opacity filled region from the base radius to the
 * curve plus a full-opacity edge line; `line` strokes the smooth curve only; `ghost` draws a faint 35% fill with a
 * 90% line; `bars` draws one constant-width radial stroke per band with an 18% angular slot gap, using `thickness`
 * as the bar stroke width (capped so the slot gap remains). Curve styles (`fill`, `line`, `ghost`) trace a monotone
 * cubic (Fritsch-Carlson) smooth curve through the band levels, preserving knots, peaks and valleys at their true
 * values without overshoot, and use `thickness` for the curve stroke. Bars ignore `restingRing`; legacy
 * `'smooth'` paint values validate as `'fill'` and a legacy `arrangement` key is ignored/dropped.
 */
export type RadialStyle = 'fill' | 'line' | 'ghost' | 'bars';
/**
 * Input paint for the `radial-spectrum` layer. Colors accept `ColorInput` and resolve to ramps; an optional
 * `palette` supplies role fallbacks (`foreground`, `left`, `right`, `restingRing.color` ←
 * `ring`/`background`/`foreground`), with explicit fields overriding palette roles.
 */
export type RadialPaint = {
    /** Shape style; defaults to `'fill'`. See {@link RadialStyle} for curve vs bar behavior. */
    style: RadialStyle;
    /**
     * Stroke width in CSS pixels, validated to `0.5..64` (default `4`). For curve styles it is the line width around
     * the radial curve (minimum 0.75 px half-width); for `bars` it is the radial bar stroke width, capped at each
     * band slot's 18%-gap allowance so clear gaps remain between adjacent bars.
     */
    thickness: number;
    /**
     * Fallback color or gradient ramp, default `#7c8cf8`. Applied to any channel whose `left`/`right` is omitted and
     * sampled by normalized radial distance from the centre (`r / 0.5`), so gradients shade outward across the ring.
     * Palette fallback: `foreground`.
     */
    foreground: ColorInput;
    /**
     * Optional left-half (left channel) color or gradient. When omitted (and no palette `left` role is provided), the
     * resolved `left` channel is `null` and the shader uses `foreground`, letting `foreground` reactions drive both
     * halves. Palette fallback: `left`.
     */
    left?: ColorInput;
    /**
     * Optional right-half (right channel) color or gradient, following the same `null`/foreground fallback rule as
     * `left`. Palette fallback: `right`.
     */
    right?: ColorInput;
    /** Optional semantic palette roles: `foreground`, `left`, `right` and `restingRing.color`. */
    palette?: Palette;
    /** Faint circle at the base radius so silence still reads as a dial (drawn only in curve modes, not bars). */
    restingRing: {
        /** Whether the resting ring is drawn; defaults to `true`. Ignored in bars rendering. */
        show: boolean;
        /**
         * Ring color or gradient sampled at position 0 (flat roles use the first stop), default `#7c8cf8` at 40%
         * opacity. The shader blends it at 40% of its resolved alpha around the base radius. Palette fallback: `ring`,
         * then `background`, then `foreground`.
         */
        color: ColorInput;
    };
};
/**
 * Resolved paint for the `radial-spectrum` layer: all color fields are normalized {@link ResolvedColor} ramps with
 * numeric hue/opacity leaves; `left`/`right` become `null` when not explicitly supplied (or via palette) so the
 * shader can keep falling back to the reactive `foreground` ramp; the palette object is consumed during validation.
 */
export type ResolvedRadialPaint = {
    /** Validated style. */
    style: RadialStyle;
    /** Validated stroke width in CSS pixels (`0.5..64`). */
    thickness: number;
    /** Resolved fallback foreground ramp sampled by radial distance. */
    foreground: ResolvedColor;
    /** Resolved left-channel ramp, or `null` to fall back to `foreground`. */
    left: ResolvedColor | null;
    /** Resolved right-channel ramp, or `null` to fall back to `foreground`. */
    right: ResolvedColor | null;
    /** Resolved resting-ring configuration. */
    restingRing: {
        /** Whether the resting ring is drawn in curve modes. */
        show: boolean;
        /** Resolved flat ring ramp sampled at `t = 0`. */
        color: ResolvedColor;
    };
};
/**
 * Validated parameters for the `radial-spectrum` layer. The layer splits the stereo spectrum around a circle: left
 * channel on the left half, right on the right half, with a 2.5% opening at the bottom where the halves start and a
 * mirrored angular direction when `mirror` is true. A smooth angular band near the top/bottom joins blends the
 * left/right channel levels and colour ramps to a shared seam value while preserving stereo separation elsewhere.
 */
export type RadialParams = {
    /**
     * Base/inner radius in the layer's min-dimension coordinate space where the shorter box side spans `1.0` (from
     * `-0.5` to `0.5` around the centre), validated to `0.08..0.46` and defaulting to `0.32` (base circle diameter 64%
     * of the shorter box side). Outward headroom for curves/bars is `max(0.5 - radius, 0.02)`; also clips the cover
     * image disc.
     */
    radius: number;
    /**
     * Linear display gain in `0..3` (default `1`). Multiplies channel/band levels in the shader before clamping to
     * `0..1`, controlling how far traces/bars reach from the base radius toward the outer edge; reacts via
     * `param:gain`.
     */
    gain: number;
    /**
     * Whether to reverse the angular band direction (`t = 1 - t`) around both halves; defaults to `true`. Flips the
     * mirrored left/right frequency sweep orientation without swapping channels.
     */
    mirror: boolean;
    /**
     * Optional cover image URL (relative, absolute, `data:` or `blob:`), trimmed during validation; omitted/empty
     * leaves the centre transparent. Loaded asynchronously into a center-cropped, aspect-preserving (`object-fit:
     * cover`) textured mesh clipped to the base radius beneath traces/ring. Changing it cancels/disposes stale loads
     * and textures; load failures are reported through the layer error path while the spectrum keeps working.
     */
    cover?: string;
};
/**
 * Spectral view options for the `radial-spectrum` layer: a {@link SpectralView} with layer defaults
 * `minHz: 20`, `maxHz: 1500`, `bands: 96` and the remaining shared analyzer view defaults (`weighting: 'a'`, tilt 0,
 * floor `-80` dB, ceiling `-10` dB, smoothing `0.5`, peak gravity `3.8`, scaling `1`). The lower default ceiling
 * keeps radial bars readable around the circle.
 */
export type RadialView = SpectralView;
/**
 * Built-in `radial-spectrum` layer definition (cost `'low'`, anchors `center`/`fill`). Requests spectral bands via
 * `data: spectralViewData`, draws left/right stereo channels on the two halves of a circle with an optional resting
 * ring (curve modes only; bars ignore it), blends the channels across a smooth angular band at the top/bottom joins,
 * smooths curve styles (`fill`/`line`/`ghost`) with a monotone cubic curve, draws `bars` as gapped constant-width
 * radial strokes using `thickness`, and asynchronously loads an optional URL cover image clipped to the same base
 * radius beneath the traces, following the layer transform/effects. Owns `RadialParams`, `RadialPaint` and
 * `RadialView`.
 */
export declare const radialDefinition: import("../../index.js").LayerDefinition<RadialParams, RadialPaint, SpectralView, ResolvedRadialPaint>;
