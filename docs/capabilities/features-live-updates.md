---
title: Features & live updates
group: Data on the map
summary: Submit a position report, replace a feature by ID, or retire it while keeping the same map.
order: 1
covers:
  - Viewport.upsert
  - Viewport.remove
  - Viewport.clear
  - Viewport.getFeature
  - Viewport.getFeatures
  - Viewport.retryUpdates
  - event:datachange
---

## What it does

Switch the position report to move the patrol between approaches. Both reports use the same ID, so selection follows the patrol and the camera stays put. Choose **Off the map** to retire it. The Events tab shows which ID changed or disappeared.

## Uses

- Update a vehicle when a position report arrives.
- Display a boundary as a Polygon or a route as a LineString.
- Remove retired features while other data stays visible.

## Adopt

Pass complete features to an existing viewport.

```ts
import type { MapFeature } from 'ridgeline-map';

const patrol: MapFeature = {
  type: 'Feature', id: 'patrol-1', properties: { name: 'Patrol 1' },
  geometry: { type: 'Point', coordinates: [6.852, 45.917] },
};
viewport.upsert([patrol]);
viewport.upsert([{ ...patrol, geometry: { type: 'Point', coordinates: [6.877, 45.925] } }]);
```

## Options and contract

| Public name | Behavior |
| --- | --- |
| `Viewport.upsert` | Validates and snapshots the entire batch before accepting it. Replaces geometry, properties, entity settings and attachments by ID in the default group. The last duplicate in a valid batch wins. |
| `Viewport.remove` | Removes the given default-group IDs and clears their selection and preview. Ignores unknown IDs and IDs owned by other groups. |
| `Viewport.clear` | Removes every feature in the default group. |
| `Viewport.getFeature` | Reads a detached snapshot by ID across groups, or returns `undefined` for an unknown ID. |
| `Viewport.getFeatures` | Reads detached snapshots of all accepted features across groups. |
| `event:datachange` | Carries `{ ids, removed }`. These IDs describe changes accepted into the store. The renderer publishes separately. |
| `Viewport.retryUpdates` | Resubmits failed updates, including pending removals, using current accepted state. Also retries failed entity resources. |

Use a stable, nonempty string ID and a GeoJSON Point, LineString or Polygon. Positions are two-dimensional longitude and latitude in degrees within geographic bounds. A line needs at least two positions and polygon rings must close. Ordinary features follow displayed terrain. Use an entity for point altitude.

Properties must be structured-cloneable. Reads and callback inputs are detached from the store. Shared buffers are copied independently of the input, preserving aliases and view types within a snapshot. Growable shared-buffer views keep their current extent. Shared WebAssembly memory snapshots retain their type and bytes with growth capped at their current page count. Repeated references to a memory and its current buffer remain aliases. Distinct wrappers over shared storage are copied independently.

## Limits and constraints

The application owns source data, transport, report timing, history, interpolation, retention, replay and camera following. Supply all fields that should survive each replacement. Submit a separate LineString to show a track.

Renderer updates coalesce by ID each animation frame, with one submission in flight. Store reads can lead the display. If styling one feature fails, its last working representation can remain visible while other updates and removals proceed. `UPDATE_FAILED` identifies a failing feature when known. Renderer rejections and source errors retain the submitted IDs, including removals. Failed updates stay pending until a retry or replacement. After fixing the cause, retry with the latest data. A basemap rebuild restores features whose styling succeeds.

## Related

<!-- used-in:start -->
<!-- used-in:end -->

[Feature groups](feature-groups.md) isolate data owners. [Feature styling & icons](feature-styling-icons.md) changes appearance independently of data.
