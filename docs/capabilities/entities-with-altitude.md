---
title: Entities with altitude
group: Entities & sensors
summary: Place a point above local ground or at a sea-level altitude and inspect its resolved height.
order: 1
covers:
  - attachEntities
  - DEFAULT_ENTITY_VISIBILITY
  - MapConfiguration.entityVisibility
  - Viewport.getEntityState
  - event:entitychange
---

## What it does

An entity gives a Point feature a physical position in three dimensions. Raise the weather balloon in the demo to see the marker and its ground line separate on the pitched map.

## Uses

- Display the latest height reported by a weather balloon.
- Show a marker on the ground while waiting for a height reading.
- Inspect whether the viewport has enough elevation data to place a feature.

## Adopt

Start with a [map viewport](map-viewport.md).

```ts
import { attachEntities } from 'ridgeline-map/entities';

attachEntities(viewport);
viewport.upsert([{
  type: 'Feature', id: 'balloon', properties: { name: 'Weather balloon' },
  geometry: { type: 'Point', coordinates: [-122.335, 47.634] },
  entity: { altitude: { meters: 80, reference: 'ground' } },
}]);
```

## Options and contract

| Public name | Behavior |
| --- | --- |
| `attachEntities` | Install entity rendering once per viewport, before submitting entity features or registering models. Viewport destruction disposes it. A second installation on the same map throws. |
| `entity.altitude` | Supply a finite height in meters. Use `ground` for height above local ground or `sea-level` for an absolute altitude in the elevation provider's datum. Explicit zero counts as a reading. |
| `entity.groundIfNoAltitude` | Defaults to true and shows a ground marker when altitude is absent. False withholds the marker and reports `ALTITUDE_MISSING`. |
| `MapConfiguration.entityVisibility` | Set `groundLines` for vertical ground lines, `zones` for ground areas and airborne volumes, and `footprints` for camera overlays and volumes. |
| `DEFAULT_ENTITY_VISIBILITY` | Exported by `ridgeline-map`. Footprints and zones start enabled. Ground lines start disabled. |
| `Viewport.getEntityState` | Returns a snapshot for a prepared entity or `undefined`. Read `placement`, physical `altitude` and `ground` in meters, display `representation`, optional model registration state, coverage status, computation timing and footprint triangle count. |
| `event:entitychange` | Receives `{ ids }` when entity state changes. Read each ID with `getEntityState(id)` for its current state. |

Pass a complete feature with the same ID to update its position or altitude. The application owns sampling, interpolation and timing.

## Limits and constraints

The geometry must be a Point with an entity descriptor. Unknown ground elevation withholds dependent airborne geometry. An altitude below local ground reports `BELOW_TERRAIN` and shows the ground marker. The submitted altitude stays available on the feature.

A custom `elevationSampler` supplies raw unexaggerated meters or `null` for unknown terrain. Its optional `prepare(positions, signal)` loads missing samples. Known heights skip preparation, overlapping requests can share it, and newly prepared data refreshes incomplete patches. Known terrain stays cached during movement. Longitudes are normalized to [-180, 180) and latitudes are in degrees. Keep the sampler aligned with the displayed elevation data. Call `retryUpdates()` after external changes to already-loaded samples or after loading data without `prepare`.

## Related

<!-- used-in:start -->

Used in

- [Follow an aircraft's sensor footprint over terrain](combinations/follow-sensor-footprint.md)

<!-- used-in:end -->

[3D models](3d-models.md) · [Ground areas & airborne volumes](ground-areas-airborne-volumes.md)
