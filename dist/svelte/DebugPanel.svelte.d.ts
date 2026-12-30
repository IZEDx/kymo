import type { Scene } from '../render/scene.js';
import { type NormalizedDebugOptions } from './debug.js';
type $$ComponentProps = {
    /** Live render scene supplying stats snapshots, or `null` before the scene exists/after disposal. */
    scene: Scene | null;
    /** Normalized debug options (defaults applied); `style`/`class` pass through to the panel root. */
    options: NormalizedDebugOptions;
    /** Called with the effective 3D layers state whenever the scene toggle changes (for hiding the outline overlay). */
    ondebug3dchange?: (active: boolean) => void;
};
declare const DebugPanel: import("svelte").Component<$$ComponentProps, {}, "">;
type DebugPanel = ReturnType<typeof DebugPanel>;
export default DebugPanel;
