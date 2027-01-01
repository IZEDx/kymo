import { type Gradient, type Palette } from './paint.js';
export { SIGNAL_CURVE_ICON_VIEWBOX, SIGNAL_CURVE_PRESETS, buildSignalCurveIconPath, getSignalCurvePreset, listSignalCurvePresets } from './signal-curve-presets.js';
export type { SignalCurvePreset } from './signal-curve-presets.js';
/** Category metadata for built-in and custom gradient/palette presets. */
export type PresetCategory = 'scientific' | 'sequential' | 'diverging' | 'qualitative' | 'warm' | 'cool' | 'pastel' | 'neon' | 'pride' | 'modern' | 'neutral';
/** Whether a preset's color data was authored by Kymo or derived from a third-party source. */
export type PresetOrigin = 'kymo' | 'third-party';
/**
 * Provenance and licensing metadata for a preset. Kymo-original presets use `origin: 'kymo'` and the project's MIT
 * license; third-party-derived presets name their source, URL, license and any sampling/role-assignment changes.
 */
export type PresetProvenance = {
    /** `kymo` for original presets, `third-party` for derived color data. */
    readonly origin: PresetOrigin;
    /** Human-readable source name for third-party data (for example `ColorBrewer 2.0`). */
    readonly source?: string;
    /** Authoritative source URL for third-party data. */
    readonly url?: string;
    /** License identifier or short description (for example `CC0-1.0`, `Apache-2.0` or `MIT`). */
    readonly license?: string;
    /** Short summary of changes made to third-party data (resampling, stop selection or role assignment). */
    readonly modifications?: string;
};
/** A named gradient preset with discoverable metadata and a ready-to-use `Gradient` value. */
export type GradientPreset = {
    /** Stable kebab-case identifier used for registry lookup. */
    readonly id: string;
    /** Discriminant for generic preset helpers. */
    readonly kind: 'gradient';
    /** Human-readable display name; also accepted by registry lookup. */
    readonly name: string;
    /** Short description of the gradient's visual character and typical use. */
    readonly description: string;
    /** Broad category used for grouping in pickers and galleries. */
    readonly category: PresetCategory;
    /** Searchable tags (mood, color family, accessibility, use case). */
    readonly tags: readonly string[];
    /** Provenance and licensing metadata. */
    readonly provenance: PresetProvenance;
    /** Gradient value accepted directly by any `ColorInput` paint field. */
    readonly gradient: Gradient;
};
/** A named palette preset with discoverable metadata and a semantic `Palette` role bundle. */
export type PalettePreset = {
    /** Stable kebab-case identifier used for registry lookup. */
    readonly id: string;
    /** Discriminant for generic preset helpers. */
    readonly kind: 'palette';
    /** Human-readable display name; also accepted by registry lookup. */
    readonly name: string;
    /** Short description of the palette's mood and roles. */
    readonly description: string;
    /** Broad category used for grouping in pickers and galleries. */
    readonly category: PresetCategory;
    /** Searchable tags (mood, color family, accessibility, use case). */
    readonly tags: readonly string[];
    /** Provenance and licensing metadata. */
    readonly provenance: PresetProvenance;
    /** Palette value accepted directly by layer `paint.palette` fields. */
    readonly palette: Palette;
};
/** Either built-in or custom gradient/palette preset metadata and value. */
export type Preset = GradientPreset | PalettePreset;
/** Options accepted by `PresetRegistry.registerGradient` and `PresetRegistry.registerPalette`. */
export type PresetRegisterOptions = {
    /**
     * Replace an existing preset with the same id instead of throwing. Replacement keeps the original registration
     * order. A display-name collision with a different id still throws. Default `false` (duplicates throw).
     */
    override?: boolean;
};
/**
 * Transgender pride flag gradient preset: five evenly spaced stops cycling light blue, pink, white, pink and light
 * blue (`#5bcffa`, `#f5a9b8`, `#ffffff`, `#f5a9b8`, `#5bcffa`). Pass directly to any `ColorInput` paint field or as
 * `TransPalette.foreground`. Frozen; use `gradient()` to derive a modified copy.
 */
export declare const TransGradient: Gradient;
/**
 * Six-stop rainbow gradient preset (`#e40303`, `#ff8c00`, `#ffed00`, `#008026`, `#004dff`, `#750787`), evenly
 * spaced in OKLCh. Frozen; pass directly to any `ColorInput` paint field.
 */
