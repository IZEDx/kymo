import { bench, group, run } from 'mitata';
import { analyzeAudio } from '../src/lib/analysis/index.js';
import {
	bandEdges,
	energyOf,
	mapBands,
	normalizeView,
	resampleBands
} from '../src/lib/core/bands.js';
import {
	createReactionSignalState,
	resolveReaction,
	type Reaction,
	type ReactionSignalState
} from '../src/lib/core/reactions.js';
import { evaluateSignalCurve, normalizeSignalCurve } from '../src/lib/core/signal-curve.js';
import { WaveformRing } from '../src/lib/core/waveform.js';

const sampleRate = 44100;
const seconds = 12;
const length = sampleRate * seconds;
const left = new Float32Array(length);
const right = new Float32Array(length);
for (let i = 0; i < length; i += 1) {
	const t = i / sampleRate;
	const envelope = 0.5 + 0.5 * Math.sin((t * Math.PI * 2) / 1.0);
	left[i] = Math.sin(t * Math.PI * 2 * 220) * envelope * 0.4;
	right[i] = Math.sin(t * Math.PI * 2 * 330 + 0.4) * envelope * 0.35;
}

const audio = { sampleRate, channels: [left, right] };
const db = new Float32Array(8192);
for (let i = 0; i < db.length; i += 1) db[i] = -100 + 80 * Math.exp(-i / 300);
const view = normalizeView({ minHz: 20, maxHz: 20000, bands: 128 });
const edges = bandEdges(view, sampleRate, 16384);
const reaction: Reaction = {
	target: 'transform:scale',
	mode: 'multiply',
	signals: [
		{
			signal: 'energy',
			output: [1, 1.15],
			attack: 0.01,
			release: 0.2
		}
	]
};
const reactionStates: ReactionSignalState[] = [createReactionSignalState()];
const reactionRaw = new Float64Array([0.8]);
const gateReaction: Reaction = {
	target: 'transform:scale',
	mode: 'add',
	compose: 'multiply',
	signals: [
		{ signal: 'beat', output: [0, 0.12], attack: 0.004, release: 0.16 },
		{ signal: 'energy', input: [0.15, 0.4] }
	]
};
const gateStates: ReactionSignalState[] = [
	createReactionSignalState(),
	createReactionSignalState()
];
const gateRaw = new Float64Array([0.5, 0.8]);
const benchCurve = normalizeSignalCurve({
	points: Array.from({ length: 16 }, (_, index) => {
		const x = index / 15;
		return {
			x,
			y:
				index === 0 || index === 15
					? x
					: Math.min(0.95, Math.max(0.05, x + 0.08 * Math.sin(index)))
		};
	}),
	segments: Array.from({ length: 15 }, (_, index) => ({
		curvature: 0.4 * Math.sin(index * 1.7)
	}))
});
const ring = new WaveformRing(sampleRate, 2.5);
ring.append([left, left, right], 8820);

group('analysis', () => {
	bench('analyzeAudio 12s stereo (peaks 16 + 128)', () => {
		analyzeAudio(audio, { peaksPerSecond: [16, 128] });
	});
});

group('bands and views', () => {
	bench('mapBands 128 bands (8192 bins, A weighting, peak)', () => {
		mapBands(db, sampleRate, view);
	});
	bench('bandEdges + energy', () => {
		bandEdges(view, sampleRate, 16384);
		energyOf(new Float32Array(edges.length - 1).fill(0.5));
	});
	bench('resampleBands 243 -> 96', () => {
		resampleBands(new Float32Array(243).fill(0.4), 96);
	});
});

group('reactions and waveform', () => {
	bench('evaluateSignalCurve 1000 evaluations (16-point curve)', () => {
		let sum = 0;
		for (let index = 0; index < 1000; index += 1) {
			sum += evaluateSignalCurve(benchCurve, index / 999);
		}
		return sum;
	});
	bench('resolveReaction attack/release', () => {
		resolveReaction(reaction, reactionRaw, 0.016, reactionStates);
	});
	bench('resolveReaction two-signal multiply compose', () => {
		resolveReaction(gateReaction, gateRaw, 0.016, gateStates);
	});
	bench('WaveformRing read 2048 points', () => {
		ring.read('mix', 0.5, 2048);
	});
});

await run();
