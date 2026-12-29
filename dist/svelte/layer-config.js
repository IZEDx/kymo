/**
 * Build a `LayerHandle.setConfig` patch from reactive layer props using uniform semantics: omitted/
 * `undefined` props are absent from the patch and leave the live value unchanged, `{}` for `view`/`params`/
 * `paint`/`transform`/`effects` replaces the live value and resolves back to layer defaults, `outline` passes
 * `true`/an object to replace inline options or `false` to clear it (omitted/`undefined` leaves it unchanged),
 * `preAnalysis: null` disables the layer's pre-analysis override, and `visible` booleans update visibility in place.
 */
export function buildLayerConfigPatch(props) {
    const patch = {};
    if (props.view !== undefined)
        patch.view = props.view;
    if (props.params !== undefined)
        patch.params = props.params;
    if (props.paint !== undefined)
        patch.paint = props.paint;
    if (props.transform !== undefined)
        patch.transform = props.transform;
    if (props.effects !== undefined)
        patch.effects = props.effects;
    if (props.outline !== undefined)
        patch.outline = props.outline;
    if (props.preAnalysis !== undefined)
        patch.preAnalysis = props.preAnalysis;
    if (props.visible !== undefined)
        patch.visible = props.visible;
    return patch;
}
