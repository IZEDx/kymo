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
     * Buffered media position in seconds, clamped to `0..duration`. Drawn as a subtle progress track behind the
     * waveform or bar; non-finite values are ignored.
     */
    buffered?: number;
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
