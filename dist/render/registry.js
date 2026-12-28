import { LayerRegistry } from '../core/layer.js';
import { videoDefinition } from './layers/video.js';
import { spectrumDefinition } from './layers/spectrum.js';
import { radialDefinition } from './layers/radial.js';
import { oscilloscopeDefinition } from './layers/oscilloscope.js';
import { lookaheadDefinition } from './layers/lookahead-waveform.js';
import { goniometerDefinition } from './layers/goniometer.js';
import { spatialMetersDefinition } from './layers/spatial-meters.js';
import { psyscopeDefinition } from './layers/psyscope.js';
/**
 * Create a new {@link LayerRegistry} pre-populated with the eight built-in Kymo layer definitions: `video`,
 * `spectrum`, `radial-spectrum`, `oscilloscope`, `lookahead-waveform`, `goniometer`, `spatial-meters` and `psyscope`.
 * Each call returns an independent registry; register custom definitions on it or build a custom registry instead.
 * `Scene` requires an explicit registry and throws when none is supplied.
 */
export function createDefaultRegistry() {
    return new LayerRegistry()
        .register(videoDefinition)
        .register(spectrumDefinition)
        .register(radialDefinition)
        .register(oscilloscopeDefinition)
        .register(lookaheadDefinition)
        .register(goniometerDefinition)
        .register(spatialMetersDefinition)
        .register(psyscopeDefinition);
}
export { videoDefinition, spectrumDefinition, radialDefinition, oscilloscopeDefinition, lookaheadDefinition, goniometerDefinition, spatialMetersDefinition, psyscopeDefinition };
