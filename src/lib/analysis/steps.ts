import type { AnalysisStage } from './types.js';

/** Stage name for pipeline progress, excluding the terminal `'complete'` notification. */
export type AnalysisWorkStage = Exclude<AnalysisStage, 'complete'>;

/** Progress-yielding generator used by incremental analysis stages; yielded values are stage progress in `0..1`. */
export type ProgressSteps<Result> = Generator<number, Result, void>;

/** Pipeline event yielded while advancing an analysis stage. */
export type StageEvent = {
	/** Pipeline stage that produced this progress event. */
	stage: AnalysisWorkStage;
	/** Stage-local progress in `0..1`. */
	progress: number;
};

/** Generator yielding staged progress events and returning the final result. */
export type StageSteps<Result> = Generator<StageEvent, Result, void>;

/** Drive a progress-yielding generator to completion synchronously, discarding progress reports. */
export function drainSteps<Progress, Result>(steps: Generator<Progress, Result, void>): Result {
	let next = steps.next();
	while (!next.done) next = steps.next();
	return next.value;
}

/** Drive a progress-yielding generator to completion synchronously. */
export function runStepsSync<Result>(steps: ProgressSteps<Result>): Result {
	return drainSteps(steps);
}

/**
 * Map a stage's `0..1` progress values into a `from..to` sub-range of the parent stage.
 * The inner generator is driven to completion and its return value is passed through unchanged.
 */
export function* mapProgress<Result>(
	steps: ProgressSteps<Result>,
	from: number,
	to: number
): ProgressSteps<Result> {
	let next = steps.next();
	while (!next.done) {
		yield from + (to - from) * next.value;
		next = steps.next();
	}
	return next.value;
}

/** Wrap one stage's progress steps into pipeline events, emitting `0` at entry and `1` at completion. */
export function* reportStage<Result>(
	stage: AnalysisWorkStage,
	steps: ProgressSteps<Result>
): StageSteps<Result> {
	let next = steps.next();
	yield { stage, progress: 0 };
	while (!next.done) {
		yield { stage, progress: next.value };
		next = steps.next();
	}
	yield { stage, progress: 1 };
	return next.value;
}
