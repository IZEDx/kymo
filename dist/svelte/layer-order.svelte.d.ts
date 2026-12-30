/**
 * Per-layer anchor registration tracked by a Scene-owned {@link LayerOrderRegistry}. `order` is a reactive
 * position index (`0..n-1` in document order among registered anchors) updated by coalesced reconciliation.
 */
export declare class LayerOrderEntry {
    #private;
    readonly token: symbol;
    readonly anchor: HTMLElement;
    constructor(token: symbol, anchor: HTMLElement);
    /** Reactive position index, or `undefined` before the anchor is connected/reconciled. */
    get order(): number | undefined;
    /** Non-reactive current assignment plus equality guard; assigning from reconciliation never reads state. */
    setOrder(order: number | undefined): void;
    /** Non-reactive snapshot of the last assigned order (for anchor replacement). */
    assignedOrder(): number | undefined;
}
/**
 * Internal Scene-owned registry deriving layer draw order from the document position of one inert DOM anchor per
 * mounted `<Layer>`. It survives render-`Scene` rebuilds, observes child-list mutations under the Scene root with a
 * client-only `MutationObserver` (created on root attach) and coalesces reconciliation into a microtask. Each
 * registered anchor gets a reactive `order` index by sorting connected registered anchors with
 * `compareDocumentPosition`; entries outside the Scene root (for example anchors of a nested `<Scene>`) are ignored.
 * Registration/unregistration reconciles synchronously (provisional and final order available immediately) and also
 * schedules a coalesced pass. SSR never constructs observers or touches DOM globals here.
 */
export declare class LayerOrderRegistry {
    #private;
    /** Attach the Scene root element to observe, reconciling synchronously; returns a cleanup detaching it. */
    attachRoot(root: HTMLElement): () => void;
    /** Register (or replace) an anchor under a stable per-component token and return its reactive entry. */
    register(token: symbol, anchor: HTMLElement): LayerOrderEntry;
    /** Unregister a token and immediately recompute remaining anchor positions. */
    unregister(token: symbol): void;
    /** Stop observing and drop all entries/state (Scene unmount). */
    dispose(): void;
}
/** Provide the Scene-owned layer-order registry to descendants (called by `<Scene>` during initialisation). */
export declare function provideLayerOrderRegistry(registry: LayerOrderRegistry): LayerOrderRegistry;
/** Read the nearest Scene-owned layer-order registry, or `null` when no `<Scene>` provided one (manual contexts). */
export declare function getLayerOrderRegistryOrNull(): LayerOrderRegistry | null;
