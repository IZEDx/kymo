/**
 * Merge a `<Backdrop>` wrapper's `src` prop into layer params. An omitted (`undefined`) `src` returns `params`
 * unchanged (so `params.src` or the layer default applies); an explicit string, including `''`, overrides
 * `params.src` and returns a new object. Returns `undefined` when neither is provided so no empty params object
 * is sent.
 */
export declare function mergeBackdropParams<P extends object>(params: P | undefined, src: string | undefined): (P & {
    src: string;
}) | P | undefined;
