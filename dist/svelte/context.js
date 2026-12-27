import { createContext } from 'svelte';
const kymoSceneContext = createContext();
const kymoLayerContext = createContext();
const kymoReactionContext = createContext();
/**
 * Read the nearest `<Scene>` context value. Must be called during component initialisation, like Svelte's
 * `getContext`; throws when no ancestor `<Scene>` has provided the context. The returned getters stay reactive.
 */
export const getKymoSceneContext = kymoSceneContext[0];
/**
 * Provide the scene context for the current component and its descendants. Called by `<Scene>` during component
 * initialisation; returns the context value passed in.
 */
export const setKymoSceneContext = kymoSceneContext[1];
/**
 * Check whether an ancestor `<Scene>` has provided the scene context. Must be called during component
 * initialisation.
 */
export const hasKymoSceneContext = kymoSceneContext[2];
/**
 * Read the nearest `<Layer>` context value. Must be called during component initialisation; throws when no
 * ancestor `<Layer>` has provided the context. The `handle` getter stays reactive as the layer registers,
 * rebuilds or disposes.
 */
export const getKymoLayerContext = kymoLayerContext[0];
/**
 * Provide the layer context for the current component and its descendants. Called by `<Layer>` during component
 * initialisation; returns the context value passed in.
 */
export const setKymoLayerContext = kymoLayerContext[1];
/**
 * Check whether an ancestor `<Layer>` has provided the layer context. Must be called during component
 * initialisation.
 */
export const hasKymoLayerContext = kymoLayerContext[2];
/**
 * Return the nearest `<Scene>` context value. `scene` and `analyzer` are reactive getters, so reading them in a
 * template, `$derived` or `$effect` tracks scene recreation and analyzer changes. Must be called during component
 * initialisation; throws when there is no ancestor `<Scene>`.
 */
export function useKymoScene() {
    return getKymoSceneContext();
}
/**
 * Read the nearest `<Reaction>` context value. Must be called during component initialisation; throws when no
 * ancestor `<Reaction>` has provided the context. `<Signal>` uses this hook and wraps missing context with a clear
 * `<Signal> must be used inside <Reaction>` error.
 */
export const getKymoReactionContext = kymoReactionContext[0];
/**
 * Provide the reaction-signal context for the current component and its descendants. Called by `<Reaction>` during
 * component initialisation; returns the context value passed in. Descendant `<Signal>` components register their
 * entries through this value and the nearest ancestor wins.
 */
export const setKymoReactionContext = kymoReactionContext[1];
/**
 * Check whether an ancestor `<Reaction>` has provided the reaction-signal context. Must be called during component
 * initialisation.
 */
export const hasKymoReactionContext = kymoReactionContext[2];
/**
 * Return the nearest `<Reaction>` context value. Used by `<Signal>` to register its entry with the parent reaction.
 * Must be called during component initialisation; throws a clear `<Signal> must be used inside <Reaction>` error
 * when there is no ancestor `<Reaction>`. The returned `signals` getter stays reactive and registration is a no-op
 * after the parent reaction is disposed.
 */
export function useKymoReactionContext() {
    if (!hasKymoReactionContext()) {
        throw new Error('<Signal> must be used inside <Reaction>.');
    }
    return getKymoReactionContext();
}
/**
 * Return the shared `Analyzer` from the nearest `<Scene>` context, reactively equivalent to
 * `useKymoScene().analyzer`. Must be called during component initialisation; throws when there is no ancestor
 * `<Scene>`.
 */
export function useKymoAnalyzer() {
    return getKymoSceneContext().analyzer;
}
/**
 * Return the nearest `<Layer>` context value. `handle` is reactive: it becomes non-null once the layer is
 * registered and returns to `null` before registration, while the scene is unavailable, after removal or while
 * the layer rebuilds. Must be called during component initialisation; throws when there is no ancestor `<Layer>`.
 */
export function useKymoLayer() {
    return getKymoLayerContext();
}
/**
 * Return the nearest `<Layer>` context value, or `null` when there is no ancestor `<Layer>` (unlike
 * `useKymoLayer`, which throws). Must be called during component initialisation. Used by `<Reaction>` so a
 * reaction can target either its parent layer or an explicit `layer` id.
 */
export function useKymoLayerOrNull() {
    return hasKymoLayerContext() ? getKymoLayerContext() : null;
}
