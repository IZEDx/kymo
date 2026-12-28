import { type ColorInput, type Palette, type ResolvedColor } from '../../core/paint.js';
import { TEXT_ALIGNS, TEXT_VERTICAL_ALIGNS, type TextAlign, type TextVerticalAlign } from './text-layout.js';
export type { TextAlign, TextVerticalAlign };
export { TEXT_ALIGNS, TEXT_VERTICAL_ALIGNS };
/**
 * Input paint for the `text` layer. `foreground` is a color/gradient role mapped left-to-right across the layer box
 * (gradients sample `vUv.x`), `opacity` multiplies the rendered glyph alpha in addition to the color's own alpha and
 * the engine transform opacity, and an optional `palette` supplies fallback roles (`foreground` ← `foreground`,
 * `text`, then `accent`) when `foreground` is omitted. Explicit fields override palette roles.
 */
export type TextPaint = {
    /**
     * Text color or gradient (`ColorInput = string | Color | Gradient`). Resolved to an OKLCh ramp; gradients are
     * sampled horizontally from the left to the right edge of the layer box (`vUv.x`). Defaults to a near-white
     * `#f4f6ff` readable on typical dark canvases. Palette fallback: `foreground`, then `text`, then `accent`.
     */
    foreground: ColorInput;
    /**
     * Extra glyph opacity multiplier in `0..1` (default `1`), multiplied by the resolved foreground color's alpha
     * and the engine transform opacity. Clamped when resolved and again when rendered; reactions can target
     * `paint:opacity`.
     */
    opacity: number;
    /** Optional semantic palette roles: `foreground`, `text`, then `accent` provide the default foreground color. */
    palette?: Palette;
};
/**
 * Resolved paint for the `text` layer produced by its paint resolver: `foreground` is a normalized
 * {@link ResolvedColor} ramp with numeric `hue`/`opacity` leaves and a LUT key, `opacity` is the clamped glyph
 * multiplier, and the convenience `palette` field is consumed during validation.
 */
export type ResolvedTextPaint = {
    /** Resolved foreground color ramp sampled horizontally across the layer box. */
    foreground: ResolvedColor;
    /** Clamped extra glyph opacity multiplier (`0..1`). */
    opacity: number;
};
/**
 * Validated parameters for the `text` layer, which renders user-supplied text into a high-DPI canvas texture mapped
 * onto the layer's unit quad and colored by its paint ramp. Text supports explicit newlines, word wrapping inside a
 * centered `maxWidth` fraction of the box (breaking overlong words between codepoints), horizontal/vertical
 * alignment, letter spacing and a placeholder fallback for blank content. Font sizes and spacing are CSS pixels
 * relative to the layer box before the engine's generic transform scale; sizes and alignment update live without
 * recreating the layer.
 */
export type TextParams = {
    /**
     * Text content to render (default `''`). Explicit `\n` (and `\r\n`/`\r`) line breaks are preserved; paragraphs
     * wrap at `maxWidth` with long unbreakable words split between codepoints. When empty or whitespace-only the
     * layer draws `placeholder` instead; when both are blank the layer renders nothing.
     */
    text: string;
    /**
     * Fallback text shown when `text` is empty or whitespace-only (default `'Text'`). Rendered with the same style as
     * `text` (not dimmed); set both `text` and `placeholder` to `''` to render an empty layer.
     */
    placeholder: string;
    /**
     * CSS font-family stack passed to the canvas 2D context (default `ui-sans-serif, system-ui, -apple-system,
     * "Segoe UI", sans-serif`). Non-string or blank input falls back to the default stack; missing named fonts fall
     * back through the browser's normal CSS font fallback chain.
     */
    fontFamily: string;
    /** Font size in CSS pixels relative to the layer box, clamped `4..512` (default `48`). Transforms scale it with the layer. */
    fontSize: number;
    /** Numeric font weight clamped `100..900` (default `600`); metadata uses step `100`, though variable weights are accepted. */
    fontWeight: number;
    /**
     * Line-height multiplier applied to `fontSize`, clamped `0.5..4` (default `1.2`). Vertical line spacing is
     * `fontSize * lineHeight` CSS pixels.
     */
    lineHeight: number;
    /**
     * Manual letter spacing in CSS pixels, clamped `-20..100` (default `0`). Adds space between codepoints; uses the
     * canvas `letterSpacing` property when supported and a per-codepoint fallback otherwise.
     */
    letterSpacing: number;
    /**
     * Maximum wrapping width as a fraction of the layer box width, clamped `0.05..1` (default `0.9`). The wrapping
     * box is centred horizontally in the layer box (leaving equal side margins), and lines align inside it. Text
     * taller than the box is clipped by the canvas boundary.
     */
    maxWidth: number;
    /** Horizontal alignment inside the centred max-width box: `'left'`, `'center'` (default) or `'right'`. */
    align: TextAlign;
    /**
     * Vertical alignment of the line block inside the layer box: `'top'`, `'middle'` (default) or `'bottom'`. Blocks
     * taller than the box overflow symmetrically for middle and clip at the box edge for top/bottom.
     */
    verticalAlign: TextVerticalAlign;
};
/**
 * Built-in `text` layer definition (type `'text'`, cost `'low'`, default role, no view options or data request).
 * Draws user-supplied text into a cached high-DPI canvas texture (white glyph mask) on a unit quad, tinted by the
 * layer's resolved foreground ramp shader (`vUv.x` gradient mapping) and multiplied by `paint.opacity` and the
 * engine transform opacity. Redraws only when box size, device pixel ratio (renderer pixel ratio up to 2, falling
 * back to window DPR), content, typography or alignment changes; paint color/gradient changes update the ramp
 * texture without repainting the canvas. Blank content uses
 * `placeholder`, and both blank hides the mesh. Owns `TextParams`, `TextPaint` and `ResolvedTextPaint`; exposed in
 * `createDefaultRegistry()` as `'text'` and as `textDefinition` from `kymo`.
 */
export declare const textDefinition: import("../../index.js").LayerDefinition<TextParams, TextPaint, Record<string, never>, ResolvedTextPaint>;
