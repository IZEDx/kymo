/**
 * A static value or a getter function that is read inside a reactive context. Use a getter when the value can
 * change so `$effect`/`$derived` consumers track the read; a function value is always treated as a getter, never
 * as a static value.
 */
export type MaybeGetter<T> = T | (() => T);

/**
 * Resolve a `MaybeGetter<T>` to its current value: calls a getter function or returns a static value as-is.
 * `undefined` means the input was not provided and returns `undefined`; falsy values are preserved. Getter
 * functions are invoked at call time, so call this inside a reactive context to track their dependencies.
 */
export function extract<T>(value: MaybeGetter<T> | undefined): T | undefined {
	return typeof value === 'function' ? (value as () => T)() : value;
}
