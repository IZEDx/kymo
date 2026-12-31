import type { Scene } from '../render/scene.js';
import { type NormalizedDebugOptions } from './debug.js';
type $$ComponentProps = {
    /** Live render scene supplying stats snapshots, or `null` before the scene exists/after disposal. */
    scene: Scene | null;
    /** Normalized debug options (defaults applied); `style`/`class` pass through to the panel root. */
    options: NormalizedDebugOptions;
    /** Current 3D button on/off state, mirrored by `<Scene>` (`aria-pressed`). */
    layers3D?: boolean;
    /** Called when the expanded header's 3D layers button is clicked; `<Scene>` toggles/persists 3D state. */
    onlayers3dtoggle?: () => void;
    /** Reports whether the panel is open (mounted and expanded) for the debug-coupled 3D mode. */
    onopenchange?: (open: boolean) => void;
};
declare const DebugPanel: import("svelte").Component<$$ComponentProps, {}, "">;
type DebugPanel = ReturnType<typeof DebugPanel>;
export default DebugPanel;
