// Internal wall-clock frame timing helpers for the scene engine; not re-exported from the package entrypoint.

/**
 * Start a wall-clock frame timer using `nowSeconds` as its clock source. The returned function stops the timer and
 * reports elapsed milliseconds clamped to at least zero. No caller-supplied scene timestamp is involved, so synthetic
 * `frame(now)` timestamps cannot skew draw-time diagnostics.
 */
export function startFrameTimer(nowSeconds: () => number): () => number {
	const started = nowSeconds();
	return () => Math.max(0, (nowSeconds() - started) * 1000);
}

/**
 * Blend one frame duration into the exponentially smoothed average (`80%` previous + `20%` newest). A zero previous
 * average (including before any frame is recorded) is seeded with `drawMs`.
 */
export function smoothDrawMs(previous: number, drawMs: number): number {
	return previous === 0 ? drawMs : previous * 0.8 + drawMs * 0.2;
}
