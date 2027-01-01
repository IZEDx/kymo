import { SIGNAL_CURVE_ICON_VIEWBOX, buildSignalCurveIconPath, type SignalCurvePreset } from './signal-curve.js';
export { SIGNAL_CURVE_ICON_VIEWBOX, buildSignalCurveIconPath };
export type { SignalCurvePreset };
/**
 * All built-in signal curve presets in stable declaration order: migrated `linear`, `exp`, `log`, `ease`,
 * `smoothstep` plus new `step`, `gate` and `steep`. Each entry is frozen with expanded curve data and a deterministic
 * `iconPath` in the `SIGNAL_CURVE_ICON_VIEWBOX` (`0 0 24 24`) coordinate space. There is no active/selected preset
 * matching state; consumers render insert-only preset buttons or previews from this data.
 */
export declare const SIGNAL_CURVE_PRESETS: readonly SignalCurvePreset[];
/** Return all built-in signal curve presets in stable declaration order (the frozen `SIGNAL_CURVE_PRESETS`). */
export declare function listSignalCurvePresets(): readonly SignalCurvePreset[];
/**
 * Look up a built-in signal curve preset by exact id, case-insensitive id or case-insensitive display name;
 * returns `undefined` when unknown.
 */
export declare function getSignalCurvePreset(id: string): SignalCurvePreset | undefined;
