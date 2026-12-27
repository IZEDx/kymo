// Color, gradient and palette value model shared by layers and applications.
//
// Colors are data values, not global palette names. A color slot accepts a raw string, a Color object or a Gradient
// object; resolution normalizes every input into a ramp with numeric hue/opacity leaves and a 64-entry RGBA LUT so
// renderers and path reactions can address it consistently. All math is pure TypeScript with no WebGL/DOM needs.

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
export const DEFAULT_COLOR = '#7c8cf8';
/** Default resolved ramp LUT entry count (`64` entries -> `256` bytes RGBA). */
export const DEFAULT_LUT_SIZE = 64;

/** Optional modifiers accepted by the `color()` and `gradient()` factory helpers. */
export type ColorOptions = {
	/** Hue rotation in degrees stored on the created `Color`/`Gradient`; omitted from the object when undefined. */
	hue?: number;
	/** Opacity stored on the created `Color`/`Gradient`; omitted from the object when undefined (clamped only on resolution). */
	opacity?: number;
};

/** Small helper factory for a plain `Color` value. The string is not validated here; resolution handles parsing and fallbacks. */
export function color(value: string, options: ColorOptions = {}): Color {
	const result: Color = { color: value };
	if (options.hue !== undefined) result.hue = options.hue;
	if (options.opacity !== undefined) result.opacity = options.opacity;
	return result;
}

/** Small helper factory for a plain `Gradient` value. Strings become stops without explicit positions; stop objects are shallow-copied. */
export function gradient(
	stops: readonly (string | GradientStop)[],
	options: ColorOptions = {}
): Gradient {
	const result: Gradient = {
		stops: stops.map((stop) => (typeof stop === 'string' ? { color: stop } : { ...stop }))
	};
	if (options.hue !== undefined) result.hue = options.hue;
	if (options.opacity !== undefined) result.opacity = options.opacity;
	return result;
}

function clamp01(value: number): number {
	return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
	const n = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
	return Math.min(max, Math.max(min, n));
}

