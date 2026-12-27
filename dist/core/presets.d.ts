/**
 * Transgender pride flag gradient preset: five evenly spaced stops cycling light blue, pink, white, pink and light
 * blue (`#5bcffa`, `#f5a9b8`, `#ffffff`, `#f5a9b8`, `#5bcffa`). Pass directly to any `ColorInput` paint field or as
 * `TransPalette.foreground`.
 */
export declare const TransGradient: import("./paint.js").Gradient;
/** Six-stop rainbow gradient preset (`#e40303`, `#ff8c00`, `#ffed00`, `#008026`, `#004dff`, `#750787`), evenly spaced in OKLCh. */
export declare const RainbowGradient: import("./paint.js").Gradient;
/** Two-stop warm gradient preset from orange to rose (`#fb923c` to `#f43f5e`). */
export declare const EmberGradient: import("./paint.js").Gradient;
/** Palette bundle with `foreground` set to `TransGradient` and `accent` set to pink (`#f5a9b8`); no `background` role. */
export declare const TransPalette: {
    /** Primary foreground role using `TransGradient`. */
    foreground: import("./paint.js").Gradient;
    /** Accent role in pink (`#f5a9b8`). */
    accent: import("./paint.js").Color;
};
/** Palette bundle with `foreground` set to `RainbowGradient` and `accent` set to yellow (`#ffed00`); no `background` role. */
export declare const RainbowPalette: {
    /** Primary foreground role using `RainbowGradient`. */
    foreground: import("./paint.js").Gradient;
    /** Accent role in yellow (`#ffed00`). */
    accent: import("./paint.js").Color;
};
/** Palette bundle with `foreground` set to `EmberGradient` and `accent` set to amber (`#fbbf24`); no `background` role. */
export declare const EmberPalette: {
    /** Primary foreground role using `EmberGradient`. */
    foreground: import("./paint.js").Gradient;
    /** Accent role in amber (`#fbbf24`). */
    accent: import("./paint.js").Color;
};
/** Neutral dark palette bundle: near-black `background` (`#07070d`), periwinkle `foreground` (`#7c8cf8`) and amber `accent` (`#fbbf24`). */
export declare const DefaultPalette: {
    /** Background role in near-black (`#07070d`). */
    background: import("./paint.js").Color;
    /** Primary foreground role in periwinkle (`#7c8cf8`). */
    foreground: import("./paint.js").Color;
    /** Accent role in amber (`#fbbf24`). */
    accent: import("./paint.js").Color;
};
