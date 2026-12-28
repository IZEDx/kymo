// Pure level-meter helpers shared by the level layer and unit tests.

/**
 * Convert a raw analyzer `energy` signal value into the displayed 0..1 meter level. Non-finite signal values become
 * `0`, non-finite gain falls back to `1`, negative gain clamps to `0`, and the scaled result clamps to `0..1`.
 */
export function levelFromSignal(value: number, gain = 1): number {
	const signal = Number.isFinite(value) ? value : 0;
	const multiplier = Number.isFinite(gain) ? Math.max(0, gain) : 1;
	return Math.min(1, Math.max(0, signal * multiplier));
}

/**
 * Exponential level follower: move `previous` toward `target` with time constant `tau` seconds over a frame delta
 * `dt` clamped to `0..0.25`. `tau <= 0` or non-finite returns `target` immediately; `dt <= 0` or non-finite keeps
 * `previous`; non-finite `previous`/`target` fall back to `0`.
 */
export function smoothLevelValue(
	previous: number,
	target: number,
	dt: number,
	tau: number
): number {
	const next = Number.isFinite(target) ? target : 0;
	if (!(Number.isFinite(tau) && tau > 0)) return next;
	const before = Number.isFinite(previous) ? previous : 0;
	const step = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.25) : 0;
	if (step <= 0) return before;
	const factor = 1 - Math.exp(-step / tau);
	return before + (next - before) * factor;
}
