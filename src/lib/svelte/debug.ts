// Pure debug-panel option normalization and row formatting shared by <Scene>, its debug panel and tests.

import type { SceneStats } from '../render/scene.js';

/** Corner positions supported by the `<Scene debug>` panel. */
export const DEBUG_CORNERS = ['topLeft', 'topRight', 'bottomLeft', 'bottomRight'] as const;

/** Panel corner union from `DEBUG_CORNERS`; default `'topRight'`. */
export type DebugCorner = (typeof DEBUG_CORNERS)[number];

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
] as const;

/** One toggleable debug metric row key. */
export type DebugRowKey = (typeof DEBUG_ROW_KEYS)[number];

/** Per-metric boolean toggle map: `true` shows a row, `false` hides it; omitted entries use defaults. */
export type DebugRows = Record<DebugRowKey, boolean>;

/** Human-readable labels for every debug row key. */
export const DEBUG_ROW_LABELS: Record<DebugRowKey, string> = {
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
export const DEFAULT_DEBUG_CORNER: DebugCorner = 'topRight';

/** Human-readable corner labels used for accessible button names. */
export const DEBUG_CORNER_LABELS: Record<DebugCorner, string> = {
	topLeft: 'Top left',
	topRight: 'Top right',
	bottomLeft: 'Bottom left',
	bottomRight: 'Bottom right'
};

/** Debug panel polling interval in milliseconds (4 Hz); the panel reads `Scene.getStats()` on this timer. */
export const DEBUG_REFRESH_MS = 250;

/** localStorage key persisting the debug panel's 3D layers toggle (`'true'`/`'false'`; first open is off). */
export const DEBUG_LAYERS_3D_STORAGE_KEY = 'kymo.debug.layers3d';

let memoryLayers3D = false;

/**
 * Read the persisted debug 3D layers preference. Missing/invalid stored values default to `false` (first open is
 * flat). Storage access is defensive: no `localStorage` (SSR/Node), a throwing getter/`getItem` or a blocked storage
 * falls back to an in-memory value written by {@link writeDebugLayers3D}; never throws.
 */
export function readDebugLayers3D(): boolean {
	try {
		const storage = globalThis.localStorage;
		if (storage) {
			const raw = storage.getItem(DEBUG_LAYERS_3D_STORAGE_KEY);
			const value = raw === 'true' || raw === '1';
			if (raw === 'true' || raw === '1' || raw === 'false' || raw === '0') {
				memoryLayers3D = value;
				return value;
			}
			memoryLayers3D = false;
			return false;
		}
	} catch {
		// Fall through to the in-memory fallback.
	}
	return memoryLayers3D;
}

/**
 * Persist the debug 3D layers preference under {@link DEBUG_LAYERS_3D_STORAGE_KEY} as `'true'`/`'false'`. Always
 * updates the in-memory fallback first; missing or throwing `localStorage` is ignored so toggling never crashes (the
 * preference persists for the session via {@link readDebugLayers3D}).
 */
export function writeDebugLayers3D(enabled: boolean): void {
	const value = Boolean(enabled);
	memoryLayers3D = value;
	try {
		const storage = globalThis.localStorage;
		if (storage) storage.setItem(DEBUG_LAYERS_3D_STORAGE_KEY, value ? 'true' : 'false');
	} catch {
		// The in-memory fallback above already recorded the value.
	}
}

/** Default row visibility: every metric row (`fps`, `frameMs`, `renderer`, `layerCount`, `drawCalls`, `triangles`, `textures`, `geometries`, `resolution`, `dpr`, `frames`) is shown. */
export const DEFAULT_DEBUG_ROWS: DebugRows = {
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
 * Options for the `<Scene debug>` panel. `debug={true}` is equivalent to `{}` (default options). `corner` and
 * `collapsed` seed initial panel state on mount: runtime corner/collapse clicks live in panel state and are
 * preserved across reactive `rows`/`style`/`class` option changes while the panel stays mounted (later changes to
 * `corner`/`collapsed` props do not reset that state). Setting `debug={false}`/omitting unmounts the panel; enabling
 * it again remounts from the current props. `rows`/`style`/`class` stay reactive while mounted. `layers3D`
 * (default `true`) controls whether the expanded header renders the persisted 3D layers toggle button: when true
 * the button toggles 3D for the scene and is tied to the open debug panel (effective 3D = button on and panel open,
 * first open flat, persisted under `DEBUG_LAYERS_3D_STORAGE_KEY`); when false the button is absent and `<Scene>`'s
 * own `view3d` enabled state drives 3D independently of the panel. The SVG outline overlay stays visible in 3D.
 */
export type DebugOptions = {
	/** Corner of the scene wrapper the panel sits in; default `'topRight'`. Invalid values fall back to `'topRight'`. */
	corner?: DebugCorner;
	/** Whether the panel starts collapsed as a compact ghost strip (Debug title + caret only); default `false` (expanded). */
	collapsed?: boolean;
	/**
	 * Whether the expanded debug header shows the `.kymo-debug-layers` 3D toggle button; default `true`.
	 * Non-boolean/omitted values resolve to `true`; explicit `false` hides the button and leaves `<Scene view3d>`
	 * enabled state under manual consumer control (no debug/storage coupling).
	 */
	layers3D?: boolean;
	/** Per-row visibility overrides; omitted keys stay visible and explicit `false` hides that row. */
	rows?: Partial<DebugRows>;
	/**
	 * Reactive inline CSS style passthrough applied to the panel root (`.kymo-debug-panel`), intended for custom
	 * properties such as `--kymo-debug-offset-x` / `--kymo-debug-offset-y` (CSS lengths, default `0px`),
	 * `--kymo-debug-inset`, `--kymo-debug-bg` (default `rgba(8, 10, 20, 0.32)`), or
	 * `--kymo-debug-backdrop-filter` (default `blur(12px) saturate(140%)`). `style` never
	 * replaces corner positioning: offsets are added inward per corner (top corners
	 * move down, bottom corners move up; left corners move right, right corners move left) and are preserved when the
	 * corner changes at runtime.
	 */
	style?: string;
	/** Extra CSS class(es) appended to the panel root `.kymo-debug-panel` for consumer CSS targeting. */
	class?: string;
};

/** Normalized debug panel options with defaults and validated rows/fields. */
export type NormalizedDebugOptions = {
	/** Validated corner (`'topRight'` fallback). */
	corner: DebugCorner;
	/** Initial collapsed flag (boolean `true` only; anything else is expanded). */
	collapsed: boolean;
	/** Whether the expanded header shows the 3D layers toggle button (boolean `false` hides it; otherwise `true`). */
	layers3D: boolean;
	/** Complete row map merged over `DEFAULT_DEBUG_ROWS`; unknown/non-boolean entries are ignored. */
	rows: DebugRows;
	/** Inline style passthrough string (default `''`). */
	style: string;
	/** Extra class passthrough string (default `''`). */
	class: string;
};

/**
 * Normalize the `debug` prop: `false`/`null`/`undefined` returns `null` (no panel, no polling), `true` returns
 * default options, and an object merges over defaults with tolerant fallbacks (invalid corner -> `'topRight'`,
 * non-boolean collapsed -> `false`, non-boolean `layers3D` -> `true`, row toggles filtered to known boolean keys,
 * non-string style/class -> `''`).
 */
export function normalizeDebugOptions(
	input: boolean | DebugOptions | null | undefined
): NormalizedDebugOptions | null {
	if (input === false || input === null || input === undefined) return null;
	const options: DebugOptions = input === true || typeof input !== 'object' ? {} : input;
	const corner = DEBUG_CORNERS.includes(options.corner as DebugCorner)
		? (options.corner as DebugCorner)
		: DEFAULT_DEBUG_CORNER;
	const rows: DebugRows = { ...DEFAULT_DEBUG_ROWS };
	if (options.rows && typeof options.rows === 'object') {
		for (const key of DEBUG_ROW_KEYS) {
			const value = (options.rows as Record<string, unknown>)[key];
			if (typeof value === 'boolean') rows[key] = value;
		}
	}
	return {
		corner,
		collapsed: options.collapsed === true,
		layers3D: options.layers3D === false ? false : true,
		rows,
		style: typeof options.style === 'string' ? options.style : '',
		class: typeof options.class === 'string' ? options.class : ''
	};
}

/** Stable placeholder shown for a row when no engine data is available. */
export const DEBUG_PLACEHOLDER = '—';

function finite(value: unknown): value is number {
	return typeof value === 'number' && Number.isFinite(value);
}

/**
 * Format one debug row's value from a {@link SceneStats} snapshot. FPS is the engine's draw-time-smoothed value
 * (`frameStats.fps = 1000 / drawMs`, not rAF-measured); frame time is smoothed draw milliseconds; dimensions are CSS
 * pixels; counts are rounded integers; renderer is the WebGL renderer string. Missing/non-finite data yields
 * `DEBUG_PLACEHOLDER` (`'—'`) so rows keep a stable layout.
 */
export function formatDebugValue(key: DebugRowKey, stats: SceneStats | null | undefined): string {
	if (!stats) return DEBUG_PLACEHOLDER;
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
