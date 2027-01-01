// Built-in color, gradient and palette presets plus a small id/name registry.
//
// Presets remain plain Color/Gradient/Palette values usable directly as ColorInput props. The registry adds
// discoverable metadata (id, name, category, tags, provenance) and optional lookup/resolution without changing how
// paint values resolve: strings stay colors, and preset ids are never parsed as color names by resolveColor.

import { color, gradient, type Color, type Gradient, type Palette } from './paint.js';

export {
	SIGNAL_CURVE_ICON_VIEWBOX,
	SIGNAL_CURVE_PRESETS,
	buildSignalCurveIconPath,
	getSignalCurvePreset,
	listSignalCurvePresets
} from './signal-curve-presets.js';
export type { SignalCurvePreset } from './signal-curve-presets.js';

/** Category metadata for built-in and custom gradient/palette presets. */
export type PresetCategory =
	| 'scientific'
	| 'sequential'
	| 'diverging'
	| 'qualitative'
	| 'warm'
	| 'cool'
	| 'pastel'
	| 'neon'
	| 'pride'
	| 'modern'
	| 'neutral';

/** Whether a preset's color data was authored by Kymo or derived from a third-party source. */
export type PresetOrigin = 'kymo' | 'third-party';

/**
 * Provenance and licensing metadata for a preset. Kymo-original presets use `origin: 'kymo'` and the project's MIT
 * license; third-party-derived presets name their source, URL, license and any sampling/role-assignment changes.
 */
export type PresetProvenance = {
	/** `kymo` for original presets, `third-party` for derived color data. */
	readonly origin: PresetOrigin;
	/** Human-readable source name for third-party data (for example `ColorBrewer 2.0`). */
	readonly source?: string;
	/** Authoritative source URL for third-party data. */
	readonly url?: string;
	/** License identifier or short description (for example `CC0-1.0`, `Apache-2.0` or `MIT`). */
	readonly license?: string;
	/** Short summary of changes made to third-party data (resampling, stop selection or role assignment). */
	readonly modifications?: string;
};

/** A named gradient preset with discoverable metadata and a ready-to-use `Gradient` value. */
export type GradientPreset = {
	/** Stable kebab-case identifier used for registry lookup. */
	readonly id: string;
	/** Discriminant for generic preset helpers. */
	readonly kind: 'gradient';
	/** Human-readable display name; also accepted by registry lookup. */
	readonly name: string;
	/** Short description of the gradient's visual character and typical use. */
	readonly description: string;
	/** Broad category used for grouping in pickers and galleries. */
	readonly category: PresetCategory;
	/** Searchable tags (mood, color family, accessibility, use case). */
	readonly tags: readonly string[];
	/** Provenance and licensing metadata. */
	readonly provenance: PresetProvenance;
	/** Gradient value accepted directly by any `ColorInput` paint field. */
	readonly gradient: Gradient;
};

/** A named palette preset with discoverable metadata and a semantic `Palette` role bundle. */
export type PalettePreset = {
	/** Stable kebab-case identifier used for registry lookup. */
	readonly id: string;
	/** Discriminant for generic preset helpers. */
	readonly kind: 'palette';
	/** Human-readable display name; also accepted by registry lookup. */
	readonly name: string;
	/** Short description of the palette's mood and roles. */
	readonly description: string;
	/** Broad category used for grouping in pickers and galleries. */
	readonly category: PresetCategory;
	/** Searchable tags (mood, color family, accessibility, use case). */
	readonly tags: readonly string[];
	/** Provenance and licensing metadata. */
	readonly provenance: PresetProvenance;
	/** Palette value accepted directly by layer `paint.palette` fields. */
	readonly palette: Palette;
};

/** Either built-in or custom gradient/palette preset metadata and value. */
export type Preset = GradientPreset | PalettePreset;

/** Options accepted by `PresetRegistry.registerGradient` and `PresetRegistry.registerPalette`. */
export type PresetRegisterOptions = {
	/**
	 * Replace an existing preset with the same id instead of throwing. Replacement keeps the original registration
	 * order. A display-name collision with a different id still throws. Default `false` (duplicates throw).
	 */
	override?: boolean;
};

function freezeGradientValue(value: Gradient): Gradient {
	if (Object.isFrozen(value) && Object.isFrozen(value.stops)) return value;
	const stops = Object.freeze(
		value.stops.map((stop) => {
			const colorSlot =
				typeof stop.color === 'string' ? stop.color : Object.freeze({ ...stop.color });
			return Object.freeze({ ...stop, color: colorSlot });
		})
	);
	return Object.freeze({ ...value, stops });
}

function freezeColorValue(value: Color): Color {
	if (Object.isFrozen(value)) return value;
	return Object.freeze({ ...value });
}

function freezePaletteValue(value: Palette): Palette {
	if (Object.isFrozen(value)) return value;
	const out: Palette = {};
	for (const [role, slot] of Object.entries(value)) {
		if (typeof slot === 'string') {
			out[role] = slot;
		} else if (slot && typeof slot === 'object') {
			if ('stops' in slot && Array.isArray(slot.stops)) {
				out[role] = freezeGradientValue(slot);
			} else {
				out[role] = freezeColorValue(slot as Color);
			}
		}
	}
	return Object.freeze(out);
}

