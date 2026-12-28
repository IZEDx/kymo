import { createContext } from 'svelte';
import type { AnalysisProgress, PreAnalysis } from '#lib/analysis/index.js';
import type { DemoTrack } from './demo-audio.js';

/** Loading status of the current demo track's pre-analysis. */
export type DemoPreAnalysisStatus = 'loading' | 'ready' | 'error';

/** Reactive shell state shared with demo routes that need the current track or pre-analysis. */
export type DemoPlayerContextValue = {
	/** Current track metadata; changes whenever the sidebar selector or transport advances. */
	readonly track: DemoTrack;
	/** Latest successful pre-analysis for the current track, or `null` while loading/after a failed load. */
	readonly preAnalysis: PreAnalysis | null;
	/** Lifecycle state of the current track's pre-analysis request. */
	readonly preAnalysisStatus: DemoPreAnalysisStatus;
	/** Latest cooperative progress snapshot while pre-analysis is loading, or `null` when idle/ready/error. */
	readonly preAnalysisProgress: AnalysisProgress | null;
	/** Failure from the latest pre-analysis request for the current track, or `null`. */
	readonly preAnalysisError: Error | null;
};

export const [getDemoPlayer, setDemoPlayer] = createContext<DemoPlayerContextValue>();
