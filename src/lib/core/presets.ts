// Pre-configured color, gradient and palette values. Import these objects directly; there is no runtime name lookup.

import { color, gradient, type Palette } from './paint.js';

/**
 * Transgender pride flag gradient preset: five evenly spaced stops cycling light blue, pink, white, pink and light
 * blue (`#5bcffa`, `#f5a9b8`, `#ffffff`, `#f5a9b8`, `#5bcffa`). Pass directly to any `ColorInput` paint field or as
 * `TransPalette.foreground`.
 */
export const TransGradient = gradient(['#5bcffa', '#f5a9b8', '#ffffff', '#f5a9b8', '#5bcffa']);

/** Six-stop rainbow gradient preset (`#e40303`, `#ff8c00`, `#ffed00`, `#008026`, `#004dff`, `#750787`), evenly spaced in OKLCh. */
export const RainbowGradient = gradient([
	'#e40303',
	'#ff8c00',
	'#ffed00',
	'#008026',
	'#004dff',
	'#750787'
]);

/** Two-stop warm gradient preset from orange to rose (`#fb923c` to `#f43f5e`). */
export const EmberGradient = gradient(['#fb923c', '#f43f5e']);

/** Palette bundle with `foreground` set to `TransGradient` and `accent` set to pink (`#f5a9b8`); no `background` role. */
export const TransPalette = {
	/** Primary foreground role using `TransGradient`. */
	foreground: TransGradient,
	/** Accent role in pink (`#f5a9b8`). */
	accent: color('#f5a9b8')
} satisfies Palette;

/** Palette bundle with `foreground` set to `RainbowGradient` and `accent` set to yellow (`#ffed00`); no `background` role. */
export const RainbowPalette = {
	/** Primary foreground role using `RainbowGradient`. */
	foreground: RainbowGradient,
	/** Accent role in yellow (`#ffed00`). */
	accent: color('#ffed00')
} satisfies Palette;

/** Palette bundle with `foreground` set to `EmberGradient` and `accent` set to amber (`#fbbf24`); no `background` role. */
export const EmberPalette = {
	/** Primary foreground role using `EmberGradient`. */
	foreground: EmberGradient,
	/** Accent role in amber (`#fbbf24`). */
	accent: color('#fbbf24')
} satisfies Palette;

/** Neutral dark palette bundle: near-black `background` (`#07070d`), periwinkle `foreground` (`#7c8cf8`) and amber `accent` (`#fbbf24`). */
export const DefaultPalette = {
	/** Background role in near-black (`#07070d`). */
	background: color('#07070d'),
	/** Primary foreground role in periwinkle (`#7c8cf8`). */
	foreground: color('#7c8cf8'),
	/** Accent role in amber (`#fbbf24`). */
	accent: color('#fbbf24')
} satisfies Palette;
