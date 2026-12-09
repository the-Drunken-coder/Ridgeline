---
title: Rectangle query
group: Selection & interaction
summary: Read the interactive features and attachments that intersect a screen rectangle.
order: 7
covers:
  - Viewport.queryFeatures
---

## What it does

A rectangle query returns the displayed features that intersect a box on the map. Enlarge the demo box or pan a station into it. When the map settles, the demo highlights the hits and lists their IDs.

## Uses

- Inspect the features under a fixed map window after a pan or resize.
- Find which attachments intersect an area and identify each one's owning feature.

## Adopt

With a mounted viewport and its features on screen, pass two corners relative to the map canvas.

```ts
import type { Viewport } from 'ridgeline-map';

function inspectArea(viewport: Viewport) {
  return viewport.queryFeatures([{ x: 20, y: 40 }, { x: 240, y: 180 }]);
}
const { features, attachments } = inspectArea(viewport);
```

## Options and contract

`Viewport.queryFeatures` accepts two opposite corners in either order. Each corner has finite `x` and `y` coordinates in canvas CSS pixels from the top left. Invalid bounds raise a recoverable `INVALID_CONFIGURATION` error.

| Result | Contents |
| --- | --- |
| `features` | Detached snapshots of interactive features, deduplicated in feature-store order across rendered parts, tiles and world copies. A hit on an attachment includes its owner here. |
| `attachments` | Records with `entityId` and `attachmentId`, in declaration order within each feature. |

The query reads displayed native features, entity geometry and clipped projected model boxes in the displayed world copy. Calling it leaves selection and interaction ownership unchanged.

## Limits and constraints

Non-interactive groups, the feature under drawing edit, and withheld or transparent native icon/fill representations are excluded. Independently visible parts remain eligible. An icon's extra point-pick radius does not expand rectangle hits. Before renderer readiness or during context loss the query returns two empty arrays.

Custom 3D hits use conservative projected bounds. They can include terrain-hidden geometry, gaps between model parts and transparent cutouts. GPU coverage approximates terrain draping by projecting the corners of nonzero-alpha texel spans. Use these hits for area queries where that approximation is acceptable.

## Related

<!-- used-in:start -->
<!-- used-in:end -->

[Multi-selection](multi-selection.md) uses a rectangle query on Alt-drag. [Visible features](visible-features.md) lists on-screen features across all groups.
