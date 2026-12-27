import * as THREE from 'three';
/** Cast the core layer context's opaque `canvas` handle to the browser canvas type used by built-in layers. */
export function asCanvas(context) {
    return context.canvas;
}
/** Cast the core layer context's opaque `renderer` handle to the scene's three.js `WebGLRenderer`. */
export function asRenderer(context) {
    return context.renderer;
}
/**
 * Build a unit (1×1) `PlaneGeometry` mesh with `frustumCulled = false` and the given material. The scene rig
 * positions/scales the layer object to the layer box; callers own and must dispose both geometry and material.
 */
export function quadMesh(material) {
    const geometry = new THREE.PlaneGeometry(1, 1);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    return mesh;
}
/**
 * Create a {@link GridCanvas} with material `opacity` (default `0.8`). Creates a DOM canvas, 2D context, sRGB
 * `CanvasTexture` (linear filtering, no mipmaps), transparent unlit material (`depthTest`/`depthWrite` off,
 * `toneMapped` off) and a unit plane with `localOrder = 1` so it draws above localOrder 0 in its layer rig.
 */
export function createGridCanvas(opacity = 0.8) {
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
        redraw(width, height, draw) {
            const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
            const pixelWidth = Math.max(2, Math.round(width * dpr));
            const pixelHeight = Math.max(2, Math.round(height * dpr));
            if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
                canvas.width = pixelWidth;
                canvas.height = pixelHeight;
            }
            if (!context)
                return;
            context.setTransform(1, 0, 0, 1, 0, 0);
            context.clearRect(0, 0, canvas.width, canvas.height);
            context.setTransform(dpr, 0, 0, dpr, 0, 0);
            draw(context, width, height);
            texture.needsUpdate = true;
        },
        dispose() {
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
export function canvasKey(width, height, extra = '') {
    return `${Math.round(width)}x${Math.round(height)}|${String(extra)}`;
}
