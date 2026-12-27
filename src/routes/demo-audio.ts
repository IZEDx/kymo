import { asset } from '$app/paths';
import { analyzeAudio, type PreAnalysis } from '#lib/analysis/index.js';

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

const preAnalysisCache = new Map<string, Promise<PreAnalysis>>();

/** Decode the supplied demo track once per URL in the browser and run Kymo pre-analysis. */
export function loadDemoPreAnalysis(url = DEMO_AUDIO_URL): Promise<PreAnalysis> {
	const existing = preAnalysisCache.get(url);
	if (existing) return existing;

	const pending = (async () => {
		const response = await fetch(url);
		if (!response.ok) throw new Error(`Could not load demo audio (${response.status})`);
		const bytes = await response.arrayBuffer();
		const AudioCtor: typeof AudioContext =
			window.AudioContext ??
			(window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
		const context = new AudioCtor();
		try {
			const buffer = await context.decodeAudioData(bytes);
			const channels: Float32Array[] = [];
			for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
				channels.push(buffer.getChannelData(channel));
			}
			return analyzeAudio(
				{ sampleRate: buffer.sampleRate, channels },
				{ peaksPerSecond: [16, 128] }
			);
		} finally {
			void context.close().catch(() => undefined);
		}
	})().catch((cause: unknown) => {
		preAnalysisCache.delete(url);
		throw cause;
	});

	preAnalysisCache.set(url, pending);
	return pending;
}

/** Load pre-analysis for a track, rejecting local files above the size guard without fetching or decoding them. */
export function loadDemoPreAnalysisForTrack(track: DemoTrack): Promise<PreAnalysis> {
	if (track.local && track.size !== undefined && track.size > PREANALYSIS_MAX_LOCAL_BYTES) {
		return Promise.reject(
			new Error(
				`Local file is larger than ${Math.round(PREANALYSIS_MAX_LOCAL_BYTES / (1024 * 1024))} MiB; pre-analysis was skipped.`
			)
		);
	}
	return loadDemoPreAnalysis(track.url);
}

/** Drop a cached pre-analysis entry, for example after revoking a local file's object URL. */
export function forgetDemoPreAnalysis(url: string): void {
	preAnalysisCache.delete(url);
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
