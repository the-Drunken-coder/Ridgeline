---
title: Multi-selection
group: Selection & interaction
summary: Toggle individual features with Shift-click or select a group with an Alt-drag rectangle.
order: 6
covers:
  - InteractionOptions.additiveSelection
  - InteractionOptions.boxSelection
---

## What it does

Click a trail station, then Shift-click a second station to add it. Shift-click either again to remove it. Hold Alt and drag a box around stations to replace the selection. The demo accepts each request and shows the selected IDs above the map.

## Uses

- Pick several scattered features for a comparison.
- Select nearby features together, then add another area with Alt+Shift-drag.

## Adopt

Attach the gestures to a mounted viewport containing your features. Your application decides which requests to accept.

```ts
import { attachInteractions } from 'ridgeline-map';

const gestures = attachInteractions(viewport, {
  additiveSelection: true,
  boxSelection: true,
});
const off = viewport.on('selectionrequest', ({ ids }) => viewport.setSelection(ids));

// On unmount, call off() and gestures.destroy().
```

## Options and contract

| Option | Gesture and result |
| --- | --- |
| `InteractionOptions.additiveSelection` | Defaults to false. Shift-click toggles the chosen feature against the current selection. Shift-click on empty map preserves selection. An overlap picker remembers the original click modifier. |
| `InteractionOptions.boxSelection` | Defaults to false. Alt-left-drag requests all features intersecting the box, clearing selection on an empty hit. Hold Shift as you start the box to add hits without duplicates. An empty additive box preserves selection. |

The two options work independently. A normal click still proposes the topmost feature or opens the overlap picker. Rectangle requests include the matching attachments.

## Limits and constraints

Box selection requires a mouse on the map canvas and at least 3 CSS pixels of movement. The gesture takes interaction ownership until release. An existing owner (for example, drawing), a moving camera, or an unavailable renderer prevents it from starting. Escape, blur, pointer cancellation, loss of capture, a new owner, camera movement, resize, context loss, or a change to the basemap, projection, terrain or elevation cancels the box. Cancellation preserves selection. Releasing a box never triggers an extra click selection.

Feature and entity updates can continue during the drag. Release queries the current displayed features and rechecks ownership and data before proposing IDs. An unavailable query cannot clear selection. A Shift press survives feature updates and cancels on camera, scene, focus or ownership loss. Shift-drag without Alt retains native box zoom at 3 CSS pixels. Shorter Shift presses suppress native box zoom and pick at release. For a click below the drag threshold, releasing Shift before mouseup makes it an ordinary click.

## Related

<!-- used-in:start -->
<!-- used-in:end -->

[Rectangle query](rectangle-query.md) defines which displayed features intersect a box.