const KYMO_PROVENANCE: PresetProvenance = Object.freeze({
	origin: 'kymo',
	license: 'MIT'
});

const VIRIDIS_FAMILY_PROVENANCE: PresetProvenance = Object.freeze({
	origin: 'third-party',
	source: 'Matplotlib viridis family (BIDS/colormap)',
	url: 'https://github.com/BIDS/colormap',
	license: 'CC0-1.0',
	modifications:
		'Sampled to 17 evenly spaced stops (t = 0, 1/16, ..., 1) from the 256-entry source table.'
});

const CIVIDIS_PROVENANCE: PresetProvenance = Object.freeze({
	origin: 'third-party',
	source: 'Cividis by Nuñez, Anderton and Renslow (Matplotlib table)',
	url: 'https://github.com/pnnl/cmaputil',
	license: 'BSD-3-Clause; Matplotlib License (BSD-compatible)',
	modifications:
		'Sampled to 17 evenly spaced stops (t = 0, 1/16, ..., 1) from the 256-entry Matplotlib table.'
});

const TURBO_PROVENANCE: PresetProvenance = Object.freeze({
	origin: 'third-party',
	source: 'Turbo colormap by Anton Mikhailov (Google LLC)',
	url: 'https://gist.github.com/mikhailov-work/ee72ba4191942acecc03fe6da94fc73f',
	license: 'Apache-2.0',
	modifications:
		'Sampled to 17 evenly spaced stops (t = 0, 1/16, ..., 1) from the 256-entry sRGB lookup table.'
});

function colorBrewerProvenance(modifications: string): PresetProvenance {
	return Object.freeze({
		origin: 'third-party',
		source: 'ColorBrewer 2.0 (Cynthia Brewer, Mark Harrower, The Pennsylvania State University)',
		url: 'https://colorbrewer2.org/',
		license: 'Apache-2.0',
		modifications
	});
}

/**
 * Transgender pride flag gradient preset: five evenly spaced stops cycling light blue, pink, white, pink and light
 * blue (`#5bcffa`, `#f5a9b8`, `#ffffff`, `#f5a9b8`, `#5bcffa`). Pass directly to any `ColorInput` paint field or as
 * `TransPalette.foreground`. Frozen; use `gradient()` to derive a modified copy.
 */
export const TransGradient = freezeGradientValue(
	gradient(['#5bcffa', '#f5a9b8', '#ffffff', '#f5a9b8', '#5bcffa'])
);

/**
 * Six-stop rainbow gradient preset (`#e40303`, `#ff8c00`, `#ffed00`, `#008026`, `#004dff`, `#750787`), evenly
 * spaced in OKLCh. Frozen; pass directly to any `ColorInput` paint field.
 */
export const RainbowGradient = freezeGradientValue(
	gradient(['#e40303', '#ff8c00', '#ffed00', '#008026', '#004dff', '#750787'])
);

/** Two-stop warm gradient preset from orange to rose (`#fb923c` to `#f43f5e`). Frozen. */
export const EmberGradient = freezeGradientValue(gradient(['#fb923c', '#f43f5e']));

/** Viridis perceptually uniform sequential gradient (17 sampled stops, dark violet to yellow). Frozen. */
export const ViridisGradient = freezeGradientValue(
	gradient([
		'#440154',
		'#48186a',
		'#472d7b',
		'#424086',
		'#3b528b',
		'#33638d',
		'#2c728e',
		'#26828e',
		'#21918c',
		'#1f9f88',
		'#27ad81',
		'#3dbc74',
		'#5cc863',
		'#81d34d',
		'#aadc32',
		'#d5e21a',
		'#fde725'
	])
);

/** Magma perceptually uniform sequential gradient (17 sampled stops, black to pale yellow). Frozen. */
export const MagmaGradient = freezeGradientValue(
	gradient([
		'#000004',
		'#0a0822',
		'#1d1147',
		'#36106b',
		'#51127c',
		'#6a1c81',
		'#832681',
		'#9c2e7f',
		'#b73779',
		'#cf4070',
		'#e55064',
		'#f4695c',
		'#fb8761',
		'#fea571',
		'#fec287',
		'#fde0a1',
		'#fcfdbf'
	])
);

/** Inferno perceptually uniform sequential gradient (17 sampled stops, black to pale yellow). Frozen. */
export const InfernoGradient = freezeGradientValue(
	gradient([
		'#000004',
		'#0b0724',
		'#210c4a',
		'#3d0965',
		'#57106e',
		'#71196e',
		'#8a226a',
		'#a32c61',
		'#bc3754',
		'#d04545',
		'#e35933',
		'#f1711f',
		'#f98c0a',
		'#fcaa0f',
		'#f9c932',
		'#f2e865',
		'#fcffa4'
	])
);

