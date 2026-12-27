// Browser audio wiring for the pure core analyzer. Native AnalyserNode taps (mix plus split left/right) share one
// fftSize and native smoothing stays off so the views own smoothing; the tap only reads, never alters the audio path.

import {
	Analyzer,
	type AnalyzerOptions,
	type AnalyzerTap,
	type SpectrumFrame
} from '../core/analyzer.js';
import { DEFAULT_FFT_SIZE } from '../core/bands.js';
import { createSmoothedPlaybackClock } from './media-clock.js';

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

function clampFftSize(value: number): number {
	if (!Number.isFinite(value)) return DEFAULT_FFT_SIZE;
	const power = 2 ** Math.round(Math.log2(Math.max(32, Math.min(32768, value))));
	return Math.min(32768, Math.max(32, power));
}

/**
 * Browser {@link AnalyzerTap} backed by native Web Audio nodes: one `AnalyserNode` on the mono mix plus a two-channel
 * splitter feeding left and right `AnalyserNode`s. All three analysers share `fftSize` (clamped power of two in
 * `32..32768`) with `smoothingTimeConstant = 0` and a `-140..0` dB range, and reused typed-array buffers are filled on
 * each {@link read}. The source is also optionally connected to `destination`; no audio is changed or generated.
 */
export class WebAudioTap implements AnalyzerTap {
	readonly #context: BaseAudioContext;
	readonly #source: AudioNode;
	readonly #mix: AnalyserNode;
	readonly #left: AnalyserNode;
	readonly #right: AnalyserNode;
	readonly #splitter: ChannelSplitterNode;
	readonly #connectedDestination: AudioNode | null;
	readonly #onDispose?: () => void;
	#fftSize: number;
	#mixDb: Float32Array<ArrayBuffer>;
	#leftDb: Float32Array<ArrayBuffer>;
	#rightDb: Float32Array<ArrayBuffer>;
	#mixWave: Float32Array<ArrayBuffer>;
	#leftWave: Float32Array<ArrayBuffer>;
	#rightWave: Float32Array<ArrayBuffer>;
	#frame: SpectrumFrame;
	#disposed = false;

	/**
	 * Connect `source` to the mix analyser, the stereo splitter and optionally `destination`, configure the three
	 * analysers for the clamped FFT size and allocate reusable frequency/time-domain buffers.
	 */
	constructor(options: WebAudioTapOptions) {
		this.#context = options.context;
		this.#source = options.source;
		this.#fftSize = clampFftSize(options.fftSize ?? DEFAULT_FFT_SIZE);
		this.#onDispose = options.onDispose;

		this.#splitter = this.#context.createChannelSplitter(2);
		this.#mix = this.#context.createAnalyser();
		this.#left = this.#context.createAnalyser();
		this.#right = this.#context.createAnalyser();

		for (const node of [this.#mix, this.#left, this.#right]) {
			node.fftSize = this.#fftSize;
			node.smoothingTimeConstant = 0;
			node.minDecibels = -140;
			node.maxDecibels = 0;
		}

		if (options.destination) {
			this.#source.connect(options.destination);
			this.#connectedDestination = options.destination;
		} else {
			this.#connectedDestination = null;
		}

		this.#source.connect(this.#mix);
		this.#source.connect(this.#splitter);
		this.#splitter.connect(this.#left, 0);
		this.#splitter.connect(this.#right, 1);

		const bins = this.#fftSize / 2;
		this.#mixDb = new Float32Array(bins);
		this.#leftDb = new Float32Array(bins);
		this.#rightDb = new Float32Array(bins);
		this.#mixWave = new Float32Array(this.#fftSize);
		this.#leftWave = new Float32Array(this.#fftSize);
		this.#rightWave = new Float32Array(this.#fftSize);
		this.#frame = {
			sampleRate: this.#context.sampleRate,
			fftSize: this.#fftSize,
			mixDb: this.#mixDb,
			leftDb: this.#leftDb,
			rightDb: this.#rightDb,
			mixWave: this.#mixWave,
			leftWave: this.#leftWave,
			rightWave: this.#rightWave
		};
	}

	/** Sample rate of the audio context in Hz. */
	get sampleRate(): number {
		return this.#context.sampleRate;
	}

	/** Current clamped power-of-two FFT size shared by the mix, left and right analysers. */
	get fftSize(): number {
		return this.#fftSize;
	}

