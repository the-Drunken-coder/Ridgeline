---
title: Basemaps & globe projection
group: Map & terrain
summary: Switch map styles and explore the same features on a flat map or a globe.
order: 2
covers:
  - DEFAULT_BASEMAP
  - MapConfiguration.basemap
  - MapConfiguration.projection
  - Viewport.configure
  - Viewport.getConfiguration
  - event:configurationchange
---

## What it does

A basemap supplies the roads, water, place names and other geographic context beneath your features. The projection determines how that geography appears. Zoom out to see the curvature of the globe, then switch to the flat map to compare.

## Uses

- Offer a choice of map styles while keeping a user's place and selection.
- Show a worldwide overview on a globe, then zoom in to explore a region.

## Adopt

With the worker and container set up as in [Map viewport](map-viewport.md), set the projection when creating the viewport.

```ts
import { createViewport, DEFAULT_BASEMAP } from 'ridgeline-map';

const viewport = createViewport({
  container: document.querySelector<HTMLElement>('#map')!,
  basemap: DEFAULT_BASEMAP,
  projection: 'globe',
  camera: { center: [7, 46], zoom: 0.5 },
});
await viewport.ready;
```

## Options and contract

| Public name | Behavior |
| --- | --- |
| `DEFAULT_BASEMAP` | The OpenFreeMap Liberty style URL, used when no basemap is supplied. |
| `MapConfiguration.basemap` | Accepts a MapLibre style URL or style object. The viewport snapshots an object on input. |
| `MapConfiguration.projection` | Accepts `'flat'` (default) or `'globe'`. Projection is independent of the basemap, terrain and hillshade. |
| `Viewport.configure` | Applies a partial configuration to the mounted viewport. For example, `viewport.configure({ projection: 'flat' })` keeps the current basemap. Camera, feature IDs and selection survive style changes. |
| `Viewport.getConfiguration` | Returns a detached snapshot of the full accepted configuration, including the current style and projection. |
| `event:configurationchange` | Subscribe with `viewport.on('configurationchange', listener)`. The listener receives a detached configuration after the viewport initiates the renderer update. |

## Limits and constraints

The configuration event reports acceptance. Loading a replacement style and its tiles is asynchronous. A failed replacement can leave an empty basemap. The viewport retains features and selection so you can configure a working style and recover.

Use `viewport.configure({ basemap })` when replacing a style so the viewport can restore its own layers. Applications restore any sources, layers and images they added directly through MapLibre.

The default style needs internet access and requires no account or API key. Public providers set their own usage terms and availability. The map displays provider attribution. Feature data stays with your application, but tile requests reveal the area viewed. Applications own offline packaging, caching and authentication.

## Related

<!-- used-in:start -->
<!-- used-in:end -->

[3D terrain](3d-terrain.md) · [Hillshade](hillshade.md) · [Map controls](map-controls.md)
