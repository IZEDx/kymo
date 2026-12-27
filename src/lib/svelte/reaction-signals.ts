import type { ReactionSignal } from '../core/reactions.js';

/**
 * Order-preserving registry of child `<Signal>` entries for one `<Reaction>` component. Tokens are stable per child
 * instance; registering an existing token replaces its entry in place (preserving registration order), and
 * unregistering removes it. Pure data structure without Svelte reactivity so it can be unit-tested directly; the
 * `<Reaction>` component mirrors changes into reactive state.
 */
export type ReactionSignalRegistry = {
	/**
	 * Register `entry` under `token`, or replace the existing entry for that token in place without changing its
	 * registration position. Returns true when the registry changed.
	 */
	register(token: symbol, entry: ReactionSignal): boolean;
	/**
	 * Remove the entry registered under `token`. Returns true when an entry existed and was removed.
	 */
	unregister(token: symbol): boolean;
	/**
	 * Snapshot of the registered entries in insertion/registration order. Returns a fresh array so callers can
	 * iterate or combine it without affecting the registry; entries themselves are owned by the caller.
	 */
	entries(): ReactionSignal[];
	/** Remove every registered entry (used when the owning reaction is disposed). */
	clear(): void;
};

/**
 * Create an empty order-preserving child signal registry. Entries are keyed by a stable symbol token; updating an
 * existing token keeps its original position in `entries()`, matching the `<Reaction>` child registration-order
 * contract. The registry does not clone entries itself; `<Reaction>` snapshots entries when building a reaction.
 */
export function createReactionSignalRegistry(): ReactionSignalRegistry {
	const records = new Map<symbol, ReactionSignal>();
	return {
		register(token, entry) {
			records.set(token, entry);
			return true;
		},
		unregister(token) {
			return records.delete(token);
		},
		entries() {
			return Array.from(records.values());
		},
		clear() {
			records.clear();
		}
	};
}

/** Shallow snapshot of one signal entry including its array/tuple and threshold object fields. */
function snapshotSignalEntry(entry: ReactionSignal): ReactionSignal {
	const copy: ReactionSignal = { ...entry };
	if (Array.isArray(entry.range)) copy.range = [entry.range[0], entry.range[1]];
	if (Array.isArray(entry.to)) copy.to = [entry.to[0], entry.to[1]];
	if (Array.isArray(entry.curve)) copy.curve = [...entry.curve] as ReactionSignal['curve'];
	if (typeof entry.threshold === 'object' && entry.threshold !== null) {
		copy.threshold = { ...entry.threshold };
	}
	return copy;
}

/**
 * Build the concrete `signals` array for a `<Reaction>` from its optional `signals` prop and registered child
 * `<Signal>` entries: prop entries come first in array order, followed by child entries in registration order.
 * Returns a fresh array of shallow-cloned entries (including copied `range`/`to`/`curve` tuples and threshold
 * objects) so the result is an immutable registration snapshot independent of in-place mutation of the inputs.
 * Neither input array is mutated; omitted/undefined `propSignals` contributes no entries.
 */
export function combineReactionSignals(
	propSignals: readonly ReactionSignal[] | undefined,
	childSignals: readonly ReactionSignal[]
): ReactionSignal[] {
	const combined: ReactionSignal[] = [];
	for (const entry of propSignals ?? []) combined.push(snapshotSignalEntry(entry));
	for (const entry of childSignals) combined.push(snapshotSignalEntry(entry));
	return combined;
}
