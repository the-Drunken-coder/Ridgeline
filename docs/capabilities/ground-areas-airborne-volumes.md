---
title: Ground areas & airborne volumes
group: Entities & sensors
summary: Attach a ground circle or polygon, sphere or cylinder to a moving point.
order: 3
covers: []
---

## What it does

An entity attachment follows its owning point feature. Ground areas stay on the surface. Airborne volumes stay centered at the entity's resolved altitude. Switch shapes in the demo to see the difference.

## Uses

- Draw the ground area occupied by a temporary exhibit.
- Represent the physical volume of a tethered balloon above the site.

## Adopt

On a viewport with [entities enabled](entities-with-altitude.md), include the attachment with the feature.

```ts
import type { EntityAttachment } from 'ridgeline-map';

const envelope: EntityAttachment = { id: 'envelope', type: 'sphere', radius: 12 };
viewport.upsert([{
  type: 'Feature', id: 'balloon', properties: { name: 'Balloon exhibit' },
  geometry: { type: 'Point', coordinates: [-122.335, 47.634] },
  entity: { altitude: { meters: 40, reference: 'ground' }, attachments: [envelope] },
}]);
```

## Options and contract

Each item in `entity.attachments` needs an ID unique within its entity. Supply an optional display `name` and CSS `color`. Replacing the feature replaces its attachments. Removing it removes all of them.

| Type | Dimensions in meters |
| --- | --- |
| `circle` | Ground area with a positive `radius`. |
| `polygon` | Ground area with an open array of `vertices` in local [east, north] meters from the entity. Supply at least three corners. |
| `sphere` | Airborne volume with a positive `radius`. |
| `cylinder` | Airborne volume with a positive `radius` and positive full `height`. Half the height extends on each side of the center. |

Pointer and rectangle hits identify the owner and attachment by `{ entityId, attachmentId }`. The application decides how to handle a hit.

## Limits and constraints

Use finite dimensions. Polygon boundaries must be simple. Overlapping edges, adjacent edges that double back, repeated closing vertices, and nonadjacent edge contacts reject the entire feature batch. Adjacent edges may share an ordinary corner.

Volumes require airborne placement. Ground areas require usable elevation samples. Turning off `entityVisibility.zones` hides both. Enlarging a displayed model preserves the physical dimensions and origin of its attachments. Drawing vertex and edge snapping use ground feature geometry and exclude entity attachments.

## Related

<!-- used-in:start -->
<!-- used-in:end -->

[Entities with altitude](entities-with-altitude.md) · [3D models](3d-models.md)
