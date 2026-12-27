/**
 * In-place radix-2 complex FFT with cached twiddles and bit-reversal indices.
 *
 * Instances are reusable and thread-confined; `size` must be a power of two `>= 2` (otherwise the constructor throws
 * `RangeError`). The transform is unnormalised (forward sum without a `1/N` scale), so callers apply their own
 * magnitude scaling.
 */
export class FFT {
    /** Transform length in samples; always a power of two `>= 2`. */
    size;
    cos;
    sin;
    bitRev;
    /**
     * Create an FFT plan for `size` samples. Throws `RangeError` unless `size` is an integer power of two `>= 2`,
     * and precomputes twiddle factors and bit-reversal indices for reuse.
     */
    constructor(size) {
        if (!Number.isInteger(size) || size < 2 || (size & (size - 1)) !== 0) {
            throw new RangeError(`FFT size must be a power of two >= 2, got ${size}`);
        }
        this.size = size;
        const half = size >> 1;
        this.cos = new Float64Array(half);
        this.sin = new Float64Array(half);
        for (let k = 0; k < half; k++) {
            const angle = (2 * Math.PI * k) / size;
            this.cos[k] = Math.cos(angle);
            this.sin[k] = Math.sin(angle);
        }
        let bits = 0;
        while (1 << bits < size)
            bits++;
        const rev = new Uint32Array(size);
        for (let i = 1; i < size; i++) {
            rev[i] = (rev[i >> 1] >> 1) | ((i & 1) << (bits - 1));
        }
        this.bitRev = rev;
    }
    /**
     * In-place forward transform. `re` and `im` must each have length `size`; they hold the real and imaginary input
     * samples on entry and are overwritten with the complex frequency-domain result (unnormalised).
     */
    transform(re, im) {
        const n = this.size;
        const rev = this.bitRev;
        for (let i = 0; i < n; i++) {
            const j = rev[i];
            if (j > i) {
                const tr = re[i];
                re[i] = re[j];
                re[j] = tr;
                const ti = im[i];
                im[i] = im[j];
                im[j] = ti;
            }
        }
        const cos = this.cos;
        const sin = this.sin;
        for (let len = 2; len <= n; len <<= 1) {
            const half = len >> 1;
            const step = n / len;
            for (let i = 0; i < n; i += len) {
                for (let j = 0, k = 0; j < half; j++, k += step) {
                    const wr = cos[k];
                    const wi = -sin[k];
                    const a = i + j;
                    const b = a + half;
                    const br = re[b];
                    const bi = im[b];
                    const tr = br * wr - bi * wi;
                    const ti = br * wi + bi * wr;
                    re[b] = re[a] - tr;
                    im[b] = im[a] - ti;
                    re[a] += tr;
                    im[a] += ti;
                }
            }
        }
    }
}
const cache = new Map();
/**
 * Return a shared `FFT` instance for `size`, creating and caching it on first use. Throws `RangeError` through the
 * `FFT` constructor when `size` is not a power of two `>= 2`.
 */
export function getFFT(size) {
    let fft = cache.get(size);
    if (!fft) {
        fft = new FFT(size);
        cache.set(size, fft);
    }
    return fft;
}
/** Smallest power of two greater than or equal to `value`, with a minimum of `2`. */
export function nextPowerOfTwo(value) {
    let n = 2;
    while (n < value)
        n <<= 1;
    return n;
}
/**
 * Nearest power of two to `value`, with a minimum of `2`. Ties (for example `1.5`) round to the lower power; values
 * that are not greater than `1` (including `NaN`) return `2`.
 */
export function nearestPowerOfTwo(value) {
    if (!(value > 1))
        return 2;
    const lower = Math.pow(2, Math.floor(Math.log2(value)));
    const upper = lower * 2;
    return value - lower <= upper - value ? lower : upper;
}