/** Plasma perceptually uniform sequential gradient (17 sampled stops, deep violet to yellow). Frozen. */
export const PlasmaGradient = freezeGradientValue(
	gradient([
		'#0d0887',
		'#310597',
		'#4c02a1',
		'#6600a7',
		'#7e03a8',
		'#9511a1',
		'#aa2395',
		'#bc3587',
		'#cc4778',
		'#d9586a',
		'#e56b5d',
		'#f07f4f',
		'#f89441',
		'#fdab33',
		'#fdc328',
		'#f9dd25',
		'#f0f921'
	])
);

/** Cividis color-vision-deficiency-friendly sequential gradient (17 sampled stops, navy to yellow). Frozen. */
export const CividisGradient = freezeGradientValue(
	gradient([
		'#00224e',
		'#002e6a',
		'#1a386f',
		'#32436d',
		'#434e6c',
		'#535a6d',
		'#61656f',
		'#6f7073',
		'#7d7c78',
		'#8b8778',
		'#9a9376',
		'#aaa073',
		'#bbad6d',
		'#ccba64',
		'#ddc858',
		'#efd748',
		'#fee838'
	])
);

/** Turbo improved-rainbow gradient (17 sampled stops, blue through green and yellow to red). Frozen. */
export const TurboGradient = freezeGradientValue(
	gradient([
		'#30123b',
		'#4040a2',
		'#466be3',
		'#4294ff',
		'#28bceb',
		'#18ddc2',
		'#32f298',
		'#6dfe62',
		'#a4fc3c',
		'#cbed34',
		'#ecd13a',
		'#fdae35',
		'#fb8122',
		'#ec530f',
		'#d23105',
		'#ac1701',
		'#7a0403'
	])
);

/** ColorBrewer 9-class Blues sequential gradient (pale blue to deep navy). Frozen. */
export const BrewerBluesGradient = freezeGradientValue(
	gradient([
		'#f7fbff',
		'#deebf7',
		'#c6dbef',
		'#9ecae1',
		'#6baed6',
		'#4292c6',
		'#2171b5',
		'#08519c',
		'#08306b'
	])
);

/** ColorBrewer 9-class Spectral diverging gradient (red through pale yellow to blue). Frozen. */
export const BrewerSpectralGradient = freezeGradientValue(
	gradient([
		'#d53e4f',
		'#f46d43',
		'#fdae61',
		'#fee08b',
		'#ffffbf',
		'#e6f598',
		'#abdda4',
		'#66c2a5',
		'#3288bd'
	])
);

/** Kymo original cool gradient: teal through blue to violet (`#00c9a7`, `#4d8dff`, `#b16cea`). Frozen. */
export const AuroraGradient = freezeGradientValue(gradient(['#00c9a7', '#4d8dff', '#b16cea']));

/** Kymo original pastel gradient: powder blue through lavender to blush pink. Frozen. */
export const PastelSkyGradient = freezeGradientValue(gradient(['#a8d8ff', '#c9b8ff', '#ffd6e8']));

/** Kymo original vivid neon gradient: aqua through cyan and purple to hot pink. Frozen. */
export const NeonDuskGradient = freezeGradientValue(
	gradient(['#00f5d4', '#00bbf9', '#9b5de5', '#f15bb5'])
);

/** Kymo original soft pastel rainbow gradient (six muted stops, coral through sky to lavender). Frozen. */
export const SoftRainbowGradient = freezeGradientValue(
	gradient(['#f7a8b8', '#fbc8a4', '#f8e8a6', '#b8e6b1', '#a9d6f5', '#c7b8ea'])
);

/**
 * Palette bundle with `foreground` set to `TransGradient` and `accent` set to pink (`#f5a9b8`); no `background` role.
 * Frozen; role values keep their original object identity (`TransPalette.foreground === TransGradient`).
 */
export const TransPalette = freezePaletteValue({
	foreground: TransGradient,
	accent: color('#f5a9b8')
} satisfies Palette);

/**
 * Palette bundle with `foreground` set to `RainbowGradient` and `accent` set to yellow (`#ffed00`); no `background`
 * role. Frozen; role values keep their original object identity (`RainbowPalette.foreground === RainbowGradient`).
 */
export const RainbowPalette = freezePaletteValue({
	foreground: RainbowGradient,
	accent: color('#ffed00')
} satisfies Palette);

/**
 * Palette bundle with `foreground` set to `EmberGradient` and `accent` set to amber (`#fbbf24`); no `background` role.
 * Frozen; role values keep their original object identity (`EmberPalette.foreground === EmberGradient`).
 */
export const EmberPalette = freezePaletteValue({
	foreground: EmberGradient,
	accent: color('#fbbf24')
} satisfies Palette);

/**
 * Neutral dark palette bundle: near-black `background` (`#07070d`), periwinkle `foreground` (`#7c8cf8`) and amber
 * `accent` (`#fbbf24`). Frozen; the default application palette.
 */
export const DefaultPalette = freezePaletteValue({
	background: color('#07070d'),
	foreground: color('#7c8cf8'),
	accent: color('#fbbf24')
} satisfies Palette);

/** Dark navy/purple UI palette: background `#080d1a`, blue-violet foreground `#7aa2ff`, mint accent `#64f4d2`. Frozen. */
export const MidnightPalette = freezePaletteValue({
	background: color('#080d1a'),
	foreground: color('#7aa2ff'),
	accent: color('#64f4d2')
} satisfies Palette);

