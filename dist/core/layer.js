// Layer and scene contracts shared by the core and render modules. Core stays free of three.js and DOM types;
// a layer implementation returns an opaque object that the renderer mounts in its transform rig.
import { normalizeView, viewKey } from './bands.js';
/** Identity helper that preserves inference of a layer definition's param, paint, view and resolved-paint types. */
export function defineLayer(definition) {
    return definition;
}
function isPlainRecord(value) {
    if (typeof value !== 'object' || value === null || Array.isArray(value))
        return false;
    if (ArrayBuffer.isView(value))
        return false;
    const proto = Reflect.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
}
function cloneValue(value) {
    if (Array.isArray(value)) {
        const items = value;
        return items.map((item) => cloneValue(item));
    }
    if (ArrayBuffer.isView(value))
        return value;
    if (!isPlainRecord(value))
        return value;
    const out = {};
    for (const [key, item] of Object.entries(value))
        out[key] = cloneValue(item);
    return out;
}
function mergePlain(base, override) {
    if (isPlainRecord(base) && isPlainRecord(override)) {
        const out = {};
        const keys = new Set([...Object.keys(base), ...Object.keys(override)]);
        for (const key of keys) {
            const hasOverride = Object.prototype.hasOwnProperty.call(override, key);
            const hasBase = Object.prototype.hasOwnProperty.call(base, key);
            if (hasOverride)
                out[key] = hasBase
                    ? mergePlain(base[key], override[key])
                    : cloneValue(override[key]);
            else if (hasBase)
                out[key] = cloneValue(base[key]);
        }
        return out;
    }
    return cloneValue(override);
}
function validatedInput(input, validate) {
    const raw = isPlainRecord(input) ? input : {};
    let validated = { ...raw };
    if (validate) {
        try {
            const result = validate(raw);
            if (isPlainRecord(result))
                validated = { ...validated, ...result };
        }
        catch {
            validated = { ...raw };
        }
    }
    return validated;
}
/**
 * Resolve layer params: run the optional validator on plain-object input, then deep-merge the validated values over
 * layer defaults without mutating defaults. Arrays and plain objects are cloned; typed arrays and other non-plain
 * values keep their identity. Validator output is overlaid on the raw input, so unknown raw keys survive into the
 * resolved params; a throwing validator falls back to merging the raw input over defaults.
 */
export function resolveLayerParams(definition, input) {
    const validated = validatedInput(input, definition.validate);
    return mergePlain(definition.defaults, validated);
}
/**
 * Resolve layer-owned paint: return `{}` when no schema exists; otherwise validate plain-object input, deep-merge it
 * over paint defaults without mutating defaults, and run the optional `resolve` into `ResolvedPaint` (for example
 * `resolveColor` ramps). Unknown raw input keys survive the validated merge, and a throwing validator falls back to
 * merging the raw input over defaults. Defaults are shared by reference until cloned per frame by the scene.
 */
export function resolveLayerPaint(schema, input) {
    if (!schema)
        return {};
    const validated = validatedInput(input, schema.validate);
    const merged = mergePlain(schema.defaults, validated);
    return schema.resolve ? schema.resolve(merged) : merged;
}
/**
 * Resolve layer-owned view: return `{}` without a schema; otherwise validate plain-object input and deep-merge it over
 * view defaults without mutating defaults. Unknown raw input keys survive the validated merge, and a throwing
 * validator falls back to merging the raw input over defaults.
 */
export function resolveLayerView(schema, input) {
    if (!schema)
        return {};
    const validated = validatedInput(input, schema.validate);
    return mergePlain(schema.defaults, validated);
}
/**
 * Deep-copy a resolved config object for per-frame reaction overrides: plain objects and arrays are cloned
 * recursively, while typed arrays (such as color LUTs) and other non-plain values stay shared by reference until
 * rebuilt (for example by `refreshResolvedColors`). Prevents path reactions mutating the layer's base config.
 */
export function cloneLayerConfig(value) {
    return cloneValue(value);
}
/** Create an empty spectrum-view binding (`view: null`, `key: ''`) for a new layer. */
export function createSpectrumViewBinding() {
    return { view: null, key: '' };
}
/**
 * Resolve a layer's `data.spectrum` request from its resolved `view` into a normalized spectral view, or return
 * `null` when the layer declares no spectrum request or the mapper throws. Does not allocate an analyzer view.
 */
export function resolveSpectrumSpec(data, view) {
    if (!data?.spectrum)
        return null;
    try {
        return normalizeView(data.spectrum(view));
    }
    catch {
        return null;
    }
}
/**
 * Keep a layer's analyzer spectrum view in sync with its layer-owned view. Layers without a spectrum data request
 * release any bound view and allocate nothing; spectral layers reuse the cached view while the normalized
 * `viewKey` is unchanged, release the old view and acquire a new one on change, and treat a throwing mapper as no
 * request.
 */
export function syncSpectrumView(binding, analyzer, data, view) {
    const spec = resolveSpectrumSpec(data, view);
    if (!spec) {
        if (binding.view)
            analyzer.releaseView(binding.view);
        binding.view = null;
        binding.key = '';
        return;
    }
    const key = viewKey(spec);
    if (binding.view && binding.key === key)
        return;
    if (binding.view)
        analyzer.releaseView(binding.view);
    binding.view = analyzer.view(spec);
    binding.key = key;
}
/**
 * Explicit registry mapping layer type keys to `LayerDefinition`s. Injected into a `Scene` (`createDefaultRegistry()`
 * registers the built-in types); no layer definitions are registered implicitly.
 */
export class LayerRegistry {
    #definitions = new Map();
    /**
     * Register a layer definition under its `type`. Throws when `type` is empty, `create` is not a function, or the
     * type is already registered. Returns `this` for chaining.
     */
    register(definition) {
        if (!definition || typeof definition.type !== 'string' || definition.type.length === 0) {
            throw new Error('Layer definition needs a non-empty type');
        }
        if (typeof definition.create !== 'function') {
            throw new Error(`Layer ${definition.type} needs a create function`);
        }
        if (this.#definitions.has(definition.type)) {
            throw new Error(`Layer type "${definition.type}" is already registered`);
        }
        this.#definitions.set(definition.type, definition);
        return this;
    }
    /** Look up a registered layer definition by type, or `undefined` when unknown (generics are erased to `Record<string, unknown>`). */
    get(type) {
        return this.#definitions.get(type);
    }
    /** Return true when a definition is registered for `type`. */
    has(type) {
        return this.#definitions.has(type);
    }
    /** Return all registered type keys in registration order. */
    types() {
        return [...this.#definitions.keys()];
    }
    /** Return all registered layer definitions in registration order (generics erased to `Record<string, unknown>`). */
    list() {
        return [...this.#definitions.values()];
    }
}
