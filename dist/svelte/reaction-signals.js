/**
 * Create an empty order-preserving child signal registry. Entries are keyed by a stable symbol token; updating an
 * existing token keeps its original position in `entries()`, matching the `<Reaction>` child registration-order
 * contract. The registry does not clone entries itself; `<Reaction>` snapshots entries when building a reaction.
 */
export function createReactionSignalRegistry() {
    const records = new Map();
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
function snapshotSignalEntry(entry) {
    const copy = { ...entry };
    if (Array.isArray(entry.range))
        copy.range = [entry.range[0], entry.range[1]];
    if (Array.isArray(entry.to))
        copy.to = [entry.to[0], entry.to[1]];
    if (Array.isArray(entry.curve))
        copy.curve = [...entry.curve];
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
export function combineReactionSignals(propSignals, childSignals) {
    const combined = [];
    for (const entry of propSignals ?? [])
        combined.push(snapshotSignalEntry(entry));
    for (const entry of childSignals)
        combined.push(snapshotSignalEntry(entry));
    return combined;
}
