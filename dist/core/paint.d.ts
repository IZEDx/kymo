/**
 * Plain color value with optional hue rotation and opacity. Invalid color strings are tolerated and fall back to
 * the resolver's fallback color when resolved.
 */
export type Color = {
    /** Hex (`#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`) or CSS `rgb()`/`rgba()` string. Alpha in the string multiplies `opacity` during resolution. */
    color: string;
    /** Hue rotation in degrees, OKLCh. Default `0`; non-finite values fall back to `0`. */
    hue?: number;
    /** Overall opacity clamped `0..1`. Default `1`; multiplied by any alpha in `color` when resolved. */
    opacity?: number;
};
/** One stop in a `Gradient`; its color may itself be a `Color` with stop-specific hue and opacity. */
export type GradientStop = {
    /** Stop color as a raw color string or a `Color` object (which contributes its own `hue` and `opacity`). */
    color: string | Color;
    /** Position `0..1` along the ramp. Omitted stops are spaced evenly between explicit neighbors; explicit positions are clamped `0..1` and stops are sorted by position. */
    at?: number;
};
/**
 * Multi-stop gradient interpolated in OKLCh (shortest hue path). Up to `64` stops are used by `resolveColor`; an empty
 * stop list resolves to a single fallback-color stop. Layers decide how to map data or position onto the ramp.
 */
export type Gradient = {
    /** Ordered color stops interpolated in OKLCh. */
    stops: readonly GradientStop[];
    /** Hue rotation in degrees applied to every stop (added to any stop-owned hue). Default `0`; non-finite values fall back to `0`. */
    hue?: number;
    /** Overall opacity clamped `0..1`, multiplied with interpolated stop opacity when sampling. Default `1`. */
    opacity?: number;
};
/** What any color-valued paint prop accepts: a raw color string, a `Color` object or a `Gradient` object. */
export type ColorInput = string | Color | Gradient;
/** A semantic bundle of color values for layers that have several roles. There is no runtime palette-name lookup. */
export type Palette = {
    /** Background role; used by layers with a background/backdrop paint field. */
    background?: ColorInput;
    /** Foreground role; primary data/trace color used by most layers. */
    foreground?: ColorInput;
    /** Accent role; secondary highlight color used by most layers. */
    accent?: ColorInput;
    /** Layers may recognize additional layer-specific role names. Values that are not color-shaped are ignored by `paletteColor`. */
    [role: string]: ColorInput | undefined;
};
/** sRGB color channels in `0..1` ordered `[r, g, b]`; no alpha component. */
export type Rgb = [number, number, number];
/** sRGB color channels and alpha in `0..1` ordered `[r, g, b, a]`. */
export type Rgba = [number, number, number, number];
/** OKLCh color with perceptual lightness (`0..1`), chroma (non-negative, unbounded) and hue in degrees (`0..360` from conversion). */
export type Oklch = {
    /** Perceptual lightness `L` (black `0` to white `1`). */
    lightness: number;
    /** Chroma `C`; `0` is neutral grey, higher values are more saturated (can exceed `1` for wide-gamut inputs). */
    chroma: number;
    /** Hue angle in degrees, conventionally `0..360` (normalised modulo `360` from `rgbToOklch`). */
    hue: number;
};
/** One normalized gradient stop produced by `resolveColor`. */
export type ResolvedStop = {
    /** Normalized six-digit hex color (`#rrggbb`), without alpha. */
    color: string;
    /** Normalized position `0..1`, sorted ascending across `ResolvedColor.stops`. */
    at: number;
    /** Stop-owned hue rotation in degrees (0 for plain string stops). */
    hue: number;
    /** Stop-owned opacity `0..1` including any alpha from the stop color string and `Color.opacity`. */
    opacity: number;
};
/**
 * A resolved `ColorInput`: normalized stops, RGBA lookup table and numeric `hue`/`opacity` leaves. Color-valued
 * paint fields resolve to this shape so shaders sample a ramp texture and reactions can address `hue`/`opacity` as
 * numeric path leaves. Treat it as mutable only through `refreshResolvedColor`/`refreshResolvedColors` after
 * changing leaves.
 */