	#ensureBuffers(): void {
		const bins = this.#fftSize / 2;
		if (this.#mixDb.length !== bins) {
			this.#mixDb = new Float32Array(bins);
			this.#leftDb = new Float32Array(bins);
			this.#rightDb = new Float32Array(bins);
		}
		if (this.#mixWave.length !== this.#fftSize) {
			this.#mixWave = new Float32Array(this.#fftSize);
			this.#leftWave = new Float32Array(this.#fftSize);
			this.#rightWave = new Float32Array(this.#fftSize);
		}
		this.#frame = {
			sampleRate: this.#context.sampleRate,
			fftSize: this.#fftSize,
			mixDb: this.#mixDb,
			leftDb: this.#leftDb,
			rightDb: this.#rightDb,
			mixWave: this.#mixWave,
			leftWave: this.#leftWave,
			rightWave: this.#rightWave
		};
	}

	/**
	 * Change the FFT size of all three analysers. The value is rounded to the nearest power of two clamped to
	 * `32..32768`; frequency/time buffers are reallocated only when the size actually changes.
	 */
	setFftSize(size: number): void {
		const next = clampFftSize(size);
		if (next === this.#fftSize) return;
		this.#fftSize = next;
		for (const node of [this.#mix, this.#left, this.#right]) node.fftSize = next;
		this.#ensureBuffers();
	}

	/**
	 * Fill and return the reused {@link SpectrumFrame} with the latest dB frequency data and time-domain samples for
	 * mix, left and right. After {@link dispose} it returns the last frame buffers without reading the analysers.
	 */
	read(): SpectrumFrame {
		if (!this.#disposed) {
			this.#mix.getFloatFrequencyData(this.#mixDb);
			this.#left.getFloatFrequencyData(this.#leftDb);
			this.#right.getFloatFrequencyData(this.#rightDb);
			this.#mix.getFloatTimeDomainData(this.#mixWave);
			this.#left.getFloatTimeDomainData(this.#leftWave);
			this.#right.getFloatTimeDomainData(this.#rightWave);
		}
		return this.#frame;
	}

	/**
	 * Disconnect the tap's analysers, splitter and any destination connection from `source`, invoke `onDispose` once,
	 * and make later {@link read} calls return the last buffers. Idempotent; tolerates already-disconnected nodes.
	 */
	dispose(): void {
		if (this.#disposed) return;
		this.#disposed = true;
		try {
			this.#source.disconnect(this.#mix);
			this.#source.disconnect(this.#splitter);
			if (this.#connectedDestination) this.#source.disconnect(this.#connectedDestination);
		} catch {
			// A caller may already have disconnected the node; cleanup continues below.
		}
		this.#splitter.disconnect();
		this.#mix.disconnect();
		this.#left.disconnect();
		this.#right.disconnect();
		this.#onDispose?.();
	}
}

/**
 * Create a core {@link Analyzer} backed by a {@link WebAudioTap} on an existing Web Audio source node. The tap passes
 * `fftSize` through (rounded/clamped by the tap) and the source is not connected to a destination unless `source`
 * supplies one; caller owns the audio graph and the analyzer lifecycle.
 */
export function createAnalyzer(source: AnalyzerSource, options: AnalyzerOptions = {}): Analyzer {
	const tap = new WebAudioTap({ ...source, fftSize: options.fftSize ?? DEFAULT_FFT_SIZE });
	return new Analyzer(tap, options);
}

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
export function createMediaAnalyzer(
	media: HTMLMediaElement,
	options: AnalyzerOptions & {
		/**
		 * Existing audio context to create the media element source in; when supplied it is shared and left open on
		 * disposal and on setup failure (only the tap's connections are removed). When omitted, this helper creates
		 * its own interactive-latency `AudioContext` and closes it when the analyzer is disposed or setup fails.
		 */
		context?: AudioContext;
	} = {}
): Analyzer {
	const ownsContext = options.context === undefined;
	const context =
		options.context ??
		new AudioContext({
			latencyHint: 'interactive'
		});
	let contextClosed = false;
	const closeOwnedContext = (): void => {
		if (!ownsContext || contextClosed) return;
		contextClosed = true;
		if (context.state !== 'closed') {
			void context.close().catch(() => undefined);
		}
	};
	let resumeOnPlay: (() => void) | null = null;
	let tap: WebAudioTap | null = null;
	try {
		const source = context.createMediaElementSource(media);
		tap = new WebAudioTap({
			context,
			source,
			destination: context.destination,
			fftSize: options.fftSize ?? DEFAULT_FFT_SIZE,
			onDispose: () => {
				if (resumeOnPlay) media.removeEventListener('play', resumeOnPlay);
				closeOwnedContext();
			}
		});
		const defaultClock = createSmoothedPlaybackClock({
			time: () => media.currentTime,
			playing: () => !media.paused && !media.ended && !media.seeking,
			playbackRate: () => media.playbackRate
		});
		const analyzer = new Analyzer(tap, {
			...options,
			clock: options.clock ?? defaultClock
		});
		resumeOnPlay = () => {
			if (context.state !== 'running') void context.resume().catch(() => undefined);
		};
		media.addEventListener('play', resumeOnPlay);
		if (!media.paused) resumeOnPlay();
		return analyzer;
	} catch (error) {
		if (resumeOnPlay) media.removeEventListener('play', resumeOnPlay);
		if (tap) {
			try {
				tap.dispose();
			} catch {
				// Ignore tap cleanup failures; the setup error is rethrown below.
			}
		}
		closeOwnedContext();
		throw error;
	}
}
