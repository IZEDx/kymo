// Small pure helpers shared by built-in layer paint/view validators and resolvers.

import {
	asPalette,
	pickColorInput,
	resolveColor,
	type ColorInput,
	type Palette,
	type ResolvedColor
} from '../../core/paint.js';

/**
 * Coerce unknown validator input into a shallow mutable record: non-null non-array objects are returned as-is,
 * anything else becomes `{}` so validators can read fields without defensive checks.
 */
export function asRecord(value: unknown): Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: {};
}

/**
 * Clamp a finite numeric input to `min..max`; non-numbers and non-finite values use `fallback` (which is also
 * clamped), so validators never emit NaN/Infinity.
 */
export function numberIn(value: unknown, fallback: number, min: number, max: number): number {
	const n = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
	return Math.min(max, Math.max(min, n));
}

/** Accept only a strict boolean, otherwise return `fallback`. */
export function booleanFrom(value: unknown, fallback: boolean): boolean {
	return typeof value === 'boolean' ? value : fallback;
}

/**
 * Accept a string only when it is one of the allowed literal values; otherwise return `fallback`. Preserves the
 * literal union type `T`.
 */
export function enumFrom<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
	return typeof value === 'string' && (allowed as readonly string[]).includes(value)
		? (value as T)
		: fallback;
}

/**
 * Extract the optional `palette` record from raw paint input using the core `asPalette` guard; returns `undefined`
 * when absent or not a non-null object.
 */
export function paletteFrom(raw: Record<string, unknown>): Palette | undefined {
	return asPalette(raw.palette);
}

/**
 * Explicit color input wins (when not `undefined`); otherwise pick the first defined color-shaped role from
 * `palette` in `roles` order; otherwise fallback. Returns a {@link ColorInput} suitable for later `resolveColor`.
 */
export function colorInputField(
	explicit: unknown,
	palette: Palette | undefined,
	roles: readonly string[],
	fallback: ColorInput
): ColorInput {
	return pickColorInput(explicit as ColorInput | undefined, palette, roles, fallback);
}

/**
 * Resolve a color field with palette/role fallback directly to a {@link ResolvedColor} ramp: runs
 * {@link colorInputField} and resolves the result, using `fallback` both as the palette fallback and as
 * `resolveColor`'s invalid-input fallback.
 */
export function resolvedColorField(
	explicit: unknown,
	palette: Palette | undefined,
	roles: readonly string[],
	fallback: ColorInput
): ResolvedColor {
	return resolveColor(colorInputField(explicit, palette, roles, fallback), fallback);
}

/** Resolve an explicit color input to a {@link ResolvedColor} with `fallback` for `undefined`/invalid input. */
export function resolvedColorOr(explicit: unknown, fallback: ColorInput): ResolvedColor {
	return resolveColor(explicit, fallback);
}
