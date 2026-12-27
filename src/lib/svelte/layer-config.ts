import type { PreAnalysis } from '../analysis/index.js';
import type { EffectInput, LayerConfigPatch } from '../core/layer.js';
import type { Transform } from '../core/transform.js';

/** Reactive layer config props forwarded from `<Layer>` to `LayerHandle.setConfig`. */
export type LayerConfigProps = {
	view?: Record<string, unknown>;
	params?: Record<string, unknown>;
	paint?: Record<string, unknown>;
	transform?: Transform;
	effects?: EffectInput;
	preAnalysis?: PreAnalysis | null;
	visible?: boolean;
};

/**
 * Build a `LayerHandle.setConfig` patch from reactive layer props using uniform semantics: omitted/
 * `undefined` props are absent from the patch and leave the live value unchanged, `{}` for `view`/`params`/
 * `paint`/`transform`/`effects` replaces the live value and resolves back to layer defaults, `preAnalysis: null`
 * disables the layer's pre-analysis override, and `visible` booleans update visibility in place.
 */
export function buildLayerConfigPatch(props: LayerConfigProps): LayerConfigPatch {
	const patch: LayerConfigPatch = {};
	if (props.view !== undefined) patch.view = props.view;
	if (props.params !== undefined) patch.params = props.params;
	if (props.paint !== undefined) patch.paint = props.paint;
	if (props.transform !== undefined) patch.transform = props.transform;
	if (props.effects !== undefined) patch.effects = props.effects;
	if (props.preAnalysis !== undefined) patch.preAnalysis = props.preAnalysis;
	if (props.visible !== undefined) patch.visible = props.visible;
	return patch;
}
