import { normalizeSignalCurve } from '../core/signal-curve.js';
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
/** Snapshot of one signal entry including its input/output pairs and normalised curve copy. */
function snapshotSignalEntry(entry) {
    const copy = { ...entry };
    if (Array.isArray(entry.input))
        copy.input = [entry.input[0], entry.input[1]];
    if (Array.isArray(entry.output))
        copy.output = [entry.output[0], entry.output[1]];
    if (entry.curve !== undefined)
        copy.curve = normalizeSignalCurve(entry.curve);
    return copy;
}
/**
 * Build the concrete `signals` array for a `<Reaction>` from its optional `signals` prop and registered child
 * `<Signal>` entries: prop entries come first in array order, followed by child entries in registration order.
 * Returns a fresh array of cloned entries (including copied `input`/`output` bounds pairs and a normalised deep copy
 * of `curve`) so the result is an immutable registration snapshot independent of in-place mutation of the inputs.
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
