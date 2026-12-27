/**
 * In-place radix-2 complex FFT with cached twiddles and bit-reversal indices.
 *
 * Instances are reusable and thread-confined; `size` must be a power of two `>= 2` (otherwise the constructor throws
 * `RangeError`). The transform is unnormalised (forward sum without a `1/N` scale), so callers apply their own
 * magnitude scaling.
 */
export declare class FFT {
    /** Transform length in samples; always a power of two `>= 2`. */
    readonly size: number;
    private readonly cos;
    private readonly sin;
    private readonly bitRev;
    /**
     * Create an FFT plan for `size` samples. Throws `RangeError` unless `size` is an integer power of two `>= 2`,
     * and precomputes twiddle factors and bit-reversal indices for reuse.
     */
    constructor(size: number);
    /**
     * In-place forward transform. `re` and `im` must each have length `size`; they hold the real and imaginary input
     * samples on entry and are overwritten with the complex frequency-domain result (unnormalised).
     */
    transform(re: Float64Array, im: Float64Array): void;
}
/**
 * Return a shared `FFT` instance for `size`, creating and caching it on first use. Throws `RangeError` through the
 * `FFT` constructor when `size` is not a power of two `>= 2`.
 */
export declare function getFFT(size: number): FFT;
/** Smallest power of two greater than or equal to `value`, with a minimum of `2`. */
export declare function nextPowerOfTwo(value: number): number;
/**
 * Nearest power of two to `value`, with a minimum of `2`. Ties (for example `1.5`) round to the lower power; values
 * that are not greater than `1` (including `NaN`) return `2`.
 */
export declare function nearestPowerOfTwo(value: number): number;
