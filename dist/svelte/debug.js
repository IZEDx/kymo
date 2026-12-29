// Pure debug-panel option normalization and row formatting shared by <Scene>, its debug panel and tests.
/** Corner positions supported by the `<Scene debug>` panel. */
export const DEBUG_CORNERS = ['topLeft', 'topRight', 'bottomLeft', 'bottomRight'];
/** Ordered metric row keys shown by the debug panel. */
export const DEBUG_ROW_KEYS = [
    'fps',
    'frameMs',
    'renderer',
    'layerCount',
    'drawCalls',
    'triangles',
    'textures',
    'geometries',
    'resolution',
    'dpr',
    'frames'
];
/** Human-readable labels for every debug row key. */
export const DEBUG_ROW_LABELS = {
    fps: 'FPS',
    frameMs: 'Frame',
    renderer: 'Renderer',
    layerCount: 'Layers',
    drawCalls: 'Draws',
    triangles: 'Triangles',
    textures: 'Textures',
    geometries: 'Geometries',
    resolution: 'Resolution',
    dpr: 'DPR',
    frames: 'Frames'
};
/** Default debug corner (`'topRight'`). */
export const DEFAULT_DEBUG_CORNER = 'topRight';
/** Human-readable corner labels used for accessible button names. */
export const DEBUG_CORNER_LABELS = {
    topLeft: 'Top left',
    topRight: 'Top right',
    bottomLeft: 'Bottom left',
    bottomRight: 'Bottom right'
};
/** Debug panel polling interval in milliseconds (4 Hz); the panel reads `Scene.getStats()` on this timer. */
export const DEBUG_REFRESH_MS = 250;
/** Default row visibility: every metric row (`fps`, `frameMs`, `renderer`, `layerCount`, `drawCalls`, `triangles`, `textures`, `geometries`, `resolution`, `dpr`, `frames`) is shown. */
export const DEFAULT_DEBUG_ROWS = {
    fps: true,
    frameMs: true,
    renderer: true,
    layerCount: true,
    drawCalls: true,
    triangles: true,
    textures: true,
    geometries: true,
    resolution: true,
    dpr: true,
    frames: true
};
/**
 * Normalize the `debug` prop: `false`/`null`/`undefined` returns `null` (no panel, no polling), `true` returns
 * default options, and an object merges over defaults with tolerant fallbacks (invalid corner -> `'topRight'`,
 * non-boolean collapsed -> `false`, row toggles filtered to known boolean keys, non-string style/class -> `''`).
 */
export function normalizeDebugOptions(input) {
    if (input === false || input === null || input === undefined)
        return null;
    const options = input === true || typeof input !== 'object' ? {} : input;
    const corner = DEBUG_CORNERS.includes(options.corner)
        ? options.corner
        : DEFAULT_DEBUG_CORNER;
    const rows = { ...DEFAULT_DEBUG_ROWS };
    if (options.rows && typeof options.rows === 'object') {
        for (const key of DEBUG_ROW_KEYS) {
            const value = options.rows[key];
            if (typeof value === 'boolean')
                rows[key] = value;
        }
    }
    return {
        corner,
        collapsed: options.collapsed === true,
        rows,
        style: typeof options.style === 'string' ? options.style : '',
        class: typeof options.class === 'string' ? options.class : ''
    };
}
/** Stable placeholder shown for a row when no engine data is available. */
export const DEBUG_PLACEHOLDER = '—';
function finite(value) {
    return typeof value === 'number' && Number.isFinite(value);
}
/**
 * Format one debug row's value from a {@link SceneStats} snapshot. FPS is the engine's draw-time-smoothed value
 * (`frameStats.fps = 1000 / drawMs`, not rAF-measured); frame time is smoothed draw milliseconds; dimensions are CSS
 * pixels; counts are rounded integers; renderer is the WebGL renderer string. Missing/non-finite data yields
 * `DEBUG_PLACEHOLDER` (`'—'`) so rows keep a stable layout.
 */
export function formatDebugValue(key, stats) {
    if (!stats)
        return DEBUG_PLACEHOLDER;
    switch (key) {
        case 'fps':
            return finite(stats.fps) ? stats.fps.toFixed(1) : DEBUG_PLACEHOLDER;
        case 'frameMs':
            return finite(stats.drawMs) ? `${stats.drawMs.toFixed(2)} ms` : DEBUG_PLACEHOLDER;
        case 'renderer':
            return typeof stats.renderer === 'string' && stats.renderer.trim().length > 0
                ? stats.renderer.trim()
                : DEBUG_PLACEHOLDER;
        case 'layerCount':
            return finite(stats.layerCount)
                ? String(Math.round(stats.layerCount))
                : DEBUG_PLACEHOLDER;
        case 'drawCalls':
            return finite(stats.drawCalls)
                ? String(Math.round(stats.drawCalls))
                : DEBUG_PLACEHOLDER;
        case 'triangles':
            return finite(stats.triangles)
                ? String(Math.round(stats.triangles))
                : DEBUG_PLACEHOLDER;
        case 'textures':
            return finite(stats.textures) ? String(Math.round(stats.textures)) : DEBUG_PLACEHOLDER;
        case 'geometries':
            return finite(stats.geometries)
                ? String(Math.round(stats.geometries))
                : DEBUG_PLACEHOLDER;
        case 'resolution':
            return finite(stats.width) && finite(stats.height)
                ? `${Math.round(stats.width)}×${Math.round(stats.height)}`
                : DEBUG_PLACEHOLDER;
        case 'dpr':
            return finite(stats.pixelRatio)
                ? `${Number(stats.pixelRatio.toFixed(2))}×`
                : DEBUG_PLACEHOLDER;
        case 'frames':
            return finite(stats.frames) ? String(Math.round(stats.frames)) : DEBUG_PLACEHOLDER;
        default:
            return DEBUG_PLACEHOLDER;
    }
}
