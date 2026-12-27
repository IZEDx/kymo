import * as THREE from 'three';
import type { LayerCreateContext } from '../../core/layer.js';

/** Cast the core layer context's opaque `canvas` handle to the browser canvas type used by built-in layers. */
export function asCanvas(context: LayerCreateContext): HTMLCanvasElement {
	return context.canvas as HTMLCanvasElement;
}

/** Cast the core layer context's opaque `renderer` handle to the scene's three.js `WebGLRenderer`. */
export function asRenderer(context: LayerCreateContext): THREE.WebGLRenderer {
	return context.renderer as THREE.WebGLRenderer;
}

/**
 * Build a unit (1×1) `PlaneGeometry` mesh with `frustumCulled = false` and the given material. The scene rig
 * positions/scales the layer object to the layer box; callers own and must dispose both geometry and material.
 */
export function quadMesh(material: THREE.ShaderMaterial): THREE.Mesh {
	const geometry = new THREE.PlaneGeometry(1, 1);
	const mesh = new THREE.Mesh(geometry, material);
	mesh.frustumCulled = false;
	return mesh;
}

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
	redraw(
		width: number,
		height: number,
		draw: (context: CanvasRenderingContext2D, width: number, height: number) => void
	): void;
	/** Dispose the texture, material and plane geometry; the mesh must not be rendered afterwards. */
	dispose(): void;
};

/**
 * Create a {@link GridCanvas} with material `opacity` (default `0.8`). Creates a DOM canvas, 2D context, sRGB
 * `CanvasTexture` (linear filtering, no mipmaps), transparent unlit material (`depthTest`/`depthWrite` off,
 * `toneMapped` off) and a unit plane with `localOrder = 1` so it draws above localOrder 0 in its layer rig.
 */
export function createGridCanvas(opacity = 0.8): GridCanvas {
	const canvas = document.createElement('canvas');
	const context = canvas.getContext('2d');
	const texture = new THREE.CanvasTexture(canvas);
	texture.minFilter = THREE.LinearFilter;
	texture.magFilter = THREE.LinearFilter;
	texture.generateMipmaps = false;
	texture.colorSpace = THREE.SRGBColorSpace;
	const material = new THREE.MeshBasicMaterial({
		map: texture,
		transparent: true,
		opacity,
		depthTest: false,
		depthWrite: false,
		toneMapped: false
	});
	const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
	mesh.frustumCulled = false;
	mesh.userData.localOrder = 1;

	return {
		mesh,
		texture,
		redraw(
			width: number,
			height: number,
			draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
		): void {
			const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
			const pixelWidth = Math.max(2, Math.round(width * dpr));
			const pixelHeight = Math.max(2, Math.round(height * dpr));
			if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
				canvas.width = pixelWidth;
				canvas.height = pixelHeight;
			}
			if (!context) return;
			context.setTransform(1, 0, 0, 1, 0, 0);
			context.clearRect(0, 0, canvas.width, canvas.height);
			context.setTransform(dpr, 0, 0, dpr, 0, 0);
			draw(context, width, height);
			texture.needsUpdate = true;
		},
		dispose(): void {
			texture.dispose();
			material.dispose();
			mesh.geometry.dispose();
		}
	};
}

/**
 * Stable cache key for canvas/grid redraws combining rounded CSS dimensions and arbitrary extra key data:
 * `${round(width)}x${round(height)}|${String(extra)}`. Rounding prevents sub-pixel layout jitter from repainting.
 */
export function canvasKey(width: number, height: number, extra: unknown = ''): string {
	return `${Math.round(width)}x${Math.round(height)}|${String(extra)}`;
}
