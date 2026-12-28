/** Horizontal text alignment inside the layer's max-width box. */
export type TextAlign = 'left' | 'center' | 'right';
/** Vertical text-block alignment inside the layer box. */
export type TextVerticalAlign = 'top' | 'middle' | 'bottom';
/** Allowed horizontal alignment values (select metadata order). */
export declare const TEXT_ALIGNS: readonly TextAlign[];
/** Allowed vertical alignment values (select metadata order). */
export declare const TEXT_VERTICAL_ALIGNS: readonly TextVerticalAlign[];
/** Measures the raw advance width of a string in CSS pixels with zero letter-spacing (normally `ctx.measureText`). */
export type TextMeasure = (text: string) => number;
/** One positioned line produced by {@link layoutText}. Coordinates are in CSS pixels relative to the layer box. */
export type TextLayoutLine = {
    /** Line content after explicit-newline splitting and word/character wrapping. */
    text: string;
    /** Line advance width including manual letter-spacing. */
    width: number;
    /** Left edge x of the line for manual glyph placement. */
    left: number;
    /** Anchor x matching `TextLayout.align` for canvas `textAlign` drawing. */
    x: number;
    /** Vertical centre y of the line (draw with `textBaseline = 'middle'`). */
    y: number;
};
/** Input to {@link layoutText}; all sizes are CSS pixels unless noted and sanitized before layout. */
export type TextLayoutInput = {
    /** Display text (already resolved through {@link resolveDisplayText}); `\r\n`/`\r` are normalized to `\n`. */
    text: string;
    /** Layer box width in CSS pixels. */
    width: number;
    /** Layer box height in CSS pixels. */
    height: number;
    /** Font size in CSS pixels. */
    fontSize: number;
    /** Line-height multiplier applied to `fontSize`. */
    lineHeight: number;
    /** Extra letter spacing in CSS pixels (may be negative). */
    letterSpacing: number;
    /** Wrapping width as a fraction of the layer box width (`0.05..1`), centred horizontally in the box. */
    maxWidth: number;
    /** Horizontal alignment within the centred max-width box. */
    align: TextAlign;
    /** Vertical alignment of the complete line block inside the layer box. */
    verticalAlign: TextVerticalAlign;
    /** Raw width measurement for a string at zero letter-spacing. */
    measure: TextMeasure;
};
/** Result of {@link layoutText}: wrapped lines with positions and block metrics in CSS pixels. */
export type TextLayout = {
    /** Positioned lines in top-to-bottom order; empty when `text` is empty. */
    lines: TextLayoutLine[];
    /** Effective line height in CSS pixels (`fontSize * lineHeight`, floored at `1`). */
    lineHeight: number;
    /** Total block height in CSS pixels (`lines.length * lineHeight`). */
    blockHeight: number;
    /** Top edge y of the line block in CSS pixels (may be negative when a centred block overflows). */
    top: number;
    /** Effective wrapping width in CSS pixels (`width * clamped maxWidth`). */
    maxWidth: number;
    /** Effective horizontal alignment used by the lines. */
    align: TextAlign;
    /** Effective vertical alignment used by the block. */
    verticalAlign: TextVerticalAlign;
};
/**
 * Pick the text to draw: non-blank `text` wins verbatim, otherwise non-blank `placeholder` is used, otherwise the
 * result is `''` (callers hide the layer). Blank means empty or whitespace-only after trimming.
 */
export declare function resolveDisplayText(text: unknown, placeholder: unknown): string;
/**
 * Measure a line width including manual letter-spacing: the raw measured width plus
 * `letterSpacing * (codepointCount - 1)`. Non-finite or negative results clamp to `0`; empty strings measure `0`.
 */
export declare function measureTextSpan(text: string, measure: TextMeasure, letterSpacing?: number): number;
/**
 * Wrap text into lines respecting explicit newlines and fitting words inside `maxWidth`. Words wider than the
 * available box are broken between codepoints; blank paragraphs become empty lines. Widths are measured through the
 * injected `measure` callback plus manual `letterSpacing`.
 */
export declare function wrapTextLines(text: string, maxWidth: number, measure: TextMeasure, letterSpacing?: number): string[];
/**
 * Lay out text within a layer box: wrap to the centred `maxWidth` fraction of the width, apply horizontal/vertical
 * alignment and return per-line positions plus block metrics. Pure and deterministic; the renderer supplies the
 * canvas text measurement callback.
 */
export declare function layoutText(input: TextLayoutInput): TextLayout;