export declare const RainbowGradient: Gradient;
/** Two-stop warm gradient preset from orange to rose (`#fb923c` to `#f43f5e`). Frozen. */
export declare const EmberGradient: Gradient;
/** Viridis perceptually uniform sequential gradient (17 sampled stops, dark violet to yellow). Frozen. */
export declare const ViridisGradient: Gradient;
/** Magma perceptually uniform sequential gradient (17 sampled stops, black to pale yellow). Frozen. */
export declare const MagmaGradient: Gradient;
/** Inferno perceptually uniform sequential gradient (17 sampled stops, black to pale yellow). Frozen. */
export declare const InfernoGradient: Gradient;
/** Plasma perceptually uniform sequential gradient (17 sampled stops, deep violet to yellow). Frozen. */
export declare const PlasmaGradient: Gradient;
/** Cividis color-vision-deficiency-friendly sequential gradient (17 sampled stops, navy to yellow). Frozen. */
export declare const CividisGradient: Gradient;
/** Turbo improved-rainbow gradient (17 sampled stops, blue through green and yellow to red). Frozen. */
export declare const TurboGradient: Gradient;
/** ColorBrewer 9-class Blues sequential gradient (pale blue to deep navy). Frozen. */
export declare const BrewerBluesGradient: Gradient;
/** ColorBrewer 9-class Spectral diverging gradient (red through pale yellow to blue). Frozen. */
export declare const BrewerSpectralGradient: Gradient;
/** Kymo original cool gradient: teal through blue to violet (`#00c9a7`, `#4d8dff`, `#b16cea`). Frozen. */
export declare const AuroraGradient: Gradient;
/** Kymo original pastel gradient: powder blue through lavender to blush pink. Frozen. */
export declare const PastelSkyGradient: Gradient;
/** Kymo original vivid neon gradient: aqua through cyan and purple to hot pink. Frozen. */
export declare const NeonDuskGradient: Gradient;
/** Kymo original soft pastel rainbow gradient (six muted stops, coral through sky to lavender). Frozen. */
export declare const SoftRainbowGradient: Gradient;
/**
 * Palette bundle with `foreground` set to `TransGradient` and `accent` set to pink (`#f5a9b8`); no `background` role.
 * Frozen; role values keep their original object identity (`TransPalette.foreground === TransGradient`).
 */
export declare const TransPalette: Palette;
/**
 * Palette bundle with `foreground` set to `RainbowGradient` and `accent` set to yellow (`#ffed00`); no `background`
 * role. Frozen; role values keep their original object identity (`RainbowPalette.foreground === RainbowGradient`).
 */
export declare const RainbowPalette: Palette;
/**
 * Palette bundle with `foreground` set to `EmberGradient` and `accent` set to amber (`#fbbf24`); no `background` role.
 * Frozen; role values keep their original object identity (`EmberPalette.foreground === EmberGradient`).
 */
export declare const EmberPalette: Palette;
/**
 * Neutral dark palette bundle: near-black `background` (`#07070d`), periwinkle `foreground` (`#7c8cf8`) and amber
 * `accent` (`#fbbf24`). Frozen; the default application palette.
 */
export declare const DefaultPalette: Palette;
/** Dark navy/purple UI palette: background `#080d1a`, blue-violet foreground `#7aa2ff`, mint accent `#64f4d2`. Frozen. */
export declare const MidnightPalette: Palette;
/** Light UI palette: background `#f7f9fc`, slate foreground `#1f2937`, blue accent `#2563eb`. Frozen. */
export declare const DaylightPalette: Palette;
/** Dark pastel palette: background `#17131f`, `PastelSkyGradient` foreground, pink accent `#f9a8d4`. Frozen. */
export declare const PastelBloomPalette: Palette;
/** Near-black neon palette: background `#05060b`, `NeonDuskGradient` foreground, aqua accent `#00f5d4`. Frozen. */
export declare const NeonNoirPalette: Palette;
/** Deep teal night palette: background `#06131c`, `AuroraGradient` foreground, aqua accent `#5eead4`. Frozen. */
export declare const AuroraNightPalette: Palette;
/** Dark soft pride palette: background `#16131c`, `SoftRainbowGradient` foreground, coral accent `#f7a8b8`. Frozen. */
export declare const SoftRainbowPalette: Palette;
/**
 * ColorBrewer Set2 qualitative palette: eight `series1`-`series8` roles (`#66c2a5`, `#fc8d62`, `#8da0cb`, `#e78ac3`,
 * `#a6d854`, `#ffd92f`, `#e5c494`, `#b3b3b3`) plus `foreground`/`accent` aliases for the first two. Frozen.
 */
export declare const BrewerSet2Palette: Palette;
/**
 * ColorBrewer Dark2 qualitative palette: eight `series1`-`series8` roles (`#1b9e77`, `#d95f02`, `#7570b3`, `#e7298a`,
 * `#66a61e`, `#e6ab02`, `#a6761d`, `#666666`) plus `foreground`/`accent` aliases for the first two. Frozen.
 */
