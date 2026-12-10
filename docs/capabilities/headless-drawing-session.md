---
title: Headless drawing session
group: Drawing & measurement
summary: Build, preview and submit an editable draft from geographic input without map gestures or controls.
order: 3
covers:
  - createDrawingSession
---

## What it does

A drawing session maintains draft geometry, history and submission state. In the demo, two placed points stay fixed. Changing the preview endpoint moves the final leg on the map and updates the preview length while the placed length stays the same.

## Uses

- Feed coordinates from a form or an external input device into a draft.
- Show a proposed next segment before committing its endpoint.

## Adopt

```ts
import { createDrawingSession } from 'ridgeline-map';

const session = createDrawingSession(viewport, {
  createFeature: () => ({ id: 'route', properties: {} }),
  submit: () => ({ accepted: true }),
});
session.start('line');
session.addPoint([6.855, 45.92]);
session.addPoint([6.869, 45.924]);
await session.finish();
session.destroy();
```

## Options and contract

`createDrawingSession(host, options)` takes the feature, style, interaction-ownership, data-change and callback-reporting operations of a viewport. A compatible host can run without a map. Supply `createFeature` and `submit`, as with the attached editor. The application supplies geographic positions and decides how to display the preview.

- `start`, `edit`, `addPoint`, `setShape`, `setStyle`, `translate` and `reverse` change a draft. `getState()` returns a detached snapshot of the phase, draft, validation, history availability and placed measurements. Subscribe with `onChange`.
- `setCursor(position)` previews the next placement. Pass `undefined` to clear it. Read the live shape with `getPreview()` and its measurements with `getMeasurements()`. Subscribe to cursor and draft changes with `onPreview`.
- `undo` and `redo` retain up to 100 draft actions. Use `beginGesture` and `endGesture` to group a continuous edit. The application owns accepted-change history.
- `moveVertex`, `insertVertex` and `removeVertex` take ring-local indices and default to ring 0. Insertion adds a vertex after the given index. Ring 0 is the exterior. Call `startHole()` on a valid polygon, add points, then `finishRing()`. Three vertices suffice to end ring placement. Invalid rings remain editable and block submission. `removeHole(ring)` takes a positive ring number. Translation moves all rings.
- `getSegments()` gives detached, directed segments for lines, arrows and polygon rings. `setSegment({ ring, index }, { length, bearing })` fixes the start and moves the end, also changing any adjoining segment. Each record contains `ring`, `index`, `start`, `end`, `length` in horizontal meters and initial `bearing` in [0, 360) degrees clockwise from north. Indices are zero-based within the ring. Circles and rectangles use their own parameter controls. Omitted values retain their previous setting. Length must be finite, positive and below half the spherical Earth's circumference. Bearing must be finite.

## Limits and constraints

`finish()` requires a valid shape and permission. A pending submission locks editing, cancellation and duplicate submission. A rejection preserves the draft. Update and delete permissions are independent. Refreshing permissions can abort a pending request. A permission-check failure keeps the lock until the consumer promise settles, even after permissions recover. Late acceptance is ignored.

An external change to the edited feature aborts its pending submission and preserves the draft in conflict. Restart from the changed feature or cancel. Removal requires cancellation. Unrelated updates leave editing available. Destruction aborts pending work and releases interaction ownership. An abort cannot reverse a remote write, so the application must check the baseline atomically when saving.

## Related

<!-- used-in:start -->
<!-- used-in:end -->

[Drawing & editing](drawing-editing.md) adds screen input and snapping. [Shape geometry & measurement](shape-geometry-measurement.md) converts a preview to GeoJSON.
