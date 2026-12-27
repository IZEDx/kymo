import { type ColorInput, type Palette, type ResolvedColor } from '../../core/paint.js';
/**
 * Coerce unknown validator input into a shallow mutable record: non-null non-array objects are returned as-is,
 * anything else becomes `{}` so validators can read fields without defensive checks.
 */
export declare function asRecord(value: unknown): Record<string, unknown>;
/**
 * Clamp a finite numeric input to `min..max`; non-numbers and non-finite values use `fallback` (which is also
 * clamped), so validators never emit NaN/Infinity.
 */
export declare function numberIn(value: unknown, fallback: number, min: number, max: number): number;
/** Accept only a strict boolean, otherwise return `fallback`. */
export declare function booleanFrom(value: unknown, fallback: boolean): boolean;
/**
 * Accept a string only when it is one of the allowed literal values; otherwise return `fallback`. Preserves the
 * literal union type `T`.
 */
export declare function enumFrom<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T;
/**
 * Extract the optional `palette` record from raw paint input using the core `asPalette` guard; returns `undefined`
 * when absent or not a non-null object.
 */
export declare function paletteFrom(raw: Record<string, unknown>): Palette | undefined;
/**
 * Explicit color input wins (when not `undefined`); otherwise pick the first defined color-shaped role from
 * `palette` in `roles` order; otherwise fallback. Returns a {@link ColorInput} suitable for later `resolveColor`.
 */
export declare function colorInputField(explicit: unknown, palette: Palette | undefined, roles: readonly string[], fallback: ColorInput): ColorInput;
/**
 * Resolve a color field with palette/role fallback directly to a {@link ResolvedColor} ramp: runs
 * {@link colorInputField} and resolves the result, using `fallback` both as the palette fallback and as
 * `resolveColor`'s invalid-input fallback.
 */
export declare function resolvedColorField(explicit: unknown, palette: Palette | undefined, roles: readonly string[], fallback: ColorInput): ResolvedColor;
/** Resolve an explicit color input to a {@link ResolvedColor} with `fallback` for `undefined`/invalid input. */
export declare function resolvedColorOr(explicit: unknown, fallback: ColorInput): ResolvedColor;
