/**
 * Merge a `<Text>` wrapper's `text` prop into layer params. An omitted (`undefined`) `text` returns `params`
 * unchanged (so `params.text` or the layer default applies); an explicit string, including `''`, overrides
 * `params.text` and returns a new object. Returns `undefined` when neither is provided so no empty params object is
 * sent.
 */
export function mergeTextParams<P extends object>(
	params: P | undefined,
	text: string | undefined
): (P & { text: string }) | P | undefined {
	if (text === undefined) return params;
	return { ...(params ?? {}), text } as P & { text: string };
}
