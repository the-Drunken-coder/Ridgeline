---
title: Sensor cameras & terrain visibility
group: Entities & sensors
summary: Explore a camera’s viewing volume and see where hills interrupt its view of the ground.
order: 4
covers: []
---

## What it does

A search-and-rescue training drone looks down into a fictional mountain valley. With Terrain visibility on, teal marks ground the camera can see and orange marks ground hidden by a hill. Turn it off to see the ordinary projected footprint. Use Viewing volume to see the camera rays above the slopes.

## Uses

- Show why a ridge can hide part of a valley floor inside a camera’s field of view.
- Compare the effect of tilting the camera with the effect of widening its lens.

## Adopt

On a viewport with [entities enabled](entities-with-altitude.md), add a camera to a point. These coordinates use the demo’s fictional valley. The Code tab includes the configuration for its [sample elevation tile](https://ridgeline-blush.vercel.app/training-valley/relief.png).

```ts
import type { CameraAttachment } from 'ridgeline-map';

const camera: CameraAttachment = {
  id: 'survey-camera', type: 'camera', bearing: 0, elevation: -22,
  fovX: 65, fovY: 40, range: 710, terrainVisibility: true,
  color: '#007c80', blockedColor: '#ba541a',
};
viewport.upsert([{
  type: 'Feature', id: 'rescue-drone', properties: { name: 'Rescue training drone' },
  geometry: { type: 'Point', coordinates: [0.011, 0.0086] },
  entity: { altitude: { meters: 155, reference: 'ground' }, attachments: [camera] },
}]);
```

## Options and contract

| Camera option | What it controls |
| --- | --- |
| `bearing`, `elevation` | Bearing is clockwise from geographic north, independent of entity heading. Elevation runs from −90° (straight down) through 0° (level) to 90° (straight up). |
| `fovX`, `fovY`, `range` | Horizontal and vertical opening angles, each greater than 0° and less than 180°. Range is a positive maximum slant distance in meters. |
| `terrainVisibility` | Off by default. The plain footprint projects the four corner rays onto a horizontal plane at the ground height beneath the entity. Rays stop at their range limit. MapLibre drapes the polygon over the terrain. When enabled, the GPU estimates visibility on sampled terrain inside the finite viewing volume. Raised slopes can appear outside the plain footprint. |
| `color`, `fillOpacity`, `blockedColor`, `blockedOpacity` | Style the visible and hill-blocked regions independently. Opacities run from 0 to 1. |
| `outline`, `outlineWidth` | Show the footprint border. Width accepts 1 to 12, measured in screen pixels for the plain footprint and mask texels for the visibility estimate. Mask borders use the corresponding region color at full opacity. |
| `volumeOpacity`, `wireframe`, `wireframeWidth` | Set the shaded volume opacity from 0 to 1 and show its edges at 1 to 12 screen pixels. Terrain depth hides the part of the volume below ground. |

The viewport’s `entityVisibility.footprints` switch hides both the footprint and the volume. The demo controls their appearance independently. Footprint changes both ground fills and the outline. Viewing volume changes the shaded sides and wireframe.

## Limits and constraints

- The plain footprint ignores intervening hills. An above-horizon corner uses the horizontal position of its range endpoint. A wholly skyward camera has no plain ground footprint.
- The terrain estimate requires elevation data and WebGL2 floating-point color targets. Cached terrain and mask resolution limit the detail. The mask drapes over flat and globe terrain and uses the cached elevation resolution. It can miss small ridges. The renderer does not fetch finer data or fall back to CPU visibility on failure. It uses heights from the elevation source alone and omits separately drawn buildings or trees. Terrain exaggeration changes the display while physical coverage uses unexaggerated heights.
- During an update, the previous completed mask and matching geometry stay together until another result is ready. Missing samples remain unknown. An incomplete patch reports loading while preparation is pending and unavailable if required samples are still missing afterward. A failure elsewhere leaves that camera’s status intact. Check `getEntityState(id)?.coverage` for loading, ready or unavailable. A confirmed rendering failure removes the affected output and emits a diagnostic. After correcting the cause, call `retryUpdates()` to retry.

## Related

<!-- used-in:start -->

Used in

- [Follow an aircraft's sensor footprint over terrain](combinations/follow-sensor-footprint.md)

<!-- used-in:end -->

[Entities with altitude](entities-with-altitude.md) · [Ground areas & airborne volumes](ground-areas-airborne-volumes.md)
