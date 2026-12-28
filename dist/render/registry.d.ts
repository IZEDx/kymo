import { LayerRegistry } from '../core/layer.js';
import { videoDefinition } from './layers/video.js';
import { spectrumDefinition } from './layers/spectrum.js';
import { radialDefinition } from './layers/radial.js';
import { oscilloscopeDefinition } from './layers/oscilloscope.js';
import { lookaheadDefinition } from './layers/lookahead-waveform.js';
import { goniometerDefinition } from './layers/goniometer.js';
import { spatialMetersDefinition } from './layers/spatial-meters.js';
import { psyscopeDefinition } from './layers/psyscope.js';
<<<<<<< HEAD
import { levelDefinition } from './layers/level.js';
import { shapeDefinition } from './layers/shape.js';
/**
<<<<<<< HEAD
 * Create a new {@link LayerRegistry} pre-populated with the eight built-in Kymo layer definitions: `video`,
 * `spectrum`, `radial-spectrum`, `oscilloscope`, `lookahead-waveform`, `goniometer`, `spatial-meters` and `psyscope`.
 * Each call returns an independent registry; register custom definitions on it or build a custom registry instead.
 * `Scene` requires an explicit registry and throws when none is supplied.
 */
export declare function createDefaultRegistry(): LayerRegistry;
export { videoDefinition, spectrumDefinition, radialDefinition, oscilloscopeDefinition, lookaheadDefinition, goniometerDefinition, spatialMetersDefinition, psyscopeDefinition };
=======
 * Create a new {@link LayerRegistry} pre-populated with the ten built-in Kymo layer definitions: `backdrop`,
 * `spectrum`, `radial-spectrum`, `oscilloscope`, `lookahead-waveform`, `goniometer`, `spatial-meters`, `psyscope`,
 * `level` and `shape`. Each call returns an independent registry; register custom definitions on it or build a
 * custom registry instead. `Scene` requires an explicit registry and throws when none is supplied.
 */
export declare function createDefaultRegistry(): LayerRegistry;
export { backdropDefinition, spectrumDefinition, radialDefinition, oscilloscopeDefinition, lookaheadDefinition, goniometerDefinition, spatialMetersDefinition, psyscopeDefinition, levelDefinition, shapeDefinition };
>>>>>>> feat/level-layer
=======
import { textDefinition } from './layers/text.js';
/**
 * Create a new {@link LayerRegistry} pre-populated with the nine built-in Kymo layer definitions: `backdrop`,
 * `spectrum`, `radial-spectrum`, `oscilloscope`, `lookahead-waveform`, `goniometer`, `spatial-meters`, `psyscope` and
 * `text`. Each call returns an independent registry; register custom definitions on it or build a custom registry
 * instead. `Scene` requires an explicit registry and throws when none is supplied.
 */
export declare function createDefaultRegistry(): LayerRegistry;
export { backdropDefinition, spectrumDefinition, radialDefinition, oscilloscopeDefinition, lookaheadDefinition, goniometerDefinition, spatialMetersDefinition, psyscopeDefinition, textDefinition };
>>>>>>> feat/text-layer