/** Light UI palette: background `#f7f9fc`, slate foreground `#1f2937`, blue accent `#2563eb`. Frozen. */
export const DaylightPalette = freezePaletteValue({
	background: color('#f7f9fc'),
	foreground: color('#1f2937'),
	accent: color('#2563eb')
} satisfies Palette);

/** Dark pastel palette: background `#17131f`, `PastelSkyGradient` foreground, pink accent `#f9a8d4`. Frozen. */
export const PastelBloomPalette = freezePaletteValue({
	background: color('#17131f'),
	foreground: PastelSkyGradient,
	accent: color('#f9a8d4')
} satisfies Palette);

/** Near-black neon palette: background `#05060b`, `NeonDuskGradient` foreground, aqua accent `#00f5d4`. Frozen. */
export const NeonNoirPalette = freezePaletteValue({
	background: color('#05060b'),
	foreground: NeonDuskGradient,
	accent: color('#00f5d4')
} satisfies Palette);

/** Deep teal night palette: background `#06131c`, `AuroraGradient` foreground, aqua accent `#5eead4`. Frozen. */
export const AuroraNightPalette = freezePaletteValue({
	background: color('#06131c'),
	foreground: AuroraGradient,
	accent: color('#5eead4')
} satisfies Palette);

/** Dark soft pride palette: background `#16131c`, `SoftRainbowGradient` foreground, coral accent `#f7a8b8`. Frozen. */
export const SoftRainbowPalette = freezePaletteValue({
	background: color('#16131c'),
	foreground: SoftRainbowGradient,
	accent: color('#f7a8b8')
} satisfies Palette);

function categoricalPalette(hexes: readonly string[]): Palette {
	const palette: Palette = {};
	hexes.forEach((hex, index) => {
		palette[`series${index + 1}`] = color(hex);
	});
	if (hexes[0] !== undefined) palette.foreground = color(hexes[0]);
	if (hexes[1] !== undefined) palette.accent = color(hexes[1]);
	return palette;
}

/**
 * ColorBrewer Set2 qualitative palette: eight `series1`-`series8` roles (`#66c2a5`, `#fc8d62`, `#8da0cb`, `#e78ac3`,
 * `#a6d854`, `#ffd92f`, `#e5c494`, `#b3b3b3`) plus `foreground`/`accent` aliases for the first two. Frozen.
 */
export const BrewerSet2Palette = freezePaletteValue(
	categoricalPalette([
		'#66c2a5',
		'#fc8d62',
		'#8da0cb',
		'#e78ac3',
		'#a6d854',
		'#ffd92f',
		'#e5c494',
		'#b3b3b3'
	])
);

/**
 * ColorBrewer Dark2 qualitative palette: eight `series1`-`series8` roles (`#1b9e77`, `#d95f02`, `#7570b3`, `#e7298a`,
 * `#66a61e`, `#e6ab02`, `#a6761d`, `#666666`) plus `foreground`/`accent` aliases for the first two. Frozen.
 */
export const BrewerDark2Palette = freezePaletteValue(
	categoricalPalette([
		'#1b9e77',
		'#d95f02',
		'#7570b3',
		'#e7298a',
		'#66a61e',
		'#e6ab02',
		'#a6761d',
		'#666666'
	])
);

/**
 * ColorBrewer Blues palette: pale `#f7fbff` background, `BrewerBluesGradient` foreground and deep navy `#08519c`
 * accent. Frozen.
 */
export const BrewerBluesPalette = freezePaletteValue({
	background: color('#f7fbff'),
	foreground: BrewerBluesGradient,
	accent: color('#08519c')
} satisfies Palette);

/**
 * ColorBrewer Spectral palette: white `#ffffff` background, `BrewerSpectralGradient` foreground and blue `#3288bd`
 * accent. Frozen.
 */
export const BrewerSpectralPalette = freezePaletteValue({
	background: color('#ffffff'),
	foreground: BrewerSpectralGradient,
	accent: color('#3288bd')
} satisfies Palette);

function gradientPreset(preset: Omit<GradientPreset, 'kind'>): GradientPreset {
	return Object.freeze({
		...preset,
		kind: 'gradient',
		tags: Object.freeze([...preset.tags]),
		provenance: Object.freeze({ ...preset.provenance })
	});
}

function palettePreset(preset: Omit<PalettePreset, 'kind'>): PalettePreset {
	return Object.freeze({
		...preset,
		kind: 'palette',
		tags: Object.freeze([...preset.tags]),
		provenance: Object.freeze({ ...preset.provenance })
	});
}

/**
 * All built-in gradient presets in stable declaration order. Each entry is frozen and carries metadata plus its
 * ready-to-use `Gradient` value. Use `getGradientPreset`/`resolveGradientPreset` for id/name lookup or enumerate this
 * array to render a picker.
 */
