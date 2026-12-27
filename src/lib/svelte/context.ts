import { createContext } from 'svelte';
import type { Analyzer } from '../core/analyzer.js';
import type { LayerHandle } from '../core/layer.js';
import type { ReactionSignal } from '../core/reactions.js';
import type { Scene } from '../render/scene.js';

/**
 * Reactive context value provided by `<Scene>` to its descendants. Both fields are getters: reading them in a
 * reactive context tracks scene recreation and analyzer prop changes.
 */
export type KymoSceneContextValue = {
	/**
	 * Reactive current render `Scene` instance, or `null` before the canvas is mounted, during SSR or after
	 * disposal/while a rebuild replaces the instance.
	 */
	readonly scene: Scene | null;
	/**
	 * Reactive `Analyzer` passed to `<Scene>`; shared by every layer and reaction in the scene, and updated
	 * when the `analyzer` prop changes.
	 */
	readonly analyzer: Analyzer;
};

/**
 * Reactive context value provided by `<Layer>` (and built-in layer wrappers) to their descendants.
 */
export type KymoLayerContextValue = {
	/**
	 * Reactive handle for the nearest registered layer, or `null` before registration completes, while the
	 * scene is unavailable, after removal, or when the layer rebuilds.
	 */
	readonly handle: LayerHandle | null;
};

/**
 * Reactive context value provided by `<Reaction>` to descendant `<Signal>` components. It owns a registry of child
 * signal entries keyed by stable per-child tokens: `signals` is a reactive getter returning the entries in child
 * registration order, `registerSignal` adds a new entry or replaces the entry for an existing token in place (so
 * updates keep their registration position), and `unregisterSignal` removes a token. Registration is client-side
 * effect-driven and a no-op after the providing `<Reaction>` has been disposed; SSR emits nothing.
 */
export type KymoReactionContextValue = {
	/**
	 * Reactive child signal entries in mount/registration order. Reading this getter in a reactive context tracks
	 * child registration, entry updates and unregistration. The array is a fresh snapshot on each change; prop
	 * entries from `<Reaction signals>` are not included here.
	 */
	readonly signals: readonly ReactionSignal[];
	/**
	 * Register a child signal entry under a stable `token`, or replace the entry already registered for that token
	 * in place without changing its registration position. No-op after the owning `<Reaction>` is disposed.
	 */
	registerSignal(token: symbol, entry: ReactionSignal): void;
	/**
	 * Remove a child signal entry by token. Unknown tokens and unregistration after the owning `<Reaction>` has
	 * been disposed are harmless no-ops.
	 */
	unregisterSignal(token: symbol): void;
};

const kymoSceneContext = createContext<KymoSceneContextValue>();
const kymoLayerContext = createContext<KymoLayerContextValue>();
const kymoReactionContext = createContext<KymoReactionContextValue>();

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
export function useKymoScene(): KymoSceneContextValue {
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
export function useKymoReactionContext(): KymoReactionContextValue {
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
export function useKymoAnalyzer(): Analyzer {
	return getKymoSceneContext().analyzer;
}

/**
 * Return the nearest `<Layer>` context value. `handle` is reactive: it becomes non-null once the layer is
 * registered and returns to `null` before registration, while the scene is unavailable, after removal or while
 * the layer rebuilds. Must be called during component initialisation; throws when there is no ancestor `<Layer>`.
 */
export function useKymoLayer(): KymoLayerContextValue {
	return getKymoLayerContext();
}

/**
 * Return the nearest `<Layer>` context value, or `null` when there is no ancestor `<Layer>` (unlike
 * `useKymoLayer`, which throws). Must be called during component initialisation. Used by `<Reaction>` so a
 * reaction can target either its parent layer or an explicit `layer` id.
 */
export function useKymoLayerOrNull(): KymoLayerContextValue | null {
	return hasKymoLayerContext() ? getKymoLayerContext() : null;
}
