// Pure shape primitive helpers shared by the shape layer and unit tests.

/**
 * Clamp a rectangle corner radius to `0..half of the shorter side` using finite CSS-pixel dimensions. Non-finite
 * radius becomes `0`, negative radius clamps to `0`, and non-finite/non-positive dimensions fall back to `1`.
 */
export function clampShapeCornerRadius(radius: number, width: number, height: number): number {
	const value = Number.isFinite(radius) ? Math.max(0, radius) : 0;
	const w = Number.isFinite(width) ? Math.max(1, width) : 1;
	const h = Number.isFinite(height) ? Math.max(1, height) : 1;
	return Math.min(value, Math.min(w, h) * 0.5);
}
