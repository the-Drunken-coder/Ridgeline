---
title: Camera control
group: Map & terrain
summary: Move to a named view or frame a geographic extent with padding.
order: 5
covers:
  - Viewport.setCamera
  - Viewport.fitBounds
  - event:camerachange
---

## What it does

The map camera controls the center, zoom, bearing and pitch of the view. Choose a destination for a close-up, or fit both places to frame the whole area.

## Uses

- Return to a saved viewpoint with its original scale and orientation.
- Keep two or more places in view with room between them and the edges.

## Adopt

With a viewport from [Map viewport](map-viewport.md), apply a camera position after it is ready.

```ts
import type { Viewport } from 'ridgeline-map';

function showValley(viewport: Viewport) {
  viewport.setCamera({ center: [6.87, 45.92], zoom: 13, pitch: 55, bearing: 35 });
}
```

## Options and contract

| Public name | Behavior |
| --- | --- |
| `Viewport.setCamera` | Accepts MapLibre camera options. A center pair uses longitude then latitude in degrees. Zoom sets scale, bearing sets rotation in degrees and pitch sets tilt in degrees. Supply just the fields you want to change. The move is immediate by default. A positive duration in milliseconds in the second argument animates it. |
| `Viewport.fitBounds` | Fits a MapLibre geographic bounds value, for example `[[west, south], [east, north]]`. The optional second argument takes padding in pixels (default 48) and duration in milliseconds (default 0). |
| `event:camerachange` | Subscribe with `viewport.on('camerachange', listener)`. At the end of a map movement, the payload contains `center`, `zoom`, `pitch` and `bearing`. The center has `lng` and `lat` fields. |

## Limits and constraints

Fitting uses the available map size and padding, so the same bounds can produce different zoom levels in different containers. Camera events report the completed view after a gesture or programmatic movement. Moving a feature alone leaves the map camera in place.

## Related

<!-- used-in:start -->

Used in

- [Act on a unit from the map](combinations/act-on-a-unit.md)
- [Keep an in-view asset list in step with the map](combinations/in-view-asset-list.md)

<!-- used-in:end -->

[Map viewport](map-viewport.md) · [Map controls](map-controls.md) · [3D terrain](3d-terrain.md)
