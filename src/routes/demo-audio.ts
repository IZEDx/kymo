import { asset } from '$app/paths';
import { analyzeAudio, type PreAnalysis } from '#lib/analysis/index.js';

export const DEMO_AUDIO_URL = asset('tracks/lsd.mp3');

let cached: Promise<PreAnalysis> | null = null;

/** Decode the supplied demo track once in the browser and run Kymo pre-analysis. */
export function loadDemoPreAnalysis(url = DEMO_AUDIO_URL): Promise<PreAnalysis> {
	if (!cached) {
		cached = (async () => {
			const response = await fetch(url);
			if (!response.ok) throw new Error(`Could not load demo audio (${response.status})`);
			const bytes = await response.arrayBuffer();
			const AudioCtor: typeof AudioContext =
				window.AudioContext ??
				(window as unknown as { webkitAudioContext: typeof AudioContext })
					.webkitAudioContext;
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
		})();
	}
	return cached;
}
