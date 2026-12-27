# Credits and notices

## Demo audio

The Kymo demo includes the tracks below under `static/tracks/`. They are used with permission in the Kymo demo
application only. Any use outside the demo is not covered by that permission, and the original copyright and all
other rights remain with the respective creators. Track titles are represented by their file names.

| File                                | Creator    | Source                            |
| ----------------------------------- | ---------- | --------------------------------- |
| `static/tracks/dont_wake_us_up.mp3` | ized       | https://soundcloud.com/iized      |
| `static/tracks/lsd.mp3`             | ized       | https://soundcloud.com/iized      |
| `static/tracks/sem_voce.mp3`        | ized       | https://soundcloud.com/iized      |
| `static/tracks/worth_it.m4a`        | NAVEISDEAD | https://soundcloud.com/naveisdead |

## Built-in color presets

Kymo's preset metadata records the same provenance and license information in `src/lib/core/presets.ts` and exposes
it through the `provenance` field of `GRADIENT_PRESETS` and `PALETTE_PRESETS`. Full third-party license texts and
attribution notices are checked in under `LICENSES/`: [Apache-2.0.txt](LICENSES/Apache-2.0.txt),
[Turbo.txt](LICENSES/Turbo.txt), [BSD-3-Clause.txt](LICENSES/BSD-3-Clause.txt), [Matplotlib.txt](LICENSES/Matplotlib.txt)
and [ColorBrewer.txt](LICENSES/ColorBrewer.txt).

### Kymo-original presets

The following presets are authored by Kymo and distributed under Kymo's MIT License (see [LICENSE](LICENSE)):

- Gradients: `trans` (`TransGradient`), `rainbow` (`RainbowGradient`), `ember` (`EmberGradient`), `aurora`
  (`AuroraGradient`), `pastel-sky` (`PastelSkyGradient`), `neon-dusk` (`NeonDuskGradient`) and `soft-rainbow`
  (`SoftRainbowGradient`).
- Palettes: `default` (`DefaultPalette`), `trans` (`TransPalette`), `rainbow` (`RainbowPalette`), `ember`
  (`EmberPalette`), `midnight` (`MidnightPalette`), `daylight` (`DaylightPalette`), `pastel-bloom`
  (`PastelBloomPalette`), `neon-noir` (`NeonNoirPalette`), `aurora-night` (`AuroraNightPalette`) and `soft-rainbow`
  (`SoftRainbowPalette`).

The trans and rainbow gradients are original Kymo encodings inspired by their respective pride flags; they are not
copied from a third-party color dataset.

### Viridis family: Viridis, Magma, Inferno and Plasma

- Presets: gradient `viridis` (`ViridisGradient`), `magma` (`MagmaGradient`), `inferno` (`InfernoGradient`) and
  `plasma` (`PlasmaGradient`).
- Source: BIDS/colormap, `https://github.com/BIDS/colormap/blob/master/colormaps.py`, also distributed in Matplotlib's
  `_cm_listed.py` (`https://github.com/matplotlib/matplotlib`).
- Authors: Nathaniel J. Smith, Stéfan van der Walt and, for viridis, Eric Firing.
- License: CC0 1.0 Universal public domain dedication
  (`https://creativecommons.org/publicdomain/zero/1.0/`). The source file states: "This file and the colormaps in it
  are released under the CC0 license / public domain dedication. We would appreciate credit if you use or
  redistribute these colormaps, but do not impose any legal restrictions."
- Changes: each 256-entry sRGB table was sampled to 17 evenly spaced stops (`t = 0, 1/16, ..., 1`) and rounded to
  six-digit sRGB hex values for Kymo's OKLCh-interpolated `Gradient` model.

### Cividis

- Preset: gradient `cividis` (`CividisGradient`).
- Source: Jamie R. Nuñez, Christopher R. Anderton and Ryan S. Renslow, "Optimizing colormaps with consideration for
  color vision deficiency to enable accurate interpretation of scientific data", PLOS ONE 13(7): e0199239 (2018),
  `https://doi.org/10.1371/journal.pone.0199239`; reference implementation
  `https://github.com/pnnl/cmaputil`; sampled from Matplotlib's `_cm_listed.py`
  (`https://github.com/matplotlib/matplotlib`).
