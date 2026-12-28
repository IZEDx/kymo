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
export declare function drainSteps<Progress, Result>(steps: Generator<Progress, Result, void>): Result;
/** Drive a progress-yielding generator to completion synchronously. */
export declare function runStepsSync<Result>(steps: ProgressSteps<Result>): Result;
/**
 * Map a stage's `0..1` progress values into a `from..to` sub-range of the parent stage.
 * The inner generator is driven to completion and its return value is passed through unchanged.
 */
export declare function mapProgress<Result>(steps: ProgressSteps<Result>, from: number, to: number): ProgressSteps<Result>;
/** Wrap one stage's progress steps into pipeline events, emitting `0` at entry and `1` at completion. */
export declare function reportStage<Result>(stage: AnalysisWorkStage, steps: ProgressSteps<Result>): StageSteps<Result>;
