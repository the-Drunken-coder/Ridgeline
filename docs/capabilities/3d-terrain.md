---
title: 3D terrain
group: Map & terrain
summary: Raise the ground from elevation tiles and adjust the vertical scale.
order: 3
covers:
  - DEFAULT_ELEVATION
  - MapConfiguration.elevation
  - MapConfiguration.terrain
  - MapConfiguration.exaggeration
---

## What it does

Terrain gives the ground a three-dimensional surface. In the pitched valley view, turn terrain off to flatten the map, or increase exaggeration to make the ridgelines stand out.

## Uses

- Show how mountains rise around a valley or a lake.
- Compare true-scale and exaggerated relief while keeping the same map view.

## Adopt

With a mounted container and the worker setup from [Map viewport](map-viewport.md), enable terrain and give the camera an oblique view.

```ts
import { createViewport } from 'ridgeline-map';

const viewport = createViewport({
  container: document.querySelector<HTMLElement>('#map')!,
  terrain: true,
  camera: { center: [6.87, 45.92], zoom: 12, pitch: 65 },
});
await viewport.ready;
```

## Options and contract

| Public name | Behavior |
| --- | --- |
| `MapConfiguration.terrain` | Enables ground relief. Defaults to `false`. Switch it at runtime with `viewport.configure({ terrain: true })`. |
| `MapConfiguration.exaggeration` | Multiplies displayed terrain height. The default is 1. Zero flattens it. Supply a finite, nonnegative number. |
| `DEFAULT_ELEVATION` | The default provider uses Mapterhorn TileJSON with Terrarium encoding and 512-pixel tiles. |
| `MapConfiguration.elevation` | Accepts a MapLibre raster DEM source configuration with the source type omitted. Supply a TileJSON `url` or a `tiles` array with the matching height encoding. Terrain and hillshade use the same provider through separate renderer sources. |
| `ViewportOptions.fetchElevation` | Optional `fetch`-compatible function for the built-in raw elevation sampler. It receives TileJSON and tile URLs with a request `AbortSignal`. By default the sampler uses global `fetch`. |

For raw elevation reads, explicit provider settings override TileJSON encoding, zoom limits and XYZ/TMS scheme. Tile URLs support `{z}`, `{x}`, `{y}`, `{ratio}`, `{prefix}`, `{quadkey}` and `{bbox-epsg-3857}`. With custom encoding, height is `red * redFactor + green * greenFactor + blue * blueFactor - baseShift`. A positive base shift lowers the decoded height. Wide sampling areas can use coarser available DEM zoom levels to bound tile loading.

Supply `fetchElevation` to authorize raw elevation requests and forward the request signal. MapLibre still handles requests for rendered terrain and hillshade through its own request settings. A consumer-supplied `elevationSampler` owns its own requests.

## Limits and constraints

The default DEM requires network access. A configured provider can still have missing tiles. Enabling terrain and receiving a configuration event do not establish that elevation has loaded at a particular location.

Terrain, hillshade and projection can be switched independently. Terrain exaggeration changes the displayed surface, while hillshade intensity controls the shading. Camera, feature IDs and selection survive provider changes.

## Related

<!-- used-in:start -->

Used in

- [Follow an aircraft's sensor footprint over terrain](combinations/follow-sensor-footprint.md)

<!-- used-in:end -->

[Hillshade](hillshade.md) · [Camera control](camera-control.md) · [Basemaps & globe projection](basemaps-globe-projection.md)