export const GRADIENT_PRESETS: readonly GradientPreset[] = Object.freeze([
	gradientPreset({
		id: 'trans',
		name: 'Trans',
		description:
			'Transgender pride flag gradient cycling light blue, pink, white, pink and light blue.',
		category: 'pride',
		tags: ['pride', 'flag', 'soft', 'multi-stop'],
		provenance: KYMO_PROVENANCE,
		gradient: TransGradient
	}),
	gradientPreset({
		id: 'rainbow',
		name: 'Rainbow',
		description:
			'Six-stop rainbow flag gradient with vivid red, orange, yellow, green, blue and violet.',
		category: 'pride',
		tags: ['pride', 'flag', 'vivid', 'multi-stop'],
		provenance: KYMO_PROVENANCE,
		gradient: RainbowGradient
	}),
	gradientPreset({
		id: 'ember',
		name: 'Ember',
		description: 'Warm two-stop orange-to-rose gradient for energetic highlights and traces.',
		category: 'warm',
		tags: ['warm', 'orange', 'rose', 'two-stop'],
		provenance: KYMO_PROVENANCE,
		gradient: EmberGradient
	}),
	gradientPreset({
		id: 'viridis',
		name: 'Viridis',
		description:
			'Perceptually uniform sequential colormap from deep violet through teal to bright yellow.',
		category: 'scientific',
		tags: ['sequential', 'perceptually-uniform', 'colorblind-friendly', 'scientific'],
		provenance: VIRIDIS_FAMILY_PROVENANCE,
		gradient: ViridisGradient
	}),
	gradientPreset({
		id: 'magma',
		name: 'Magma',
		description:
			'Perceptually uniform sequential colormap from near-black through purple and orange to cream.',
		category: 'scientific',
		tags: ['sequential', 'perceptually-uniform', 'warm', 'scientific'],
		provenance: VIRIDIS_FAMILY_PROVENANCE,
		gradient: MagmaGradient
	}),
	gradientPreset({
		id: 'inferno',
		name: 'Inferno',
		description:
			'Perceptually uniform sequential colormap from near-black through red and orange to pale yellow.',
		category: 'scientific',
		tags: ['sequential', 'perceptually-uniform', 'warm', 'scientific'],
		provenance: VIRIDIS_FAMILY_PROVENANCE,
		gradient: InfernoGradient
	}),
	gradientPreset({
		id: 'plasma',
		name: 'Plasma',
		description:
			'Perceptually uniform sequential colormap from deep violet through magenta to bright yellow.',
		category: 'scientific',
		tags: ['sequential', 'perceptually-uniform', 'vivid', 'scientific'],
		provenance: VIRIDIS_FAMILY_PROVENANCE,
		gradient: PlasmaGradient
	}),
	gradientPreset({
		id: 'cividis',
		name: 'Cividis',
		description:
			'Color-vision-deficiency-friendly sequential colormap from navy through grey-blue to yellow.',
		category: 'scientific',
		tags: ['sequential', 'perceptually-uniform', 'colorblind-friendly', 'scientific'],
		provenance: CIVIDIS_PROVENANCE,
		gradient: CividisGradient
	}),
	gradientPreset({
		id: 'turbo',
		name: 'Turbo',
		description:
			'Improved rainbow colormap with smoother transitions from blue through green and yellow to red.',
		category: 'scientific',
		tags: ['rainbow', 'vivid', 'colorblind-friendly', 'scientific'],
		provenance: TURBO_PROVENANCE,
		gradient: TurboGradient
	}),
	gradientPreset({
		id: 'brewer-blues',
		name: 'Brewer Blues',
		description:
			'ColorBrewer sequential Blues scheme as a nine-stop pale-blue to deep-navy gradient.',
		category: 'sequential',
		tags: ['sequential', 'blue', 'colorbrewer', 'scientific'],
		provenance: colorBrewerProvenance(
			'9-class Blues scheme used directly as nine evenly spaced stops.'
		),
		gradient: BrewerBluesGradient
	}),
	gradientPreset({
		id: 'brewer-spectral',
		name: 'Brewer Spectral',
		description: 'ColorBrewer diverging Spectral scheme from red through pale yellow to blue.',
		category: 'diverging',
		tags: ['diverging', 'rainbow', 'colorbrewer', 'scientific'],
		provenance: colorBrewerProvenance(
			'9-class Spectral scheme used directly as nine evenly spaced stops.'
		),
		gradient: BrewerSpectralGradient
	}),
	gradientPreset({
		id: 'aurora',
		name: 'Aurora',
		description: 'Kymo original cool gradient from teal through blue to violet.',
		category: 'cool',
		tags: ['cool', 'teal', 'violet', 'modern'],
		provenance: KYMO_PROVENANCE,
		gradient: AuroraGradient
	}),
	gradientPreset({
		id: 'pastel-sky',
		name: 'Pastel Sky',
		description:
			'Kymo original soft pastel gradient from powder blue through lavender to blush pink.',
		category: 'pastel',
		tags: ['pastel', 'soft', 'light', 'modern'],
		provenance: KYMO_PROVENANCE,
		gradient: PastelSkyGradient
	}),
	gradientPreset({
		id: 'neon-dusk',
		name: 'Neon Dusk',
		description:
			'Kymo original vivid neon gradient from aqua through cyan and purple to hot pink.',
		category: 'neon',
		tags: ['neon', 'vivid', 'cyan', 'magenta'],
		provenance: KYMO_PROVENANCE,
		gradient: NeonDuskGradient
	}),
	gradientPreset({
		id: 'soft-rainbow',
		name: 'Soft Rainbow',
		description:
			'Kymo original muted pastel rainbow gradient with six soft coral-to-lavender stops.',
		category: 'pride',
		tags: ['pride', 'pastel', 'soft', 'multi-stop'],
		provenance: KYMO_PROVENANCE,
		gradient: SoftRainbowGradient
	})
]);