- License: cividis is distributed under the BSD 3-Clause license, Copyright (c) 2017, Battelle Memorial Institute;
  the full text is in [BSD-3-Clause.txt](LICENSES/BSD-3-Clause.txt) (upstream:
  `https://github.com/pnnl/cmaputil/blob/master/LICENSE`). The Matplotlib table is distributed under the Matplotlib
  License (BSD-compatible, PSF-based), Copyright (c) 2012- Matplotlib Development Team; All Rights Reserved (prior
  versions: Copyright (c) 2002-2011 John D. Hunter; All Rights Reserved); the full text is in
  [Matplotlib.txt](LICENSES/Matplotlib.txt) (upstream: `https://matplotlib.org/stable/users/license.html`).
- Changes: the 256-entry Matplotlib sRGB table was sampled to 17 evenly spaced stops (`t = 0, 1/16, ..., 1`) and
  rounded to six-digit sRGB hex values. The Matplotlib License section 3 requires this summary of changes to
  Matplotlib.

### Turbo

- Preset: gradient `turbo` (`TurboGradient`).
- Source: Anton Mikhailov (Google LLC), "Turbo, An Improved Rainbow Colormap for Visualization" (2019),
  `https://ai.googleblog.com/2019/08/turbo-improved-rainbow-colormap-for.html`; original lookup table
  `https://gist.github.com/mikhailov-work/ee72ba4191942acecc03fe6da94fc73f`, also distributed in Matplotlib's
  `_cm_listed.py`.
- Copyright: Copyright 2019 Google LLC. Author: Anton Mikhailov.
- License: Apache License, Version 2.0. The full license text is in
  [Apache-2.0.txt](LICENSES/Apache-2.0.txt) and the upstream attribution notice is in
  [Turbo.txt](LICENSES/Turbo.txt) (upstream license: `https://www.apache.org/licenses/LICENSE-2.0`).
- Changes: the 256-entry sRGB lookup table was sampled to 17 evenly spaced stops (`t = 0, 1/16, ..., 1`) and rounded
  to six-digit sRGB hex values.

### ColorBrewer 2.0

- Presets:
    - Gradients: `brewer-blues` (`BrewerBluesGradient`) and `brewer-spectral` (`BrewerSpectralGradient`).
    - Palettes: `brewer-set2` (`BrewerSet2Palette`), `brewer-dark2` (`BrewerDark2Palette`), `brewer-blues`
      (`BrewerBluesPalette`) and `brewer-spectral` (`BrewerSpectralPalette`).
- Source: ColorBrewer 2.0, `https://colorbrewer2.org/`, and the official repository
  `https://github.com/axismaps/colorbrewer` (`colorbrewer_schemes.js`).
- Copyright: Copyright (c) 2002 Cynthia Brewer, Mark Harrower, and The Pennsylvania State University.
- License: Apache License, Version 2.0, under the project's Apache-Style Software License for ColorBrewer software
  and ColorBrewer Color Schemes. The full ColorBrewer license notice and acknowledgment terms are in
  [ColorBrewer.txt](LICENSES/ColorBrewer.txt) and the Apache License text is in
  [Apache-2.0.txt](LICENSES/Apache-2.0.txt). This product includes color specifications and designs developed by
  Cynthia Brewer (`http://colorbrewer.org/`). "ColorBrewer" is not used in Kymo's preset names to endorse or promote
  Kymo or any derived product.
- Changes: the 9-class Blues and Spectral schemes are used directly as nine evenly spaced gradient stops; the 8-class
  Set2 and Dark2 schemes are exposed as `series1`-`series8` palette roles with `foreground`/`accent` aliases for the
  first two colors; `brewer-blues` and `brewer-spectral` palette roles are composed by Kymo from the corresponding
  scheme colors and gradients.
