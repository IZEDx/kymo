import type { FrequencyTick, LevelTick } from './ticks.js';
/**
 * Which side(s) of the spectrum plot carry dB level labels. `'both'` places labels on both sides, `'left'`/`'right'`
 * reserve one margin, and `'none'` draws no dB labels (frequency labels are controlled by the separate `labels` flag).
 * The layout may drop the right side first when the plot would become too narrow.
 */
export type GridLabelSide = 'both' | 'left' | 'right' | 'none';
/** Axis-aligned rectangle in CSS pixels with its origin at the top-left of the layer box (y increases downward). */
export type GridRect = {
    /** Left edge offset in CSS pixels. */
    x: number;
    /** Top edge offset in CSS pixels. */
    y: number;
    /** Rectangle width in CSS pixels (at least 1). */
    width: number;
    /** Rectangle height in CSS pixels (at least 1). */
    height: number;
};
/**
 * Computed spectrum grid layout for a layer box: typography, margins and the inset plot rectangle shared by the grid
 * canvas and the spectrum data quad. All values are CSS pixels; dimensions are sanitized to at least 1.
 */
export type GridLayout = {
    /** Sanitized layout width in CSS pixels. */
    width: number;
    /** Sanitized layout height in CSS pixels. */
    height: number;
    /** Monospace label font size in CSS pixels (`9..12` unless explicitly supplied). */
    fontSize: number;
    /** Outer frame padding in CSS pixels (`2..8`, proportional to the smaller dimension). */
    pad: number;
    /** Gap between plot edges and labels in CSS pixels (`max(4, fontSize * 0.6)` rounded). */
    labelGap: number;
    /** True when frequency/dB labels are actually drawn (disabled for tiny boxes or when the plot would be too small). */
    showLabels: boolean;
    /** Resolved dB label sides after dropping the right side first on narrow plots. */
    sides: {
        /** True when dB labels are drawn on the left of the plot. */
        left: boolean;
        /** True when dB labels are drawn on the right of the plot. */
        right: boolean;
    };
    /** Inset plot rectangle where spectrum data and grid lines are drawn. */
    plot: GridRect;
};
/** Inputs to {@link computeGridLayout}; sizes are in CSS pixels and invalid dimensions are treated as 1. */
export type GridLayoutInput = {
    /** Layer box width in CSS pixels. */
    width: number;
    /** Layer box height in CSS pixels. */
    height: number;
    /** Whether labels are requested at all; frequency labels and dB labels both require this to be true. */
    labels: boolean;
    /** Desired dB label side(s); narrow layouts may drop the right side. */
    dbLabels: GridLabelSide;
    /** Widest dB label width in CSS pixels; zero when labels are hidden. */
    dbLabelWidth?: number;
    /** Optional font size override in CSS pixels; falls back to {@link gridFontSize} when missing or invalid. */
    fontSize?: number;
};
/** Monospace font stack used for all cached spectrum/grid/meter canvas labels. */
export declare const GRID_FONT_FAMILY = "ui-monospace, SFMono-Regular, Menlo, monospace";
/**
 * Adaptive grid label font size in CSS pixels: `round(min(width, height) / 32)` clamped to `9..12`. Invalid or
 * non-positive dimensions act as 1, yielding the minimum size.
 */
export declare function gridFontSize(width: number, height: number): number;
/** Monospace estimate (`text.length * fontSize * 0.6` CSS pixels) used for layout margins and label thinning. */
export declare function monospaceTextWidth(text: string, fontSize: number): number;
/**
 * Compute the inset plot rectangle and margins for a spectrum grid. Labels are shown only when requested, the box is
 * at least 120x56 CSS pixels and a plot at least 1 px remains; when both dB sides would leave less than a plot of
 * `max(96, width * 0.45)` px the right side is dropped first. If the plot is still too small all labels and sides are
 * disabled and margins collapse to capped padding. Hidden labels collapse margins to `pad` on each side.
 */
export declare function computeGridLayout(input: GridLayoutInput): GridLayout;
/**
 * Clamp a label's horizontal centre so the text (width `textWidth`) stays inside `0..canvasWidth` with `edge` CSS
 * pixels of padding. If the text cannot fit it returns `canvasWidth / 2`; negative widths are treated as zero.
 */
export declare function clampLabelCenter(center: number, textWidth: number, canvasWidth: number, edge?: number): number;
/**
 * Pick major frequency labels that fit along the bottom edge without overlapping. Labels are scanned in input order
 * (low to high frequency), positioned at `plot.x + tick.position * plot.width`, clamped inside the canvas and kept
 * when their left edge clears the previous kept label's right edge by `max(4, round(fontSize * 0.5))` CSS pixels.
 */
export declare function visibleFrequencyLabels(ticks: readonly FrequencyTick[], plot: Pick<GridRect, 'x' | 'width'>, canvasWidth: number, fontSize: number, measure?: (text: string, size: number) => number): FrequencyTick[];
/**
 * Keep dB labels sparse enough when the plot height is short: computes a stride from `fontSize + max(3, 0.35 *
 * fontSize)` minimum vertical gap versus tick spacing, then prefers ticks that are clean multiples of
 * `step * stride` (anchored at 0 dB) so remaining labels stay on familiar values. Returns a copy of the ticks when
 * no thinning is needed (two or fewer ticks, invalid spacing or stride 1).
 */
export declare function visibleLevelLabels(ticks: readonly LevelTick[], plotHeight: number, fontSize: number): LevelTick[];
