// Pure helpers for assigning a layer's three.js draw-order range without corrupting three.js's groupOrder.

/**
 * Spacing between consecutive layers' three.js `renderOrder` ranges. Layer `index` (in strict render order) uses
 * `base = (index + 1) * LAYER_RENDER_ORDER_STRIDE`; a layer's leaf renderables may use `userData.localOrder` in
 * `0..LAYER_LOCAL_ORDER_MAX` for in-layer draw order, so layer ranges never overlap.
 */
export const LAYER_RENDER_ORDER_STRIDE = 1000;

/** Stride reserved for a single layer's local draw order inside its {@link LAYER_RENDER_ORDER_STRIDE} range. */
export const LAYER_LOCAL_ORDER_MAX = LAYER_RENDER_ORDER_STRIDE - 1;

/**
 * Coerce a layer-local `userData.localOrder` hint into an integer in `0..LAYER_LOCAL_ORDER_MAX`, defaulting
 * non-numeric/non-finite values to `0`.
 */
export function localRenderOrder(value: unknown): number {
	const n = typeof value === 'number' && Number.isFinite(value) ? Math.trunc(value) : 0;
	return Math.min(LAYER_LOCAL_ORDER_MAX, Math.max(0, n));
}

type RenderOrderNode = {
	isGroup?: boolean;
	renderOrder: number;
	userData: { localOrder?: unknown };
	children?: readonly RenderOrderNode[];
};

/**
 * Assign a layer rig's `renderOrder` range onto its renderable descendants while keeping every `Group` at
 * `renderOrder = 0`. three.js derives each render item's primary `groupOrder` sort key from an ancestor
 * `Group.renderOrder` (`projectObject`), so a non-zero group order outranks `renderOrder` and would make a direct
 * layer's rig sort before or after effect-composite meshes (which are direct scene children with `groupOrder = 0`).
 * Leaf renderables receive `base + clamp(userData.localOrder, 0, 999)`, keeping every layer in a disjoint ascending
 * range with all items sharing `groupOrder = 0`.
 */
export function applyLayerRenderOrder(root: RenderOrderNode, base: number): void {
	visit(root);
	function visit(node: RenderOrderNode): void {
		if (node.isGroup) {
			node.renderOrder = 0;
		} else {
			node.renderOrder = base + localRenderOrder(node.userData?.localOrder);
		}
		for (const child of node.children ?? []) visit(child);
	}
}