/**
 * All built-in palette presets in stable declaration order. Each entry is frozen and carries metadata plus its
 * semantic `Palette` role bundle. Use `getPalettePreset`/`resolvePalettePreset` for id/name lookup.
 */
export const PALETTE_PRESETS: readonly PalettePreset[] = Object.freeze([
	palettePreset({
		id: 'default',
		name: 'Default',
		description:
			'Neutral dark palette with near-black background, periwinkle foreground and amber accent.',
		category: 'neutral',
		tags: ['dark', 'neutral', 'periwinkle', 'amber', 'ui'],
		provenance: KYMO_PROVENANCE,
		palette: DefaultPalette
	}),
	palettePreset({
		id: 'trans',
		name: 'Trans',
		description:
			'Transgender pride palette with the Trans gradient foreground and pink accent.',
		category: 'pride',
		tags: ['pride', 'flag', 'soft', 'gradient'],
		provenance: KYMO_PROVENANCE,
		palette: TransPalette
	}),
	palettePreset({
		id: 'rainbow',
		name: 'Rainbow',
		description:
			'Rainbow pride palette with the six-stop Rainbow gradient foreground and yellow accent.',
		category: 'pride',
		tags: ['pride', 'flag', 'vivid', 'gradient'],
		provenance: KYMO_PROVENANCE,
		palette: RainbowPalette
	}),
	palettePreset({
		id: 'ember',
		name: 'Ember',
		description:
			'Warm palette with the orange-to-rose Ember gradient foreground and amber accent.',
		category: 'warm',
		tags: ['warm', 'orange', 'rose', 'gradient'],
		provenance: KYMO_PROVENANCE,
		palette: EmberPalette
	}),
	palettePreset({
		id: 'midnight',
		name: 'Midnight',
		description:
			'Dark navy UI and visualizer palette with blue-violet foreground and mint accent.',
		category: 'modern',
		tags: ['dark', 'navy', 'blue', 'mint', 'ui'],
		provenance: KYMO_PROVENANCE,
		palette: MidnightPalette
	}),
	palettePreset({
		id: 'daylight',
		name: 'Daylight',
		description:
			'Light UI palette with an off-white background, slate foreground and accessible blue accent.',
		category: 'modern',
		tags: ['light', 'ui', 'accessible', 'slate'],
		provenance: KYMO_PROVENANCE,
		palette: DaylightPalette
	}),
	palettePreset({
		id: 'pastel-bloom',
		name: 'Pastel Bloom',
		description: 'Dark pastel palette with the Pastel Sky gradient foreground and pink accent.',
		category: 'pastel',
		tags: ['dark', 'pastel', 'soft', 'gradient', 'ui'],
		provenance: KYMO_PROVENANCE,
		palette: PastelBloomPalette
	}),
	palettePreset({
		id: 'neon-noir',
		name: 'Neon Noir',
		description:
			'Near-black neon palette with the Neon Dusk gradient foreground and aqua accent.',
		category: 'neon',
		tags: ['dark', 'neon', 'vivid', 'gradient'],
		provenance: KYMO_PROVENANCE,
		palette: NeonNoirPalette
	}),
	palettePreset({
		id: 'aurora-night',
		name: 'Aurora Night',
		description: 'Deep teal night palette with the Aurora gradient foreground and aqua accent.',
		category: 'cool',
		tags: ['dark', 'cool', 'aurora', 'gradient'],
		provenance: KYMO_PROVENANCE,
		palette: AuroraNightPalette
	}),
	palettePreset({
		id: 'soft-rainbow',
		name: 'Soft Rainbow',
		description:
			'Dark pastel pride palette with the Soft Rainbow gradient foreground and coral accent.',
		category: 'pride',
		tags: ['dark', 'pride', 'pastel', 'gradient'],
		provenance: KYMO_PROVENANCE,
		palette: SoftRainbowPalette
	}),
	palettePreset({
		id: 'brewer-set2',
		name: 'Brewer Set 2',
		description:
			'ColorBrewer Set2 qualitative palette with eight series roles and foreground/accent aliases.',
		category: 'qualitative',
		tags: ['qualitative', 'categorical', 'colorbrewer', 'series'],
		provenance: colorBrewerProvenance(
			'8-class Set2 scheme colors assigned to series1-series8 roles plus foreground/accent aliases.'
		),
		palette: BrewerSet2Palette
	}),
	palettePreset({
		id: 'brewer-dark2',
		name: 'Brewer Dark 2',
		description:
			'ColorBrewer Dark2 qualitative palette with eight saturated series roles and foreground/accent aliases.',
		category: 'qualitative',
		tags: ['qualitative', 'categorical', 'dark', 'colorbrewer', 'series'],
		provenance: colorBrewerProvenance(
			'8-class Dark2 scheme colors assigned to series1-series8 roles plus foreground/accent aliases.'
		),
		palette: BrewerDark2Palette
	}),
	palettePreset({
		id: 'brewer-blues',
		name: 'Brewer Blues',
		description:
			'Light ColorBrewer palette pairing a pale blue background with the Blues gradient foreground.',
		category: 'sequential',
		tags: ['light', 'blue', 'sequential', 'colorbrewer'],
		provenance: colorBrewerProvenance(
			'Roles composed by Kymo from the 9-class Blues scheme colors and gradient.'
		),
		palette: BrewerBluesPalette
	}),
	palettePreset({
		id: 'brewer-spectral',
		name: 'Brewer Spectral',
		description:
			'Light ColorBrewer palette pairing a white background with the Spectral diverging gradient.',
		category: 'diverging',
		tags: ['light', 'diverging', 'rainbow', 'colorbrewer'],
		provenance: colorBrewerProvenance(
			'Roles composed by Kymo from the 9-class Spectral scheme colors and gradient.'
		),
		palette: BrewerSpectralPalette
	})
]);

