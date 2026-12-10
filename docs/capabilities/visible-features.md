---
title: Visible features
group: Selection & interaction
summary: Read which feature IDs are on screen and track which ones enter or leave the view.
order: 8
covers:
  - Viewport.getVisibleFeatures
  - event:visiblechange
---

## What it does

The map lists the IDs of stations currently in view. Switch from the whole valley to the trailhead close-up, or pan the map. Open Events to see which IDs entered or left.

## Uses

- Populate an in-view feature list as soon as a map opens.
- Update that list when a feature moves across the edge of the screen or when the camera moves.

## Adopt

Read once for the initial list, then subscribe for changes. This function takes a mounted viewport and your list renderer.

```ts
import type { Viewport } from 'ridgeline-map';

function watchVisible(viewport: Viewport, show: (ids: string[]) => void) {
  show(viewport.getVisibleFeatures());
  return viewport.on('visiblechange', ({ ids }) => show(ids));
}
// Call the returned function when the list unmounts.
```

## Options and contract

| Public name | Contract |
| --- | --- |
| `Viewport.getVisibleFeatures` | Returns sorted feature IDs on demand. Any displayed part on screen and in front of the globe qualifies, across all groups, including non-interactive ones. Removed IDs disappear from the getter immediately. |
| `event:visiblechange` | Reports membership changes at most once per frame, including while the camera is moving. Its sorted arrays are `ids` (current membership), `entered` and `left`. The viewport tracks changes while at least one listener is subscribed. |

A resize or a change to data, style, projection or basemap can also change membership. Moving a feature within the view leaves membership unchanged.

## Limits and constraints

Visibility includes terrain-occluded features. Icons count by their artwork bounds, models by projected boxes, and airborne entities by their displayed parts, including ground lines. A feature with no visible paint is excluded. When an existing feature is being edited, visibility follows its displayed draft geometry.

## Related

<!-- used-in:start -->

Used in

- [Keep an in-view asset list in step with the map](combinations/in-view-asset-list.md)

<!-- used-in:end -->

[Rectangle query](rectangle-query.md) returns interactive features and attachments inside a smaller screen area.
