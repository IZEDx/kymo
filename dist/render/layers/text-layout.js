// Pure text-content, wrapping and layout helpers shared by the built-in text layer and unit tests.
/** Allowed horizontal alignment values (select metadata order). */
export const TEXT_ALIGNS = ['left', 'center', 'right'];
/** Allowed vertical alignment values (select metadata order). */
export const TEXT_VERTICAL_ALIGNS = ['top', 'middle', 'bottom'];
function finiteOr(value, fallback) {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}
function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
}
/**
 * Pick the text to draw: non-blank `text` wins verbatim, otherwise non-blank `placeholder` is used, otherwise the
 * result is `''` (callers hide the layer). Blank means empty or whitespace-only after trimming.
 */
export function resolveDisplayText(text, placeholder) {
    const primary = typeof text === 'string' ? text : '';
    if (primary.trim().length > 0)
        return primary;
    const fallback = typeof placeholder === 'string' ? placeholder : '';
    if (fallback.trim().length > 0)
        return fallback;
    return '';
}
/**
 * Measure a line width including manual letter-spacing: the raw measured width plus
 * `letterSpacing * (codepointCount - 1)`. Non-finite or negative results clamp to `0`; empty strings measure `0`.
 */
export function measureTextSpan(text, measure, letterSpacing = 0) {
    if (text.length === 0)
        return 0;
    const raw = measure(text);
    const base = Number.isFinite(raw) ? Math.max(0, raw) : 0;
    const count = Array.from(text).length;
    const spacing = finiteOr(letterSpacing, 0);
    return Math.max(0, base + spacing * Math.max(0, count - 1));
}
function breakWord(word, maxWidth, measureSpan) {
    const pieces = [];
    let piece = '';
    for (const character of Array.from(word)) {
        const candidate = piece + character;
        if (piece.length > 0 && measureSpan(candidate) > maxWidth) {
            pieces.push(piece);
            piece = character;
        }
        else {
            piece = candidate;
        }
    }
    if (piece.length > 0)
        pieces.push(piece);
    return pieces;
}
function wrapParagraph(paragraph, maxWidth, measureSpan) {
    if (paragraph.trim().length === 0)
        return [''];
    const words = paragraph.trim().split(/\s+/);
    const lines = [];
    let current = '';
    const appendWord = (word) => {
        if (current.length === 0) {
            if (measureSpan(word) <= maxWidth) {
                current = word;
                return;
            }
            const pieces = breakWord(word, maxWidth, measureSpan);
            for (let index = 0; index < pieces.length - 1; index += 1)
                lines.push(pieces[index] ?? '');
            current = pieces[pieces.length - 1] ?? '';
            return;
        }
        const candidate = `${current} ${word}`;
        if (measureSpan(candidate) <= maxWidth) {
            current = candidate;
            return;
        }
        lines.push(current);
        current = '';
        if (measureSpan(word) <= maxWidth) {
            current = word;
            return;
        }
        const pieces = breakWord(word, maxWidth, measureSpan);
        for (let index = 0; index < pieces.length - 1; index += 1)
            lines.push(pieces[index] ?? '');
        current = pieces[pieces.length - 1] ?? '';
    };
    for (const word of words)
        appendWord(word);
    if (current.length > 0)
        lines.push(current);
    return lines.length > 0 ? lines : [''];
}
/**
 * Wrap text into lines respecting explicit newlines and fitting words inside `maxWidth`. Words wider than the
 * available box are broken between codepoints; blank paragraphs become empty lines. Widths are measured through the
 * injected `measure` callback plus manual `letterSpacing`.
 */
export function wrapTextLines(text, maxWidth, measure, letterSpacing = 0) {
    if (text.length === 0)
        return [];
    const safeMaxWidth = Math.max(1, finiteOr(maxWidth, 1));
    const measureSpan = (value) => measureTextSpan(value, measure, letterSpacing);
    const paragraphs = text.replace(/\r\n?/g, '\n').split('\n');
    const lines = [];
    for (const paragraph of paragraphs) {
        lines.push(...wrapParagraph(paragraph, safeMaxWidth, measureSpan));
    }
    return lines;
}
/**
 * Lay out text within a layer box: wrap to the centred `maxWidth` fraction of the width, apply horizontal/vertical
 * alignment and return per-line positions plus block metrics. Pure and deterministic; the renderer supplies the
 * canvas text measurement callback.
 */
export function layoutText(input) {
    const width = Math.max(1, finiteOr(input.width, 1));
    const height = Math.max(1, finiteOr(input.height, 1));
    const fontSize = Math.max(1, finiteOr(input.fontSize, 16));
    const lineHeightFactor = Math.max(0.1, finiteOr(input.lineHeight, 1.2));
    const letterSpacing = finiteOr(input.letterSpacing, 0);
    const widthFraction = clamp(finiteOr(input.maxWidth, 0.9), 0.05, 1);
    const align = TEXT_ALIGNS.includes(input.align) ? input.align : 'center';
    const verticalAlign = TEXT_VERTICAL_ALIGNS.includes(input.verticalAlign)
        ? input.verticalAlign
        : 'middle';
    const maxWidth = Math.max(1, width * widthFraction);
    const lineHeight = Math.max(1, fontSize * lineHeightFactor);
    const rawLines = wrapTextLines(input.text, maxWidth, input.measure, letterSpacing);
    const blockHeight = rawLines.length * lineHeight;
    const top = verticalAlign === 'top'
        ? 0
        : verticalAlign === 'middle'
            ? (height - blockHeight) / 2
            : height - blockHeight;
    const boxLeft = (width - maxWidth) / 2;
    const boxRight = boxLeft + maxWidth;
    const lines = rawLines.map((lineText, index) => {
        const lineWidth = measureTextSpan(lineText, input.measure, letterSpacing);
        const left = align === 'left'
            ? boxLeft
            : align === 'center'
                ? boxLeft + (maxWidth - lineWidth) / 2
                : boxRight - lineWidth;
        const x = align === 'left' ? boxLeft : align === 'center' ? boxLeft + maxWidth / 2 : boxRight;
        return {
            text: lineText,
            width: lineWidth,
            left,
            x,
            y: top + lineHeight * (index + 0.5)
        };
    });
    return {
        lines,
        lineHeight,
        blockHeight,
        top,
        maxWidth,
        align,
        verticalAlign
    };
}
