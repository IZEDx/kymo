import { createContext } from 'svelte';

/**
 * Per-layer anchor registration tracked by a Scene-owned {@link LayerOrderRegistry}. `order` is a reactive
 * position index (`0..n-1` in document order among registered anchors) updated by coalesced reconciliation.
 */
export class LayerOrderEntry {
	readonly token: symbol;
	readonly anchor: HTMLElement;
	#order = $state<number | undefined>(undefined);
	#assigned: number | undefined = undefined;

	constructor(token: symbol, anchor: HTMLElement) {
		this.token = token;
		this.anchor = anchor;
	}

	/** Reactive position index, or `undefined` before the anchor is connected/reconciled. */
	get order(): number | undefined {
		return this.#order;
	}

	/** Non-reactive current assignment plus equality guard; assigning from reconciliation never reads state. */
	setOrder(order: number | undefined): void {
		if (this.#assigned === order) return;
		this.#assigned = order;
		this.#order = order;
	}

	/** Non-reactive snapshot of the last assigned order (for anchor replacement). */
	assignedOrder(): number | undefined {
		return this.#assigned;
	}
}

const DOCUMENT_POSITION_PRECEDING = 2;
const DOCUMENT_POSITION_FOLLOWING = 4;

/**
 * Internal Scene-owned registry deriving layer draw order from the document position of one inert DOM anchor per
 * mounted `<Layer>`. It survives render-`Scene` rebuilds, observes child-list mutations under the Scene root with a
 * client-only `MutationObserver` (created on root attach) and coalesces reconciliation into a microtask. Each
 * registered anchor gets a reactive `order` index by sorting connected registered anchors with
 * `compareDocumentPosition`; entries outside the Scene root (for example anchors of a nested `<Scene>`) are ignored.
 * Registration/unregistration reconciles synchronously (provisional and final order available immediately) and also
 * schedules a coalesced pass. SSR never constructs observers or touches DOM globals here.
 */
export class LayerOrderRegistry {
	// Non-reactive internal bookkeeping; order changes are exposed only through each entry's `order` rune.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	#entries = new Map<symbol, LayerOrderEntry>();
	#root: HTMLElement | null = null;
	#observer: MutationObserver | null = null;
	#scheduled = false;
	#disposed = false;

	/** Attach the Scene root element to observe, reconciling synchronously; returns a cleanup detaching it. */
	attachRoot(root: HTMLElement): () => void {
		if (this.#disposed) return () => {};
		this.#root = root;
		this.#reconcileNow();
		if (typeof MutationObserver !== 'undefined') {
			this.#observer = new MutationObserver(() => {
				this.#schedule();
			});
			this.#observer.observe(root, { childList: true, subtree: true });
		}
		return () => {
			this.#observer?.disconnect();
			this.#observer = null;
			if (this.#root === root) this.#root = null;
		};
	}

	/** Register (or replace) an anchor under a stable per-component token and return its reactive entry. */
	register(token: symbol, anchor: HTMLElement): LayerOrderEntry {
		const existing = this.#entries.get(token);
		if (existing && existing.anchor === anchor) {
			this.#reconcileNow();
			this.#schedule();
			return existing;
		}
		const entry = new LayerOrderEntry(token, anchor);
		if (existing) entry.setOrder(existing.assignedOrder());
		this.#entries.set(token, entry);
		this.#reconcileNow();
		this.#schedule();
		return entry;
	}

	/** Unregister a token and immediately recompute remaining anchor positions. */
	unregister(token: symbol): void {
		if (!this.#entries.delete(token)) return;
		this.#reconcileNow();
		this.#schedule();
	}

	/** Stop observing and drop all entries/state (Scene unmount). */
	dispose(): void {
		this.#disposed = true;
		this.#observer?.disconnect();
		this.#observer = null;
		this.#entries.clear();
		this.#root = null;
	}

	#schedule(): void {
		if (this.#scheduled || this.#disposed) return;
		this.#scheduled = true;
		queueMicrotask(() => {
			this.#scheduled = false;
			if (this.#disposed) return;
			this.#reconcileNow();
		});
	}

	#reconcileNow(): void {
		const root = this.#root;
		const connected: LayerOrderEntry[] = [];
		for (const entry of this.#entries.values()) {
			const anchor = entry.anchor;
			if (!anchor.isConnected) continue;
			if (root && !root.contains(anchor)) continue;
			connected.push(entry);
		}
		connected.sort((a, b) => {
			if (a.anchor === b.anchor) return 0;
			const position = a.anchor.compareDocumentPosition(b.anchor);
			if (position & DOCUMENT_POSITION_FOLLOWING) return -1;
			if (position & DOCUMENT_POSITION_PRECEDING) return 1;
			return 0;
		});
		for (let index = 0; index < connected.length; index += 1) {
			connected[index]?.setOrder(index);
		}
	}
}

const kymoLayerOrderContext = createContext<LayerOrderRegistry>();

/** Provide the Scene-owned layer-order registry to descendants (called by `<Scene>` during initialisation). */
export function provideLayerOrderRegistry(registry: LayerOrderRegistry): LayerOrderRegistry {
	return kymoLayerOrderContext[1](registry);
}

/** Read the nearest Scene-owned layer-order registry, or `null` when no `<Scene>` provided one (manual contexts). */
export function getLayerOrderRegistryOrNull(): LayerOrderRegistry | null {
	return kymoLayerOrderContext[2]() ? kymoLayerOrderContext[0]() : null;
}
