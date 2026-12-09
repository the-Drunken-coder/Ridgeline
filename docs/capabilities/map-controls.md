---
title: Map controls
group: Map & terrain
summary: Add navigation, scale, fullscreen, geolocation, center coordinates and a basemap selector.
order: 6
covers:
  - attachMapControls
---

## What it does

Attach any combination of six controls to the corners of one map. Toggle each option in the demo to see where the control appears, then use it directly on the map.

## Uses

- Give a map built-in zoom buttons, a compass and a scale bar.
- Let users read the center position, choose a map style or locate themselves on demand.

## Adopt

Pass the viewport from [Map viewport](map-viewport.md) to the attachment.

```ts
import { attachMapControls } from 'ridgeline-map';
import 'ridgeline-map/style.css';

const controls = attachMapControls(viewport, { coordinates: true });
// When removing this set of controls:
controls.destroy();
```

## Options and contract

`attachMapControls` installs the requested controls and returns a handle with `destroy()`. Removing the attachment or destroying its viewport releases only the controls installed by that attachment. Partial setup also cleans up its resources.

| Option | Default | Behavior |
| --- | --- | --- |
| `navigation` | On, top right | Zoom and compass. Accepts native navigation options. |
| `scale` | On, bottom left | Distance scale. Accepts native scale options, for example `{ unit: 'metric' }`. |
| `fullscreen` | On, top right | Expands the viewport container by default. Accepts native fullscreen options, including a different container. |
| `geolocate` | Off, top right | Pass `true` or native geolocation options. The native control requests location after user activation. |
| `coordinates` | Off, bottom right | Pass `true` or formatting options such as `{ format: 'dms', precision: 1 }`. Shows the map center, updates after camera moves or resize, and wraps displayed longitude to [-180, 180). |
| `basemaps` | Off, top left | Supply choices such as `[{ id: 'liberty', name: 'Liberty', basemap: DEFAULT_BASEMAP }]`. Each needs a unique, nonempty ID, a nonempty name and a style URL or object. Choices are copied at attachment. |

Set a default control to `false` to omit it. Override individual corners with `positions`, for example `{ positions: { scale: 'top-left' } }`. The available corners are `top-left`, `top-right`, `bottom-left` and `bottom-right`.

## Limits and constraints

The coordinate readout follows the center and does not announce every frame. Geolocation depends on browser support and permission. Removing an active watch stops it. MapLibre 6.11.0 exposes no cancellation for a one-shot request or its ten-second fallback timer. Late results are ignored after removal.

The basemap selector reflects accepted configuration, even if a style subsequently fails to load. An unlisted style displays as **Custom**. If several choices have equivalent styles, the selected label is retained until the accepted style changes. An external style change matches the first equivalent choice in the supplied order.

## Related

<!-- used-in:start -->
<!-- used-in:end -->

[Camera control](camera-control.md) · [Basemaps & globe projection](basemaps-globe-projection.md)