export declare const BrewerDark2Palette: Palette;
/**
 * ColorBrewer Blues palette: pale `#f7fbff` background, `BrewerBluesGradient` foreground and deep navy `#08519c`
 * accent. Frozen.
 */
export declare const BrewerBluesPalette: Palette;
/**
 * ColorBrewer Spectral palette: white `#ffffff` background, `BrewerSpectralGradient` foreground and blue `#3288bd`
 * accent. Frozen.
 */
export declare const BrewerSpectralPalette: Palette;
/**
 * All built-in gradient presets in stable declaration order. Each entry is frozen and carries metadata plus its
 * ready-to-use `Gradient` value. Use `getGradientPreset`/`resolveGradientPreset` for id/name lookup or enumerate this
 * array to render a picker.
 */
export declare const GRADIENT_PRESETS: readonly GradientPreset[];
/**
 * All built-in palette presets in stable declaration order. Each entry is frozen and carries metadata plus its
 * semantic `Palette` role bundle. Use `getPalettePreset`/`resolvePalettePreset` for id/name lookup.
 */
export declare const PALETTE_PRESETS: readonly PalettePreset[];
/**
 * Mutable registry mapping stable ids and display names to gradient and palette presets. Starts empty; use
 * `createDefaultPresetRegistry()` for the built-in set, then register custom presets or override an existing id.
 * Lookup checks exact id, then lowercase id, then case-insensitive display name. Duplicate ids or display names throw
 * unless `{ override: true }` replaces the same id.
 */
export declare class PresetRegistry {
    #private;
    /**
     * Register a gradient preset under its kebab-case id. Throws on invalid metadata/preset shape, a duplicate id
     * (unless `options.override` is true) or a display-name collision with a different id. Returns `this` for chaining.
     */
    registerGradient(preset: GradientPreset, options?: PresetRegisterOptions): this;
    /**
     * Register a palette preset under its kebab-case id. Throws on invalid metadata/preset shape, a duplicate id
     * (unless `options.override` is true) or a display-name collision with a different id. Returns `this` for chaining.
     */
    registerPalette(preset: PalettePreset, options?: PresetRegisterOptions): this;
    /** Look up a gradient preset by exact id, case-insensitive id or display name; `undefined` when unknown. */
    getGradient(idOrName: string): GradientPreset | undefined;
    /** Look up a palette preset by exact id, case-insensitive id or display name; `undefined` when unknown. */
    getPalette(idOrName: string): PalettePreset | undefined;
    /** Resolve a gradient preset to its ready-to-use `Gradient` value, or `undefined` when unknown. */
    resolveGradient(idOrName: string): Gradient | undefined;
    /** Resolve a palette preset to its ready-to-use `Palette` value, or `undefined` when unknown. */
    resolvePalette(idOrName: string): Palette | undefined;
    /** Return true when a gradient preset matches the id or display name. */
    hasGradient(idOrName: string): boolean;
    /** Return true when a palette preset matches the id or display name. */
    hasPalette(idOrName: string): boolean;
    /** Return all registered gradient presets in registration order. */
    listGradients(): readonly GradientPreset[];
    /** Return all registered palette presets in registration order. */
    listPalettes(): readonly PalettePreset[];
}
/** Create a fresh mutable registry pre-populated with every built-in gradient and palette preset. */
export declare function createDefaultPresetRegistry(): PresetRegistry;
/** Return all built-in gradient presets in stable declaration order (the frozen `GRADIENT_PRESETS` array). */
export declare function listGradientPresets(): readonly GradientPreset[];
/** Return all built-in palette presets in stable declaration order (the frozen `PALETTE_PRESETS` array). */
export declare function listPalettePresets(): readonly PalettePreset[];
/** Look up a built-in gradient preset by stable id, case-insensitive id or display name; `undefined` when unknown. */
export declare function getGradientPreset(idOrName: string): GradientPreset | undefined;
/** Look up a built-in palette preset by stable id, case-insensitive id or display name; `undefined` when unknown. */
export declare function getPalettePreset(idOrName: string): PalettePreset | undefined;
/**
 * Resolve a built-in gradient preset by id or name to its `Gradient` value (accepted directly as a `ColorInput`
 * paint value), or `undefined` when unknown. Use `resolveColor` for a resolved ramp/LUT.
 */
export declare function resolveGradientPreset(idOrName: string): Gradient | undefined;
/**
 * Resolve a built-in palette preset by id or name to its `Palette` role bundle (accepted directly as a layer
 * `paint.palette`), or `undefined` when unknown.
 */
export declare function resolvePalettePreset(idOrName: string): Palette | undefined;
