---
title: Shape geometry & measurement
group: Drawing & measurement
summary: Convert drawing definitions to GeoJSON and measure horizontal lengths, areas and bearings.
order: 4
covers:
  - shapeGeometry
  - measureDrawing
  - geographicDistance
  - geographicBearing
  - geographicDestination
---

## What it does

Change the radius under the map. The circle and its eastward radius grow or shrink together. The readout reports the radius, its bearing, the perimeter and the enclosed area.

## Uses

- Publish a drawing as ordinary GeoJSON while retaining its editable definition.
- Compute a destination from a starting point, horizontal distance and bearing.

## Adopt

```ts
import { measureDrawing, shapeGeometry, type DrawingShape } from 'ridgeline-map';

const circle: DrawingShape = { kind: 'circle', center: [6.869, 45.924], radius: 600 };
const polygon = shapeGeometry(circle);
const { length, area } = measureDrawing(circle); // meters and square meters
```

## Options and contract

| Public name | Behavior |
| --- | --- |
| `shapeGeometry(shape)` | Converts a point to a Point, a line or arrow to a LineString, and a polygon, circle or rectangle to a Polygon. Supply open exterior and hole rings. Output closes every ring. Store ordinary bounded geometry with the versioned drawing definition to retain shape-specific editing. |
| `measureDrawing(shape)` | Returns horizontal length in meters and, for closed shapes, area in square meters. Polygon perimeter includes all rings and area subtracts holes. Circle geometry uses 96 segments and circle area uses the spherical circle definition. Rectangles use center-relative width and height rotated by bearing and projected geodesically. |
| `geographicDistance(from, to)` | Returns horizontal spherical distance in meters between two longitude-first positions. |
| `geographicBearing(from, to)` | Returns initial degrees clockwise from geographic north in [0, 360). Coincident points, antipodes and exact pole origins have no defined initial bearing. |
| `geographicDestination(from, meters, degrees)` | Returns a longitude-wrapped position for finite nonnegative distance and finite bearing. Zero distance returns a detached origin. Positive distance from an exact pole has no unambiguous direction. |

## Limits and constraints

Calculations use a spherical radius of 6,371,008.8 m. Terrain slope, exaggeration and camera zoom do not affect results. These are geographic estimates. The geographic helpers require finite longitude in [-180, 180] and latitude in [-90, 90] and throw `INVALID_CONFIGURATION` on invalid inputs or undefined directions.

Raw draft measurements can include a negative area before validation. Drawing submission rejects degenerate edges, self-intersections, pole-enclosing and hemisphere-scale shapes. Holes must lie strictly inside the exterior and cannot touch, cross, overlap or nest. Intersection checks follow straight displayed Mercator edges, including at high latitude. Preserve the open drawing rings as well as the closed GeoJSON rings when saving.

## Related

<!-- used-in:start -->
<!-- used-in:end -->

[Coordinate helpers](coordinate-helpers.md) parses positions for calculations. [Drawing & editing](drawing-editing.md) covers preservation through storage and reload.