const KEBAB_ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function presetNameKey(name: string): string {
	return name.trim().toLowerCase();
}

function findPreset<T extends { readonly id: string; readonly name: string }>(
	entries: Map<string, T>,
	query: string
): T | undefined {
	if (typeof query !== 'string') return undefined;
	const trimmed = query.trim();
	if (trimmed.length === 0) return undefined;
	const lower = trimmed.toLowerCase();
	const direct = entries.get(trimmed) ?? entries.get(lower);
	if (direct) return direct;
	for (const preset of entries.values()) {
		if (presetNameKey(preset.name) === lower) return preset;
	}
	return undefined;
}

function assertPresetMetadata(
	kind: 'Gradient' | 'Palette',
	preset: {
		id: string;
		name: string;
		description: string;
		category: string;
		tags: readonly string[];
		provenance: PresetProvenance;
	}
): void {
	if (!preset || typeof preset !== 'object') {
		throw new Error(`${kind} preset must be an object`);
	}
	if (typeof preset.id !== 'string' || !KEBAB_ID_RE.test(preset.id)) {
		throw new Error(`${kind} preset id must be a non-empty kebab-case string`);
	}
	if (typeof preset.name !== 'string' || preset.name.trim().length === 0) {
		throw new Error(`${kind} preset "${preset.id}" needs a non-empty name`);
	}
	if (typeof preset.description !== 'string' || preset.description.trim().length === 0) {
		throw new Error(`${kind} preset "${preset.id}" needs a non-empty description`);
	}
	if (typeof preset.category !== 'string' || preset.category.trim().length === 0) {
		throw new Error(`${kind} preset "${preset.id}" needs a category`);
	}
	if (!Array.isArray(preset.tags) || preset.tags.some((tag) => typeof tag !== 'string')) {
		throw new Error(`${kind} preset "${preset.id}" needs a string tags array`);
	}
	if (
		!preset.provenance ||
		typeof preset.provenance !== 'object' ||
		(preset.provenance.origin !== 'kymo' && preset.provenance.origin !== 'third-party')
	) {
		throw new Error(
			`${kind} preset "${preset.id}" needs provenance with origin "kymo" or "third-party"`
		);
	}
}

function validateGradientPreset(preset: GradientPreset): void {
	assertPresetMetadata('Gradient', preset);
	if (
		!preset.gradient ||
		typeof preset.gradient !== 'object' ||
		!Array.isArray(preset.gradient.stops) ||
		preset.gradient.stops.length === 0
	) {
		throw new Error(`Gradient preset "${preset.id}" needs a gradient with at least one stop`);
	}
}

function validatePalettePreset(preset: PalettePreset): void {
	assertPresetMetadata('Palette', preset);
	if (
		!preset.palette ||
		typeof preset.palette !== 'object' ||
		Array.isArray(preset.palette) ||
		Object.keys(preset.palette).length === 0
	) {
		throw new Error(`Palette preset "${preset.id}" needs a palette with at least one role`);
	}
}

function findNameCollision<T extends { readonly id: string; readonly name: string }>(
	entries: Map<string, T>,
	name: string,
	ownId: string
): T | undefined {
	const key = presetNameKey(name);
	for (const preset of entries.values()) {
		if (preset.id !== ownId && presetNameKey(preset.name) === key) return preset;
	}
	return undefined;
}

/**
 * Mutable registry mapping stable ids and display names to gradient and palette presets. Starts empty; use
 * `createDefaultPresetRegistry()` for the built-in set, then register custom presets or override an existing id.
 * Lookup checks exact id, then lowercase id, then case-insensitive display name. Duplicate ids or display names throw
 * unless `{ override: true }` replaces the same id.
 */
export class PresetRegistry {
	readonly #gradients = new Map<string, GradientPreset>();
	readonly #palettes = new Map<string, PalettePreset>();

