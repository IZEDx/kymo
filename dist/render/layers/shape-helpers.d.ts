/**
 * Clamp a rectangle corner radius to `0..half of the shorter side` using finite CSS-pixel dimensions. Non-finite
 * radius becomes `0`, negative radius clamps to `0`, and non-finite/non-positive dimensions fall back to `1`.
 */
export declare function clampShapeCornerRadius(radius: number, width: number, height: number): number;
