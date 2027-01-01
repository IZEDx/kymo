// Frozen, Node-safe signal curve preset catalogue: migrated built-in curves plus new step/gate/steep shapes.
// Every preset stores expanded curve data and a deterministic SVG icon path generated from the same evaluation.

import {
	SIGNAL_CURVE_ICON_VIEWBOX,
	buildSignalCurveIconPath,
	type SignalCurve,
	type SignalCurvePreset
} from './signal-curve.js';

export { SIGNAL_CURVE_ICON_VIEWBOX, buildSignalCurveIconPath };
export type { SignalCurvePreset };

function freezeCurve(curve: SignalCurve): SignalCurve {
	return Object.freeze({
		points: Object.freeze(curve.points.map((point) => Object.freeze({ ...point }))),
		segments: Object.freeze(curve.segments.map((segment) => Object.freeze({ ...segment })))
	}) as unknown as SignalCurve;
}

function defineCurve(
	points: ReadonlyArray<readonly [number, number]>,
	curvatures: readonly number[]
): SignalCurve {
	const curve = freezeCurve({
		points: points.map(([x, y]) => ({ x, y })),
		segments: curvatures.map((curvature) => ({ curvature }))
	});
	return curve;
}

const LINEAR_CURVE = defineCurve(
	[
		[0, 0],
		[1, 1]
	],
	[0]
);
const EXP_CURVE = defineCurve(
	[
		[0, 0],
		[1, 1]
	],
	[-1]
);
const LOG_CURVE = defineCurve(
	[
		[0, 0],
		[1, 1]
	],
	[1]
);
const EASE_CURVE = defineCurve(
	[
		[0, 0],
		[0.25, 0.1582],
		[0.5, 0.5005],
		[0.75, 0.8431],
		[1, 1]
	],
	[-0.886, -0.1615, 0.1387, 0.8996]
);
const SMOOTHSTEP_CURVE = defineCurve(
	[
		[0, 0],
		[0.2, 0.0531],
		[0.4, 0.3216],
		[0.6, 0.6853],
		[0.8, 0.9469],
		[1, 1]
	],
	[-1, -0.3008, -0.0468, 0.2503, 1]
);
const STEP_CURVE = defineCurve(
	[
		[0, 0],
		[0.5, 0],
		[0.505, 1],
		[1, 1]
	],
	[0, 0, 0]
);
const GATE_CURVE = defineCurve(
	[
		[0, 0],
		[0.45, 0],
		[0.55, 1],
		[1, 1]
	],
	[0, 0, 0]
);
const STEEP_CURVE = defineCurve(
	[
		[0, 0],
		[0.5, 0.5],
		[1, 1]
	],
	[-1, 1]
);

function definePreset(input: {
	id: string;
	name: string;
	description: string;
	curve: SignalCurve;
}): SignalCurvePreset {
	const iconPath = buildSignalCurveIconPath(input.curve);
	return Object.freeze({
		id: input.id,
		name: input.name,
		description: input.description,
		curve: input.curve,
		iconPath,
		iconViewBox: SIGNAL_CURVE_ICON_VIEWBOX
	});
}

/**
 * All built-in signal curve presets in stable declaration order: migrated `linear`, `exp`, `log`, `ease`,
 * `smoothstep` plus new `step`, `gate` and `steep`. Each entry is frozen with expanded curve data and a deterministic
 * `iconPath` in the `SIGNAL_CURVE_ICON_VIEWBOX` (`0 0 24 24`) coordinate space. There is no active/selected preset
 * matching state; consumers render insert-only preset buttons or previews from this data.
 */
export const SIGNAL_CURVE_PRESETS: readonly SignalCurvePreset[] = Object.freeze([
	definePreset({
		id: 'linear',
		name: 'Linear',
		description: 'Exact identity mapping y = x.',
		curve: LINEAR_CURVE
	}),
	definePreset({
		id: 'exp',
		name: 'Exponential',
		description: 'Exact quadratic ease-in y = x².',
		curve: EXP_CURVE
	}),
	definePreset({
		id: 'log',
		name: 'Logarithmic',
		description: 'Exact quadratic ease-out y = 2x - x².',
		curve: LOG_CURVE
	}),
	definePreset({
		id: 'ease',
		name: 'Ease',
		description: 'Cubic ease-in-out approximation.',
		curve: EASE_CURVE
	}),
	definePreset({
		id: 'smoothstep',
		name: 'Smoothstep',
		description: 'Quintic smoothstep approximation.',
		curve: SMOOTHSTEP_CURVE
	}),
	definePreset({
		id: 'step',
		name: 'Step',
		description: 'Flat low, near-vertical switch, flat high.',
		curve: STEP_CURVE
	}),
	definePreset({
		id: 'gate',
		name: 'Gate',
		description: 'Flat low/high with a linear gate opening.',
		curve: GATE_CURVE
	}),
	definePreset({
		id: 'steep',
		name: 'Steep',
		description: 'Symmetric steep S-curve around midpoint.',
		curve: STEEP_CURVE
	})
]);

const presetById = new Map<string, SignalCurvePreset>();
for (const preset of SIGNAL_CURVE_PRESETS) presetById.set(preset.id, preset);

/** Return all built-in signal curve presets in stable declaration order (the frozen `SIGNAL_CURVE_PRESETS`). */
export function listSignalCurvePresets(): readonly SignalCurvePreset[] {
	return SIGNAL_CURVE_PRESETS;
}

/**
 * Look up a built-in signal curve preset by exact id, case-insensitive id or case-insensitive display name;
 * returns `undefined` when unknown.
 */
export function getSignalCurvePreset(id: string): SignalCurvePreset | undefined {
	if (typeof id !== 'string') return undefined;
	const trimmed = id.trim();
	if (trimmed.length === 0) return undefined;
	const direct = presetById.get(trimmed) ?? presetById.get(trimmed.toLowerCase());
	if (direct) return direct;
	const lower = trimmed.toLowerCase();
	for (const preset of SIGNAL_CURVE_PRESETS) {
		if (preset.name.trim().toLowerCase() === lower) return preset;
	}
	return undefined;
}
