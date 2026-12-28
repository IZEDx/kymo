/**
 * Convert a raw analyzer `energy` signal value into the displayed 0..1 meter level. Non-finite signal values become
 * `0`, non-finite gain falls back to `1`, negative gain clamps to `0`, and the scaled result clamps to `0..1`.
 */
export declare function levelFromSignal(value: number, gain?: number): number;
/**
 * Exponential level follower: move `previous` toward `target` with time constant `tau` seconds over a frame delta
 * `dt` clamped to `0..0.25`. `tau <= 0` or non-finite returns `target` immediately; `dt <= 0` or non-finite keeps
 * `previous`; non-finite `previous`/`target` fall back to `0`.
 */
export declare function smoothLevelValue(previous: number, target: number, dt: number, tau: number): number;
