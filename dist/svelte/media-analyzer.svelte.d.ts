import { type MaybeGetter } from './getter.js';
import type { MediaAnalyzerBinding, MediaAnalyzerOptionsInput } from './types.js';
/**
 * Create and own an `Analyzer` for a caller-owned media element and reactive options. Must be called during
 * component initialization or inside an explicit `$effect.root` because it uses `$effect` and `$state.raw`.
 *
 * `media` is read reactively: passing `null`/`undefined` disposes any analyzer and clears `error`, and changing
 * the element rebuilds the analyzer. `context` and `clock` are creation-time inputs that also rebuild it when
 * they change; `fftSize`, `waveformHistorySeconds` and `preAnalysis` update the live analyzer in place
 * (`setAnalysis`/`setPreAnalysis`) without rebuilding it. When `context` is omitted, `createMediaAnalyzer`
 * creates and later closes its own `AudioContext`; when `clock` is omitted it uses a smoothed clock driven by
 * the media element's `currentTime`, paused/ended/seeking state and playback rate. The media element itself
 * stays caller-owned.
 *
 * Creation errors are caught and exposed through the reactive `error` getter while `analyzer` is `null`.
 * `analyzer` and `error` are reactive getters: read `binding.analyzer`/`binding.error` in a reactive context
 * (template, `$derived` or `$effect`) rather than destructuring the binding once into static values.
 */
export declare function useMediaAnalyzer(media: MaybeGetter<HTMLMediaElement | null | undefined>, options?: MediaAnalyzerOptionsInput): MediaAnalyzerBinding;
