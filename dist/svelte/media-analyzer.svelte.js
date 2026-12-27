import { untrack } from 'svelte';
import { DEFAULT_FFT_SIZE, DEFAULT_WAVEFORM_HISTORY_SECONDS } from '../core/bands.js';
import { createMediaAnalyzer } from '../render/audio.js';
import { extract } from './getter.js';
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
export function useMediaAnalyzer(media, options = {}) {
    let analyzer = $state.raw(null);
    let error = $state.raw(null);
    $effect(() => {
        const element = extract(media) ?? null;
        const context = options.context === undefined ? undefined : extract(options.context);
        const clock = options.clock === undefined ? undefined : extract(options.clock);
        if (!element) {
            analyzer = null;
            error = null;
            return;
        }
        // Seed creation-time analysis options without making the lifecycle effect depend on them.
        const initial = untrack(() => {
            const fftSize = options.fftSize === undefined ? undefined : extract(options.fftSize);
            const waveformHistorySeconds = options.waveformHistorySeconds === undefined
                ? undefined
                : extract(options.waveformHistorySeconds);
            const preAnalysis = options.preAnalysis === undefined ? undefined : extract(options.preAnalysis);
            return {
                fftSize,
                waveformHistorySeconds,
                preAnalysis: preAnalysis ?? null
            };
        });
        let instance;
        try {
            instance = createMediaAnalyzer(element, {
                fftSize: initial.fftSize,
                waveformHistorySeconds: initial.waveformHistorySeconds,
                preAnalysis: initial.preAnalysis,
                context,
                clock
            });
        }
        catch (cause) {
            analyzer = null;
            error = cause instanceof Error ? cause : new Error(String(cause));
            return;
        }
        analyzer = instance;
        error = null;
        return () => {
            if (analyzer === instance)
                analyzer = null;
            instance.dispose();
        };
    });
    $effect(() => {
        const current = analyzer;
        if (!current)
            return;
        const fftSize = options.fftSize === undefined ? undefined : extract(options.fftSize);
        const waveformHistorySeconds = options.waveformHistorySeconds === undefined
            ? undefined
            : extract(options.waveformHistorySeconds);
        current.setAnalysis({
            fftSize: fftSize ?? DEFAULT_FFT_SIZE,
            waveformHistorySeconds: waveformHistorySeconds ?? DEFAULT_WAVEFORM_HISTORY_SECONDS
        });
    });
    $effect(() => {
        const current = analyzer;
        if (!current)
            return;
        const preAnalysis = options.preAnalysis === undefined ? undefined : extract(options.preAnalysis);
        current.setPreAnalysis(preAnalysis ?? null);
    });
    return {
        get analyzer() {
            return analyzer;
        },
        get error() {
            return error;
        }
    };
}
