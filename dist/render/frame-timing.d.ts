/**
 * Start a wall-clock frame timer using `nowSeconds` as its clock source. The returned function stops the timer and
 * reports elapsed milliseconds clamped to at least zero. No caller-supplied scene timestamp is involved, so synthetic
 * `frame(now)` timestamps cannot skew draw-time diagnostics.
 */
export declare function startFrameTimer(nowSeconds: () => number): () => number;
/**
 * Blend one frame duration into the exponentially smoothed average (`80%` previous + `20%` newest). A zero previous
 * average (including before any frame is recorded) is seeded with `drawMs`.
 */
export declare function smoothDrawMs(previous: number, drawMs: number): number;
