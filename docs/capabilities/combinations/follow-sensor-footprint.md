---
title: Follow an aircraft's sensor footprint over terrain
summary: Watch a survey aircraft circle a fictional rescue-training valley and follow its camera footprint across the slopes.
uses: [entities-with-altitude, sensor-cameras-terrain-visibility, 3d-terrain]
---

## What it does

An aircraft icon follows a scripted circuit above a fictional rescue-training valley. Its downward-facing camera uses terrain visibility, so the footprint follows the real slopes: teal marks ground the camera sees and orange marks ground a ridge hides from it. Pause **Run survey pass** to inspect the footprint or rotate the map to see the space between the aircraft and the ground.

## Uses

Show a rescue-training class how a survey image fits onto a relief map as the aircraft changes position. Terrain visibility keeps the footprint and the camera's viewing volume on the same ground; the plain footprint assumes level ground beneath the aircraft.

## Adopt

Start with a ready viewport, a registered aircraft icon and the [fictional valley elevation tile](https://ridgeline-blush.vercel.app/training-valley/relief.png). Install entity rendering once. Publish each scripted position under the same feature ID, with its altitude and camera together. The Code tab includes the aircraft artwork, circuit and timer cleanup.

```ts
import { attachEntities } from 'ridgeline-map/entities';

attachEntities(viewport);
viewport.configure({
  terrain: true,
  elevation: { tiles: ['/training-valley/relief.png'], encoding: 'terrarium',
    tileSize: 256, minzoom: 14, maxzoom: 14, bounds: [0, 0, 0.02197265, 0.02197265] },
});
viewport.setCamera({ center: [0.011, 0.011], zoom: 15.8, pitch: 50 });
const flight = viewport.addGroup('survey-flight', {
  style: feature => ({ icon: 'survey-aircraft', iconRotation: feature.entity?.heading,
    iconRotationAlignment: 'map', circleVisible: false }),
});
function showSample(coordinates: [number, number], heading: number) {
  flight.upsert([{
    type: 'Feature', id: 'survey-plane', properties: { name: 'Survey aircraft' },
    geometry: { type: 'Point', coordinates },
    entity: { altitude: { meters: 185, reference: 'ground' }, heading,
      attachments: [{ id: 'survey-camera', type: 'camera', bearing: 0,
        elevation: -90, fovX: 65, fovY: 50, range: 350, terrainVisibility: true,
        color: '#007c80', fillOpacity: 0.65, blockedColor: '#ba541a', blockedOpacity: 0.7,
        outline: true, wireframe: true, volumeOpacity: 0.08 }] },
  }]);
}
showSample([0.011, 0.014], 90);
// Call showSample for each point in the pass, then flight.destroy() on exit.
```

## Options and contract

- Set the elevation source, terrain and exaggeration with [3D terrain](../3d-terrain.md#options-and-contract).
- Give each sample a ground-relative altitude with [Entities with altitude](../entities-with-altitude.md#options-and-contract).
- Set the lens angles, downward pitch, range, `terrainVisibility`, fill and wireframe on [the camera attachment](../sensor-cameras-terrain-visibility.md#options-and-contract).
- **Run survey pass** starts or pauses the demo's sample timer.

## Limits and constraints

- [Ground-relative placement](../entities-with-altitude.md#limits-and-constraints)
- [Projected footprints and terrain visibility](../sensor-cameras-terrain-visibility.md#limits-and-constraints)
- [Elevation availability](../3d-terrain.md#limits-and-constraints)

## Related

<!-- used-in:start -->
<!-- used-in:end -->

[3D models](../3d-models.md) shows an alternative aircraft representation.
