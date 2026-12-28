import { LayerRegistry } from '../core/layer.js';
import { videoDefinition } from './layers/video.js';
import { imageDefinition } from './layers/image.js';
import { levelDefinition } from './layers/level.js';
import { shapeDefinition } from './layers/shape.js';
import { textDefinition } from './layers/text.js';
import { spectrumDefinition } from './layers/spectrum.js';
import { radialDefinition } from './layers/radial.js';
import { oscilloscopeDefinition } from './layers/oscilloscope.js';
import { lookaheadDefinition } from './layers/lookahead-waveform.js';
import { psyscopeDefinition } from './layers/psyscope.js';
import { goniometerDefinition } from './layers/goniometer.js';
import { spatialMetersDefinition } from './layers/spatial-meters.js';
/**
 * Create a new {@link LayerRegistry} pre-populated with the twelve built-in Kymo layer definitions: `video`,
 * `image`, `level`, `shape`, `text`, `spectrum`, `radial-spectrum`, `oscilloscope`, `lookahead-waveform`,
 * `psyscope`, `goniometer` and `spatial-meters`. Each call returns an independent registry; register custom
 * definitions on it or build a custom registry instead. `Scene` requires an explicit registry and throws when none
 * is supplied.
 */
export function createDefaultRegistry() {
    return new LayerRegistry()
        .register(videoDefinition)
        .register(imageDefinition)
        .register(levelDefinition)
        .register(shapeDefinition)
        .register(textDefinition)
        .register(spectrumDefinition)
        .register(radialDefinition)
        .register(oscilloscopeDefinition)
        .register(lookaheadDefinition)
        .register(psyscopeDefinition)
        .register(goniometerDefinition)
        .register(spatialMetersDefinition);
}
export { videoDefinition, imageDefinition, spectrumDefinition, radialDefinition, oscilloscopeDefinition, lookaheadDefinition, goniometerDefinition, spatialMetersDefinition, psyscopeDefinition, levelDefinition, shapeDefinition, textDefinition };
