---
title: Hillshade
group: Map & terrain
summary: Reveal ridges and valleys by shading slopes from an elevation source.
order: 4
covers:
  - DEFAULT_HILLSHADE
  - MapConfiguration.hillshade
  - MapConfiguration.hillshadeOptions
---

## What it does

Hillshade uses elevation tiles and a simulated light source to distinguish slopes, including on a flat map. Change the light direction to compare opposite sides of a ridge.

## Uses

- Read landforms in a top-down view without pitching the camera.
- Adjust the strength and color of relief to suit the underlying basemap.

## Adopt

With a mounted container and the worker setup from [Map viewport](map-viewport.md), enable shading at creation.

```ts
import { createViewport } from 'ridgeline-map';

const viewport = createViewport({
  container: document.querySelector<HTMLElement>('#map')!,
  hillshade: true,
  hillshadeOptions: { direction: 315, intensity: 0.6 },
});
await viewport.ready;
```

## Options and contract

`MapConfiguration.hillshade` toggles the shading layer and defaults to `false`. Set `MapConfiguration.hillshadeOptions` at creation or through `viewport.configure({ hillshadeOptions: { intensity: 0.5 } })`. Partial updates preserve omitted and undefined fields.

| Option | Accepted values | Default |
| --- | --- | --- |
| `method` | `standard`, `basic`, `combined`, `igor`, `multidirectional` | `standard` |
| `direction` | Light direction from 0 to 359 degrees | 335 |
| `altitude` | Light altitude from 0 to 90 degrees | 45 |
| `anchor` | `map` fixes the light to the geography. `viewport` fixes it to the screen as the map rotates. | `viewport` |
| `intensity` | 0 to 1 | 0.35 |
| `shadowColor`, `highlightColor`, `accentColor` | MapLibre color strings | Black, white, black |

Pass the exported `DEFAULT_HILLSHADE` as `hillshadeOptions` to restore all the defaults. Settings persist while shading is off and through basemap or elevation provider changes.

## Limits and constraints

Shading needs elevation tile coverage, even with 3D terrain disabled. Several directions or altitudes require the `multidirectional` method and nonempty arrays. Visual effects vary by method. Invalid options raise `INVALID_CONFIGURATION` before the update takes effect. Terrain exaggeration is independent of hillshade intensity.

## Related

<!-- used-in:start -->
<!-- used-in:end -->

[3D terrain](3d-terrain.md) · [Basemaps & globe projection](basemaps-globe-projection.md)
