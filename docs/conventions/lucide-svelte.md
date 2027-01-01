# Lucide icons

Applies when demo or app UI controls use Lucide icons through `@lucide/svelte`, with or without shadcn-svelte.
Select the shadcn-svelte module separately only when shadcn primitives are used.

## Upstream guidance

No dedicated upstream agent skill is paired with this module; no skill is installed for it. The installed
`@lucide/svelte` release and its icon catalog are the reference for available names, props and defaults. This module
owns the project's usage rules; do not copy generated icon SVG paths into the repository.

## House rules

- `@lucide/svelte` is the single UI icon source. Install it with Bun as a dev dependency for the demo and app chrome;
  keep it out of `src/lib/**`, the package entry points and the published `dist/` bundle (the demo is not part of
  the library output). Do not add a second icon package. Import per icon from
  `@lucide/svelte/icons/<kebab-case-name>`, for example `@lucide/svelte/icons/play`, so bundlers can tree-shake and
  the name matches the catalog. Do not mix named imports from `@lucide/svelte` with per-icon imports or invent an
  icon name.
- Lucide is independent of shadcn-svelte. Do not add shadcn primitives just to render an icon, and do not route
  every icon through a wrapper component. Demo and app controls import icons directly.
- The demo and app chrome use `@lucide/svelte`, but `src/lib/**` (library components and the published package)
  never import Lucide or any icon package. Library-owned chrome such as the `<Scene debug>` panel renders small
  inline SVG icons instead, with `aria-hidden="true"` and accessible labels/state on the owning buttons; do not add
  a wrapper icon component or copy third-party icon path catalogues. Kymo's own `<CurvePreview>` (`kymo/svelte`)
  deliberately mirrors Lucide's icon prop contract (`size`, `color`, `strokeWidth`, `absoluteStrokeWidth`, forwarded
  SVG attributes, decorative `aria-hidden="true"` default) using pure `buildSignalCurveIconPath` data, so hosts can
  treat curve previews like icons without `src/lib/**` importing Lucide.
- Kymo's demo uses plain CSS rather than Tailwind. Size icons consistently through local CSS: `.player-icon` is
  `1rem` square (16px) with `flex-shrink: 0`, matching the compact 32px demo control buttons. Use a deliberate,
  fixed scale per control family rather than mixing arbitrary sizes at call sites, and do not set `width` and
  `height` attributes separately.
- Icons use `currentColor` by default; colour them through the surrounding control text colour or semantic theme
  colour instead of a hard-coded hex or a `color` prop. Keep opacity, hover and transition styles consistent on the
  button or icon. Keep the default `strokeWidth` (2); change it only as a deliberate system-wide choice, and do not
  fill Lucide icons unless an explicit filled treatment is intended.
- Decorative icons are hidden from assistive tech. `@lucide/svelte` adds `aria-hidden="true"` when no accessibility
  prop is passed; keep that behaviour and do not add `title` or `role` to decorative icons. The control owns the
  accessible name: give every icon-only button an `aria-label` or visually hidden text plus a visible focus style.
  Never rely on an icon shape alone for state; pair an icon swap with a dynamic `aria-label`/`title` (for example
  Play/Pause and Mute/Unmute). A standalone icon that carries meaning needs `role="img"` with `aria-label` or adjacent
  visible/screen-reader text.
- Use Lucide for interface chrome such as navigation, playback, toolbars, toggles and status. Keep canvas/WebGL
  visualisation graphics in the renderer and use Lucide for surrounding DOM controls. Use the catalog's conventional
  names for standard actions (`play`, `pause`, `skip-back`, `skip-forward`, `volume-2`, `volume-x`) rather than
  inventing synonyms, and reuse the same icon for the same action across demo surfaces. If Lucide lacks a needed
  symbol, add a small local SVG component with the same size, colour and accessibility contract instead of mixing
  another icon library.
- Animated icons respect `prefers-reduced-motion`; keep the animation on a decorative icon and expose a loading or
  busy state separately as text or `aria-busy`.

## Example

```svelte
<script lang="ts">
	import Pause from '@lucide/svelte/icons/pause';
	import Play from '@lucide/svelte/icons/play';

	let { playing = false, ontoggle }: { playing?: boolean; ontoggle: () => void } = $props();
</script>

<button
	type="button"
	class="icon-button"
	aria-label={playing ? 'Pause' : 'Play'}
	title={playing ? 'Pause' : 'Play'}
	onclick={ontoggle}
>
	{#if playing}
		<Pause class="player-icon" />
	{:else}
		<Play class="player-icon" />
	{/if}
</button>
```