export type ResolvedColor = {
    /** Normalized primary color (the first stop's hex for gradients), or the fallback color when no stops exist. */
    color: string;
    /** Resolved stops sorted by ascending `at`; a plain string or `Color` input produces one stop at `at: 0`. */
    stops: readonly ResolvedStop[];
    /** Overall hue rotation in degrees, added to each stop's own hue when sampling. Numeric reaction leaf. */
    hue: number;
    /** Overall opacity `0..1`, multiplied with interpolated stop opacity when sampling. Numeric reaction leaf. */
    opacity: number;
    /** True when the source input was a `Gradient` (has a `stops` array); false for strings and `Color` objects. */
    gradient: boolean;
    /** RGBA lookup table with `size * 4` bytes (`64 * 4 = 256` by default), row-major R,G,B,A with 0..255 components from `t = 0..1`. */
    lut: Uint8Array;
    /** Cache key for the current gradient flag, stops, hue and opacity; changes when the ramp needs re-uploading to a texture. */
    key: string;
};
/** Default fallback color (`#7c8cf8`) used when a color string cannot be parsed or input is invalid. */
export declare const DEFAULT_COLOR = "#7c8cf8";
/** Default resolved ramp LUT entry count (`64` entries -> `256` bytes RGBA). */
export declare const DEFAULT_LUT_SIZE = 64;
/** Optional modifiers accepted by the `color()` and `gradient()` factory helpers. */
export type ColorOptions = {
    /** Hue rotation in degrees stored on the created `Color`/`Gradient`; omitted from the object when undefined. */
    hue?: number;
    /** Opacity stored on the created `Color`/`Gradient`; omitted from the object when undefined (clamped only on resolution). */
    opacity?: number;
};
/** Small helper factory for a plain `Color` value. The string is not validated here; resolution handles parsing and fallbacks. */
export declare function color(value: string, options?: ColorOptions): Color;
/** Small helper factory for a plain `Gradient` value. Strings become stops without explicit positions; stop objects are shallow-copied. */
export declare function gradient(stops: readonly (string | GradientStop)[], options?: ColorOptions): Gradient;
/** Parse a color string into sRGB channels `0..1`, discarding alpha; returns `null` for invalid input. */
export declare function parseHex(hex: string): Rgb | null;
/**
 * Parse hex (`#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`) or CSS `rgb()`/`rgba()` (comma or space syntax, optional
 * `/ alpha`, `%` channels/alpha) into sRGB channels and alpha `0..1`. Channels are clamped `0..1`; invalid strings
 * and short malformed values return `null`.
 */
export declare function parseColorString(input: string): Rgba | null;
/** Format sRGB channels (clamped `0..1`) as a lowercase six-digit `#rrggbb` hex string, discarding alpha. */
export declare function toHex([r, g, b]: Rgb): string;
/** Convert sRGB channels in `0..1` (clamped) to OKLCh (`lightness`, `chroma`, `hue` in degrees `0..360`). */
export declare function rgbToOklch([r, g, b]: Rgb): Oklch;
/** Convert OKLCh (hue in degrees) to sRGB channels in `0..1`; out-of-gamut results are not clamped here (`toHex`/sampling clamp). */
export declare function oklchToRgb({ lightness, chroma, hue }: Oklch): Rgb;
/** Parse a color string into OKLCh, falling back to `DEFAULT_COLOR` (`#7c8cf8`) when the string is invalid. */
export declare function hexToOklch(hex: string): Oklch;
/** Convert OKLCh to a lowercase `#rrggbb` hex string, clamping out-of-gamut channels. */
export declare function oklchToHex(colour: Oklch): string;
/**
 * Structural type guard for `ColorInput`: a *parseable* color string, a non-array object with a string `color`
 * field, or an object with a `stops` array. Invalid color strings return false.
 */
