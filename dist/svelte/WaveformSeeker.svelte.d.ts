import type { ColorInput } from '../core/paint.js';
import type { WaveformBufferedMode, WaveformSeekerPaint } from './types.js';
type ComponentProps = {
    /**
     * Normalized waveform peak amplitudes (usually `0..1`; absolute values are used). Omitted, `null` or empty
     * renders a plain seek bar instead of a waveform silhouette. Lists longer than the internal sample budget are
     * bucketed by loudest value so drawing cost stays bounded.
     */
    peaks?: readonly number[] | null;
    /** Total media duration in seconds. Values `<= 0` or non-finite make the seeker disabled and non-interactive. */
    duration?: number;
    /** Current playback position in seconds, clamped to `0..duration` and otherwise treated as `0` when non-finite. */
    position?: number;
    /**
     * Buffered media position in seconds, clamped to `0..duration`; non-finite values are ignored. Rendered
     * according to `bufferedMode` (default `'waveform'`: slightly brighter buffered-only waveform tier; `'line'`:
     * thin marker at the buffered position; `'region'`: full-height shaded band; `'none'`: no indication).
     */
    buffered?: number;
    /**
     * How the buffered zone renders. Defaults to `'waveform'` (no band; splits the waveform into muted,
     * slightly brighter buffered-only and played tiers, with a brightened fallback-bar segment when peaks are
     * absent). `'line'` draws a thin ~2px vertical marker at the buffered position (hidden at `0`, right edge at
     * fully buffered); `'region'` shows the full-height shaded band; `'none'` renders no buffered indication at
     * all. Reactive; invalid runtime values fall back to `'waveform'`.
     */
    bufferedMode?: WaveformBufferedMode;
    /** Force the seeker into its disabled, non-focusable state even when a duration is available. */
    disabled?: boolean;
    /** Accessible name for the `role="slider"` element. Defaults to `'Audio waveform position'`. */
    label?: string;
    /**
     * Called with the target time in seconds when the user clicks or drags the seeker or uses its keyboard
     * controls. Pointer drags are throttled while moving and always emit a final seek on release; keyboard seeks
     * emit immediately. Required so the seeker stays controlled by the caller's playback state.
     */
    onseek: (seconds: number) => void;
    /**
     * Optional played-waveform and fallback-bar progress color or gradient (`ColorInput = string | Color |
     * Gradient`). Gradients resolve through Kymo's OKLCh ramp honouring stop `at` positions, `hue` and `opacity`,
     * rendering an SVG `<linearGradient>` for waveform paths (clipped to the active fraction) and a CSS
     * `linear-gradient` for the fallback bar, mapped left-to-right across the full seeker width. Omitted (or
     * invalid) falls back to `paint.played` when supplied, otherwise the existing `--kymo-waveform-played` CSS
     * custom property default (solid colour) stays active. Takes precedence over `paint.played`.
     */
    playedGradient?: ColorInput;
    /**
     * Optional color and gradient paint for the waveform and fallback bar regions; see `WaveformSeekerPaint`.
     * Fields accept `ColorInput` (`string | Color | Gradient`) and resolve through Kymo's OKLCh ramp. Gradients
     * map left-to-right across the full seeker width and clip to the played/buffered fraction. Omitted fields and
     * an omitted `paint` prop keep the existing `--kymo-waveform-*` CSS custom property defaults (`wave` ←
     * `--kymo-waveform-wave`, `played` ← `--kymo-waveform-played`, `buffered` ← `--kymo-waveform-buffered`,
     * `track` ← `--kymo-waveform-track`, and the bright `'waveform'` tier ← `--kymo-waveform-buffered-wave`) so
     * solid-color theming stays backward compatible. Optional `palette` supplies role fallbacks (`played` ←
     * `played`/`foreground`/`accent`, `track` ← `track`/`background`, `wave` ← `wave`, `buffered` ← `buffered`).
     * An empty object `{}` uses the CSS-variable defaults.
     */
    paint?: WaveformSeekerPaint;
    /** Additional CSS class appended to the root `.kymo-waveform-seeker` element. */
    class?: string;
    /**
     * Inline CSS style applied to the root element, useful for overriding theme custom properties such as
     * `--kymo-waveform-played`, `--kymo-waveform-wave`, `--kymo-waveform-buffered` or `--kymo-waveform-head`.
     */
    style?: string;
};
declare const WaveformSeeker: import("svelte").Component<ComponentProps, {}, "">;
type WaveformSeeker = ReturnType<typeof WaveformSeeker>;
export default WaveformSeeker;
