/**
 * Resolve a `MaybeGetter<T>` to its current value: calls a getter function or returns a static value as-is.
 * `undefined` means the input was not provided and returns `undefined`; falsy values are preserved. Getter
 * functions are invoked at call time, so call this inside a reactive context to track their dependencies.
 */
export function extract(value) {
    return typeof value === 'function' ? value() : value;
}
