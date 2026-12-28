import type { AnalysisProgress, AnalyzeAudioAsyncOptions, PreAnalysis } from './types.js';
import type { StageEvent, StageSteps } from './steps.js';

/** Default time budget for one synchronous analysis slice before yielding, in milliseconds. */
export const DEFAULT_ANALYSIS_SLICE_MS = 8;

type WorkStage = Exclude<AnalysisProgress['stage'], 'complete'>;

const STAGE_ORDER: readonly WorkStage[] = [
	'mix',
	'peaks',
	'resample',
	'onsets',
	'tempo',
	'chroma',
	'key'
];

// Approximate pipeline cost shares used only to turn per-stage progress into one monotonic overall fraction.
const STAGE_WEIGHTS: Record<WorkStage, number> = {
	mix: 0.07,
	peaks: 0.05,
	resample: 0.09,
	onsets: 0.45,
	tempo: 0.06,
	chroma: 0.26,
	key: 0.02
};

const STAGE_STARTS: Record<WorkStage, number> = (() => {
	const starts = {} as Record<WorkStage, number>;
	let offset = 0;
	for (const stage of STAGE_ORDER) {
		starts[stage] = offset;
		offset += STAGE_WEIGHTS[stage];
	}
	return starts;
})();

type SchedulerLike = {
	yield?: () => Promise<void> | void;
};

/**
 * Default cooperative yield that works in browsers and Node without runtime dependencies.
 *
 * Uses `globalThis.scheduler.yield()` when the host provides it (Chromium), otherwise a `setTimeout(0)` macrotask so
 * timers, rendering, input and I/O can run between analysis slices.
 */
export function defaultAnalysisYield(): Promise<void> {
	const scheduler = (globalThis as { scheduler?: SchedulerLike }).scheduler;
	if (scheduler && typeof scheduler.yield === 'function') {
		try {
			const result = scheduler.yield();
			if (result && typeof result.then === 'function') {
				return Promise.resolve(result);
			}
		} catch {
			// Fall back to a timer when a host exposes an unusable scheduler implementation.
		}
	}
	return new Promise<void>((resolve) => {
		setTimeout(resolve, 0);
	});
}

function throwIfAborted(signal: AbortSignal | undefined): void {
	if (!signal?.aborted) return;
	if (signal.reason !== undefined) throw signal.reason;
	const error = new Error('Analysis was aborted.');
	error.name = 'AbortError';
	throw error;
}

function resolveSliceMs(value: unknown): number {
	return typeof value === 'number' && Number.isFinite(value) && value >= 0
		? value
		: DEFAULT_ANALYSIS_SLICE_MS;
}

function clamp01(value: number): number {
	return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}

function fractionFor(stage: WorkStage, stageProgress: number): number {
	return clamp01(STAGE_STARTS[stage] + STAGE_WEIGHTS[stage] * clamp01(stageProgress));
}

/**
 * Drive a staged analysis pipeline asynchronously, yielding to the host event loop whenever the slice budget
 * (`yieldEveryMs`, default `8` ms) is exhausted, reporting coarse progress and honouring cancellation.
 */
export async function runAsyncStages(
	steps: StageSteps<PreAnalysis>,
	options: AnalyzeAudioAsyncOptions | undefined
): Promise<PreAnalysis> {
	const opts: AnalyzeAudioAsyncOptions = options && typeof options === 'object' ? options : {};
	const sliceMs = resolveSliceMs(opts.yieldEveryMs);
	const yieldTo = typeof opts.yieldTo === 'function' ? opts.yieldTo : defaultAnalysisYield;
	const report = typeof opts.onProgress === 'function' ? opts.onProgress : undefined;
	const signal = opts.signal;

	throwIfAborted(signal);

	let lastStage: AnalysisProgress['stage'] | null = null;
	let lastFraction = 0;
	let sliceStart = Date.now();
	let next = steps.next();
	while (!next.done) {
		const event: StageEvent = next.value;
		throwIfAborted(signal);
		const fraction = Math.max(lastFraction, fractionFor(event.stage, event.progress));
		lastFraction = fraction;
		const update: AnalysisProgress = {
			stage: event.stage,
			stageProgress: clamp01(event.progress),
			fraction
		};
		const stageChanged = event.stage !== lastStage;
		lastStage = event.stage;
		if (sliceMs === 0 || Date.now() - sliceStart >= sliceMs) {
			report?.(update);
			await yieldTo();
			throwIfAborted(signal);
			sliceStart = Date.now();
		} else if (stageChanged) {
			report?.(update);
		}
		next = steps.next();
	}

	throwIfAborted(signal);
	report?.({ stage: 'complete', stageProgress: 1, fraction: 1 });
	return next.value;
}
