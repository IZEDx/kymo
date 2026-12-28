// Pure text-content, wrapping and layout helpers shared by the built-in text layer and unit tests.

/** Horizontal text alignment inside the layer's max-width box. */
export type TextAlign = 'left' | 'center' | 'right';
/** Vertical text-block alignment inside the layer box. */
export type TextVerticalAlign = 'top' | 'middle' | 'bottom';

/** Allowed horizontal alignment values (select metadata order). */
export const TEXT_ALIGNS: readonly TextAlign[] = ['left', 'center', 'right'];
/** Allowed vertical alignment values (select metadata order). */
export const TEXT_VERTICAL_ALIGNS: readonly TextVerticalAlign[] = ['top', 'middle', 'bottom'];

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

function finiteOr(value: number, fallback: number): number {
	return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value));
}

/**
 * Pick the text to draw: non-blank `text` wins verbatim, otherwise non-blank `placeholder` is used, otherwise the
 * result is `''` (callers hide the layer). Blank means empty or whitespace-only after trimming.
 */
export function resolveDisplayText(text: unknown, placeholder: unknown): string {
	const primary = typeof text === 'string' ? text : '';
	if (primary.trim().length > 0) return primary;
	const fallback = typeof placeholder === 'string' ? placeholder : '';
	if (fallback.trim().length > 0) return fallback;
	return '';
}

/**
 * Measure a line width including manual letter-spacing: the raw measured width plus
 * `letterSpacing * (codepointCount - 1)`. Non-finite or negative results clamp to `0`; empty strings measure `0`.
 */
export function measureTextSpan(text: string, measure: TextMeasure, letterSpacing = 0): number {
	if (text.length === 0) return 0;
	const raw = measure(text);
	const base = Number.isFinite(raw) ? Math.max(0, raw) : 0;
	const count = Array.from(text).length;
	const spacing = finiteOr(letterSpacing, 0);
	return Math.max(0, base + spacing * Math.max(0, count - 1));
}

function breakWord(
	word: string,
	maxWidth: number,
	measureSpan: (text: string) => number
): string[] {
	const pieces: string[] = [];
	let piece = '';
	for (const character of Array.from(word)) {
		const candidate = piece + character;
		if (piece.length > 0 && measureSpan(candidate) > maxWidth) {
			pieces.push(piece);
			piece = character;
		} else {
			piece = candidate;
		}
	}
	if (piece.length > 0) pieces.push(piece);
	return pieces;
}

function wrapParagraph(
	paragraph: string,
	maxWidth: number,
	measureSpan: (text: string) => number
): string[] {
	if (paragraph.trim().length === 0) return [''];
	const words = paragraph.trim().split(/\s+/);
	const lines: string[] = [];
	let current = '';

	const appendWord = (word: string): void => {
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
		for (let index = 0; index < pieces.length - 1; index += 1) lines.push(pieces[index] ?? '');
		current = pieces[pieces.length - 1] ?? '';
	};

	for (const word of words) appendWord(word);
	if (current.length > 0) lines.push(current);
	return lines.length > 0 ? lines : [''];
}

/**
 * Wrap text into lines respecting explicit newlines and fitting words inside `maxWidth`. Words wider than the
 * available box are broken between codepoints; blank paragraphs become empty lines. Widths are measured through the
 * injected `measure` callback plus manual `letterSpacing`.
 */
export function wrapTextLines(
	text: string,
	maxWidth: number,
	measure: TextMeasure,
	letterSpacing = 0
): string[] {
	if (text.length === 0) return [];
	const safeMaxWidth = Math.max(1, finiteOr(maxWidth, 1));
	const measureSpan = (value: string): number => measureTextSpan(value, measure, letterSpacing);
	const paragraphs = text.replace(/\r\n?/g, '\n').split('\n');
	const lines: string[] = [];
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
export function layoutText(input: TextLayoutInput): TextLayout {
	const width = Math.max(1, finiteOr(input.width, 1));
	const height = Math.max(1, finiteOr(input.height, 1));
	const fontSize = Math.max(1, finiteOr(input.fontSize, 16));
	const lineHeightFactor = Math.max(0.1, finiteOr(input.lineHeight, 1.2));
	const letterSpacing = finiteOr(input.letterSpacing, 0);
	const widthFraction = clamp(finiteOr(input.maxWidth, 0.9), 0.05, 1);
	const align: TextAlign = TEXT_ALIGNS.includes(input.align) ? input.align : 'center';
	const verticalAlign: TextVerticalAlign = TEXT_VERTICAL_ALIGNS.includes(input.verticalAlign)
		? input.verticalAlign
		: 'middle';
	const maxWidth = Math.max(1, width * widthFraction);
	const lineHeight = Math.max(1, fontSize * lineHeightFactor);
	const rawLines = wrapTextLines(input.text, maxWidth, input.measure, letterSpacing);
	const blockHeight = rawLines.length * lineHeight;
	const top =
		verticalAlign === 'top'
			? 0
			: verticalAlign === 'middle'
				? (height - blockHeight) / 2
				: height - blockHeight;
	const boxLeft = (width - maxWidth) / 2;
	const boxRight = boxLeft + maxWidth;
	const lines: TextLayoutLine[] = rawLines.map((lineText, index) => {
		const lineWidth = measureTextSpan(lineText, input.measure, letterSpacing);
		const left =
			align === 'left'
				? boxLeft
				: align === 'center'
					? boxLeft + (maxWidth - lineWidth) / 2
					: boxRight - lineWidth;
		const x =
			align === 'left' ? boxLeft : align === 'center' ? boxLeft + maxWidth / 2 : boxRight;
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