function finiteHue(value: unknown, fallback = 0): number {
	return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function finiteOpacity(value: unknown, fallback = 1): number {
	return clampNumber(value, fallback, 0, 1);
}

/** Parse a color string into sRGB channels `0..1`, discarding alpha; returns `null` for invalid input. */
export function parseHex(hex: string): Rgb | null {
	const rgba = parseColorString(hex);
	return rgba ? [rgba[0], rgba[1], rgba[2]] : null;
}

/**
 * Parse hex (`#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`) or CSS `rgb()`/`rgba()` (comma or space syntax, optional
 * `/ alpha`, `%` channels/alpha) into sRGB channels and alpha `0..1`. Channels are clamped `0..1`; invalid strings
 * and short malformed values return `null`.
 */
export function parseColorString(input: string): Rgba | null {
	if (typeof input !== 'string') return null;
	const text = input.trim();
	if (text.length === 0) return null;

	if (text.startsWith('#')) {
		const value = text.slice(1);
		if (!/^[0-9a-fA-F]+$/.test(value)) return null;
		if (value.length === 3 || value.length === 4) {
			const channels = [0, 1, 2].map((i) => parseInt(value[i] + value[i], 16) / 255);
			const alpha = value.length === 4 ? parseInt(value[3] + value[3], 16) / 255 : 1;
			return [channels[0], channels[1], channels[2], alpha];
		}
		if (value.length === 6 || value.length === 8) {
			const channels = [0, 1, 2].map(
				(i) => parseInt(value.slice(i * 2, i * 2 + 2), 16) / 255
			);
			const alpha = value.length === 8 ? parseInt(value.slice(6, 8), 16) / 255 : 1;
			return [channels[0], channels[1], channels[2], alpha];
		}
		return null;
	}

	const match = /^rgba?\((.*)\)$/i.exec(text);
	if (!match) return null;
	const inner = match[1].trim();
	let parts: string[];
	if (inner.includes(',')) {
		parts = inner.split(',').map((part) => part.trim());
	} else {
		const [channelPart, alphaPart] = inner.split('/').map((part) => part.trim());
		parts = channelPart ? channelPart.split(/\s+/).filter(Boolean) : [];
		if (alphaPart !== undefined) parts.push(alphaPart);
	}
	if (parts.length !== 3 && parts.length !== 4) return null;

	const parseChannel = (part: string): number | null => {
		if (part.endsWith('%')) {
			const n = Number(part.slice(0, -1));
			return Number.isFinite(n) ? clamp01(n / 100) : null;
		}
		const n = Number(part);
		return Number.isFinite(n) ? clamp01(n / 255) : null;
	};
	const parseAlpha = (part: string): number | null => {
		if (part.endsWith('%')) {
			const n = Number(part.slice(0, -1));
			return Number.isFinite(n) ? clamp01(n / 100) : null;
		}
		const n = Number(part);
		return Number.isFinite(n) ? clamp01(n) : null;
	};

	const r = parseChannel(parts[0]);
	const g = parseChannel(parts[1]);
	const b = parseChannel(parts[2]);
	const a = parts.length === 4 ? parseAlpha(parts[3]) : 1;
	if (r === null || g === null || b === null || a === null) return null;
	return [r, g, b, a];
}

/** Format sRGB channels (clamped `0..1`) as a lowercase six-digit `#rrggbb` hex string, discarding alpha. */
export function toHex([r, g, b]: Rgb): string {
	const part = (value: number): string =>
		Math.round(clamp01(value) * 255)
			.toString(16)
			.padStart(2, '0');
	return `#${part(r)}${part(g)}${part(b)}`;
}

function srgbToLinear(value: number): number {
	return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function linearToSrgb(value: number): number {
	return value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
}

/** Convert sRGB channels in `0..1` (clamped) to OKLCh (`lightness`, `chroma`, `hue` in degrees `0..360`). */
export function rgbToOklch([r, g, b]: Rgb): Oklch {
	const lr = srgbToLinear(clamp01(r));
	const lg = srgbToLinear(clamp01(g));
	const lb = srgbToLinear(clamp01(b));
	const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
	const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
	const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
	const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
	const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
	const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
	const chroma = Math.hypot(a, bb);
	const hue = ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360;
	return { lightness: L, chroma, hue };
}

/** Convert OKLCh (hue in degrees) to sRGB channels in `0..1`; out-of-gamut results are not clamped here (`toHex`/sampling clamp). */
export function oklchToRgb({ lightness, chroma, hue }: Oklch): Rgb {
	const rad = (hue * Math.PI) / 180;
	const a = chroma * Math.cos(rad);
	const b = chroma * Math.sin(rad);
	const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
	const lr = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
	const lg = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
	const lb = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
	return [linearToSrgb(lr), linearToSrgb(lg), linearToSrgb(lb)];
}

/** Parse a color string into OKLCh, falling back to `DEFAULT_COLOR` (`#7c8cf8`) when the string is invalid. */
export function hexToOklch(hex: string): Oklch {
	const rgb = parseHex(hex) ?? parseHex(DEFAULT_COLOR)!;
	return rgbToOklch(rgb);
}

/** Convert OKLCh to a lowercase `#rrggbb` hex string, clamping out-of-gamut channels. */
export function oklchToHex(colour: Oklch): string {
	return toHex(oklchToRgb(colour));
}

function shiftHue(colour: Oklch, degrees: number): Oklch {
	return { ...colour, hue: (((colour.hue + degrees) % 360) + 360) % 360 };
}

function lerpHue(from: Oklch, to: Oklch, t: number): Oklch {
	let delta = to.hue - from.hue;
	if (delta > 180) delta -= 360;
	if (delta < -180) delta += 360;
	return {
		lightness: from.lightness + (to.lightness - from.lightness) * t,
		chroma: from.chroma + (to.chroma - from.chroma) * t,
		hue: from.hue + delta * t
	};
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Structural type guard for `ColorInput`: a *parseable* color string, a non-array object with a string `color`
 * field, or an object with a `stops` array. Invalid color strings return false.
 */
export function isColorValue(value: unknown): value is ColorInput {
	if (typeof value === 'string') return parseColorString(value) !== null;
	if (!isRecord(value)) return false;
	if (typeof value.color === 'string') return true;
	return Array.isArray(value.stops);
}

/** Cast a non-array object to `Palette`; returns `undefined` for non-objects/arrays. Does not validate role values. */
export function asPalette(value: unknown): Palette | undefined {
	if (!isRecord(value)) return undefined;
	return value as Palette;
}

/** Read one palette role, returning it only when it is present and color-shaped (`isColorValue`). */
export function paletteColor(palette: Palette | undefined, role: string): ColorInput | undefined {
	if (!palette) return undefined;
	const value = palette[role];
	return isColorValue(value) ? value : undefined;
}

/**
 * Choose a color input for a paint field: the explicit value when it is not `undefined` (returned without
 * validating its shape), otherwise the first color-shaped role from `roles` supplied by `palette`, otherwise
 * `fallback`.
 */
export function pickColorInput(
	explicit: ColorInput | undefined,
	palette: Palette | undefined,
	roles: readonly string[],
	fallback: ColorInput
): ColorInput {
	if (explicit !== undefined) return explicit;
	for (const role of roles) {
		const value = paletteColor(palette, role);
		if (value !== undefined) return value;
	}
	return fallback;
}

type RawStop = {
	color: string;
	hue: number;
	opacity: number;
	at: number | undefined;
};

function normalizeHex(
	value: string,
	fallback: string = DEFAULT_COLOR
): { hex: string; alpha: number } {
	const parsed = parseColorString(value);
	if (!parsed) {
		const safe = parseColorString(fallback) ?? [124 / 255, 140 / 255, 248 / 255, 1];
		return { hex: toHex([safe[0], safe[1], safe[2]]), alpha: safe[3] };
	}
	return { hex: toHex([parsed[0], parsed[1], parsed[2]]), alpha: parsed[3] };
}

function readRawStop(stop: string | Color, fallback: string): RawStop {
	if (typeof stop === 'string') {
		const { hex, alpha } = normalizeHex(stop, fallback);
		return { color: hex, hue: 0, opacity: alpha, at: undefined };
	}
	const { hex, alpha } = normalizeHex(stop.color, fallback);
	return {
		color: hex,
		hue: finiteHue(stop.hue),
		opacity: finiteOpacity(stop.opacity) * alpha,
		at: undefined
	};
}

function normalizePositions(raw: readonly RawStop[]): number[] {
	const count = raw.length;
	if (count === 0) return [];
	if (count === 1) return [0];
	const explicit = raw.map((stop) => stop.at);
	const hasExplicit = explicit.some((at) => typeof at === 'number' && Number.isFinite(at));
	if (!hasExplicit) return raw.map((_, index) => index / (count - 1));

	const positions = new Array<number>(count);
	const known = explicit.map((at) =>
		typeof at === 'number' && Number.isFinite(at) ? clamp01(at) : undefined
	);
	const knownIndices: number[] = [];
	for (let i = 0; i < count; i += 1) {
		if (known[i] !== undefined) knownIndices.push(i);
	}
	const first = knownIndices[0];
	const last = knownIndices[knownIndices.length - 1];
	const firstPos = known[first] as number;
	const lastPos = known[last] as number;
	for (let i = 0; i < first; i += 1) {
		positions[i] = first > 0 ? firstPos * (i / first) : 0;
	}
	for (let i = last + 1; i < count; i += 1) {
		const span = count - 1 - last;
		positions[i] = span > 0 ? lastPos + (1 - lastPos) * ((i - last) / span) : lastPos;
	}
	for (let k = 0; k < knownIndices.length; k += 1) {
		const index = knownIndices[k];
		const pos = known[index] as number;
		positions[index] = pos;
		if (k + 1 < knownIndices.length) {
			const nextIndex = knownIndices[k + 1];
			const nextPos = known[nextIndex] as number;
			const span = nextIndex - index;
			for (let i = index + 1; i < nextIndex; i += 1) {
				positions[i] = pos + (nextPos - pos) * ((i - index) / span);
			}
		}
	}
	return positions.map((pos) => clamp01(pos));
}

function resolveStops(stops: readonly ResolvedStop[]): ResolvedStop[] {
	return stops
		.map((stop, index) => ({ ...stop, at: stop.at ?? index }))
		.sort((a, b) => a.at - b.at || 0);
}

function buildStopsFromGradient(input: Gradient, fallback: string): ResolvedStop[] {
	const raw = input.stops.slice(0, DEFAULT_LUT_SIZE).map((stop) => {
		const parsed = readRawStop(stop.color, fallback);
		const at =
			typeof stop.at === 'number' && Number.isFinite(stop.at) ? clamp01(stop.at) : undefined;
		return { ...parsed, at };
	});
	if (raw.length === 0) {
		const only = readRawStop(fallback, DEFAULT_COLOR);
		return [{ color: only.color, at: 0, hue: 0, opacity: 1 }];
	}
	const positions = normalizePositions(raw);
	const normalized = raw.map((stop, index) => ({
		color: stop.color,
		at: positions[index],
		hue: stop.hue,
		opacity: stop.opacity
	}));
	return resolveStops(normalized);
}

function rampKeyFor(
	stops: readonly ResolvedStop[],
	hue: number,
	opacity: number,
	gradientFlag: boolean
): string {
	const parts = stops
		.map(
			(stop) =>
				`${stop.color}@${stop.at.toFixed(4)}:${stop.hue.toFixed(2)}:${stop.opacity.toFixed(4)}`
		)
		.join(',');
	return `${gradientFlag ? 'g' : 'c'}|${parts}|${hue.toFixed(2)}|${opacity.toFixed(4)}`;
}

function sampleStops(
	stops: readonly ResolvedStop[],
	hue: number,
	opacity: number,
	t: number
): Rgba {
	if (stops.length === 0) {
		const fallback = parseColorString(DEFAULT_COLOR)!;
		return [fallback[0], fallback[1], fallback[2], clamp01(opacity) * fallback[3]];
	}
	const position = clamp01(Number.isFinite(t) ? t : 0);
	const tone = (stop: ResolvedStop): Oklch => shiftHue(hexToOklch(stop.color), hue + stop.hue);

	if (stops.length === 1 || position <= stops[0].at) {
		const stop = stops[0];
		const rgb = oklchToRgb(tone(stop));
		return [clamp01(rgb[0]), clamp01(rgb[1]), clamp01(rgb[2]), clamp01(opacity * stop.opacity)];
	}
	const last = stops[stops.length - 1];
	if (position >= last.at) {
		const rgb = oklchToRgb(tone(last));
		return [clamp01(rgb[0]), clamp01(rgb[1]), clamp01(rgb[2]), clamp01(opacity * last.opacity)];
	}
	let index = 0;
	for (let i = 0; i < stops.length - 1; i += 1) {
		if (position >= stops[i].at && position <= stops[i + 1].at) {
			index = i;
			break;
		}
	}
	const from = stops[index];
	const to = stops[index + 1];
	const span = to.at - from.at;
	const local = span > 1e-9 ? clamp01((position - from.at) / span) : 1;
	const mix = lerpHue(tone(from), tone(to), local);
	const rgb = oklchToRgb(mix);
	return [
		clamp01(rgb[0]),
		clamp01(rgb[1]),
		clamp01(rgb[2]),
		clamp01(opacity * (from.opacity + (to.opacity - from.opacity) * local))
	];
}

function buildLutFor(
	stops: readonly ResolvedStop[],
	hue: number,
	opacity: number,
	size: number
): Uint8Array {
	const entries = Math.max(1, Math.floor(Number.isFinite(size) ? size : DEFAULT_LUT_SIZE));
	const out = new Uint8Array(entries * 4);
	const max = Math.max(1, entries - 1);
	for (let index = 0; index < entries; index += 1) {
		const [r, g, b, a] = sampleStops(stops, hue, opacity, index / max);
		out[index * 4] = Math.round(clamp01(r) * 255);
		out[index * 4 + 1] = Math.round(clamp01(g) * 255);
		out[index * 4 + 2] = Math.round(clamp01(b) * 255);
		out[index * 4 + 3] = Math.round(clamp01(a) * 255);
	}
	return out;
}

/**
 * Structural type guard for `ResolvedColor`: checks stops, numeric hue/opacity, boolean gradient, string key and a
 * typed-array LUT. Does not verify stop contents or LUT length.
 */
export function isResolvedColor(value: unknown): value is ResolvedColor {
	if (!isRecord(value)) return false;
	return (
		Array.isArray(value.stops) &&
		typeof value.hue === 'number' &&
		typeof value.opacity === 'number' &&
		typeof value.gradient === 'boolean' &&
		typeof value.key === 'string' &&
		ArrayBuffer.isView(value.lut)
	);
}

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
export function resolveColor(input: unknown, fallback: ColorInput = DEFAULT_COLOR): ResolvedColor {
	if (isResolvedColor(input)) return input;
	const fallbackRecord: unknown = fallback;
	const fallbackHex = normalizeHex(
		typeof fallback === 'string'
			? fallback
			: isRecord(fallbackRecord) && typeof fallbackRecord.color === 'string'
				? fallbackRecord.color
				: DEFAULT_COLOR
	).hex;

	let stops: ResolvedStop[];
	let hue = 0;
	let opacity: number;
	let isGradient = false;

	if (typeof input === 'string') {
		const { hex, alpha } = normalizeHex(input, fallbackHex);
		stops = [{ color: hex, at: 0, hue: 0, opacity: 1 }];
		opacity = alpha;
	} else if (isRecord(input) && Array.isArray(input.stops)) {
		isGradient = true;
		const gradientInput = input as unknown as Gradient;
		stops = buildStopsFromGradient(gradientInput, fallbackHex);
		hue = finiteHue(gradientInput.hue);
		opacity = finiteOpacity(gradientInput.opacity);
	} else if (isRecord(input) && typeof input.color === 'string') {
		const colorInput = input as unknown as Color;
		const { hex, alpha } = normalizeHex(colorInput.color, fallbackHex);
		stops = [{ color: hex, at: 0, hue: 0, opacity: 1 }];
		hue = finiteHue(colorInput.hue);
		opacity = finiteOpacity(colorInput.opacity) * alpha;
	} else {
		const { hex, alpha } = normalizeHex(fallbackHex, DEFAULT_COLOR);
		stops = [{ color: hex, at: 0, hue: 0, opacity: 1 }];
		opacity = alpha;
	}

	const key = rampKeyFor(stops, hue, opacity, isGradient);
	return {
		color: stops[0]?.color ?? fallbackHex,
		stops,
		hue,
		opacity,
		gradient: isGradient,
		lut: buildLutFor(stops, hue, opacity, DEFAULT_LUT_SIZE),
		key
	};
}

/**
 * Rebuild a resolved ramp's key and LUT in place when its stops or numeric `hue`/`opacity` leaves changed. No-op
 * (returns the same ramp) when the key is unchanged and the LUT still has the default size; keeps a custom LUT size
 * if one was present. Returns the mutated `ramp` for chaining.
 */
export function refreshResolvedColor(ramp: ResolvedColor): ResolvedColor {
	const key = rampKeyFor(ramp.stops, ramp.hue, ramp.opacity, ramp.gradient);
	if (key === ramp.key && ramp.lut.length === DEFAULT_LUT_SIZE * 4) return ramp;
	ramp.key = key;
	ramp.lut = buildLutFor(
		ramp.stops,
		finiteHue(ramp.hue),
		finiteOpacity(ramp.opacity),
		Math.max(1, Math.floor(ramp.lut.length / 4) || DEFAULT_LUT_SIZE)
	);
	return ramp;
}

/**
 * Recompute keys/LUTs for every `ResolvedColor` nested inside a layer-owned paint or params object (recursing plain
 * objects and arrays, skipping typed arrays and cycles via `seen`). Used after path reactions override color leaves.
 */
export function refreshResolvedColors(root: unknown, seen = new Set<unknown>()): void {
	if (!isRecord(root) || seen.has(root)) return;
	if (isResolvedColor(root)) {
		refreshResolvedColor(root);
		return;
	}
	seen.add(root);
	for (const value of Object.values(root)) {
		if (Array.isArray(value)) {
			for (const item of value) refreshResolvedColors(item, seen);
		} else if (isRecord(value) && !ArrayBuffer.isView(value)) {
			refreshResolvedColors(value, seen);
		}
	}
}

/** Build an RGBA LUT (default `64` entries) from a resolved ramp or color input; resolved inputs with default size return a copy of their `lut`. */
export function buildRampLut(
	input: ResolvedColor | ColorInput,
	size = DEFAULT_LUT_SIZE
): Uint8Array {
	const ramp = isResolvedColor(input) ? input : resolveColor(input);
	if (size === DEFAULT_LUT_SIZE) return new Uint8Array(ramp.lut);
	return buildLutFor(ramp.stops, ramp.hue, ramp.opacity, size);
}

/** Cache/ramp key string for a resolved color or color input (resolving inputs on demand). */
export function rampKey(input: ResolvedColor | ColorInput): string {
	return isResolvedColor(input) ? input.key : resolveColor(input).key;
}

/**
 * Sample a resolved ramp (or resolve an input first) at `t` clamped to `0..1` (`0` for non-finite) into sRGB
 * `[r, g, b, a]` in `0..1`. Single-stop ramps and out-of-range positions return the first/last stop; between stops,
 * colors interpolate in OKLCh along the shortest hue path with overall and stop hue rotations applied. Alpha
 * multiplies overall opacity with the interpolated stop opacity.
 */
export function sampleColor(input: ResolvedColor | ColorInput, t = 0): Rgba {
	const ramp = isResolvedColor(input) ? input : resolveColor(input);
	return sampleStops(ramp.stops, finiteHue(ramp.hue), finiteOpacity(ramp.opacity), t);
}

/** Sample at `t` and format as lowercase `#rrggbb` hex, discarding alpha. */
export function sampleColorHex(input: ResolvedColor | ColorInput, t = 0): string {
	const [r, g, b] = sampleColor(input, t);
	return toHex([r, g, b]);
}

/**
 * CSS `rgba(r, g, b, a)` string for canvas drawing at `t` (clamped `0..1`), with channels rounded `0..255` and alpha
 * from the ramp multiplied by `alphaMultiplier` (both clamped `0..1`) formatted to three decimals.
 */
export function colorCss(input: ResolvedColor | ColorInput, t = 0, alphaMultiplier = 1): string {
	const [r, g, b, a] = sampleColor(input, t);
	const alpha = clamp01(a * clamp01(alphaMultiplier));
	const channel = (value: number): number => Math.round(clamp01(value) * 255);
	return `rgba(${channel(r)}, ${channel(g)}, ${channel(b)}, ${alpha.toFixed(3)})`;
}
