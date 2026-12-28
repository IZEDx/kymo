/**
 * Merge a `<Text>` wrapper's `text` prop into layer params. An omitted (`undefined`) `text` returns `params`
 * unchanged (so `params.text` or the layer default applies); an explicit string, including `''`, overrides
 * `params.text` and returns a new object. Returns `undefined` when neither is provided so no empty params object is
 * sent.
 */
export function mergeTextParams(params, text) {
    if (text === undefined)
        return params;
    return { ...(params ?? {}), text };
}
