import type { AnalyzeAudioAsyncOptions, PreAnalysis } from './types.js';
import type { StageSteps } from './steps.js';
/** Default time budget for one synchronous analysis slice before yielding, in milliseconds. */
export declare const DEFAULT_ANALYSIS_SLICE_MS = 8;
/**
 * Default cooperative yield that works in browsers and Node without runtime dependencies.
 *
 * Uses `globalThis.scheduler.yield()` when the host provides it (Chromium), otherwise a `setTimeout(0)` macrotask so
 * timers, rendering, input and I/O can run between analysis slices.
 */
export declare function defaultAnalysisYield(): Promise<void>;
/**
 * Drive a staged analysis pipeline asynchronously, yielding to the host event loop whenever the slice budget
 * (`yieldEveryMs`, default `8` ms) is exhausted, reporting coarse progress and honouring cancellation.
 */
export declare function runAsyncStages(steps: StageSteps<PreAnalysis>, options: AnalyzeAudioAsyncOptions | undefined): Promise<PreAnalysis>;
