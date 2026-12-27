import * as THREE from 'three';
import type { LayerCreateContext } from '../../core/layer.js';
/** Cast the core layer context's opaque `canvas` handle to the browser canvas type used by built-in layers. */
export declare function asCanvas(context: LayerCreateContext): HTMLCanvasElement;
/** Cast the core layer context's opaque `renderer` handle to the scene's three.js `WebGLRenderer`. */
export declare function asRenderer(context: LayerCreateContext): THREE.WebGLRenderer;
/**
 * Build a unit (1×1) `PlaneGeometry` mesh with `frustumCulled = false` and the given material. The scene rig
 * positions/scales the layer object to the layer box; callers own and must dispose both geometry and material.
 */
export declare function quadMesh(material: THREE.ShaderMaterial): THREE.Mesh;
/**
 * Reusable cached Canvas2D overlay pair for 2D labels/grids: a unit quad mesh whose `CanvasTexture` is redrawn at
 * high DPI only when config/size keys change. Assumes a document/canvas 2D context is available and the caller
 * disposes it with the layer.
 */
export type GridCanvas = {
    /** Unit (1x1) plane mesh with a transparent `MeshBasicMaterial` (`localOrder = 1`) scaled by the layer rig. */
    mesh: THREE.Mesh;
    /** High-DPI `CanvasTexture` in sRGB, linear filtered without mipmaps, attached to `mesh`. */
    texture: THREE.CanvasTexture;
    /**
     * Resize the backing canvas to `width * dpr` by `height * dpr` (dpr clamped `1..2`, minimum 2 px) and invoke
     * `draw` with a context pre-scaled so drawing operates in CSS pixel units `(width, height)`. The canvas is cleared
     * first and the texture marked for upload. Does nothing when no 2D context exists.
     */
    redraw(width: number, height: number, draw: (context: CanvasRenderingContext2D, width: number, height: number) => void): void;
    /** Dispose the texture, material and plane geometry; the mesh must not be rendered afterwards. */
    dispose(): void;
};
/**
 * Create a {@link GridCanvas} with material `opacity` (default `0.8`). Creates a DOM canvas, 2D context, sRGB
 * `CanvasTexture` (linear filtering, no mipmaps), transparent unlit material (`depthTest`/`depthWrite` off,
 * `toneMapped` off) and a unit plane with `localOrder = 1` so it draws above localOrder 0 in its layer rig.
 */
export declare function createGridCanvas(opacity?: number): GridCanvas;
/**
 * Stable cache key for canvas/grid redraws combining rounded CSS dimensions and arbitrary extra key data:
 * `${round(width)}x${round(height)}|${String(extra)}`. Rounding prevents sub-pixel layout jitter from repainting.
 */
export declare function canvasKey(width: number, height: number, extra?: unknown): string;
