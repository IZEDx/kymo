import { asset } from '$app/paths';
import { analyzeAudioAsync, type AnalysisProgress, type PreAnalysis } from '#lib/analysis/index.js';

export type DemoTrack = {
	/** Stable identifier used as the option value in the demo track selector. */
	id: string;
	/** Human-friendly display title derived from the bundled file name. */
	title: string;
	/** Credited artist from `CREDITS.md`. */
	artist: string;
	/** File name under `static/tracks/` or the selected local file name. */
	filename: string;
	/** Base-aware URL for bundled tracks or an object URL for a selected local file. */
	url: string;
	/** True when this track was selected from a local file instead of `DEMO_TRACKS`. */
	local?: boolean;
	/** Local file size in bytes, used to skip expensive pre-analysis for large files. */
	size?: number;
};

export const DEMO_TRACKS: readonly DemoTrack[] = [
	{
		id: 'dont-wake-us-up',
		title: "Don't Wake Us Up",
		artist: 'ized',
		filename: 'dont_wake_us_up.mp3',
		url: asset('tracks/dont_wake_us_up.mp3')
	},
	{
		id: 'lsd',
		title: 'LSD',
		artist: 'ized',
		filename: 'lsd.mp3',
		url: asset('tracks/lsd.mp3')
	},
	{
		id: 'sem-voce',
		title: 'Sem Voce',
		artist: 'ized',
		filename: 'sem_voce.mp3',
		url: asset('tracks/sem_voce.mp3')
	},
	{
		id: 'worth-it',
		title: 'Worth It',
		artist: 'NAVEISDEAD',
		filename: 'worth_it.m4a',
		url: asset('tracks/worth_it.m4a')
	}
] as const;

/** Initial demo track: keeps the previous `/tracks/lsd.mp3` default. */
export const DEFAULT_TRACK_INDEX = 1;
export const DEMO_AUDIO_URL = DEMO_TRACKS[DEFAULT_TRACK_INDEX].url;

/** Local files above this size skip browser pre-analysis and use the demo's fallback states. */
export const PREANALYSIS_MAX_LOCAL_BYTES = 64 * 1024 * 1024;

/** Options for a demo pre-analysis request: live progress updates and cooperative cancellation. */
export type LoadDemoPreAnalysisOptions = {
	/** Called with analysis progress updates while the track is being analyzed. */
	onProgress?: (progress: AnalysisProgress) => void;
	/** Cancels this caller's request; the shared decode/analyze task aborts when no subscribers remain. */
	signal?: AbortSignal;
};

type PreAnalysisEntry = {
	url: string;
	promise: Promise<PreAnalysis>;
	progress: AnalysisProgress | null;
	listeners: Set<(progress: AnalysisProgress) => void>;
	controller: AbortController;
	subscribers: number;
	settled: boolean;
};

const preAnalysisCache = new Map<string, PreAnalysisEntry>();

function abortReason(signal: AbortSignal | undefined): Error {
	const reason: unknown = signal?.reason;
	if (reason instanceof Error) return reason;
	const message =
		typeof reason === 'string'
			? `Pre-analysis was aborted: ${reason}`
			: 'Pre-analysis was aborted.';
	const error = new Error(message);
	error.name = 'AbortError';
	return error;
}

function toError(cause: unknown): Error {
	return cause instanceof Error ? cause : new Error(String(cause));
}

function throwIfAborted(signal: AbortSignal): void {
	if (signal.aborted) throw abortReason(signal);
}

async function decodeAndAnalyze(
	url: string,
	signal: AbortSignal,
	onProgress: (progress: AnalysisProgress) => void
): Promise<PreAnalysis> {
	const response = await fetch(url, { signal });
	if (!response.ok) throw new Error(`Could not load demo audio (${response.status})`);
	const bytes = await response.arrayBuffer();
	throwIfAborted(signal);
	const AudioCtor: typeof AudioContext =
		window.AudioContext ??
		(window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
	const context = new AudioCtor();
	try {
		const buffer = await context.decodeAudioData(bytes);
		throwIfAborted(signal);
		const channels: Float32Array[] = [];
		for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
			channels.push(buffer.getChannelData(channel));
		}
		return await analyzeAudioAsync(
			{ sampleRate: buffer.sampleRate, channels },
			{ peaksPerSecond: [16, 128], signal, onProgress }
		);
	} finally {
		void context.close().catch(() => undefined);
	}
}