export declare function isColorValue(value: unknown): value is ColorInput;
/** Cast a non-array object to `Palette`; returns `undefined` for non-objects/arrays. Does not validate role values. */
export declare function asPalette(value: unknown): Palette | undefined;
/** Read one palette role, returning it only when it is present and color-shaped (`isColorValue`). */
export declare function paletteColor(palette: Palette | undefined, role: string): ColorInput | undefined;
/**
 * Choose a color input for a paint field: the explicit value when it is not `undefined` (returned without
 * validating its shape), otherwise the first color-shaped role from `roles` supplied by `palette`, otherwise
 * `fallback`.
 */
export declare function pickColorInput(explicit: ColorInput | undefined, palette: Palette | undefined, roles: readonly string[], fallback: ColorInput): ColorInput;
/**
 * Structural type guard for `ResolvedColor`: checks stops, numeric hue/opacity, boolean gradient, string key and a
 * typed-array LUT. Does not verify stop contents or LUT length.
 */
export declare function isResolvedColor(value: unknown): value is ResolvedColor;
/**
 * Normalize any `ColorInput` (or invalid value) into a resolved ramp.
 *
 * Already-resolved values are returned unchanged. Strings become a single-stop ramp with the parsed string's alpha
 * as overall opacity; `Color` objects combine `opacity` (clamped `0..1`, default `1`) with the string's alpha and
 * apply `hue`; `Gradient` objects keep up to `64` stops, normalize/sort positions, apply each stop's `Color` hue and
 * opacity, and apply overall `hue`/`opacity`. Unparseable strings and non-color values fall back to `fallback`'s
 * color (default `DEFAULT_COLOR`) as an opaque single-stop ramp (fallback alpha/hue/opacity are not carried over).
 * An RGBA LUT of `DEFAULT_LUT_SIZE` entries is generated eagerly.
 */
export declare function resolveColor(input: unknown, fallback?: ColorInput): ResolvedColor;
/**
 * Rebuild a resolved ramp's key and LUT in place when its stops or numeric `hue`/`opacity` leaves changed. No-op
 * (returns the same ramp) when the key is unchanged and the LUT still has the default size; keeps a custom LUT size
 * if one was present. Returns the mutated `ramp` for chaining.
 */
export declare function refreshResolvedColor(ramp: ResolvedColor): ResolvedColor;
/**
 * Recompute keys/LUTs for every `ResolvedColor` nested inside a layer-owned paint or params object (recursing plain
 * objects and arrays, skipping typed arrays and cycles via `seen`). Used after path reactions override color leaves.
 */
export declare function refreshResolvedColors(root: unknown, seen?: Set<unknown>): void;
/** Build an RGBA LUT (default `64` entries) from a resolved ramp or color input; resolved inputs with default size return a copy of their `lut`. */
export declare function buildRampLut(input: ResolvedColor | ColorInput, size?: number): Uint8Array;
/** Cache/ramp key string for a resolved color or color input (resolving inputs on demand). */
export declare function rampKey(input: ResolvedColor | ColorInput): string;
/**
 * Sample a resolved ramp (or resolve an input first) at `t` clamped to `0..1` (`0` for non-finite) into sRGB
 * `[r, g, b, a]` in `0..1`. Single-stop ramps and out-of-range positions return the first/last stop; between stops,
 * colors interpolate in OKLCh along the shortest hue path with overall and stop hue rotations applied. Alpha
 * multiplies overall opacity with the interpolated stop opacity.
 */
export declare function sampleColor(input: ResolvedColor | ColorInput, t?: number): Rgba;
/** Sample at `t` and format as lowercase `#rrggbb` hex, discarding alpha. */
export declare function sampleColorHex(input: ResolvedColor | ColorInput, t?: number): string;
/**
 * CSS `rgba(r, g, b, a)` string for canvas drawing at `t` (clamped `0..1`), with channels rounded `0..255` and alpha
 * from the ramp multiplied by `alphaMultiplier` (both clamped `0..1`) formatted to three decimals.
 */
export declare function colorCss(input: ResolvedColor | ColorInput, t?: number, alphaMultiplier?: number): string;
