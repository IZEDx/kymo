import { Analyzer, type AnalyzerOptions, type AnalyzerTap, type SpectrumFrame } from '../core/analyzer.js';
/**
 * Audio graph inputs used to tap a node for analysis without interrupting playback. The tap only reads from `source`
 * and never alters the audio signal.
 */
export type AnalyzerSource = {
    /** Web Audio context the source node, tap analysers and splitter live in; may be shared across analyzers. */
    context: BaseAudioContext;
    /** Audio node to analyse. It may already be connected elsewhere; the tap adds its own read-only connections. */
    source: AudioNode;
    /** Optional destination to connect the source to; source-only callers can leave it out and wire playback. */
    destination?: AudioNode | null;
};
/** Construction options for {@link WebAudioTap}; combines the source graph inputs with FFT sizing and cleanup. */
export type WebAudioTapOptions = AnalyzerSource & {
    /**
     * Requested FFT window size. Rounded to the nearest power of two and clamped to `32..32768`; defaults to
     * `DEFAULT_FFT_SIZE` (`16384`). Native `AnalyserNode` smoothing stays off so analyzer views own smoothing.
     */
    fftSize?: number;
    /** Called once from {@link WebAudioTap.dispose} after the tap's own connections have been torn down. */
    onDispose?: () => void;
};
/**
 * Browser {@link AnalyzerTap} backed by native Web Audio nodes: one `AnalyserNode` on the mono mix plus a two-channel
 * splitter feeding left and right `AnalyserNode`s. All three analysers share `fftSize` (clamped power of two in
 * `32..32768`) with `smoothingTimeConstant = 0` and a `-140..0` dB range, and reused typed-array buffers are filled on
 * each {@link read}. The source is also optionally connected to `destination`; no audio is changed or generated.
 */
export declare class WebAudioTap implements AnalyzerTap {
    #private;
    /**
     * Connect `source` to the mix analyser, the stereo splitter and optionally `destination`, configure the three
     * analysers for the clamped FFT size and allocate reusable frequency/time-domain buffers.
     */
    constructor(options: WebAudioTapOptions);
    /** Sample rate of the audio context in Hz. */
    get sampleRate(): number;
    /** Current clamped power-of-two FFT size shared by the mix, left and right analysers. */
    get fftSize(): number;
    /**
     * Change the FFT size of all three analysers. The value is rounded to the nearest power of two clamped to
     * `32..32768`; frequency/time buffers are reallocated only when the size actually changes.
     */
    setFftSize(size: number): void;
    /**
     * Fill and return the reused {@link SpectrumFrame} with the latest dB frequency data and time-domain samples for
     * mix, left and right. After {@link dispose} it returns the last frame buffers without reading the analysers.
     */
    read(): SpectrumFrame;
    /**
     * Disconnect the tap's analysers, splitter and any destination connection from `source`, invoke `onDispose` once,
     * and make later {@link read} calls return the last buffers. Idempotent; tolerates already-disconnected nodes.
     */
    dispose(): void;
}
/**
 * Create a core {@link Analyzer} backed by a {@link WebAudioTap} on an existing Web Audio source node. The tap passes
 * `fftSize` through (rounded/clamped by the tap) and the source is not connected to a destination unless `source`
 * supplies one; caller owns the audio graph and the analyzer lifecycle.
 */
export declare function createAnalyzer(source: AnalyzerSource, options?: AnalyzerOptions): Analyzer;
/**
 * Create an {@link Analyzer} that taps an `HTMLMediaElement` through a single `MediaElementAudioSourceNode`, routes
 * the source to `context.destination` so playback stays audible, and installs a {@link SmoothedPlaybackClock} over
 * `currentTime`/`paused`/`seeking`/`playbackRate` unless `options.clock` is supplied.
 *
 * When `options.context` is omitted a new interactive-latency `AudioContext` is created and closed on analyzer
 * disposal; the `play` event resumes a suspended context and the listener is removed on disposal. If setup throws
 * after this helper created its own context (for example when `createMediaElementSource` rejects a second source for
 * the same element, or a tap node cannot be created), that owned context is closed before the error is rethrown; a
 * caller-supplied `context` is never closed.
 *
 * Browsers allow only one `MediaElementAudioSourceNode` per media element and this helper calls
 * `createMediaElementSource(media)` on every invocation, so create it once per element and share/reuse the resulting
 * analyzer (or pass an existing source node to `createAnalyzer`) instead of rebuilding it for the same media element.
 * Rebuilding wrappers such as `useMediaAnalyzer` when `context` or `clock` changes therefore recreates the source and
 * can surface the browser's single-source error through the binding's `error`. The media element and its playback
 * are not otherwise controlled by the analyzer.
 */
export declare function createMediaAnalyzer(media: HTMLMediaElement, options?: AnalyzerOptions & {
    /**
     * Existing audio context to create the media element source in; when supplied it is shared and left open on
     * disposal and on setup failure (only the tap's connections are removed). When omitted, this helper creates
     * its own interactive-latency `AudioContext` and closes it when the analyzer is disposed or setup fails.
     */
    context?: AudioContext;
}): Analyzer;
