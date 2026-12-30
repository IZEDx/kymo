/**
 * Spacing between consecutive layers' three.js `renderOrder` ranges. Layer `index` (in strict render order) uses
 * `base = (index + 1) * LAYER_RENDER_ORDER_STRIDE`; a layer's leaf renderables may use `userData.localOrder` in
 * `0..LAYER_LOCAL_ORDER_MAX` for in-layer draw order, so layer ranges never overlap.
 */
export declare const LAYER_RENDER_ORDER_STRIDE = 1000;
/** Stride reserved for a single layer's local draw order inside its {@link LAYER_RENDER_ORDER_STRIDE} range. */
export declare const LAYER_LOCAL_ORDER_MAX: number;
/**
 * Coerce a layer-local `userData.localOrder` hint into an integer in `0..LAYER_LOCAL_ORDER_MAX`, defaulting
 * non-numeric/non-finite values to `0`.
 */
export declare function localRenderOrder(value: unknown): number;
type RenderOrderNode = {
    isGroup?: boolean;
    renderOrder: number;
    userData: {
        localOrder?: unknown;
    };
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
export declare function applyLayerRenderOrder(root: RenderOrderNode, base: number): void;
export {};
