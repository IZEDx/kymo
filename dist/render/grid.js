// Pure plot-layout and label-selection helpers for the spectrum scale grid; the layer draws these into a cached
// CanvasTexture and scales its data quad to the same plot rectangle.
/** Monospace font stack used for all cached spectrum/grid/meter canvas labels. */
export const GRID_FONT_FAMILY = 'ui-monospace, SFMono-Regular, Menlo, monospace';
/**
 * Adaptive grid label font size in CSS pixels: `round(min(width, height) / 32)` clamped to `9..12`. Invalid or
 * non-positive dimensions act as 1, yielding the minimum size.
 */
export function gridFontSize(width, height) {
    const w = Number.isFinite(width) && width > 0 ? width : 1;
    const h = Number.isFinite(height) && height > 0 ? height : 1;
    return Math.min(12, Math.max(9, Math.round(Math.min(w, h) / 32)));
}
/** Monospace estimate (`text.length * fontSize * 0.6` CSS pixels) used for layout margins and label thinning. */
export function monospaceTextWidth(text, fontSize) {
    return text.length * fontSize * 0.6;
}
/**
 * Compute the inset plot rectangle and margins for a spectrum grid. Labels are shown only when requested, the box is
 * at least 120x56 CSS pixels and a plot at least 1 px remains; when both dB sides would leave less than a plot of
 * `max(96, width * 0.45)` px the right side is dropped first. If the plot is still too small all labels and sides are
 * disabled and margins collapse to capped padding. Hidden labels collapse margins to `pad` on each side.
 */
export function computeGridLayout(input) {
    const width = Number.isFinite(input.width) && input.width > 0 ? input.width : 1;
    const height = Number.isFinite(input.height) && input.height > 0 ? input.height : 1;
    const fontSize = typeof input.fontSize === 'number' && Number.isFinite(input.fontSize) && input.fontSize > 0
        ? input.fontSize
        : gridFontSize(width, height);
    const pad = Math.min(8, Math.max(2, Math.round(Math.min(width, height) * 0.018)));
    const showLabels = input.labels && width >= 120 && height >= 56;
    let labelsOn = showLabels;
    const labelGap = Math.max(4, Math.round(fontSize * 0.6));
    let left = labelsOn && (input.dbLabels === 'both' || input.dbLabels === 'left');
    let right = labelsOn && (input.dbLabels === 'both' || input.dbLabels === 'right');
    const dbLabelWidth = typeof input.dbLabelWidth === 'number' &&
        Number.isFinite(input.dbLabelWidth) &&
        input.dbLabelWidth > 0
        ? input.dbLabelWidth
        : 0;
    const sideMargin = Math.ceil(dbLabelWidth + labelGap + pad);
    let leftMargin = left ? sideMargin : pad;
    let rightMargin = right ? sideMargin : pad;
    // Drop the right-side dB labels first when the plot would get too narrow for both margins and data.
    const minPlotWidth = Math.max(96, width * 0.45);
    if (left && right && width - leftMargin - rightMargin < minPlotWidth) {
        right = false;
        rightMargin = pad;
    }
    let topMargin = labelsOn && (left || right) ? Math.max(pad, Math.ceil(fontSize / 2 + 3)) : pad;
    let bottomMargin = labelsOn ? fontSize + labelGap + pad : pad;
    let plotWidth = width - leftMargin - rightMargin;
    let plotHeight = height - topMargin - bottomMargin;
    if (!(plotWidth >= 1) || !(plotHeight >= 1)) {
        labelsOn = false;
        left = false;
        right = false;
        leftMargin = Math.min(pad, Math.floor(width / 4));
        rightMargin = Math.min(pad, Math.floor(width / 4));
        topMargin = Math.min(pad, Math.floor(height / 4));
        bottomMargin = Math.min(pad, Math.floor(height / 4));
        plotWidth = Math.max(1, width - leftMargin - rightMargin);
        plotHeight = Math.max(1, height - topMargin - bottomMargin);
    }
    return {
        width,
        height,
        fontSize,
        pad,
        labelGap,
        showLabels: labelsOn,
        sides: { left, right },
        plot: {
            x: leftMargin,
            y: topMargin,
            width: plotWidth,
            height: plotHeight
        }
    };
}
/**
 * Clamp a label's horizontal centre so the text (width `textWidth`) stays inside `0..canvasWidth` with `edge` CSS
 * pixels of padding. If the text cannot fit it returns `canvasWidth / 2`; negative widths are treated as zero.
 */
export function clampLabelCenter(center, textWidth, canvasWidth, edge = 2) {
    const half = Math.max(0, textWidth) / 2;
    const min = edge + half;
    const max = canvasWidth - edge - half;
    if (max < min)
        return canvasWidth / 2;
    return Math.min(max, Math.max(min, center));
}
/**
 * Pick major frequency labels that fit along the bottom edge without overlapping. Labels are scanned in input order
 * (low to high frequency), positioned at `plot.x + tick.position * plot.width`, clamped inside the canvas and kept
 * when their left edge clears the previous kept label's right edge by `max(4, round(fontSize * 0.5))` CSS pixels.
 */
export function visibleFrequencyLabels(ticks, plot, canvasWidth, fontSize, measure = monospaceTextWidth) {
    const gap = Math.max(4, Math.round(fontSize * 0.5));
    const chosen = [];
    let lastRight = -Infinity;
    for (const tick of ticks) {
        if (!tick.major || tick.label.length === 0)
            continue;
        const rawX = plot.x + tick.position * plot.width;
        const textWidth = Math.max(1, measure(tick.label, fontSize));
        const center = clampLabelCenter(rawX, textWidth, canvasWidth, 2);
        const left = center - textWidth / 2;
        const right = center + textWidth / 2;
        if (left < lastRight + gap)
            continue;
        chosen.push(tick);
        lastRight = right;
    }
    return chosen;
}
/**
 * Keep dB labels sparse enough when the plot height is short: computes a stride from `fontSize + max(3, 0.35 *
 * fontSize)` minimum vertical gap versus tick spacing, then prefers ticks that are clean multiples of
 * `step * stride` (anchored at 0 dB) so remaining labels stay on familiar values. Returns a copy of the ticks when
 * no thinning is needed (two or fewer ticks, invalid spacing or stride 1).
 */
export function visibleLevelLabels(ticks, plotHeight, fontSize) {
    if (ticks.length <= 2)
        return ticks.slice();
    const deltaPosition = Math.abs(ticks[1].position - ticks[0].position);
    const spacingPx = plotHeight * deltaPosition;
    if (!(spacingPx > 0) || !Number.isFinite(spacingPx))
        return ticks.slice();
    const minGap = fontSize + Math.max(3, Math.round(fontSize * 0.35));
    const stride = Math.max(1, Math.ceil(minGap / spacingPx));
    if (stride <= 1)
        return ticks.slice();
    const step = Math.abs(ticks[1].db - ticks[0].db);
    const labelStep = step * stride;
    if (!(labelStep > 0))
        return ticks.filter((_, index) => index % stride === 0);
    const filtered = ticks.filter((tick) => {
        const ratio = tick.db / labelStep;
        return Math.abs(ratio - Math.round(ratio)) < 1e-6;
    });
    return filtered.length > 0 ? filtered : ticks.filter((_, index) => index % stride === 0);
}