	/**
	 * Register a gradient preset under its kebab-case id. Throws on invalid metadata/preset shape, a duplicate id
	 * (unless `options.override` is true) or a display-name collision with a different id. Returns `this` for chaining.
	 */
	registerGradient(preset: GradientPreset, options: PresetRegisterOptions = {}): this {
		validateGradientPreset(preset);
		if (this.#gradients.has(preset.id) && !options.override) {
			throw new Error(`Gradient preset "${preset.id}" is already registered`);
		}
		const nameCollision = findNameCollision(this.#gradients, preset.name, preset.id);
		if (nameCollision) {
			throw new Error(
				`Gradient preset name "${preset.name}" is already used by "${nameCollision.id}"`
			);
		}
		this.#gradients.set(preset.id, preset);
		return this;
	}

	/**
	 * Register a palette preset under its kebab-case id. Throws on invalid metadata/preset shape, a duplicate id
	 * (unless `options.override` is true) or a display-name collision with a different id. Returns `this` for chaining.
	 */
	registerPalette(preset: PalettePreset, options: PresetRegisterOptions = {}): this {
		validatePalettePreset(preset);
		if (this.#palettes.has(preset.id) && !options.override) {
			throw new Error(`Palette preset "${preset.id}" is already registered`);
		}
		const nameCollision = findNameCollision(this.#palettes, preset.name, preset.id);
		if (nameCollision) {
			throw new Error(
				`Palette preset name "${preset.name}" is already used by "${nameCollision.id}"`
			);
		}
		this.#palettes.set(preset.id, preset);
		return this;
	}

	/** Look up a gradient preset by exact id, case-insensitive id or display name; `undefined` when unknown. */
	getGradient(idOrName: string): GradientPreset | undefined {
		return findPreset(this.#gradients, idOrName);
	}

	/** Look up a palette preset by exact id, case-insensitive id or display name; `undefined` when unknown. */
	getPalette(idOrName: string): PalettePreset | undefined {
		return findPreset(this.#palettes, idOrName);
	}

	/** Resolve a gradient preset to its ready-to-use `Gradient` value, or `undefined` when unknown. */
	resolveGradient(idOrName: string): Gradient | undefined {
		return this.getGradient(idOrName)?.gradient;
	}

	/** Resolve a palette preset to its ready-to-use `Palette` value, or `undefined` when unknown. */
	resolvePalette(idOrName: string): Palette | undefined {
		return this.getPalette(idOrName)?.palette;
	}

	/** Return true when a gradient preset matches the id or display name. */
	hasGradient(idOrName: string): boolean {
		return this.getGradient(idOrName) !== undefined;
	}

	/** Return true when a palette preset matches the id or display name. */
	hasPalette(idOrName: string): boolean {
		return this.getPalette(idOrName) !== undefined;
	}

	/** Return all registered gradient presets in registration order. */
	listGradients(): readonly GradientPreset[] {
		return Object.freeze([...this.#gradients.values()]);
	}

	/** Return all registered palette presets in registration order. */
	listPalettes(): readonly PalettePreset[] {
		return Object.freeze([...this.#palettes.values()]);
	}
}

/** Create a fresh mutable registry pre-populated with every built-in gradient and palette preset. */
export function createDefaultPresetRegistry(): PresetRegistry {
	const registry = new PresetRegistry();
	for (const preset of GRADIENT_PRESETS) registry.registerGradient(preset);
	for (const preset of PALETTE_PRESETS) registry.registerPalette(preset);
	return registry;
}

const builtInGradients = new Map(GRADIENT_PRESETS.map((preset) => [preset.id, preset] as const));
const builtInPalettes = new Map(PALETTE_PRESETS.map((preset) => [preset.id, preset] as const));

/** Return all built-in gradient presets in stable declaration order (the frozen `GRADIENT_PRESETS` array). */
export function listGradientPresets(): readonly GradientPreset[] {
	return GRADIENT_PRESETS;
}

/** Return all built-in palette presets in stable declaration order (the frozen `PALETTE_PRESETS` array). */
export function listPalettePresets(): readonly PalettePreset[] {
	return PALETTE_PRESETS;
}

/** Look up a built-in gradient preset by stable id, case-insensitive id or display name; `undefined` when unknown. */
export function getGradientPreset(idOrName: string): GradientPreset | undefined {
	return findPreset(builtInGradients, idOrName);
}

/** Look up a built-in palette preset by stable id, case-insensitive id or display name; `undefined` when unknown. */
export function getPalettePreset(idOrName: string): PalettePreset | undefined {
	return findPreset(builtInPalettes, idOrName);
}

/**
 * Resolve a built-in gradient preset by id or name to its `Gradient` value (accepted directly as a `ColorInput`
 * paint value), or `undefined` when unknown. Use `resolveColor` for a resolved ramp/LUT.
 */
export function resolveGradientPreset(idOrName: string): Gradient | undefined {
	return getGradientPreset(idOrName)?.gradient;
}

/**
 * Resolve a built-in palette preset by id or name to its `Palette` role bundle (accepted directly as a layer
 * `paint.palette`), or `undefined` when unknown.
 */
export function resolvePalettePreset(idOrName: string): Palette | undefined {
	return getPalettePreset(idOrName)?.palette;
}