function createEntry(url: string): PreAnalysisEntry {
	const controller = new AbortController();
	const listeners = new Set<(progress: AnalysisProgress) => void>();
	let resolvePromise!: (value: PreAnalysis) => void;
	let rejectPromise!: (reason?: unknown) => void;
	const promise = new Promise<PreAnalysis>((resolve, reject) => {
		resolvePromise = resolve;
		rejectPromise = reject;
	});
	const entry: PreAnalysisEntry = {
		url,
		promise,
		progress: null,
		listeners,
		controller,
		subscribers: 0,
		settled: false
	};
	void (async () => {
		try {
			const result = await decodeAndAnalyze(url, controller.signal, (progress) => {
				entry.progress = progress;
				for (const listener of listeners) listener(progress);
			});
			entry.settled = true;
			resolvePromise(result);
		} catch (cause) {
			entry.settled = true;
			if (preAnalysisCache.get(url) === entry) preAnalysisCache.delete(url);
			rejectPromise(cause);
		} finally {
			listeners.clear();
		}
	})();
	return entry;
}

function subscribe(
	entry: PreAnalysisEntry,
	options: LoadDemoPreAnalysisOptions | undefined
): Promise<PreAnalysis> {
	const signal = options?.signal;
	if (signal?.aborted) return Promise.reject(abortReason(signal));
	const onProgress = options?.onProgress;
	entry.subscribers++;
	if (onProgress) {
		entry.listeners.add(onProgress);
		if (entry.progress) onProgress(entry.progress);
	}
	return new Promise<PreAnalysis>((resolve, reject) => {
		let active = true;
		const release = () => {
			if (!active) return;
			active = false;
			entry.subscribers = Math.max(0, entry.subscribers - 1);
			if (onProgress) entry.listeners.delete(onProgress);
			signal?.removeEventListener('abort', handleAbort);
		};
		const handleAbort = () => {
			release();
			if (!entry.settled && entry.subscribers === 0) {
				if (preAnalysisCache.get(entry.url) === entry) preAnalysisCache.delete(entry.url);
				entry.controller.abort(signal?.reason);
			}
			reject(abortReason(signal));
		};
		signal?.addEventListener('abort', handleAbort, { once: true });
		entry.promise.then(
			(result) => {
				release();
				resolve(result);
			},
			(cause) => {
				release();
				reject(toError(cause));
			}
		);
	});
}

/**
 * Decode the supplied demo track once per URL in the browser and run cooperative Kymo pre-analysis.
 * The shared analysis yields to the event loop between slices; progress listeners receive `AnalysisProgress`
 * updates and `signal` can cancel the request when no subscribers remain.
 */
export function loadDemoPreAnalysis(
	url = DEMO_AUDIO_URL,
	options?: LoadDemoPreAnalysisOptions
): Promise<PreAnalysis> {
	let entry = preAnalysisCache.get(url);
	if (!entry) {
		entry = createEntry(url);
		preAnalysisCache.set(url, entry);
	}
	return subscribe(entry, options);
}

/** Load pre-analysis for a track, rejecting local files above the size guard without fetching or decoding them. */
export function loadDemoPreAnalysisForTrack(
	track: DemoTrack,
	options?: LoadDemoPreAnalysisOptions
): Promise<PreAnalysis> {
	if (track.local && track.size !== undefined && track.size > PREANALYSIS_MAX_LOCAL_BYTES) {
		return Promise.reject(
			new Error(
				`Local file is larger than ${Math.round(PREANALYSIS_MAX_LOCAL_BYTES / (1024 * 1024))} MiB; pre-analysis was skipped.`
			)
		);
	}
	return loadDemoPreAnalysis(track.url, options);
}

/** Drop a cached pre-analysis entry, for example after revoking a local file's object URL. */
export function forgetDemoPreAnalysis(url: string): void {
	const entry = preAnalysisCache.get(url);
	if (!entry) return;
	preAnalysisCache.delete(url);
	if (!entry.settled) entry.controller.abort();
}

/** Turn the low-resolution pre-analysis peak tier into normalized waveform-seeker amplitudes. */
export function demoWaveformPeaks(preAnalysis: PreAnalysis | null): number[] | null {
	if (!preAnalysis) return null;
	const tiers = preAnalysis.peaks.tiers;
	if (tiers.length === 0) return null;
	const tier =
		tiers.find((candidate) => candidate.peaksPerSecond <= 32) ?? tiers[tiers.length - 1];
	const peaks = new Array<number>(tier.max.length);
	for (let index = 0; index < tier.max.length; index += 1) {
		peaks[index] = Math.max(Math.abs(tier.max[index] ?? 0), Math.abs(tier.min[index] ?? 0));
	}
	return peaks;
}
